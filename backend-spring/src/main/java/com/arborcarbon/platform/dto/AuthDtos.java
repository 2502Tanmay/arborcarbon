package com.arborcarbon.platform.dto;

import lombok.*;

public class AuthDtos {
    @Getter @Setter @NoArgsConstructor @AllArgsConstructor @Builder
    public static class LoginRequest {
        private String email;
        private String password;
    }

    @Getter @Setter @NoArgsConstructor @AllArgsConstructor @Builder
    public static class RegisterRequest {
        private String fullName;
        private String email;
        private String password;
        private Long organizationId;
    }

    @Getter @Setter @NoArgsConstructor @AllArgsConstructor @Builder
    public static class AuthResponse {
        private String token;
        private UserDto user;
    }

    @Getter @Setter @NoArgsConstructor @AllArgsConstructor @Builder
    public static class PasswordChangeRequest {
        private String currentPassword;
        private String newPassword;
    }
}
