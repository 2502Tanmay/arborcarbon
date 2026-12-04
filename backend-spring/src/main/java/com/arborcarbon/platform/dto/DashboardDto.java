package com.arborcarbon.platform.dto;

import lombok.*;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;

@Getter @Setter @NoArgsConstructor @AllArgsConstructor @Builder
public class DashboardDto {
    private String scopeNote;
    private KpiDto kpis;
    private List<CountItem> speciesDistribution;
    private List<CountItem> healthDistribution;
    private List<CarbonSpeciesItem> carbonBySpecies;
    private List<MonthCountItem> registeredOverTime;
    private List<CountItem> projectDistribution;
    private List<TrendItem> sequestrationTrend;
    private List<RecentTreeItem> recentRegistrations;
    private List<RecentAssessmentItem> recentAssessments;
    private List<ProjectOverviewItem> projects;
    private List<String> insights;
    private List<GeoPinItem> geo;

    @Getter @Setter @NoArgsConstructor @AllArgsConstructor @Builder
    public static class KpiDto {
        private long totalTrees;
        private long totalSpecies;
        private long healthy;
        private long unhealthy;
        private BigDecimal biomassKg;
        private BigDecimal carbonKg;
        private BigDecimal co2eKg;
        private BigDecimal annualCo2eKg;
    }

    @Getter @Setter @NoArgsConstructor @AllArgsConstructor @Builder
    public static class CountItem {
        private String name;
        private long count;
    }

    @Getter @Setter @NoArgsConstructor @AllArgsConstructor @Builder
    public static class CarbonSpeciesItem {
        private String name;
        private long count;
        private BigDecimal biomassKg;
        private BigDecimal carbonKg;
        private BigDecimal co2eKg;
        private BigDecimal annualCo2eKg;
    }

    @Getter @Setter @NoArgsConstructor @AllArgsConstructor @Builder
    public static class MonthCountItem {
        private String month;
        private long count;
    }

    @Getter @Setter @NoArgsConstructor @AllArgsConstructor @Builder
    public static class TrendItem {
        private String month;
        private BigDecimal annualCo2eKg;
        private long cumulativeTrees;
    }

    @Getter @Setter @NoArgsConstructor @AllArgsConstructor @Builder
    public static class RecentTreeItem {
        private Long id;
        private String treeCode;
        private String commonName;
        private String scientificName;
        private String projectName;
        private String status;
        private String overallCondition;
        private LocalDateTime createdAt;
    }

    @Getter @Setter @NoArgsConstructor @AllArgsConstructor @Builder
    public static class RecentAssessmentItem {
        private Long treeId;
        private String treeCode;
        private String commonName;
        private String overallCondition;
        private String dataSource;
        private LocalDateTime assessedAt;
    }

    @Getter @Setter @NoArgsConstructor @AllArgsConstructor @Builder
    public static class ProjectOverviewItem {
        private Long id;
        private String name;
        private String status;
        private Integer targetTreeCount;
        private long trees;
        private BigDecimal carbonKg;
        private Double progressPct;
    }

    @Getter @Setter @NoArgsConstructor @AllArgsConstructor @Builder
    public static class GeoPinItem {
        private Long id;
        private String treeCode;
        private BigDecimal lat;
        private BigDecimal lng;
        private String health;
    }
}
