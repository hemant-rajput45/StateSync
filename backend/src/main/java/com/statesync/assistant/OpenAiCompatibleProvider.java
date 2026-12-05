package com.statesync.assistant;

import com.fasterxml.jackson.databind.JsonNode;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClient;

import java.util.List;
import java.util.Map;

/** Uses the OpenAI-compatible Responses API supported by DeepSeek. */
@Component
public class OpenAiCompatibleProvider implements AiProvider {
    private final RestClient client;
    private final String apiKey;
    private final String model;

    public OpenAiCompatibleProvider(@Value("${statesync.ai.api-key:}") String apiKey,
                                    @Value("${statesync.ai.model:deepseek-flash}") String model,
                                    @Value("${statesync.ai.base-url:https://api.deepseek.com}") String baseUrl) {
        this.apiKey = apiKey;
        this.model = model;
        this.client = RestClient.builder().baseUrl(baseUrl).build();
    }

    @Override
    public String respond(String systemPrompt, String userPrompt) {
        try {
            JsonNode response = client.post().uri("/responses")
                    .contentType(MediaType.APPLICATION_JSON)
                    .header("Authorization", "Bearer " + apiKey)
                    .body(Map.of("model", model, "input", List.of(
                            Map.of("role", "system", "content", systemPrompt),
                            Map.of("role", "user", "content", userPrompt))))
                    .retrieve().body(JsonNode.class);
            if (response == null) throw new IllegalStateException("AI provider returned an empty response");
            StringBuilder output = new StringBuilder();
            for (JsonNode item : response.path("output")) {
                for (JsonNode part : item.path("content")) {
                    if ("output_text".equals(part.path("type").asText())) {
                        if (!output.isEmpty()) output.append('\n');
                        output.append(part.path("text").asText());
                    }
                }
            }
            if (output.isEmpty()) throw new IllegalStateException("AI provider returned no text");
            return output.toString().trim();
        } catch (RuntimeException exception) {
            throw new IllegalStateException("AI assistant is temporarily unavailable", exception);
        }
    }

    @Override
    public boolean isConfigured() { return apiKey != null && !apiKey.isBlank(); }
}
