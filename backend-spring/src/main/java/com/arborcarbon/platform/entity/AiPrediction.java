package com.arborcarbon.platform.entity;

import jakarta.persistence.*;
import lombok.*;
import org.hibernate.annotations.CreationTimestamp;

import java.math.BigDecimal;
import java.time.LocalDateTime;

@Entity
@Table(name = "ai_predictions", indexes = {
    @Index(name = "idx_ai_tree", columnList = "tree_id, prediction_type")
})
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class AiPrediction {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "tree_id")
    private Tree tree;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "image_id")
    private TreeImage image;

    @Enumerated(EnumType.STRING)
    @Column(name = "prediction_type", length = 30, nullable = false)
    private PredictionType predictionType;

    @Column(length = 60, nullable = false)
    private String engine;

    @Column(name = "model_version", length = 60)
    private String modelVersion;

    @Column(name = "top_label", length = 200)
    private String topLabel;

    @Column(precision = 5, scale = 2)
    private BigDecimal confidence;

    @Column(name = "alternatives_json", columnDefinition = "TEXT")
    private String alternativesJson;

    @Column(name = "raw_response_json", columnDefinition = "TEXT")
    private String rawResponseJson;

    @Column(name = "accepted_by_user")
    private Boolean acceptedByUser;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "created_by", nullable = false)
    private User createdBy;

    @CreationTimestamp
    @Column(name = "created_at", nullable = false, updatable = false)
    private LocalDateTime createdAt;
}
