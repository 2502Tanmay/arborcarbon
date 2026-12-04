package com.arborcarbon.platform.dto;

import lombok.*;

import java.math.BigDecimal;

@Getter @Setter @NoArgsConstructor @AllArgsConstructor @Builder
public class SpeciesDto {
    private Long id;
    private String scientificName;
    private String commonName;
    private String family;
    private BigDecimal woodDensityGcm3;
    private BigDecimal dbhGrowthCmPerYear;
    private Boolean isNative;
    private String referenceNote;
}
