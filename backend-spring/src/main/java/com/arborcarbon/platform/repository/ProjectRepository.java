package com.arborcarbon.platform.repository;

import com.arborcarbon.platform.entity.Project;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface ProjectRepository extends JpaRepository<Project, Long> {
    List<Project> findByOrganizationIdOrderByNameAsc(Long organizationId);
    List<Project> findAllByOrderByNameAsc();

    @Query("SELECT p FROM Project p WHERE p.organization.id = :orgId AND p.id IN " +
           "(SELECT sa.project.id FROM SurveyorAssignment sa WHERE sa.surveyor.id = :surveyorId) " +
           "ORDER BY p.name ASC")
    List<Project> findAssignedProjectsForSurveyor(@Param("orgId") Long orgId, @Param("surveyorId") Long surveyorId);

    long countByOrganizationId(Long organizationId);
}
