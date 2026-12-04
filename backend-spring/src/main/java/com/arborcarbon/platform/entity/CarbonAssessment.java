package com.arborcarbon.platform.entity;

import jakarta.persistence.*;
import lombok.*;
import org.hibernate.annotations.CreationTimestamp;

import java.math.BigDecimal;
import java.time.LocalDateTime;

@Entity
@Table(name = "carbon_assessments", indexes = {
    @Index(name = "idx_ca_tree", columnList = "tree_id, calculated_at")
})
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class CarbonAssessment {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "tree_id", nullable = false)
    private Tree tree;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "measurement_id", nullable = false)
    private TreeMeasurement measurement;

    @Column(length = 80, nullable = false)
    private String method;

    @Column(name = "wood_density_used", precision = 4, scale = 3, nullable = false)
    private BigDecimal woodDensityUsed;

    @Column(name = "agb_kg", precision = 12, scale = 3, nullable = false)
    private BigDecimal agbKg;

    @Column(name = "bgb_kg", precision = 12, scale = 3, nullable = false)
    private BigDecimal bgbKg;

    @Column(name = "total_biomass_kg", precision = 12, scale = 3, nullable = false)
    private BigDecimal totalBiomassKg;

    @Column(name = "carbon_kg", precision = 12, scale = 3, nullable = false)
    private BigDecimal carbonKg;

    @Column(name = "co2e_kg", precision = 12, scale = 3, nullable = false)
    private BigDecimal co2eKg;

    @Column(name = "annual_co2e_kg", precision = 10, scale = 3, nullable = false)
    private BigDecimal annualCo2eKg;

    @Column(name = "parameters_json", columnDefinition = "TEXT", nullable = false)
    private String parametersJson;

    @Enumerated(EnumType.STRING)
    @Column(name = "data_quality", length = 20, nullable = false)
    private DataQuality dataQuality;

    @CreationTimestamp
    @Column(name = "calculated_at", nullable = false, updatable = false)
    private LocalDateTime calculatedAt;
}
