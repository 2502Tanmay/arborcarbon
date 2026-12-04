package com.arborcarbon.platform.repository;

import com.arborcarbon.platform.entity.SurveyorAssignment;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface SurveyorAssignmentRepository extends JpaRepository<SurveyorAssignment, Long> {
    List<SurveyorAssignment> findByProjectId(Long projectId);
    Optional<SurveyorAssignment> findByProjectIdAndSurveyorId(Long projectId, Long surveyorId);
    boolean existsByProjectIdAndSurveyorId(Long projectId, Long surveyorId);
    void deleteByProjectIdAndSurveyorId(Long projectId, Long surveyorId);
}
