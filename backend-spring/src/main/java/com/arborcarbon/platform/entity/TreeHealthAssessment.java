package com.arborcarbon.platform.entity;

import jakarta.persistence.*;
import lombok.*;
import org.hibernate.annotations.CreationTimestamp;

import java.time.LocalDateTime;

@Entity
@Table(name = "tree_health_assessments", indexes = {
    @Index(name = "idx_ha_tree", columnList = "tree_id, assessed_at")
})
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class TreeHealthAssessment {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "tree_id", nullable = false)
    private Tree tree;

    @Enumerated(EnumType.STRING)
    @Column(name = "leaf_condition", length = 20, nullable = false)
    private LeafCondition leafCondition;

    @Enumerated(EnumType.STRING)
    @Column(name = "branch_condition", length = 20, nullable = false)
    private BranchCondition branchCondition;

    @Enumerated(EnumType.STRING)
    @Column(name = "trunk_condition", length = 20, nullable = false)
    private TrunkCondition trunkCondition;

    @Column(name = "pest_damage", nullable = false)
    @Builder.Default
    private Boolean pestDamage = false;

    @Column(name = "disease_symptoms", nullable = false)
    @Builder.Default
    private Boolean diseaseSymptoms = false;

    @Column(length = 1000)
    private String notes;

    @Enumerated(EnumType.STRING)
    @Column(name = "overall_condition", length = 20, nullable = false)
    private OverallCondition overallCondition;

    @Enumerated(EnumType.STRING)
    @Column(name = "data_source", length = 20, nullable = false)
    @Builder.Default
    private DataSource dataSource = DataSource.MANUAL;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "assessed_by", nullable = false)
    private User assessedBy;

    @CreationTimestamp
    @Column(name = "assessed_at", nullable = false, updatable = false)
    private LocalDateTime assessedAt;
}
