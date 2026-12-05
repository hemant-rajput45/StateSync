package com.statesync.state.dto;

import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

public record SaveStateRequest(
        @Size(max = 100, message = "Selected tab must not exceed 100 characters")
        String selectedTab,

        @Min(value = 0, message = "Scroll position cannot be negative")
        Integer scrollY,

        @Size(max = 20000, message = "Content must not exceed 20000 characters")
        String content,

        @Pattern(
                regexp = "^(DRAFT|IN_PROGRESS|REVIEW|COMPLETED)?$",
                message = "Workflow stage must be DRAFT, IN_PROGRESS, REVIEW, or COMPLETED"
        )
        String workflowStage,

        @Min(value = 1, message = "Base version must be a positive number")
        Long baseVersion
) {
}