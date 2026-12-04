package com.arborcarbon.platform.repository;

import com.arborcarbon.platform.entity.TreeMeasurement;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface TreeMeasurementRepository extends JpaRepository<TreeMeasurement, Long> {
    List<TreeMeasurement> findByTreeIdOrderByIdDesc(Long treeId);
    Optional<TreeMeasurement> findFirstByTreeIdOrderByIdDesc(Long treeId);
    void deleteByTreeId(Long treeId);
}
