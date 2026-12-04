package com.arborcarbon.platform.controller;

import com.arborcarbon.platform.dto.GeoJsonDto;
import com.arborcarbon.platform.entity.User;
import com.arborcarbon.platform.repository.UserRepository;
import com.arborcarbon.platform.security.UserDetailsImpl;
import com.arborcarbon.platform.service.DashboardService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/gis")
@RequiredArgsConstructor
public class GisController {

    private final DashboardService dashboardService;
    private final UserRepository userRepository;

    @GetMapping("/trees")
    public ResponseEntity<GeoJsonDto> getGis(
            @AuthenticationPrincipal UserDetailsImpl userDetails,
            @RequestParam(name = "species_id", required = false) Long speciesId,
            @RequestParam(name = "project_id", required = false) Long projectId,
            @RequestParam(required = false) String health) {
        User u = userRepository.findById(userDetails.getId()).orElseThrow();
        return ResponseEntity.ok(dashboardService.getGis(u, speciesId, projectId, health));
    }
}
