package com.statesync.config;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;
import org.springframework.mock.env.MockEnvironment;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;

class DotEnvEnvironmentPostProcessorTest {

    @TempDir
    Path tempDir;

    @Test
    void parsesKeyValuePairsAndIgnoresCommentsAndBlankLines() throws IOException {
        Path envFile = tempDir.resolve(".env");
        Files.writeString(envFile, """
                # a comment
                DB_HOST=localhost
                DB_USERNAME=statesync_user
                DB_PASSWORD=secret123

                JWT_SECRET=c2VjcmV0
                lineWithoutEquals
                """);

        Map<String, Object> result = DotEnvEnvironmentPostProcessor.parseDotEnv(envFile);

        assertThat(result)
                .containsEntry("DB_HOST", "localhost")
                .containsEntry("DB_USERNAME", "statesync_user")
                .containsEntry("DB_PASSWORD", "secret123")
                .containsEntry("JWT_SECRET", "c2VjcmV0")
                .doesNotContainKey("lineWithoutEquals");
    }

    @Test
    void returnsEmptyMapWhenFileIsMissing() {
        assertThat(DotEnvEnvironmentPostProcessor.parseDotEnv(tempDir.resolve("missing.env"))).isEmpty();
    }

    @Test
    void postProcessEnvironmentAddsDotEnvValuesWithLowestPrecedence() throws IOException {
        Path envFile = tempDir.resolve(".env");
        Files.writeString(envFile, "DB_USERNAME=env_user\nDB_PASSWORD=env_pass\nJWT_SECRET=env_secret\n");

        MockEnvironment environment = new MockEnvironment();
        environment.setProperty("statesync.env.file", envFile.toString());
        // Simulate a real OS env var that must win over the .env value.
        environment.setProperty("DB_PASSWORD", "os_pass");

        new DotEnvEnvironmentPostProcessor().postProcessEnvironment(environment, null);

        assertThat(environment.getProperty("DB_USERNAME")).isEqualTo("env_user");
        assertThat(environment.getProperty("JWT_SECRET")).isEqualTo("env_secret");
        // OS environment variable takes precedence over the .env value.
        assertThat(environment.getProperty("DB_PASSWORD")).isEqualTo("os_pass");
    }
}
