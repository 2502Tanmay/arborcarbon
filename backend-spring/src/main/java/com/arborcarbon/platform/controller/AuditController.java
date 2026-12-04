package com.arborcarbon.platform.controller;

import com.arborcarbon.platform.entity.AuditLog;
import com.arborcarbon.platform.repository.AuditLogRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;

@RestController
@RequestMapping("/api/audit")
@RequiredArgsConstructor
public class AuditController {

    private final AuditLogRepository auditLogRepository;

    @GetMapping
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<List<Map<String, Object>>> getAuditLogs() {
        List<AuditLog> list = auditLogRepository.findTop200ByOrderByIdDesc();
        return ResponseEntity.ok(list.stream().map(a -> Map.<String, Object>of(
                "id", a.getId(),
                "action", a.getAction(),
                "entity_type", a.getEntityType() != null ? a.getEntityType() : "",
                "entity_id", a.getEntityId() != null ? a.getEntityId() : 0,
                "detail", a.getDetail() != null ? a.getDetail() : "",
                "created_at", a.getCreatedAt() != null ? a.getCreatedAt() : "",
                "email", a.getUser() != null ? a.getUser().getEmail() : ""
        )).collect(Collectors.toList()));
    }
}
