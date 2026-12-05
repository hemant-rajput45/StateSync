package com.statesync.auth.dto;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record LoginRequest(
        @NotBlank(message = "Email is required")
        @Email(message = "Email must be valid")
        String email,

        @NotBlank(message = "Password is required")
        String password,

        @Size(max = 128, message = "Device identifier must not exceed 128 characters")
        String deviceIdentifier,

        @Size(max = 120, message = "Device name must not exceed 120 characters")
        String deviceName
) {
}
