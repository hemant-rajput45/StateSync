-- Keep workspace summary fields consistent with the latest persisted state.
UPDATE workspaces AS workspace
SET workflow_stage = COALESCE(NULLIF(state.state_payload ->> 'workflowStage', ''), 'DRAFT'),
    current_version = state.version
FROM (
    SELECT DISTINCT ON (workspace_id, user_id)
           workspace_id, user_id, state_payload, version
    FROM workspace_states
    ORDER BY workspace_id, user_id, captured_at DESC, id DESC
) AS state
WHERE workspace.id = state.workspace_id
  AND workspace.user_id = state.user_id;
