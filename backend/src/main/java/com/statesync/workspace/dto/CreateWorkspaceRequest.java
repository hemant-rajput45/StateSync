package com.statesync.workspace.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

public record CreateWorkspaceRequest(
        @NotBlank(message = "Workspace name is required")
        @Size(min = 2, max = 150, message = "Workspace name must be between 2 and 150 characters")
        String name,

        @Size(max = 1000, message = "Description must not exceed 1000 characters")
        String description,

        @Pattern(
                regexp = "^(DRAFT|IN_PROGRESS|REVIEW|COMPLETED)?$",
                message = "Workflow stage must be DRAFT, IN_PROGRESS, REVIEW, or COMPLETED"
        )
        String workflowStage
) {
}
