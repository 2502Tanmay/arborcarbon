package com.arborcarbon.platform.dto;

import lombok.*;

public class UserRequests {
    @Getter @Setter @NoArgsConstructor @AllArgsConstructor @Builder
    public static class UserCreateRequest {
        private String fullName;
        private String email;
        private String password;
        private String role;
        private Long organizationId;
    }

    @Getter @Setter @NoArgsConstructor @AllArgsConstructor @Builder
    public static class UserUpdateRequest {
        private String fullName;
        private String password;
        private String role;
        private Long organizationId;
        private Boolean active;
    }
}
