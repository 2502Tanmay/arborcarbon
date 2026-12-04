package com.arborcarbon.platform.controller;

import com.arborcarbon.platform.dto.SpeciesDto;
import com.arborcarbon.platform.entity.TreeSpecies;
import com.arborcarbon.platform.exception.ApiException;
import com.arborcarbon.platform.repository.TreeSpeciesRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;

@RestController
@RequestMapping("/api/species")
@RequiredArgsConstructor
public class SpeciesController {

    private final TreeSpeciesRepository speciesRepository;

    @GetMapping
    public ResponseEntity<List<SpeciesDto>> getSpecies() {
        return ResponseEntity.ok(speciesRepository.findAllByOrderByCommonNameAscScientificNameAsc().stream()
                .map(s -> SpeciesDto.builder()
                        .id(s.getId())
                        .scientificName(s.getScientificName())
                        .commonName(s.getCommonName())
                        .family(s.getFamily())
                        .woodDensityGcm3(s.getWoodDensityGcm3())
                        .dbhGrowthCmPerYear(s.getDbhGrowthCmPerYear())
                        .isNative(s.getIsNative())
                        .referenceNote(s.getReferenceNote())
                        .build())
                .collect(Collectors.toList()));
    }

    @PostMapping
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<Map<String, Object>> createSpecies(@RequestBody SpeciesDto dto) {
        if (dto.getScientificName() == null || dto.getScientificName().trim().isEmpty()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "VALIDATION", "Scientific name is required");
        }
        if (speciesRepository.findByScientificNameIgnoreCase(dto.getScientificName().trim()).isPresent()) {
            throw new ApiException(HttpStatus.CONFLICT, "EXISTS", "Species already exists");
        }

        TreeSpecies s = TreeSpecies.builder()
                .scientificName(dto.getScientificName().trim())
                .commonName(dto.getCommonName())
                .family(dto.getFamily())
                .woodDensityGcm3(dto.getWoodDensityGcm3() != null ? dto.getWoodDensityGcm3() : new java.math.BigDecimal("0.600"))
                .dbhGrowthCmPerYear(dto.getDbhGrowthCmPerYear() != null ? dto.getDbhGrowthCmPerYear() : new java.math.BigDecimal("1.00"))
                .isNative(dto.getIsNative())
                .referenceNote(dto.getReferenceNote())
                .build();

        speciesRepository.save(s);
        return new ResponseEntity<>(Map.of("id", s.getId()), HttpStatus.CREATED);
    }

    @PutMapping("/{id}")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<Map<String, Object>> updateSpecies(@PathVariable Long id, @RequestBody SpeciesDto dto) {
        TreeSpecies s = speciesRepository.findById(id)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "NOT_FOUND", "Species not found"));

        if (dto.getCommonName() != null) s.setCommonName(dto.getCommonName());
        if (dto.getFamily() != null) s.setFamily(dto.getFamily());
        if (dto.getWoodDensityGcm3() != null) s.setWoodDensityGcm3(dto.getWoodDensityGcm3());
        if (dto.getDbhGrowthCmPerYear() != null) s.setDbhGrowthCmPerYear(dto.getDbhGrowthCmPerYear());
        if (dto.getIsNative() != null) s.setIsNative(dto.getIsNative());
        if (dto.getReferenceNote() != null) s.setReferenceNote(dto.getReferenceNote());

        speciesRepository.save(s);
        return ResponseEntity.ok(Map.of("ok", true));
    }
}
