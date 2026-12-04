package com.arborcarbon.platform.controller;

import com.arborcarbon.platform.dto.TreeDto;
import com.arborcarbon.platform.dto.TreeListResponse;
import com.arborcarbon.platform.dto.TreeRequests.*;
import com.arborcarbon.platform.entity.User;
import com.arborcarbon.platform.repository.UserRepository;
import com.arborcarbon.platform.security.UserDetailsImpl;
import com.arborcarbon.platform.service.TreeService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.Map;

@RestController
@RequestMapping("/api/trees")
@RequiredArgsConstructor
public class TreeController {

    private final TreeService treeService;
    private final UserRepository userRepository;

    @GetMapping
    public ResponseEntity<TreeListResponse> listTrees(
            @AuthenticationPrincipal UserDetailsImpl userDetails,
            @RequestParam(defaultValue = "1") int page,
            @RequestParam(defaultValue = "10") int size,
            @RequestParam(defaultValue = "created_at") String sort,
            @RequestParam(defaultValue = "desc") String dir,
            @RequestParam(required = false) String search,
            @RequestParam(name = "species_id", required = false) Long speciesId,
            @RequestParam(name = "project_id", required = false) Long projectId,
            @RequestParam(required = false) String health,
            @RequestParam(required = false) String status) {
        User u = userRepository.findById(userDetails.getId()).orElseThrow();
        return ResponseEntity.ok(treeService.listTrees(u, page, size, sort, dir, search, speciesId, projectId, health, status));
    }

    @PostMapping
    @PreAuthorize("hasAnyRole('ADMIN', 'ORG_MANAGER', 'SURVEYOR')")
    public ResponseEntity<Map<String, Object>> createTree(
            @AuthenticationPrincipal UserDetailsImpl userDetails,
            @RequestBody TreeCreateRequest req) {
        User u = userRepository.findById(userDetails.getId()).orElseThrow();
        return new ResponseEntity<>(treeService.createTree(u, req), HttpStatus.CREATED);
    }

    @GetMapping("/{id}")
    public ResponseEntity<TreeDto> getTree(
            @AuthenticationPrincipal UserDetailsImpl userDetails,
            @PathVariable Long id) {
        User u = userRepository.findById(userDetails.getId()).orElseThrow();
        return ResponseEntity.ok(treeService.getTree(u, id));
    }

    @PutMapping("/{id}")
    @PreAuthorize("hasAnyRole('ADMIN', 'ORG_MANAGER', 'SURVEYOR')")
    public ResponseEntity<Map<String, Object>> updateTree(
            @AuthenticationPrincipal UserDetailsImpl userDetails,
            @PathVariable Long id,
            @RequestBody TreeCreateRequest req) {
        User u = userRepository.findById(userDetails.getId()).orElseThrow();
        treeService.updateTree(u, id, req);
        return ResponseEntity.ok(Map.of("ok", true));
    }

    @DeleteMapping("/{id}")
    @PreAuthorize("hasAnyRole('ADMIN', 'ORG_MANAGER', 'SURVEYOR')")
    public ResponseEntity<Map<String, Object>> deleteTree(
            @AuthenticationPrincipal UserDetailsImpl userDetails,
            @PathVariable Long id) {
        User u = userRepository.findById(userDetails.getId()).orElseThrow();
        treeService.deleteTree(u, id);
        return ResponseEntity.ok(Map.of("ok", true));
    }

    @PostMapping("/{id}/submit")
    @PreAuthorize("hasAnyRole('ADMIN', 'ORG_MANAGER', 'SURVEYOR')")
    public ResponseEntity<Map<String, Object>> submitTree(
            @AuthenticationPrincipal UserDetailsImpl userDetails,
            @PathVariable Long id) {
        User u = userRepository.findById(userDetails.getId()).orElseThrow();
        return ResponseEntity.ok(treeService.submitTree(u, id));
    }

    @PostMapping("/{id}/review")
    @PreAuthorize("hasAnyRole('ADMIN', 'ORG_MANAGER')")
    public ResponseEntity<Map<String, Object>> reviewTree(
            @AuthenticationPrincipal UserDetailsImpl userDetails,
            @PathVariable Long id,
            @RequestBody ReviewRequest req) {
        User u = userRepository.findById(userDetails.getId()).orElseThrow();
        return ResponseEntity.ok(treeService.reviewTree(u, id, req));
    }

    @PostMapping("/{id}/assessments")
    @PreAuthorize("hasAnyRole('ADMIN', 'ORG_MANAGER', 'SURVEYOR')")
    public ResponseEntity<Map<String, Object>> addAssessment(
            @AuthenticationPrincipal UserDetailsImpl userDetails,
            @PathVariable Long id,
            @RequestBody AssessmentRequest req) {
        User u = userRepository.findById(userDetails.getId()).orElseThrow();
        return new ResponseEntity<>(treeService.addAssessment(u, id, req), HttpStatus.CREATED);
    }

    @PostMapping("/{id}/images")
    @PreAuthorize("hasAnyRole('ADMIN', 'ORG_MANAGER', 'SURVEYOR')")
    public ResponseEntity<Map<String, Object>> uploadImage(
            @AuthenticationPrincipal UserDetailsImpl userDetails,
            @PathVariable Long id,
            @RequestBody ImageUploadRequest req) {
        User u = userRepository.findById(userDetails.getId()).orElseThrow();
        return new ResponseEntity<>(treeService.uploadImage(u, id, req), HttpStatus.CREATED);
    }
}
