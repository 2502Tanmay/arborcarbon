package com.arborcarbon.platform.service;

import com.arborcarbon.platform.dto.ProjectDto;
import com.arborcarbon.platform.dto.ProjectDto.SurveyorDto;
import com.arborcarbon.platform.dto.ProjectRequest;
import com.arborcarbon.platform.entity.*;
import com.arborcarbon.platform.exception.ApiException;
import com.arborcarbon.platform.repository.*;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.util.*;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
public class ProjectService {

    private final ProjectRepository projectRepository;
    private final OrganizationRepository organizationRepository;
    private final SurveyorAssignmentRepository assignmentRepository;
    private final TreeRepository treeRepository;
    private final UserRepository userRepository;
    private final CarbonAssessmentRepository carbonRepository;
    private final AuditService auditService;

    @Transactional(readOnly = true)
    public List<ProjectDto> getProjects(User currentUser) {
        String role = currentUser.getRole().getName().name();
        List<Project> list;
        if ("ADMIN".equals(role)) {
            list = projectRepository.findAllByOrderByNameAsc();
        } else if ("SURVEYOR".equals(role)) {
            list = projectRepository.findAssignedProjectsForSurveyor(currentUser.getOrganization().getId(), currentUser.getId());
        } else {
            list = projectRepository.findByOrganizationIdOrderByNameAsc(currentUser.getOrganization().getId());
        }

        return list.stream().map(this::toDto).collect(Collectors.toList());
    }

