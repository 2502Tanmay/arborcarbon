package com.arborcarbon.platform.repository;

import com.arborcarbon.platform.entity.AuditLog;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface AuditLogRepository extends JpaRepository<AuditLog, Long> {
    @Query("SELECT a FROM AuditLog a LEFT JOIN FETCH a.user ORDER BY a.id DESC")
    List<AuditLog> findTop200ByOrderByIdDesc();
}
