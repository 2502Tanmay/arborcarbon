package com.arborcarbon.platform.dto;

import lombok.*;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;

@Getter @Setter @NoArgsConstructor @AllArgsConstructor @Builder
public class TreeDto {
    private Long id;
    private String treeCode;
    private Long organizationId;
    private Long projectId;
    private String projectName;
    private Long speciesId;
    private String scientificName;
    private String commonName;
    private String speciesSource;
    private String status;
    private String city;
    private String area;
    private String locationText;
    private Long registeredBy;
    private String registeredByName;
    private Long approvedBy;
    private LocalDateTime approvedAt;
    private String reviewComment;
    private LocalDateTime createdAt;
    private LocalDateTime updatedAt;

    // Location
    private BigDecimal latitude;
    private BigDecimal longitude;
    private BigDecimal gpsAccuracyM;
    private String locationSource;

    // Latest Measurement
    private BigDecimal heightM;
    private BigDecimal girthCm;
    private BigDecimal dbhCm;
    private BigDecimal canopyWidthM;
    private BigDecimal ageYears;
    private String ageSource;
    private LocalDate measuredOn;
    private String measSource;

    // Latest Health
    private String overallCondition;
    private String leafCondition;
    private String branchCondition;
    private String trunkCondition;
    private Boolean pestDamage;
    private Boolean diseaseSymptoms;
    private LocalDateTime assessedAt;
    private String healthSource;

    // Latest Carbon
    private BigDecimal agbKg;
    private BigDecimal bgbKg;
    private BigDecimal totalBiomassKg;
    private BigDecimal carbonKg;
    private BigDecimal co2eKg;
    private BigDecimal annualCo2eKg;
    private String dataQuality;

    // Permissions
    private Boolean canEdit;
    private Boolean canContribute;

    // First stored image, so list views can show a thumbnail without loading the tree
    private Long thumbnailImageId;

    // Full Histories for Detail View
    private List<MeasurementDto> measurements;
    private List<HealthDto> healthHistory;
    private List<CarbonAssessmentDto> carbonHistory;
    private List<ImageDto> images;
    private List<AiPredictionDto> aiPredictions;

    @Getter @Setter @NoArgsConstructor @AllArgsConstructor @Builder
    public static class MeasurementDto {
        private Long id;
        private BigDecimal heightM;
        private BigDecimal girthCm;
        private BigDecimal dbhCm;
        private BigDecimal canopyWidthM;
        private BigDecimal ageYears;
        private String ageSource;
        private Boolean multiStem;
        private LocalDate measuredOn;
        private String dataSource;
        private Long measuredBy;
        private String measuredByName;
    }

    @Getter @Setter @NoArgsConstructor @AllArgsConstructor @Builder
    public static class HealthDto {
        private Long id;
        private String leafCondition;
        private String branchCondition;
        private String trunkCondition;
        private Boolean pestDamage;
        private Boolean diseaseSymptoms;
        private String overallCondition;
        private String notes;
        private String dataSource;
        private Long assessedBy;
        private String assessedByName;
        private LocalDateTime assessedAt;
    }

    @Getter @Setter @NoArgsConstructor @AllArgsConstructor @Builder
    public static class CarbonAssessmentDto {
        private Long id;
        private String method;
        private BigDecimal woodDensityUsed;
        private BigDecimal agbKg;
        private BigDecimal bgbKg;
        private BigDecimal totalBiomassKg;
        private BigDecimal carbonKg;
        private BigDecimal co2eKg;
        private BigDecimal annualCo2eKg;
        private String dataQuality;
        private Map<String, Object> parameters;
        private LocalDateTime calculatedAt;
    }

    @Getter @Setter @NoArgsConstructor @AllArgsConstructor @Builder
    public static class ImageDto {
        private Long id;
        private String imageType;
        private String contentType;
        private Long sizeBytes;
        private String qualityStatus;
        private String qualityDetail;
        private LocalDateTime uploadedAt;
    }

    @Getter @Setter @NoArgsConstructor @AllArgsConstructor @Builder
    public static class AiPredictionDto {
        private Long id;
        private String engine;
        private String modelVersion;
        private String topLabel;
        private BigDecimal confidence;
        private List<Map<String, Object>> alternatives;
        private Boolean acceptedByUser;
        private LocalDateTime createdAt;
    }
}
