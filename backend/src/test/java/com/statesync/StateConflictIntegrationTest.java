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
class StateConflictIntegrationTest {

    private static EmbeddedPostgres embeddedPostgres;

    private static final String TEST_JWT_SECRET = Base64.getEncoder().encodeToString(
            "statesync-conflict-test-signing-key-32bytes!".getBytes()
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
    void cleanWriteWhenBaseVersionMatchesIncrementsVersion() throws Exception {
        String token = registerAndGetToken("alice@statesync.dev");
        String workspaceId = createWorkspace(token, "Clean Workspace");

        saveState(token, workspaceId, stateJson("notes", 120, "First draft", "IN_PROGRESS", null))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.version").value(1));

        saveState(token, workspaceId, stateJson("overview", 0, "Second draft", "REVIEW", 1))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.version").value(2));

        mockMvc.perform(get("/api/v1/workspaces/" + workspaceId + "/state")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.version").value(2))
                .andExpect(jsonPath("$.data.content").value("Second draft"));
    }

    @Test
    void staleBaseVersionReturnsConflictAndPersistsOpenConflict() throws Exception {
        String token = registerAndGetToken("bob@statesync.dev");
        String workspaceId = createWorkspace(token, "Conflict Workspace");

        saveState(token, workspaceId, stateJson("notes", 10, "Server version one", "DRAFT", null))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.version").value(1));

        saveState(token, workspaceId, stateJson("notes", 20, "Server version two", "DRAFT", 1))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.version").value(2));

        MvcResult conflictResult = saveState(token, workspaceId,
                        stateJson("notes", 30, "Local competing edit", "IN_PROGRESS", 1))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.success").value(false))
                .andExpect(jsonPath("$.data.baseVersion").value(1))
                .andExpect(jsonPath("$.data.serverVersion").value(2))
                .andExpect(jsonPath("$.data.status").value("OPEN"))
                .andExpect(jsonPath("$.data.clientPayload.content").value("Local competing edit"))
                .andExpect(jsonPath("$.data.serverPayload.content").value("Server version two"))
                .andReturn();

        JsonNode json = objectMapper.readTree(conflictResult.getResponse().getContentAsString());
        String conflictId = json.path("data").path("id").asText();
        assertThat(conflictId).isNotBlank();

        mockMvc.perform(get("/api/v1/sync/conflicts")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data[0].id").value(conflictId))
                .andExpect(jsonPath("$.data[0].status").value("OPEN"));
    }

    @Test
    void keepServerResolutionDiscardsClientChanges() throws Exception {
        String token = registerAndGetToken("carol@statesync.dev");
        String workspaceId = createWorkspace(token, "Keep Server Workspace");

        saveState(token, workspaceId, stateJson("notes", 0, "Server content", "DRAFT", null))
                .andExpect(status().isOk());
        saveState(token, workspaceId, stateJson("notes", 0, "Server content updated", "REVIEW", 1))
                .andExpect(status().isOk());

        String conflictId = triggerConflict(token, workspaceId, "Local discarded content");

        mockMvc.perform(post("/api/v1/sync/conflicts/" + conflictId + "/resolve")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"resolution\":\"KEEP_SERVER\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.status").value("RESOLVED"))
                .andExpect(jsonPath("$.data.resolutionStrategy").value("KEEP_SERVER"))
                .andExpect(jsonPath("$.data.resolvedVersion").value(2));

        mockMvc.perform(get("/api/v1/workspaces/" + workspaceId + "/state")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.version").value(2))
                .andExpect(jsonPath("$.data.content").value("Server content updated"));

        mockMvc.perform(get("/api/v1/workspaces/" + workspaceId)
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.workflowStage").value("REVIEW"))
                .andExpect(jsonPath("$.data.currentVersion").value(2));
    }

    @Test
    void keepLocalResolutionAppliesClientPayloadAndBumpsVersion() throws Exception {
        String token = registerAndGetToken("dave@statesync.dev");
        String workspaceId = createWorkspace(token, "Keep Local Workspace");

        saveState(token, workspaceId, stateJson("notes", 0, "Server content", "DRAFT", null))
                .andExpect(status().isOk());
        saveState(token, workspaceId, stateJson("notes", 0, "Server content updated", "REVIEW", 1))
                .andExpect(status().isOk());

        String conflictId = triggerConflict(token, workspaceId, "Local winning content");

        mockMvc.perform(post("/api/v1/sync/conflicts/" + conflictId + "/resolve")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"resolution\":\"KEEP_LOCAL\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.status").value("RESOLVED"))
                .andExpect(jsonPath("$.data.resolutionStrategy").value("KEEP_LOCAL"))
                .andExpect(jsonPath("$.data.resolvedVersion").value(3));

        mockMvc.perform(get("/api/v1/workspaces/" + workspaceId + "/state")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.version").value(3))
                .andExpect(jsonPath("$.data.content").value("Local winning content"));

        mockMvc.perform(get("/api/v1/workspaces/" + workspaceId)
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.workflowStage").value("DRAFT"))
                .andExpect(jsonPath("$.data.currentVersion").value(3));
    }

    @Test
    void duplicateOpenConflictIsRefreshedRatherThanDuplicated() throws Exception {
        String token = registerAndGetToken("erin@statesync.dev");
        String workspaceId = createWorkspace(token, "Dedup Workspace");

        saveState(token, workspaceId, stateJson("notes", 0, "Server content", "DRAFT", null))
                .andExpect(status().isOk());
        saveState(token, workspaceId, stateJson("notes", 0, "Server content updated", "DRAFT", 1))
                .andExpect(status().isOk());

        String firstConflictId = triggerConflict(token, workspaceId, "First local attempt");
        String secondConflictId = triggerConflict(token, workspaceId, "Second local attempt");

        assertThat(secondConflictId).isEqualTo(firstConflictId);

        mockMvc.perform(get("/api/v1/sync/conflicts")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.length()").value(1))
                .andExpect(jsonPath("$.data[0].clientPayload.content").value("Second local attempt"));
    }

    @Test
    void invalidResolutionValueIsRejected() throws Exception {
        String token = registerAndGetToken("frank@statesync.dev");
        String workspaceId = createWorkspace(token, "Invalid Resolution Workspace");

        saveState(token, workspaceId, stateJson("notes", 0, "Server content", "DRAFT", null))
                .andExpect(status().isOk());
        saveState(token, workspaceId, stateJson("notes", 0, "Server content updated", "DRAFT", 1))
                .andExpect(status().isOk());

        String conflictId = triggerConflict(token, workspaceId, "Local content");

        mockMvc.perform(post("/api/v1/sync/conflicts/" + conflictId + "/resolve")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"resolution\":\"INVALID\"}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.success").value(false));
    }

    @Test
    void conflictCannotBeResolvedByAnotherUser() throws Exception {
        String aliceToken = registerAndGetToken("alice2@statesync.dev");
        String aliceWorkspace = createWorkspace(aliceToken, "Alice Workspace");

        saveState(aliceToken, aliceWorkspace, stateJson("notes", 0, "Server content", "DRAFT", null))
                .andExpect(status().isOk());
        saveState(aliceToken, aliceWorkspace, stateJson("notes", 0, "Server content updated", "DRAFT", 1))
                .andExpect(status().isOk());
        String conflictId = triggerConflict(aliceToken, aliceWorkspace, "Alice local content");

        String bobToken = registerAndGetToken("bob2@statesync.dev");

        mockMvc.perform(post("/api/v1/sync/conflicts/" + conflictId + "/resolve")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + bobToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"resolution\":\"KEEP_SERVER\"}"))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.success").value(false));
    }

    @Test
    void saveWithoutBaseVersionIsAcceptedAsLastWriteWins() throws Exception {
        String token = registerAndGetToken("grace@statesync.dev");
        String workspaceId = createWorkspace(token, "LWW Workspace");

        saveState(token, workspaceId, stateJson("notes", 0, "First", "DRAFT", null))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.version").value(1));

        saveState(token, workspaceId, stateJson("notes", 0, "Blind overwrite", "DRAFT", null))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.version").value(2));
    }

    @Test
    void conflictEndpointsRequireAuthentication() throws Exception {
        mockMvc.perform(get("/api/v1/sync/conflicts"))
                .andExpect(status().isUnauthorized());

        mockMvc.perform(post("/api/v1/sync/conflicts/00000000-0000-0000-0000-000000000000/resolve")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"resolution\":\"KEEP_SERVER\"}"))
                .andExpect(status().isUnauthorized());
    }

    private String triggerConflict(String token, String workspaceId, String localContent) throws Exception {
        MvcResult result = saveState(token, workspaceId, stateJson("notes", 0, localContent, "DRAFT", 1))
                .andExpect(status().isConflict())
                .andReturn();
        JsonNode json = objectMapper.readTree(result.getResponse().getContentAsString());
        return json.path("data").path("id").asText();
    }

    private org.springframework.test.web.servlet.ResultActions saveState(
            String token, String workspaceId, String body) throws Exception {
        return mockMvc.perform(put("/api/v1/workspaces/" + workspaceId + "/state")
                .header(HttpHeaders.AUTHORIZATION, "Bearer " + token)
                .header("X-Device-Id", "laptop-chrome-01")
                .contentType(MediaType.APPLICATION_JSON)
                .content(body));
    }

    private String stateJson(String tab, int scrollY, String content, String stage, Object baseVersion) {
        StringBuilder builder = new StringBuilder();
        builder.append("{\"selectedTab\":\"").append(tab).append("\"");
        builder.append(",\"scrollY\":").append(scrollY);
        builder.append(",\"content\":\"").append(escape(content)).append("\"");
        builder.append(",\"workflowStage\":\"").append(stage).append("\"");
        if (baseVersion != null) {
            builder.append(",\"baseVersion\":").append(baseVersion);
        }
        builder.append("}");
        return builder.toString();
    }

    private String escape(String value) {
        return value.replace("\\", "\\\\").replace("\"", "\\\"");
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
                                  "workflowStage": "DRAFT"
                                }
                                """.formatted(name)))
                .andExpect(status().isCreated())
                .andReturn();
        JsonNode json = objectMapper.readTree(result.getResponse().getContentAsString());
        return json.path("data").path("id").asText();
    }
}
