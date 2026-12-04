package com.arborcarbon.platform.repository;

import com.arborcarbon.platform.entity.TreeSpecies;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface TreeSpeciesRepository extends JpaRepository<TreeSpecies, Long> {
    Optional<TreeSpecies> findByScientificNameIgnoreCase(String scientificName);
    List<TreeSpecies> findAllByOrderByCommonNameAscScientificNameAsc();
}
