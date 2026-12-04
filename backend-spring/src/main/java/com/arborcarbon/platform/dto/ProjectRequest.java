package com.arborcarbon.platform.dto;

import lombok.*;

import java.math.BigDecimal;

@Getter @Setter @NoArgsConstructor @AllArgsConstructor @Builder
public class ProjectRequest {
    private Long organizationId;
    private String name;
    private String description;
    private String city;
    private String area;
    private BigDecimal centerLat;
    private BigDecimal centerLng;
    private Integer targetTreeCount;
    private String status;
}
