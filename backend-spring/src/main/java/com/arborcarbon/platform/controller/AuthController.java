package com.arborcarbon.platform.controller;

import com.arborcarbon.platform.dto.AuthDtos.*;
import com.arborcarbon.platform.dto.UserDto;
import com.arborcarbon.platform.entity.User;
import com.arborcarbon.platform.security.UserDetailsImpl;
import com.arborcarbon.platform.service.AuthService;
import com.arborcarbon.platform.service.OrganizationService;
import com.arborcarbon.platform.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api")
@RequiredArgsConstructor
public class AuthController {

    private final AuthService authService;
    private final OrganizationService organizationService;
    private final UserRepository userRepository;

    @PostMapping("/auth/login")
    public ResponseEntity<AuthResponse> login(@RequestBody LoginRequest request) {
        return ResponseEntity.ok(authService.login(request));
    }

    @PostMapping("/auth/register")
    public ResponseEntity<Map<String, Object>> register(@RequestBody RegisterRequest request) {
        return new ResponseEntity<>(authService.register(request), HttpStatus.CREATED);
    }

    @GetMapping("/public/organizations")
    public ResponseEntity<List<Map<String, Object>>> getPublicOrganizations() {
        return ResponseEntity.ok(organizationService.getPublicOrganizations());
    }

    @GetMapping("/auth/me")
    public ResponseEntity<UserDto> me(@AuthenticationPrincipal UserDetailsImpl userDetails) {
        User u = userRepository.findById(userDetails.getId()).orElseThrow();
        return ResponseEntity.ok(authService.toUserDto(u));
    }

    @PostMapping("/auth/password")
    public ResponseEntity<Map<String, Object>> changePassword(
            @AuthenticationPrincipal UserDetailsImpl userDetails,
            @RequestBody PasswordChangeRequest request) {
        User u = userRepository.findById(userDetails.getId()).orElseThrow();
        authService.changePassword(u, request);
        return ResponseEntity.ok(Map.of("ok", true));
    }
}
