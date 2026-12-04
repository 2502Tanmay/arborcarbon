package com.arborcarbon.platform.repository;

import com.arborcarbon.platform.entity.Report;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface ReportRepository extends JpaRepository<Report, Long> {
    @Query("SELECT r FROM Report r JOIN FETCH r.generatedBy LEFT JOIN FETCH r.organization ORDER BY r.id DESC")
    List<Report> findAllWithUserDesc();

    @Query("SELECT r FROM Report r JOIN FETCH r.generatedBy LEFT JOIN FETCH r.organization WHERE r.organization.id = :orgId ORDER BY r.id DESC")
    List<Report> findByOrganizationIdWithUserDesc(@Param("orgId") Long orgId);
}
