package com.arborcarbon.platform.repository;

import com.arborcarbon.platform.entity.TreeLocation;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.Optional;

@Repository
public interface TreeLocationRepository extends JpaRepository<TreeLocation, Long> {
    Optional<TreeLocation> findByTreeId(Long treeId);
    void deleteByTreeId(Long treeId);
}
