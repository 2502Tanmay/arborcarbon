package com.arborcarbon.platform.service;

import com.arborcarbon.platform.dto.UserDto;
import com.arborcarbon.platform.dto.UserRequests.*;
import com.arborcarbon.platform.entity.*;
import com.arborcarbon.platform.exception.ApiException;
import com.arborcarbon.platform.repository.OrganizationRepository;
import com.arborcarbon.platform.repository.RoleRepository;
import com.arborcarbon.platform.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
public class UserService {

    private final UserRepository userRepository;
    private final RoleRepository roleRepository;
    private final OrganizationRepository organizationRepository;
    private final PasswordEncoder passwordEncoder;
    private final AuditService auditService;
    private final AuthService authService;

    @Transactional(readOnly = true)
    public List<UserDto> getUsers(User currentUser) {
        List<User> list;
        if ("ADMIN".equals(currentUser.getRole().getName().name())) {
            list = userRepository.findAllWithDetails();
        } else {
            list = userRepository.findByOrganizationIdWithDetails(currentUser.getOrganization().getId());
        }
        return list.stream().map(authService::toUserDto).collect(Collectors.toList());
    }

    @Transactional
    public Map<String, Object> createUser(User currentUser, UserCreateRequest req) {
        RoleName rName;
        try {
            rName = RoleName.valueOf(req.getRole());
        } catch (Exception e) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "VALIDATION", "Invalid role");
        }

        boolean isAdmin = "ADMIN".equals(currentUser.getRole().getName().name());
        Long orgId = req.getOrganizationId();

        if (!isAdmin) {
            if (rName == RoleName.ADMIN || rName == RoleName.ORG_MANAGER) {
                throw new ApiException(HttpStatus.FORBIDDEN, "FORBIDDEN", "Managers can only create surveyors and viewers");
            }
            orgId = currentUser.getOrganization().getId();
        } else if (rName != RoleName.ADMIN && orgId == null) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "VALIDATION", "Organization is required for this role");
        }

        Organization org = (rName == RoleName.ADMIN || orgId == null) ? null :
                organizationRepository.findById(orgId)
                        .orElseThrow(() -> new ApiException(HttpStatus.BAD_REQUEST, "VALIDATION", "Unknown organization"));

        String email = req.getEmail() != null ? req.getEmail().trim().toLowerCase() : "";
        if (!email.matches("[^@\\s]+@[^@\\s]+\\.[^@\\s]+")) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "VALIDATION", "Invalid email address");
        }
        if (req.getPassword() == null || req.getPassword().length() < 8) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "VALIDATION", "Password must be at least 8 characters");
        }
        if (userRepository.existsByEmailIgnoreCase(email)) {
            throw new ApiException(HttpStatus.CONFLICT, "EXISTS", "Email already registered");
        }

        Role role = roleRepository.findByName(rName)
                .orElseThrow(() -> new ApiException(HttpStatus.INTERNAL_SERVER_ERROR, "INTERNAL", "Role not found"));

        User user = User.builder()
                .organization(org)
                .role(role)
                .fullName(req.getFullName() != null ? req.getFullName().trim() : "")
                .email(email)
                .passwordHash(passwordEncoder.encode(req.getPassword()))
                .active(true)
                .build();

        userRepository.save(user);
        auditService.log(currentUser, "USER_CREATE", "user", user.getId(), rName.name());

        return Map.of("id", user.getId());
    }

    @Transactional
    public void updateUser(User currentUser, Long id, UserUpdateRequest req) {
        User target = userRepository.findById(id)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "NOT_FOUND", "User not found"));

        boolean isAdmin = "ADMIN".equals(currentUser.getRole().getName().name());
        if (!isAdmin && (target.getOrganization() == null || !target.getOrganization().getId().equals(currentUser.getOrganization().getId()))) {
            throw new ApiException(HttpStatus.NOT_FOUND, "NOT_FOUND", "User not found");
        }
        if (!isAdmin && (target.getRole().getName() == RoleName.ADMIN || target.getRole().getName() == RoleName.ORG_MANAGER)) {
            throw new ApiException(HttpStatus.FORBIDDEN, "FORBIDDEN", "Not allowed to modify this user");
        }

        RoleName rName = req.getRole() != null ? RoleName.valueOf(req.getRole()) : target.getRole().getName();
        if (id.equals(currentUser.getId()) && (rName != currentUser.getRole().getName() || Boolean.FALSE.equals(req.getActive()))) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "VALIDATION", "You cannot change your own role or deactivate yourself");
        }

        if (req.getFullName() != null) target.setFullName(req.getFullName().trim());
        if (req.getPassword() != null && !req.getPassword().isEmpty()) {
            if (req.getPassword().length() < 8) {
                throw new ApiException(HttpStatus.BAD_REQUEST, "VALIDATION", "Password must be at least 8 characters");
            }
            target.setPasswordHash(passwordEncoder.encode(req.getPassword()));
        }
        if (req.getActive() != null) target.setActive(req.getActive());

        Role role = roleRepository.findByName(rName).orElse(target.getRole());
        target.setRole(role);

        userRepository.save(target);
        auditService.log(currentUser, "USER_UPDATE", "user", id, rName.name());
    }

    @Transactional
    public void deleteUser(User currentUser, Long id) {
        User target = userRepository.findById(id)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "NOT_FOUND", "User not found"));

        if (id.equals(currentUser.getId())) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "VALIDATION", "You cannot delete yourself");
        }

        boolean isAdmin = "ADMIN".equals(currentUser.getRole().getName().name());
        if (!isAdmin && (target.getOrganization() == null || !target.getOrganization().getId().equals(currentUser.getOrganization().getId()))) {
            throw new ApiException(HttpStatus.NOT_FOUND, "NOT_FOUND", "User not found");
        }
        if (!isAdmin && (target.getRole().getName() == RoleName.ADMIN || target.getRole().getName() == RoleName.ORG_MANAGER)) {
            throw new ApiException(HttpStatus.FORBIDDEN, "FORBIDDEN", "Not allowed");
        }

        try {
            userRepository.delete(target);
            auditService.log(currentUser, "USER_DELETE", "user", id, null);
        } catch (Exception e) {
            throw new ApiException(HttpStatus.CONFLICT, "IN_USE", "User has recorded data. Deactivate the user instead.");
        }
    }
}
