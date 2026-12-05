package com.statesync.sync.dto;

import jakarta.validation.constraints.Pattern;

public record ResolveConflictRequest(
        @Pattern(
                regexp = "^(KEEP_SERVER|KEEP_LOCAL)$",
                message = "Resolution must be KEEP_SERVER or KEEP_LOCAL"
        )
        String resolution
) {
}