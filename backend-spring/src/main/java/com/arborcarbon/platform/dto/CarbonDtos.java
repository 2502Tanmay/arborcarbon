package com.arborcarbon.platform.dto;

import lombok.*;

import java.math.BigDecimal;
import java.util.List;
import java.util.Map;

public class CarbonDtos {
    @Getter @Setter @NoArgsConstructor @AllArgsConstructor @Builder
    public static class CarbonEstimateRequest {
        private Long speciesId;
        private BigDecimal dbhCm;
        private BigDecimal girthCm;
        private BigDecimal heightM;
        private BigDecimal woodDensity;
        private BigDecimal annualDbhIncrementCm;
        private BigDecimal rootShoot;
        private BigDecimal carbonFraction;
    }

    @Getter @Setter @NoArgsConstructor @AllArgsConstructor @Builder
    public static class CarbonEstimateResponse {
        private BigDecimal dbhCm;
        private CarbonResultDto carbon;
        private AgeEstimateDto age;
    }

    @Getter @Setter @NoArgsConstructor @AllArgsConstructor @Builder
    public static class CarbonResultDto {
        private BigDecimal agbKg;
        private BigDecimal bgbKg;
        private BigDecimal totalBiomassKg;
        private BigDecimal carbonKg;
        private BigDecimal co2eKg;
        private BigDecimal annualCo2eKg;
        private String method;
        private BigDecimal woodDensityUsed;
        private String dataQuality;
        private Map<String, Object> parameters;
    }

    @Getter @Setter @NoArgsConstructor @AllArgsConstructor @Builder
    public static class AgeEstimateDto {
        private BigDecimal ageYears;
        private List<BigDecimal> rangeYears;
        private String method;
        private Boolean usedDefaultGrowth;
        private String confidence;
        private Boolean isEstimate;
    }
}
