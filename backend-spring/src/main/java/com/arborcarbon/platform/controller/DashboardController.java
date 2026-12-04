package com.arborcarbon.platform.controller;

import com.arborcarbon.platform.dto.DashboardDto;
import com.arborcarbon.platform.entity.User;
import com.arborcarbon.platform.repository.UserRepository;
import com.arborcarbon.platform.security.UserDetailsImpl;
import com.arborcarbon.platform.service.DashboardService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/dashboard")
@RequiredArgsConstructor
public class DashboardController {

    private final DashboardService dashboardService;
    private final UserRepository userRepository;

    @GetMapping
    public ResponseEntity<DashboardDto> getDashboard(
            @AuthenticationPrincipal UserDetailsImpl userDetails,
            @RequestParam(name = "project_id", required = false) Long projectId) {
        User u = userRepository.findById(userDetails.getId()).orElseThrow();
        return ResponseEntity.ok(dashboardService.getDashboard(u, projectId));
    }
}
