package com.statesync;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import io.zonky.test.db.postgres.embedded.EmbeddedPostgres;
import org.junit.jupiter.api.AfterAll;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

import java.io.IOException;
import java.util.Base64;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
class StateCaptureIntegrationTest {

    private static EmbeddedPostgres embeddedPostgres;

    private static final String TEST_JWT_SECRET = Base64.getEncoder().encodeToString(
            "statesync-state-test-signing-key-32bytes!".getBytes()
    );

    @DynamicPropertySource
    static void configureDatasource(DynamicPropertyRegistry registry) throws IOException {
        if (embeddedPostgres == null) {
            embeddedPostgres = EmbeddedPostgres.builder().start();
        }
        registry.add("spring.datasource.url", () -> embeddedPostgres.getJdbcUrl("postgres", "postgres"));
        registry.add("spring.datasource.username", () -> "postgres");
        registry.add("spring.datasource.password", () -> "postgres");
        registry.add("statesync.jwt.secret", () -> TEST_JWT_SECRET);
    }

    @AfterAll
    static void stopPostgres() throws IOException {
        if (embeddedPostgres != null) {
            embeddedPostgres.close();
            embeddedPostgres = null;
        }
    }

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @Test
    void stateCaptureSavesAndRestoresLatestSnapshotForWorkspace() throws Exception {
        String token = registerAndGetToken("alice@statesync.dev");
        String workspaceId = createWorkspace(token, "Capture Workspace");

        mockMvc.perform(get("/api/v1/workspaces/" + workspaceId + "/state")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.success").value(true))
                .andExpect(jsonPath("$.data").doesNotExist());

        MvcResult firstSave = mockMvc.perform(put("/api/v1/workspaces/" + workspaceId + "/state")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + token)
                        .header("X-Device-Id", "laptop-chrome-01")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "selectedTab": "notes",
                                  "scrollY": 120,
                                  "content": "Draft outline for the demo",
                                  "workflowStage": "IN_PROGRESS"
                                }
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.success").value(true))
                .andExpect(jsonPath("$.data.selectedTab").value("notes"))
                .andExpect(jsonPath("$.data.scrollY").value(120))
                .andExpect(jsonPath("$.data.content").value("Draft outline for the demo"))
                .andExpect(jsonPath("$.data.workflowStage").value("IN_PROGRESS"))
                .andExpect(jsonPath("$.data.version").value(1))
                .andReturn();

        JsonNode firstJson = objectMapper.readTree(firstSave.getResponse().getContentAsString());
        String firstId = firstJson.path("data").path("id").asText();
        assertThat(firstId).isNotBlank();

        mockMvc.perform(put("/api/v1/workspaces/" + workspaceId + "/state")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "selectedTab": "overview",
                                  "scrollY": 0,
                                  "content": "Updated notes after review",
                                  "workflowStage": "REVIEW"
                                }
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.id").value(firstId))
                .andExpect(jsonPath("$.data.selectedTab").value("overview"))
                .andExpect(jsonPath("$.data.content").value("Updated notes after review"))
                .andExpect(jsonPath("$.data.workflowStage").value("REVIEW"))
                .andExpect(jsonPath("$.data.version").value(2));

        mockMvc.perform(get("/api/v1/workspaces/" + workspaceId)
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.workflowStage").value("REVIEW"))
                .andExpect(jsonPath("$.data.currentVersion").value(2));

        mockMvc.perform(get("/api/v1/workspaces/" + workspaceId + "/state")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.content").value("Updated notes after review"))
                .andExpect(jsonPath("$.data.workflowStage").value("REVIEW"))
                .andExpect(jsonPath("$.data.version").value(2));
    }

    @Test
    void stateEndpointsRequireAuthentication() throws Exception {
        String token = registerAndGetToken("bob@statesync.dev");
        String workspaceId = createWorkspace(token, "Protected Workspace");

        mockMvc.perform(get("/api/v1/workspaces/" + workspaceId + "/state"))
                .andExpect(status().isUnauthorized());

        mockMvc.perform(put("/api/v1/workspaces/" + workspaceId + "/state")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"selectedTab\":\"notes\"}"))
                .andExpect(status().isUnauthorized());
    }

    private String registerAndGetToken(String email) throws Exception {
        MvcResult result = mockMvc.perform(post("/api/v1/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "email": "%s",
                                  "password": "StrongPassword123!",
                                  "fullName": "Test User",
                                  "deviceIdentifier": "laptop-chrome-01",
                                  "deviceName": "Work Laptop"
                                }
                                """.formatted(email)))
                .andExpect(status().isCreated())
                .andReturn();
        JsonNode json = objectMapper.readTree(result.getResponse().getContentAsString());
        return json.path("data").path("accessToken").asText();
    }

    private String createWorkspace(String token, String name) throws Exception {
        MvcResult result = mockMvc.perform(post("/api/v1/workspaces")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "name": "%s",
                                  "workflowStage": "IN_PROGRESS"
                                }
                                """.formatted(name)))
                .andExpect(status().isCreated())
                .andReturn();
        JsonNode json = objectMapper.readTree(result.getResponse().getContentAsString());
        return json.path("data").path("id").asText();
    }
}
