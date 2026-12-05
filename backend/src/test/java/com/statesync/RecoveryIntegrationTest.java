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
import java.time.Instant;
import java.util.Base64;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
class RecoveryIntegrationTest {

    private static EmbeddedPostgres embeddedPostgres;

    private static final String TEST_JWT_SECRET = Base64.getEncoder().encodeToString(
            "statesync-recovery-test-signing-key-32bytes!".getBytes()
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
    void stateIsRecoverableAcrossDevicesForSameUser() throws Exception {
        String tokenA = registerAndGetToken("alice@statesync.dev", "laptop-chrome-01");
        String tokenB = loginAndGetToken("alice@statesync.dev", "tablet-safari-02");

        String workspaceId = createWorkspace(tokenA, "Cross Device Workspace");

        mockMvc.perform(put("/api/v1/workspaces/" + workspaceId + "/state")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + tokenA)
                        .header("X-Device-Id", "laptop-chrome-01")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "selectedTab": "notes",
                                  "scrollY": 42,
                                  "content": "Unfinished cross-device draft",
                                  "workflowStage": "IN_PROGRESS"
                                }
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.version").value(1));

        mockMvc.perform(get("/api/v1/workspaces/" + workspaceId + "/state")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + tokenB))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.selectedTab").value("notes"))
                .andExpect(jsonPath("$.data.scrollY").value(42))
                .andExpect(jsonPath("$.data.content").value("Unfinished cross-device draft"))
                .andExpect(jsonPath("$.data.workflowStage").value("IN_PROGRESS"));
    }

    @Test
    void stateIsNotAccessibleToAnotherUser() throws Exception {
        String aliceToken = registerAndGetToken("alice2@statesync.dev", "laptop-chrome-01");
        String bobToken = registerAndGetToken("bob@statesync.dev", "laptop-chrome-01");

        String workspaceId = createWorkspace(aliceToken, "Private Workspace");
        saveState(aliceToken, workspaceId, "Private draft");

        mockMvc.perform(get("/api/v1/workspaces/" + workspaceId + "/state")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + bobToken))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.success").value(false));
    }

    @Test
    void savingAndRetrievingStateRefreshLastActiveAt() throws Exception {
        String token = registerAndGetToken("carol@statesync.dev", "laptop-chrome-01");
        String workspaceId = createWorkspace(token, "Resume Ordering Workspace");

        Instant before = lastActiveAt(token, workspaceId);

        Thread.sleep(50);

        saveState(token, workspaceId, "Refreshed activity");

        Instant after = lastActiveAt(token, workspaceId);
        assertThat(after).isAfter(before);
    }

    private Instant lastActiveAt(String token, String workspaceId) throws Exception {
        MvcResult result = mockMvc.perform(get("/api/v1/workspaces/" + workspaceId)
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + token))
                .andExpect(status().isOk())
                .andReturn();
        JsonNode json = objectMapper.readTree(result.getResponse().getContentAsString());
        return Instant.parse(json.path("data").path("lastActiveAt").asText());
    }

    private void saveState(String token, String workspaceId, String content) throws Exception {
        mockMvc.perform(put("/api/v1/workspaces/" + workspaceId + "/state")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "selectedTab": "notes",
                                  "scrollY": 0,
                                  "content": "%s",
                                  "workflowStage": "DRAFT"
                                }
                                """.formatted(content)))
                .andExpect(status().isOk());
    }

    private String registerAndGetToken(String email, String deviceIdentifier) throws Exception {
        MvcResult result = mockMvc.perform(post("/api/v1/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "email": "%s",
                                  "password": "StrongPassword123!",
                                  "fullName": "Test User",
                                  "deviceIdentifier": "%s",
                                  "deviceName": "Test Device"
                                }
                                """.formatted(email, deviceIdentifier)))
                .andExpect(status().isCreated())
                .andReturn();
        return objectMapper.readTree(result.getResponse().getContentAsString())
                .path("data").path("accessToken").asText();
    }

    private String loginAndGetToken(String email, String deviceIdentifier) throws Exception {
        MvcResult result = mockMvc.perform(post("/api/v1/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "email": "%s",
                                  "password": "StrongPassword123!",
                                  "deviceIdentifier": "%s",
                                  "deviceName": "Second Device"
                                }
                                """.formatted(email, deviceIdentifier)))
                .andExpect(status().isOk())
                .andReturn();
        return objectMapper.readTree(result.getResponse().getContentAsString())
                .path("data").path("accessToken").asText();
    }

    private String createWorkspace(String token, String name) throws Exception {
        MvcResult result = mockMvc.perform(post("/api/v1/workspaces")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "name": "%s",
                                  "workflowStage": "DRAFT"
                                }
                                """.formatted(name)))
                .andExpect(status().isCreated())
                .andReturn();
        return objectMapper.readTree(result.getResponse().getContentAsString())
                .path("data").path("id").asText();
    }
}
