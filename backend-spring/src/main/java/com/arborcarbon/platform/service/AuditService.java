package com.arborcarbon.platform.service;

import com.arborcarbon.platform.entity.AuditLog;
import com.arborcarbon.platform.entity.User;
import com.arborcarbon.platform.repository.AuditLogRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.scheduling.annotation.Async;
import org.springframework.stereotype.Service;

@Service
@RequiredArgsConstructor
public class AuditService {

    private final AuditLogRepository auditLogRepository;

    @Async
    public void log(User user, String action, String entityType, Long entityId, String detail) {
        try {
            AuditLog log = AuditLog.builder()
                    .user(user)
                    .action(action)
                    .entityType(entityType)
                    .entityId(entityId)
                    .detail(detail)
                    .build();
            auditLogRepository.save(log);
        } catch (Exception ignored) {}
    }
}
