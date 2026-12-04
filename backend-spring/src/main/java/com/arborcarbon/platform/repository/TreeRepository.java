package com.arborcarbon.platform.repository;

import com.arborcarbon.platform.entity.Tree;
import com.arborcarbon.platform.entity.TreeStatus;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface TreeRepository extends JpaRepository<Tree, Long>, JpaSpecificationExecutor<Tree> {
    Optional<Tree> findByTreeCode(String treeCode);
    long countByOrganizationId(Long organizationId);
    long countByProjectId(Long projectId);
    
    @Query("SELECT t FROM Tree t LEFT JOIN FETCH t.species LEFT JOIN FETCH t.project LEFT JOIN FETCH t.organization WHERE t.id = :id")
    Optional<Tree> findByIdWithDetails(@Param("id") Long id);

    @Query("SELECT t FROM Tree t WHERE t.organization.id = :orgId")
    List<Tree> findByOrganizationId(@Param("orgId") Long orgId);

    @Query("SELECT t FROM Tree t WHERE t.status = :status")
    List<Tree> findByStatus(@Param("status") TreeStatus status);
}
