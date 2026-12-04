package com.arborcarbon.platform.dto;

import lombok.*;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;

@Getter @Setter @NoArgsConstructor @AllArgsConstructor @Builder
public class ProjectDto {
    private Long id;
    private Long organizationId;
    private String organizationName;
    private String name;
    private String description;
    private String city;
    private String area;
    private BigDecimal centerLat;
    private BigDecimal centerLng;
    private Integer targetTreeCount;
    private String status;
    private Long createdBy;
    private LocalDateTime createdAt;
    
    // Stats
    private long registered;
    private long approved;
    private long pending;
    private long drafts;
    private BigDecimal carbonKg;
    private BigDecimal annualCo2eKg;
    private Double progressPct;
    private List<SurveyorDto> surveyors;

    @Getter @Setter @NoArgsConstructor @AllArgsConstructor @Builder
    public static class SurveyorDto {
        private Long id;
        private String fullName;
        private String email;
    }
}
