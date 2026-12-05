package com.statesync.config;

import org.springframework.boot.context.properties.ConfigurationProperties;

/**
 * Externalized JWT configuration bound from {@code statesync.jwt}.
 */
@ConfigurationProperties(prefix = "statesync.jwt")
public record JwtProperties(
        String secret,
        long accessExpirationMs,
        long refreshExpirationMs
) {

    public JwtProperties {
        if (accessExpirationMs <= 0) {
            accessExpirationMs = 900_000L;
        }
        if (refreshExpirationMs <= 0) {
            refreshExpirationMs = 604_800_000L;
        }
    }
}
