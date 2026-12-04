package com.arborcarbon.platform.repository;

import com.arborcarbon.platform.entity.AiPrediction;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface AiPredictionRepository extends JpaRepository<AiPrediction, Long> {
    List<AiPrediction> findByTreeIdOrderByIdDesc(Long treeId);
    void deleteByTreeId(Long treeId);
}
