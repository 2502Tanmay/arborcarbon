package com.arborcarbon.platform.repository;

import com.arborcarbon.platform.entity.TreeImage;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface TreeImageRepository extends JpaRepository<TreeImage, Long> {
    List<TreeImage> findByTreeIdOrderByIdAsc(Long treeId);
    void deleteByTreeId(Long treeId);
}
