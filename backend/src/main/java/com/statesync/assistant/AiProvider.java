package com.statesync.assistant;

/** Provider boundary for read-only workspace assistance. */
public interface AiProvider {
    boolean isConfigured();
    String respond(String systemPrompt, String userPrompt);
}
