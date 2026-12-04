package com.arborcarbon.platform.repository;

import com.arborcarbon.platform.entity.Role;
import com.arborcarbon.platform.entity.RoleName;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.Optional;

@Repository
public interface RoleRepository extends JpaRepository<Role, Short> {
    Optional<Role> findByName(RoleName name);
}
