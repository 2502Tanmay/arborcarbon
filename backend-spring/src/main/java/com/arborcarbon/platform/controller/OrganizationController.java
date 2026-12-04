package com.arborcarbon.platform.controller;

import com.arborcarbon.platform.dto.OrganizationDto;
import com.arborcarbon.platform.entity.User;
import com.arborcarbon.platform.repository.UserRepository;
import com.arborcarbon.platform.security.UserDetailsImpl;
import com.arborcarbon.platform.service.OrganizationService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/organizations")
@RequiredArgsConstructor
public class OrganizationController {

    private final OrganizationService organizationService;
    private final UserRepository userRepository;

    @GetMapping
    public ResponseEntity<List<OrganizationDto>> getOrganizations(@AuthenticationPrincipal UserDetailsImpl userDetails) {
        User u = userRepository.findById(userDetails.getId()).orElseThrow();
        return ResponseEntity.ok(organizationService.getOrganizations(u));
    }

    @PostMapping
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<Map<String, Object>> createOrganization(
            @AuthenticationPrincipal UserDetailsImpl userDetails,
            @RequestBody OrganizationDto dto) {
        User u = userRepository.findById(userDetails.getId()).orElseThrow();
        return new ResponseEntity<>(organizationService.createOrganization(u, dto), HttpStatus.CREATED);
    }

    @PutMapping("/{id}")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<Map<String, Object>> updateOrganization(
            @AuthenticationPrincipal UserDetailsImpl userDetails,
            @PathVariable Long id,
            @RequestBody OrganizationDto dto) {
        User u = userRepository.findById(userDetails.getId()).orElseThrow();
        organizationService.updateOrganization(u, id, dto);
        return ResponseEntity.ok(Map.of("ok", true));
    }

    @DeleteMapping("/{id}")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<Map<String, Object>> deleteOrganization(
            @AuthenticationPrincipal UserDetailsImpl userDetails,
            @PathVariable Long id) {
        User u = userRepository.findById(userDetails.getId()).orElseThrow();
        organizationService.deleteOrganization(u, id);
        return ResponseEntity.ok(Map.of("ok", true));
    }
}
