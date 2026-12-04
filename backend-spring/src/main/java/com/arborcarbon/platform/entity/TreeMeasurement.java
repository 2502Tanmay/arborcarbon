package com.arborcarbon.platform.entity;

import jakarta.persistence.*;
import lombok.*;
import org.hibernate.annotations.CreationTimestamp;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;

@Entity
@Table(name = "tree_measurements", indexes = {
    @Index(name = "idx_meas_tree_date", columnList = "tree_id, measured_on")
})
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class TreeMeasurement {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "tree_id", nullable = false)
    private Tree tree;

    @Column(name = "height_m", precision = 5, scale = 2, nullable = false)
    private BigDecimal heightM;

    @Column(name = "girth_cm", precision = 7, scale = 2)
    private BigDecimal girthCm;

    @Column(name = "dbh_cm", precision = 6, scale = 2, nullable = false)
    private BigDecimal dbhCm;

    @Column(name = "canopy_width_m", precision = 5, scale = 2)
    private BigDecimal canopyWidthM;

    @Column(name = "age_years", precision = 5, scale = 1)
    private BigDecimal ageYears;

    @Enumerated(EnumType.STRING)
    @Column(name = "age_source", length = 20)
    private AgeSource ageSource;

    @Column(name = "multi_stem", nullable = false)
    @Builder.Default
    private Boolean multiStem = false;

    @Column(name = "measured_on", nullable = false)
    private LocalDate measuredOn;

    @Enumerated(EnumType.STRING)
    @Column(name = "data_source", length = 20, nullable = false)
    @Builder.Default
    private DataSource dataSource = DataSource.MANUAL;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "measured_by", nullable = false)
    private User measuredBy;

    @CreationTimestamp
    @Column(name = "created_at", nullable = false, updatable = false)
    private LocalDateTime createdAt;
}