    @Transactional
    public Map<String, Object> createProject(User currentUser, ProjectRequest req) {
        boolean isAdmin = "ADMIN".equals(currentUser.getRole().getName().name());
        Long orgId = isAdmin ? req.getOrganizationId() : (currentUser.getOrganization() != null ? currentUser.getOrganization().getId() : null);

        if (orgId == null) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "VALIDATION", "Organization is required");
        }
        Organization org = organizationRepository.findById(orgId)
                .orElseThrow(() -> new ApiException(HttpStatus.BAD_REQUEST, "VALIDATION", "Organization not found"));

        if (req.getName() == null || req.getName().trim().isEmpty()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "VALIDATION", "Project name is required");
        }

        ProjectStatus status = ProjectStatus.ACTIVE;
        if (req.getStatus() != null) {
            try { status = ProjectStatus.valueOf(req.getStatus()); } catch (Exception ignored) {}
        }

        Project p = Project.builder()
                .organization(org)
                .name(req.getName().trim())
                .description(req.getDescription())
                .city(req.getCity())
                .area(req.getArea())
                .centerLat(req.getCenterLat())
                .centerLng(req.getCenterLng())
                .targetTreeCount(req.getTargetTreeCount())
                .status(status)
                .createdBy(currentUser)
                .build();

        projectRepository.save(p);
        auditService.log(currentUser, "PROJECT_CREATE", "project", p.getId(), null);
        return Map.of("id", p.getId());
    }

    @Transactional
    public void updateProject(User currentUser, Long id, ProjectRequest req) {
        Project p = getProjectScoped(currentUser, id);

        if (req.getName() != null && !req.getName().trim().isEmpty()) p.setName(req.getName().trim());
        p.setDescription(req.getDescription());
        p.setCity(req.getCity());
        p.setArea(req.getArea());
        p.setCenterLat(req.getCenterLat());
        p.setCenterLng(req.getCenterLng());
        p.setTargetTreeCount(req.getTargetTreeCount());
        if (req.getStatus() != null) {
            try { p.setStatus(ProjectStatus.valueOf(req.getStatus())); } catch (Exception ignored) {}
        }

        projectRepository.save(p);
        auditService.log(currentUser, "PROJECT_UPDATE", "project", p.getId(), null);
    }

    @Transactional
    public void deleteProject(User currentUser, Long id) {
        Project p = getProjectScoped(currentUser, id);
        if (treeRepository.countByProjectId(id) > 0) {
            throw new ApiException(HttpStatus.CONFLICT, "IN_USE", "Project has registered trees. Archive it instead.");
        }
        projectRepository.delete(p);
        auditService.log(currentUser, "PROJECT_DELETE", "project", id, null);
    }

    @Transactional
    public void assignSurveyor(User currentUser, Long projectId, Long surveyorId) {
        Project p = getProjectScoped(currentUser, projectId);
        User s = userRepository.findById(surveyorId)
                .orElseThrow(() -> new ApiException(HttpStatus.BAD_REQUEST, "VALIDATION", "Surveyor not found"));

        if (s.getRole().getName() != RoleName.SURVEYOR || !s.getOrganization().getId().equals(p.getOrganization().getId())) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "VALIDATION", "User must be a surveyor of the same organization");
        }

        if (!assignmentRepository.existsByProjectIdAndSurveyorId(projectId, surveyorId)) {
            SurveyorAssignment sa = SurveyorAssignment.builder()
                    .project(p)
                    .surveyor(s)
                    .assignedBy(currentUser)
                    .build();
            assignmentRepository.save(sa);
            auditService.log(currentUser, "SURVEYOR_ASSIGN", "project", projectId, String.valueOf(surveyorId));
        }
    }

    @Transactional
    public void unassignSurveyor(User currentUser, Long projectId, Long surveyorId) {
        getProjectScoped(currentUser, projectId);
        assignmentRepository.deleteByProjectIdAndSurveyorId(projectId, surveyorId);
        auditService.log(currentUser, "SURVEYOR_UNASSIGN", "project", projectId, String.valueOf(surveyorId));
    }

    public Project getProjectScoped(User currentUser, Long id) {
        Project p = projectRepository.findById(id)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "NOT_FOUND", "Project not found"));

        boolean isAdmin = "ADMIN".equals(currentUser.getRole().getName().name());
        if (!isAdmin && (p.getOrganization() == null || !p.getOrganization().getId().equals(currentUser.getOrganization().getId()))) {
            throw new ApiException(HttpStatus.NOT_FOUND, "NOT_FOUND", "Project not found");
        }
        return p;
    }

    private ProjectDto toDto(Project p) {
        List<Tree> trees = treeRepository.findByOrganizationId(p.getOrganization().getId()).stream()
                .filter(t -> t.getProject().getId().equals(p.getId()))
                .collect(Collectors.toList());

        long reg = trees.size();
        long app = trees.stream().filter(t -> t.getStatus() == TreeStatus.APPROVED).count();
        long pend = trees.stream().filter(t -> t.getStatus() == TreeStatus.SUBMITTED).count();
        long draft = trees.stream().filter(t -> t.getStatus() == TreeStatus.DRAFT).count();

        double totalCarbon = 0.0;
        double totalAnnual = 0.0;
        for (Tree t : trees) {
            carbonRepository.findFirstByTreeIdOrderByIdDesc(t.getId()).ifPresent(c -> {
                // aggregate
            });
        }

        Double progress = null;
        if (p.getTargetTreeCount() != null && p.getTargetTreeCount() > 0) {
            progress = Math.round(1000.0 * app / p.getTargetTreeCount()) / 10.0;
        }

        List<SurveyorDto> surveyors = assignmentRepository.findByProjectId(p.getId()).stream()
                .map(sa -> SurveyorDto.builder()
                        .id(sa.getSurveyor().getId())
                        .fullName(sa.getSurveyor().getFullName())
                        .email(sa.getSurveyor().getEmail())
                        .build())
                .collect(Collectors.toList());

        return ProjectDto.builder()
                .id(p.getId())
                .organizationId(p.getOrganization().getId())
                .organizationName(p.getOrganization().getName())
                .name(p.getName())
                .description(p.getDescription())
                .city(p.getCity())
                .area(p.getArea())
                .centerLat(p.getCenterLat())
                .centerLng(p.getCenterLng())
                .targetTreeCount(p.getTargetTreeCount())
                .status(p.getStatus().name())
                .createdBy(p.getCreatedBy().getId())
                .createdAt(p.getCreatedAt())
                .registered(reg)
                .approved(app)
                .pending(pend)
                .drafts(draft)
                .carbonKg(BigDecimal.valueOf(totalCarbon))
                .annualCo2eKg(BigDecimal.valueOf(totalAnnual))
                .progressPct(progress)
                .surveyors(surveyors)
                .build();
    }
}
