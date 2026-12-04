package com.arborcarbon.platform.dto;

import lombok.*;
import com.fasterxml.jackson.annotation.JsonAlias;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import java.util.Map;

public class TreeRequests {
    @Getter @Setter @NoArgsConstructor @AllArgsConstructor @Builder
    public static class TreeCreateRequest {
        @JsonAlias("project_id")

        private Long projectId;
        @JsonAlias("species_id")

        private Long speciesId;
        @JsonAlias("new_species")

        private NewSpeciesRequest newSpecies;
        @JsonAlias("species_source")

        private String speciesSource;
        private String city;
        private String area;
        @JsonAlias("location_text")

        private String locationText;
        private Boolean submit;

        private BigDecimal latitude;
        private BigDecimal longitude;
        @JsonAlias("gps_accuracy_m")

        private BigDecimal gpsAccuracyM;
        @JsonAlias("location_source")

        private String locationSource;

        private MeasurementRequest measurement;
        private HealthRequest health;
        @JsonAlias("ai_prediction")

        private AiPredictionRequest aiPrediction;
    }

    @Getter @Setter @NoArgsConstructor @AllArgsConstructor @Builder
    public static class NewSpeciesRequest {
        @JsonAlias("scientific_name")

        private String scientificName;
        @JsonAlias("common_name")

        private String commonName;
        private String family;
    }

    @Getter @Setter @NoArgsConstructor @AllArgsConstructor @Builder
    public static class MeasurementRequest {
        @JsonAlias("height_m")

        private BigDecimal heightM;
        @JsonAlias("girth_cm")

        private BigDecimal girthCm;
        @JsonAlias("dbh_cm")

        private BigDecimal dbhCm;
        @JsonAlias("canopy_width_m")

        private BigDecimal canopyWidthM;
        @JsonAlias("age_years")

        private BigDecimal ageYears;
        @JsonAlias("multi_stem")

        private Boolean multiStem;
        @JsonAlias("measured_on")

        private String measuredOn;
    }

    @Getter @Setter @NoArgsConstructor @AllArgsConstructor @Builder
    public static class HealthRequest {
        @JsonAlias("leaf_condition")

        private String leafCondition;
        @JsonAlias("branch_condition")

        private String branchCondition;
        @JsonAlias("trunk_condition")

        private String trunkCondition;
        @JsonAlias("pest_damage")

        private Boolean pestDamage;
        @JsonAlias("disease_symptoms")

        private Boolean diseaseSymptoms;
        @JsonAlias("overall_condition")

        private String overallCondition;
        private String notes;
    }

    @Getter @Setter @NoArgsConstructor @AllArgsConstructor @Builder
    public static class AiPredictionRequest {
        private String engine;
        @JsonAlias("model_version")

        private String modelVersion;
        @JsonAlias("top_label")

        private String topLabel;
        private BigDecimal confidence;
        private List<Map<String, Object>> alternatives;
        private Boolean accepted;
    }

    @Getter @Setter @NoArgsConstructor @AllArgsConstructor @Builder
    public static class ReviewRequest {
        private String decision; // APPROVE or REJECT
        private String comment;
    }

    @Getter @Setter @NoArgsConstructor @AllArgsConstructor @Builder
    public static class AssessmentRequest {
        private MeasurementRequest measurement;
        private HealthRequest health;
    }

    @Getter @Setter @NoArgsConstructor @AllArgsConstructor @Builder
    public static class ImageUploadRequest {
        @JsonAlias("image_type")

        private String imageType;
        @JsonAlias("data_base64")

        private String dataBase64;
    }
}
