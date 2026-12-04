package com.arborcarbon.platform.controller;

import com.arborcarbon.platform.dto.UserDto;
import com.arborcarbon.platform.dto.UserRequests.*;
import com.arborcarbon.platform.entity.User;
import com.arborcarbon.platform.repository.UserRepository;
import com.arborcarbon.platform.security.UserDetailsImpl;
import com.arborcarbon.platform.service.UserService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/users")
@RequiredArgsConstructor
public class UserController {

    private final UserService userService;
    private final UserRepository userRepository;

    @GetMapping
    @PreAuthorize("hasAnyRole('ADMIN', 'ORG_MANAGER')")
    public ResponseEntity<List<UserDto>> getUsers(@AuthenticationPrincipal UserDetailsImpl userDetails) {
        User u = userRepository.findById(userDetails.getId()).orElseThrow();
        return ResponseEntity.ok(userService.getUsers(u));
    }

    @PostMapping
    @PreAuthorize("hasAnyRole('ADMIN', 'ORG_MANAGER')")
    public ResponseEntity<Map<String, Object>> createUser(
            @AuthenticationPrincipal UserDetailsImpl userDetails,
            @RequestBody UserCreateRequest req) {
        User u = userRepository.findById(userDetails.getId()).orElseThrow();
        return new ResponseEntity<>(userService.createUser(u, req), HttpStatus.CREATED);
    }

    @PutMapping("/{id}")
    @PreAuthorize("hasAnyRole('ADMIN', 'ORG_MANAGER')")
    public ResponseEntity<Map<String, Object>> updateUser(
            @AuthenticationPrincipal UserDetailsImpl userDetails,
            @PathVariable Long id,
            @RequestBody UserUpdateRequest req) {
        User u = userRepository.findById(userDetails.getId()).orElseThrow();
        userService.updateUser(u, id, req);
        return ResponseEntity.ok(Map.of("ok", true));
    }

    @DeleteMapping("/{id}")
    @PreAuthorize("hasAnyRole('ADMIN', 'ORG_MANAGER')")
    public ResponseEntity<Map<String, Object>> deleteUser(
            @AuthenticationPrincipal UserDetailsImpl userDetails,
            @PathVariable Long id) {
        User u = userRepository.findById(userDetails.getId()).orElseThrow();
        userService.deleteUser(u, id);
        return ResponseEntity.ok(Map.of("ok", true));
    }
}
