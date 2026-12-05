package com.statesync.auth;

import com.statesync.auth.dto.AuthResponse;
import com.statesync.auth.dto.ChangePasswordRequest;
import com.statesync.auth.dto.LoginRequest;
import com.statesync.auth.dto.RegisterRequest;
import com.statesync.auth.dto.UserProfileResponse;
import com.statesync.common.ResourceConflictException;
import com.statesync.common.ResourceNotFoundException;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.authentication.BadCredentialsException;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.Locale;
import java.util.UUID;

/**
 * Handles user registration, credential authentication, device registration, and profile lookup.
 */
@Service
public class AuthService {

    private final UserRepository userRepository;
    private final UserDeviceRepository userDeviceRepository;
    private final PasswordEncoder passwordEncoder;
    private final JwtService jwtService;
    private final AuthenticationManager authenticationManager;

    public AuthService(
            UserRepository userRepository,
            UserDeviceRepository userDeviceRepository,
            PasswordEncoder passwordEncoder,
            JwtService jwtService,
            AuthenticationManager authenticationManager) {
        this.userRepository = userRepository;
        this.userDeviceRepository = userDeviceRepository;
        this.passwordEncoder = passwordEncoder;
        this.jwtService = jwtService;
        this.authenticationManager = authenticationManager;
    }

    @Transactional
    public AuthResponse register(RegisterRequest request, String userAgent) {
        String normalizedEmail = normalizeEmail(request.email());
        if (userRepository.existsByEmailIgnoreCase(normalizedEmail)) {
            throw new ResourceConflictException("An account with this email already exists");
        }

        User user = new User(
                normalizedEmail,
                passwordEncoder.encode(request.password()),
                request.fullName().trim()
        );
        User savedUser = userRepository.save(user);
        UUID deviceId = upsertDevice(savedUser, request.deviceIdentifier(), request.deviceName(), userAgent);

        return buildAuthResponse(savedUser, deviceId);
    }

    @Transactional
    public AuthResponse login(LoginRequest request, String userAgent) {
        String normalizedEmail = normalizeEmail(request.email());
        authenticationManager.authenticate(
                new UsernamePasswordAuthenticationToken(normalizedEmail, request.password())
        );

        User user = userRepository.findByEmailIgnoreCase(normalizedEmail)
                .orElseThrow(() -> new ResourceNotFoundException("User account not found"));

        UUID deviceId = upsertDevice(user, request.deviceIdentifier(), request.deviceName(), userAgent);
        return buildAuthResponse(user, deviceId);
    }

    @Transactional(readOnly = true)
    public UserProfileResponse getProfile(UUID userId) {
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new ResourceNotFoundException("User account not found"));
        return toProfileResponse(user);
    }

    @Transactional
    public void changePassword(UUID userId, ChangePasswordRequest request) {
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new ResourceNotFoundException("User account not found"));
        if (!passwordEncoder.matches(request.currentPassword(), user.getPasswordHash())) {
            throw new BadCredentialsException("Current password is incorrect");
        }
        if (passwordEncoder.matches(request.newPassword(), user.getPasswordHash())) {
            throw new IllegalArgumentException("New password must differ from the current password");
        }
        user.changePasswordHash(passwordEncoder.encode(request.newPassword()));
    }

    private UUID upsertDevice(User user, String rawDeviceId, String rawDeviceName, String userAgent) {
        String deviceIdentifier = (rawDeviceId != null && !rawDeviceId.isBlank())
                ? rawDeviceId.trim()
                : "web-default";
        String deviceName = (rawDeviceName != null && !rawDeviceName.isBlank())
                ? rawDeviceName.trim()
                : "Web Browser";

        UserDevice device = userDeviceRepository
                .findByUserIdAndDeviceIdentifier(user.getId(), deviceIdentifier)
                .map(existing -> {
                    existing.touch(deviceName, userAgent);
                    return existing;
                })
                .orElseGet(() -> new UserDevice(user, deviceIdentifier, deviceName, "WEB", userAgent));

        return userDeviceRepository.save(device).getId();
    }

    private AuthResponse buildAuthResponse(User user, UUID deviceId) {
        String token = jwtService.generateAccessToken(user);
        return new AuthResponse(
                token,
                "Bearer",
                jwtService.getAccessExpirationSeconds(),
                toProfileResponse(user),
                deviceId
        );
    }

    private UserProfileResponse toProfileResponse(User user) {
        return new UserProfileResponse(
                user.getId(),
                user.getEmail(),
                user.getFullName(),
                user.getCreatedAt()
        );
    }

    private String normalizeEmail(String email) {
        return email.trim().toLowerCase(Locale.ROOT);
    }
}
