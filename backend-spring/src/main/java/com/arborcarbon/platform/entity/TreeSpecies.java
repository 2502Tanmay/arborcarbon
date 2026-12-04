package com.arborcarbon.platform.entity;

import jakarta.persistence.*;
import lombok.*;

import java.math.BigDecimal;

@Entity
@Table(name = "tree_species")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class TreeSpecies {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "scientific_name", length = 200, nullable = false, unique = true)
    private String scientificName;

    @Column(name = "common_name", length = 150)
    private String commonName;

    @Column(length = 100)
    private String family;

    @Column(name = "wood_density_g_cm3", precision = 4, scale = 3, nullable = false)
    @Builder.Default
    private BigDecimal woodDensityGcm3 = new BigDecimal("0.600");

    @Column(name = "dbh_growth_cm_per_year", precision = 4, scale = 2, nullable = false)
    @Builder.Default
    private BigDecimal dbhGrowthCmPerYear = new BigDecimal("1.00");

    @Column(name = "is_native")
    private Boolean isNative;

    @Column(name = "reference_note", length = 255)
    private String referenceNote;
}
