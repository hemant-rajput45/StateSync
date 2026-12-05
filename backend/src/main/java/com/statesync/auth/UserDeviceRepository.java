package com.statesync.auth;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface UserDeviceRepository extends JpaRepository<UserDevice, UUID> {

    Optional<UserDevice> findByUserIdAndDeviceIdentifier(UUID userId, String deviceIdentifier);

    List<UserDevice> findAllByUserIdOrderByLastActiveAtDesc(UUID userId);
}
