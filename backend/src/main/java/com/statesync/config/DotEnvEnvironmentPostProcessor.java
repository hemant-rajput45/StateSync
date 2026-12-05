package com.statesync.config;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.env.EnvironmentPostProcessor;
import org.springframework.core.env.ConfigurableEnvironment;
import org.springframework.core.env.MapPropertySource;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.util.LinkedHashMap;
import java.util.Map;

/**
 * Loads a {@code .env} file (KEY=VALUE lines) into the Spring {@link org.springframework.core.env.Environment}
 * so that local configuration such as {@code DB_USERNAME}, {@code DB_PASSWORD}, and {@code JWT_SECRET}
 * is picked up by {@code spring-boot:run}.
 *
 * <p>The file location defaults to {@code .env} in the process working directory and can be overridden
 * with the {@code statesync.env.file} property. Values are added with the lowest precedence so that
 * real environment variables and system properties always win.</p>
 */
public class DotEnvEnvironmentPostProcessor implements EnvironmentPostProcessor {

    static final String ENV_FILE_PROPERTY = "statesync.env.file";
    static final String PROPERTY_SOURCE_NAME = "dotenv";

    @Override
    public void postProcessEnvironment(ConfigurableEnvironment environment, SpringApplication application) {
        String configured = environment.getProperty(ENV_FILE_PROPERTY);
        Path path = (configured != null && !configured.isBlank())
                ? Paths.get(configured)
                : Paths.get(".env");

        Map<String, Object> properties = parseDotEnv(path);
        if (!properties.isEmpty()) {
            environment.getPropertySources().addLast(new MapPropertySource(PROPERTY_SOURCE_NAME, properties));
        }
    }

    /**
     * Parses a {@code .env} file into a property map. Ignores blank lines and {@code #} comments,
     * and tolerates lines without a {@code =} separator. Returns an empty map when the file is absent.
     */
    static Map<String, Object> parseDotEnv(Path path) {
        Map<String, Object> properties = new LinkedHashMap<>();
        if (path == null || !Files.isRegularFile(path)) {
            return properties;
        }
        try {
            for (String line : Files.readAllLines(path)) {
                String trimmed = line.trim();
                if (trimmed.isEmpty() || trimmed.startsWith("#")) {
                    continue;
                }
                int eq = trimmed.indexOf('=');
                if (eq <= 0) {
                    continue;
                }
                String key = trimmed.substring(0, eq).trim();
                String value = trimmed.substring(eq + 1).trim();
                if (!key.isEmpty()) {
                    properties.put(key, value);
                }
            }
        } catch (IOException ignored) {
            return new LinkedHashMap<>();
        }
        return properties;
    }
}
