package com.arborcarbon.platform.security;

import io.jsonwebtoken.*;
import io.jsonwebtoken.io.Decoders;
import io.jsonwebtoken.security.Keys;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

import javax.crypto.SecretKey;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.util.Date;

@Component
public class JwtUtils {

    @Value("${app.jwt.secret}")
    private String jwtSecret;

    @Value("${app.jwt.expiration-ms:28800000}")
    private long jwtExpirationMs;

    private SecretKey key;

    private SecretKey getSigningKey() {
        if (key == null) {
            byte[] keyBytes;
            try {
                if (jwtSecret.length() >= 64) {
                    keyBytes = jwtSecret.getBytes(StandardCharsets.UTF_8);
                } else {
                    MessageDigest md = MessageDigest.getInstance("SHA-256");
                    keyBytes = md.digest(jwtSecret.getBytes(StandardCharsets.UTF_8));
                }
            } catch (NoSuchAlgorithmException e) {
                keyBytes = jwtSecret.getBytes(StandardCharsets.UTF_8);
            }
            key = Keys.hmacShaKeyFor(keyBytes);
        }
        return key;
    }

    public String generateToken(Long userId) {
        return Jwts.builder()
                .subject(String.valueOf(userId))
                .issuedAt(new Date())
                .expiration(new Date(System.currentTimeMillis() + jwtExpirationMs))
                .signWith(getSigningKey())
                .compact();
    }

    public Long getUserIdFromToken(String token) {
        Claims claims = Jwts.parser()
                .verifyWith(getSigningKey())
                .build()
                .parseSignedClaims(token)
                .getPayload();
        return Long.parseLong(claims.getSubject());
    }

    public boolean validateToken(String token) {
        try {
            Jwts.parser().verifyWith(getSigningKey()).build().parseSignedClaims(token);
            return true;
        } catch (JwtException | IllegalArgumentException e) {
            return false;
        }
    }
}
