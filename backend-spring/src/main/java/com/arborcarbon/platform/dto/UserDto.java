package com.arborcarbon.platform.dto;

import lombok.*;

import java.time.LocalDateTime;

@Getter @Setter @NoArgsConstructor @AllArgsConstructor @Builder
public class UserDto {
    private Long id;
    private String fullName;
    private String email;
    private String role;
    private Long organizationId;
    private String organizationName;
    private Boolean active;
    private LocalDateTime createdAt;
}
