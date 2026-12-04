package com.arborcarbon.platform.service;

import com.arborcarbon.platform.dto.AuthDtos.*;
import com.arborcarbon.platform.dto.UserDto;
import com.arborcarbon.platform.entity.*;
import com.arborcarbon.platform.exception.ApiException;
import com.arborcarbon.platform.repository.*;
import com.arborcarbon.platform.security.JwtUtils;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

@Service
@RequiredArgsConstructor
public class AuthService {

    private final UserRepository userRepository;
    private final RoleRepository roleRepository;
    private final OrganizationRepository organizationRepository;
    private final PasswordEncoder passwordEncoder;
    private final JwtUtils jwtUtils;
    private final AuditService auditService;

    private final Map<String, long[]> failedAttempts = new ConcurrentHashMap<>();

    @Transactional
    public AuthResponse login(LoginRequest request) {
        String email = request.getEmail() != null ? request.getEmail().trim().toLowerCase() : "";
        String pw = request.getPassword() != null ? request.getPassword() : "";

        long[] fails = failedAttempts.getOrDefault(email, new long[]{0, 0});
        if (fails[0] >= 5 && (System.currentTimeMillis() - fails[1]) < 300000) {
            throw new ApiException(HttpStatus.TOO_MANY_REQUESTS, "TOO_MANY_ATTEMPTS", "Too many failed logins. Try again in a few minutes.");
        }

        User user = userRepository.findByEmailIgnoreCase(email)
                .orElse(null);

        if (user == null || !Boolean.TRUE.equals(user.getActive()) || !passwordEncoder.matches(pw, user.getPasswordHash())) {
            failedAttempts.put(email, new long[]{fails[0] + 1, System.currentTimeMillis()});
            throw new ApiException(HttpStatus.UNAUTHORIZED, "BAD_CREDENTIALS", "Invalid email or password");
        }

        failedAttempts.remove(email);
        auditService.log(user, "LOGIN", "user", user.getId(), null);

        String token = jwtUtils.generateToken(user.getId());
        return AuthResponse.builder()
                .token(token)
                .user(toUserDto(user))
                .build();
    }

    @Transactional
    public Map<String, Object> register(RegisterRequest request) {
        String email = request.getEmail() != null ? request.getEmail().trim().toLowerCase() : "";
        if (!email.matches("[^@\\s]+@[^@\\s]+\\.[^@\\s]+")) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "VALIDATION", "Invalid email address");
        }
        if (request.getPassword() == null || request.getPassword().length() < 8) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "VALIDATION", "Password must be at least 8 characters");
        }
        if (request.getOrganizationId() == null) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "VALIDATION", "Select a valid organization");
        }
        Organization org = organizationRepository.findById(request.getOrganizationId())
                .filter(Organization::getActive)
                .orElseThrow(() -> new ApiException(HttpStatus.BAD_REQUEST, "VALIDATION", "Select a valid organization"));

        if (userRepository.existsByEmailIgnoreCase(email)) {
            throw new ApiException(HttpStatus.CONFLICT, "EXISTS", "Email already registered");
        }

        Role viewerRole = roleRepository.findByName(RoleName.VIEWER)
                .orElseThrow(() -> new ApiException(HttpStatus.INTERNAL_SERVER_ERROR, "INTERNAL", "Role not found"));

        User user = User.builder()
                .organization(org)
                .role(viewerRole)
                .fullName(request.getFullName() != null ? request.getFullName().trim() : "")
                .email(email)
                .passwordHash(passwordEncoder.encode(request.getPassword()))
                .active(true)
                .build();

        userRepository.save(user);

        return Map.of(
                "id", user.getId(),
                "role", "VIEWER",
                "message", "Registered as Viewer. An administrator or manager can upgrade your role."
        );
    }

    @Transactional
    public void changePassword(User user, PasswordChangeRequest request) {
        if (!passwordEncoder.matches(request.getCurrentPassword(), user.getPasswordHash())) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "VALIDATION", "Current password is wrong");
        }
        if (request.getNewPassword() == null || request.getNewPassword().length() < 8) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "VALIDATION", "New password must be at least 8 characters");
        }
        user.setPasswordHash(passwordEncoder.encode(request.getNewPassword()));
        userRepository.save(user);
        auditService.log(user, "PASSWORD_CHANGE", "user", user.getId(), null);
    }

    public UserDto toUserDto(User u) {
        return UserDto.builder()
                .id(u.getId())
                .fullName(u.getFullName())
                .email(u.getEmail())
                .role(u.getRole().getName().name())
                .organizationId(u.getOrganization() != null ? u.getOrganization().getId() : null)
                .organizationName(u.getOrganization() != null ? u.getOrganization().getName() : null)
                .active(u.getActive())
                .createdAt(u.getCreatedAt())
                .build();
    }
}
