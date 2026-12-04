package com.arborcarbon.platform.repository;

import com.arborcarbon.platform.entity.TreeHealthAssessment;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface TreeHealthAssessmentRepository extends JpaRepository<TreeHealthAssessment, Long> {
    List<TreeHealthAssessment> findByTreeIdOrderByIdDesc(Long treeId);
    Optional<TreeHealthAssessment> findFirstByTreeIdOrderByIdDesc(Long treeId);
    void deleteByTreeId(Long treeId);
}
