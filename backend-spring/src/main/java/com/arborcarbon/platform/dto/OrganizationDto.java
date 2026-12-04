package com.arborcarbon.platform.dto;

import lombok.*;

import java.time.LocalDateTime;

@Getter @Setter @NoArgsConstructor @AllArgsConstructor @Builder
public class OrganizationDto {
    private Long id;
    private String name;
    private String city;
    private String contactEmail;
    private Boolean active;
    private LocalDateTime createdAt;
    private Long projects;
    private Long users;
    private Long trees;
}
