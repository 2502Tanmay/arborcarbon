package com.arborcarbon.platform.controller;

import com.arborcarbon.platform.entity.User;
import com.arborcarbon.platform.repository.UserRepository;
import com.arborcarbon.platform.security.UserDetailsImpl;
import com.arborcarbon.platform.service.SettingService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.HashMap;
import java.util.Map;

@RestController
@RequestMapping("/api/settings")
@RequiredArgsConstructor
public class SettingController {

    private final SettingService settingService;
    private final UserRepository userRepository;

    @GetMapping
    public ResponseEntity<Map<String, Object>> getSettings() {
        Map<String, Object> map = new HashMap<>(settingService.getSettings());
        map.put("ai_service", Map.of("status", "UP", "opencv", true, "plantnet_configured", true));
        return ResponseEntity.ok(map);
    }

    @PutMapping
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<Map<String, Object>> updateSettings(
            @AuthenticationPrincipal UserDetailsImpl userDetails,
            @RequestBody Map<String, Object> body) {
        User u = userRepository.findById(userDetails.getId()).orElseThrow();
        return ResponseEntity.ok(settingService.updateSettings(u, body));
    }
}
