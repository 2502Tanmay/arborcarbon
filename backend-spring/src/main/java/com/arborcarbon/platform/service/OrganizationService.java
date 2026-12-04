package com.arborcarbon.platform.service;

import com.arborcarbon.platform.dto.OrganizationDto;
import com.arborcarbon.platform.entity.Organization;
import com.arborcarbon.platform.entity.User;
import com.arborcarbon.platform.exception.ApiException;
import com.arborcarbon.platform.repository.OrganizationRepository;
import com.arborcarbon.platform.repository.ProjectRepository;
import com.arborcarbon.platform.repository.TreeRepository;
import com.arborcarbon.platform.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
public class OrganizationService {

    private final OrganizationRepository organizationRepository;
    private final ProjectRepository projectRepository;
    private final UserRepository userRepository;
    private final TreeRepository treeRepository;
    private final AuditService auditService;

    @Transactional(readOnly = true)
    public List<OrganizationDto> getOrganizations(User currentUser) {
        List<Organization> orgs;
        if ("ADMIN".equals(currentUser.getRole().getName().name())) {
            orgs = organizationRepository.findAllByOrderByNameAsc();
        } else if (currentUser.getOrganization() != null) {
            orgs = List.of(currentUser.getOrganization());
        } else {
            orgs = List.of();
        }

        return orgs.stream().map(this::toDto).collect(Collectors.toList());
    }

    @Transactional(readOnly = true)
    public List<Map<String, Object>> getPublicOrganizations() {
        return organizationRepository.findByActiveTrueOrderByNameAsc().stream()
                .map(o -> Map.<String, Object>of("id", o.getId(), "name", o.getName()))
                .collect(Collectors.toList());
    }

    @Transactional
    public Map<String, Object> createOrganization(User currentUser, OrganizationDto dto) {
        if (dto.getName() == null || dto.getName().trim().isEmpty()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "VALIDATION", "Name is required");
        }
        if (organizationRepository.findByName(dto.getName().trim()).isPresent()) {
            throw new ApiException(HttpStatus.CONFLICT, "EXISTS", "Organization name already exists");
        }

        Organization org = Organization.builder()
                .name(dto.getName().trim())
                .city(dto.getCity())
                .contactEmail(dto.getContactEmail())
                .active(dto.getActive() == null || dto.getActive())
                .build();

        organizationRepository.save(org);
        auditService.log(currentUser, "ORG_CREATE", "organization", org.getId(), null);
        return Map.of("id", org.getId());
    }

    @Transactional
    public void updateOrganization(User currentUser, Long id, OrganizationDto dto) {
        Organization org = organizationRepository.findById(id)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "NOT_FOUND", "Organization not found"));

        if (dto.getName() != null && !dto.getName().trim().isEmpty()) {
            org.setName(dto.getName().trim());
        }
        org.setCity(dto.getCity());
        org.setContactEmail(dto.getContactEmail());
        if (dto.getActive() != null) {
            org.setActive(dto.getActive());
        }

        organizationRepository.save(org);
        auditService.log(currentUser, "ORG_UPDATE", "organization", org.getId(), null);
    }

    @Transactional
    public void deleteOrganization(User currentUser, Long id) {
        Organization org = organizationRepository.findById(id)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "NOT_FOUND", "Organization not found"));

        if (userRepository.countByOrganizationId(id) > 0 ||
            projectRepository.countByOrganizationId(id) > 0 ||
            treeRepository.countByOrganizationId(id) > 0) {
            throw new ApiException(HttpStatus.CONFLICT, "IN_USE", "Organization has users, projects or trees. Deactivate it instead.");
        }

        organizationRepository.delete(org);
        auditService.log(currentUser, "ORG_DELETE", "organization", id, null);
    }

    private OrganizationDto toDto(Organization o) {
        return OrganizationDto.builder()
                .id(o.getId())
                .name(o.getName())
                .city(o.getCity())
                .contactEmail(o.getContactEmail())
                .active(o.getActive())
                .createdAt(o.getCreatedAt())
                .projects(projectRepository.countByOrganizationId(o.getId()))
                .users(userRepository.countByOrganizationId(o.getId()))
                .trees(treeRepository.countByOrganizationId(o.getId()))
                .build();
    }
}
