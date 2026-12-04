package com.arborcarbon.platform.repository;

import com.arborcarbon.platform.entity.CarbonAssessment;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface CarbonAssessmentRepository extends JpaRepository<CarbonAssessment, Long> {
    List<CarbonAssessment> findByTreeIdOrderByIdDesc(Long treeId);
    Optional<CarbonAssessment> findFirstByTreeIdOrderByIdDesc(Long treeId);
    void deleteByTreeId(Long treeId);
}
