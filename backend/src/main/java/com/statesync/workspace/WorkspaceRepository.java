package com.statesync.workspace;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface WorkspaceRepository extends JpaRepository<Workspace, UUID> {

    List<Workspace> findAllByUserIdOrderByLastActiveAtDesc(UUID userId);

    Optional<Workspace> findByIdAndUserId(UUID id, UUID userId);
}
