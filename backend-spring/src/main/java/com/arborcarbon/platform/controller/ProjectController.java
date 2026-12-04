package com.arborcarbon.platform.controller;

import com.arborcarbon.platform.dto.ProjectDto;
import com.arborcarbon.platform.dto.ProjectRequest;
import com.arborcarbon.platform.entity.User;
import com.arborcarbon.platform.repository.UserRepository;
import com.arborcarbon.platform.security.UserDetailsImpl;
import com.arborcarbon.platform.service.ProjectService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/projects")
@RequiredArgsConstructor
public class ProjectController {

    private final ProjectService projectService;
    private final UserRepository userRepository;

    @GetMapping
    public ResponseEntity<List<ProjectDto>> getProjects(@AuthenticationPrincipal UserDetailsImpl userDetails) {
        User u = userRepository.findById(userDetails.getId()).orElseThrow();
        return ResponseEntity.ok(projectService.getProjects(u));
    }

    @PostMapping
    @PreAuthorize("hasAnyRole('ADMIN', 'ORG_MANAGER')")
    public ResponseEntity<Map<String, Object>> createProject(
            @AuthenticationPrincipal UserDetailsImpl userDetails,
            @RequestBody ProjectRequest req) {
        User u = userRepository.findById(userDetails.getId()).orElseThrow();
        return new ResponseEntity<>(projectService.createProject(u, req), HttpStatus.CREATED);
    }

    @PutMapping("/{id}")
    @PreAuthorize("hasAnyRole('ADMIN', 'ORG_MANAGER')")
    public ResponseEntity<Map<String, Object>> updateProject(
            @AuthenticationPrincipal UserDetailsImpl userDetails,
            @PathVariable Long id,
            @RequestBody ProjectRequest req) {
        User u = userRepository.findById(userDetails.getId()).orElseThrow();
        projectService.updateProject(u, id, req);
        return ResponseEntity.ok(Map.of("ok", true));
    }

    @DeleteMapping("/{id}")
    @PreAuthorize("hasAnyRole('ADMIN', 'ORG_MANAGER')")
    public ResponseEntity<Map<String, Object>> deleteProject(
            @AuthenticationPrincipal UserDetailsImpl userDetails,
            @PathVariable Long id) {
        User u = userRepository.findById(userDetails.getId()).orElseThrow();
        projectService.deleteProject(u, id);
        return ResponseEntity.ok(Map.of("ok", true));
    }

    @PostMapping("/{id}/surveyors")
    @PreAuthorize("hasAnyRole('ADMIN', 'ORG_MANAGER')")
    public ResponseEntity<Map<String, Object>> assignSurveyor(
            @AuthenticationPrincipal UserDetailsImpl userDetails,
            @PathVariable Long id,
            @RequestBody Map<String, Long> body) {
        User u = userRepository.findById(userDetails.getId()).orElseThrow();
        projectService.assignSurveyor(u, id, body.get("surveyor_id"));
        return ResponseEntity.ok(Map.of("ok", true));
    }

    @DeleteMapping("/{id}/surveyors/{surveyorId}")
    @PreAuthorize("hasAnyRole('ADMIN', 'ORG_MANAGER')")
    public ResponseEntity<Map<String, Object>> unassignSurveyor(
            @AuthenticationPrincipal UserDetailsImpl userDetails,
            @PathVariable Long id,
            @PathVariable Long surveyorId) {
        User u = userRepository.findById(userDetails.getId()).orElseThrow();
        projectService.unassignSurveyor(u, id, surveyorId);
        return ResponseEntity.ok(Map.of("ok", true));
    }
}
