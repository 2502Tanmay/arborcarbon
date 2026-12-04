package com.arborcarbon.platform.dto;

import lombok.*;

import java.math.BigDecimal;
import java.util.List;
import java.util.Map;

@Getter @Setter @NoArgsConstructor @AllArgsConstructor @Builder
public class GeoJsonDto {
    private String type;
    private List<Feature> features;

    @Getter @Setter @NoArgsConstructor @AllArgsConstructor @Builder
    public static class Feature {
        private String type;
        private Geometry geometry;
        private Map<String, Object> properties;
    }

    @Getter @Setter @NoArgsConstructor @AllArgsConstructor @Builder
    public static class Geometry {
        private String type;
        private List<BigDecimal> coordinates; // [lng, lat]
    }
}
