package com.arborcarbon.platform.repository;

import com.arborcarbon.platform.entity.Organization;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface OrganizationRepository extends JpaRepository<Organization, Long> {
    Optional<Organization> findByName(String name);
    List<Organization> findByActiveTrueOrderByNameAsc();
    List<Organization> findAllByOrderByNameAsc();
}
