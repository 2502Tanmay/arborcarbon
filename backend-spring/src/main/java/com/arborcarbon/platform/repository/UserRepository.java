package com.arborcarbon.platform.repository;

import com.arborcarbon.platform.entity.User;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface UserRepository extends JpaRepository<User, Long> {
    Optional<User> findByEmailIgnoreCase(String email);
    boolean existsByEmailIgnoreCase(String email);

    @Query("SELECT u FROM User u JOIN FETCH u.role LEFT JOIN FETCH u.organization ORDER BY u.fullName ASC")
    List<User> findAllWithDetails();

    @Query("SELECT u FROM User u JOIN FETCH u.role LEFT JOIN FETCH u.organization WHERE u.organization.id = :orgId ORDER BY u.fullName ASC")
    List<User> findByOrganizationIdWithDetails(@Param("orgId") Long orgId);

    long countByOrganizationId(Long organizationId);
}
