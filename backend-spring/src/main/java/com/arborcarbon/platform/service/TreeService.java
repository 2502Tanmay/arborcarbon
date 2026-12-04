package com.arborcarbon.platform.service;

import com.arborcarbon.platform.dto.*;
import com.arborcarbon.platform.dto.CarbonDtos.CarbonResultDto;
import com.arborcarbon.platform.dto.TreeDto.*;
import com.arborcarbon.platform.dto.TreeRequests.*;
import com.arborcarbon.platform.entity.*;
import com.arborcarbon.platform.exception.ApiException;
import com.arborcarbon.platform.repository.*;
import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import lombok.RequiredArgsConstructor;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.data.domain.*;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.io.File;
import java.io.FileOutputStream;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.*;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
public class TreeService {

    private final TreeRepository treeRepository;
    private final TreeLocationRepository locationRepository;
    private final TreeMeasurementRepository measurementRepository;
    private final TreeHealthAssessmentRepository healthRepository;
    private final TreeImageRepository imageRepository;
    private final AiPredictionRepository aiPredictionRepository;
    private final CarbonAssessmentRepository carbonRepository;
    private final TreeSpeciesRepository speciesRepository;
    private final ProjectRepository projectRepository;
    private final SurveyorAssignmentRepository assignmentRepository;
    private final AllometryService allometryService;
    private final SettingService settingService;
    private final AuditService auditService;
    private final AiService aiService;

    @Value("${app.upload.dir:data/uploads}")
    private String uploadDir;

    private final ObjectMapper objectMapper = new ObjectMapper();

    // Plausibility bounds for an urban tree register. They reject entry errors (a height typed in
    // centimetres, a girth measured as a diameter) instead of letting them reach the Chave allometry,
    // where one bad value inflates the biomass of the whole project.
    private static final double MAX_TREE_HEIGHT_M = 60.0;
    private static final double MAX_DBH_CM = 400.0;
    private static final double MAX_CANOPY_WIDTH_M = 60.0;

    @Transactional(readOnly = true)
    public TreeListResponse listTrees(User currentUser, int page, int size, String sort, String dir,
                                      String search, Long speciesId, Long projectId,
                                      String health, String status) {
        String role = currentUser.getRole().getName().name();
        List<Tree> all = treeRepository.findAll();

        // 1. Scope filter
        List<Tree> filtered = all.stream().filter(t -> {
            if ("ADMIN".equals(role)) return true;
            if ("ORG_MANAGER".equals(role)) {
                return t.getOrganization().getId().equals(currentUser.getOrganization().getId());
            }
            if ("SURVEYOR".equals(role)) {
                if (!t.getOrganization().getId().equals(currentUser.getOrganization().getId())) return false;
                return t.getRegisteredBy().getId().equals(currentUser.getId()) || t.getStatus() == TreeStatus.APPROVED;
            }
            // VIEWER
            return t.getOrganization().getId().equals(currentUser.getOrganization().getId()) && t.getStatus() == TreeStatus.APPROVED;
        }).collect(Collectors.toList());

        // 2. Query filters
        if (speciesId != null) {
            filtered = filtered.stream().filter(t -> t.getSpecies() != null && t.getSpecies().getId().equals(speciesId)).collect(Collectors.toList());
        }
        if (projectId != null) {
            filtered = filtered.stream().filter(t -> t.getProject().getId().equals(projectId)).collect(Collectors.toList());
        }
        if (status != null && !status.isEmpty()) {
            filtered = filtered.stream().filter(t -> t.getStatus().name().equalsIgnoreCase(status)).collect(Collectors.toList());
        }
        if (health != null && !health.isEmpty()) {
            filtered = filtered.stream().filter(t -> {
                Optional<TreeHealthAssessment> ha = healthRepository.findFirstByTreeIdOrderByIdDesc(t.getId());
                return ha.isPresent() && ha.get().getOverallCondition().name().equalsIgnoreCase(health);
            }).collect(Collectors.toList());
        }
        if (search != null && !search.trim().isEmpty()) {
            String s = search.trim().toLowerCase();
            filtered = filtered.stream().filter(t -> {
                if (t.getTreeCode() != null && t.getTreeCode().toLowerCase().contains(s)) return true;
                if (t.getSpecies() != null) {
                    if (t.getSpecies().getScientificName().toLowerCase().contains(s)) return true;
                    if (t.getSpecies().getCommonName() != null && t.getSpecies().getCommonName().toLowerCase().contains(s)) return true;
                }
                if (t.getArea() != null && t.getArea().toLowerCase().contains(s)) return true;
                if (t.getCity() != null && t.getCity().toLowerCase().contains(s)) return true;
                if (t.getLocationText() != null && t.getLocationText().toLowerCase().contains(s)) return true;
                if (t.getProject() != null && t.getProject().getName().toLowerCase().contains(s)) return true;
                return false;
            }).collect(Collectors.toList());
        }

        // 3. Sort
        Comparator<Tree> comp = Comparator.comparing(Tree::getCreatedAt, Comparator.nullsLast(Comparator.reverseOrder()));
        if ("tree_code".equalsIgnoreCase(sort)) {
            comp = Comparator.comparing(Tree::getTreeCode, Comparator.nullsLast(Comparator.naturalOrder()));
        } else if ("status".equalsIgnoreCase(sort)) {
            comp = Comparator.comparing(t -> t.getStatus().name());
        }
        if ("asc".equalsIgnoreCase(dir)) {
            filtered.sort(comp);
        } else {
            filtered.sort(comp.reversed());
        }

        // The contract is 1-based paging, but links and external callers can send page=0 or an
        // out-of-range size; clamping keeps those requests valid instead of failing with a 500.
        int safeSize = Math.min(Math.max(size, 1), 500);
        int safePage = Math.max(page, 1);

        int total = filtered.size();
        int pages = Math.max(1, (int) Math.ceil((double) total / safeSize));
        int fromIndex = Math.min((safePage - 1) * safeSize, total);
        int toIndex = Math.min(fromIndex + safeSize, total);
        List<Tree> paged = filtered.subList(fromIndex, toIndex);

        List<TreeDto> items = paged.stream().map(t -> toDto(currentUser, t, false)).collect(Collectors.toList());

        return TreeListResponse.builder()
                .items(items)
                .total(total)
                .page(safePage)
                .size(safeSize)
                .pages(pages)
                .build();
    }

    @Transactional
    public Map<String, Object> createTree(User currentUser, TreeCreateRequest req) {
        Project project = projectRepository.findById(req.getProjectId())
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "NOT_FOUND", "Project not found"));

        boolean isMgr = "ADMIN".equals(currentUser.getRole().getName().name()) || "ORG_MANAGER".equals(currentUser.getRole().getName().name());
        if (!isMgr && !project.getOrganization().getId().equals(currentUser.getOrganization().getId())) {
            throw new ApiException(HttpStatus.FORBIDDEN, "FORBIDDEN", "Forbidden");
        }
        if ("SURVEYOR".equals(currentUser.getRole().getName().name())) {
            if (!assignmentRepository.existsByProjectIdAndSurveyorId(project.getId(), currentUser.getId())) {
                throw new ApiException(HttpStatus.FORBIDDEN, "FORBIDDEN", "You are not assigned to this project");
            }
        }

        TreeSpecies species = resolveSpecies(req.getSpeciesId(), req.getNewSpecies());

        SpeciesSource src = SpeciesSource.MANUAL;
        if ("AI_PREDICTED".equalsIgnoreCase(req.getSpeciesSource())) src = SpeciesSource.AI_PREDICTED;

        Tree tree = Tree.builder()
                .organization(project.getOrganization())
                .project(project)
                .species(species)
                .speciesSource(src)
                .status(TreeStatus.DRAFT)
                .city(req.getCity())
                .area(req.getArea())
                .locationText(req.getLocationText())
                .registeredBy(currentUser)
                .build();

        treeRepository.save(tree);
        tree.setTreeCode(String.format("UTC-%d-%06d", LocalDate.now().getYear(), tree.getId()));
        treeRepository.save(tree);

        writeTreeParts(currentUser, tree, species, req, false);

        if (Boolean.TRUE.equals(req.getSubmit())) {
            checkSubmittable(tree.getId());
            tree.setStatus(TreeStatus.SUBMITTED);
            treeRepository.save(tree);
        }

        auditService.log(currentUser, "TREE_CREATE", "tree", tree.getId(), tree.getStatus().name());

        return Map.of(
                "id", tree.getId(),
                "tree_code", tree.getTreeCode(),
                "status", tree.getStatus().name()
        );
    }

    @Transactional(readOnly = true)
    public TreeDto getTree(User currentUser, Long id) {
        Tree t = getTreeScoped(currentUser, id);
        return toDto(currentUser, t, true);
    }

    @Transactional
    public void updateTree(User currentUser, Long id, TreeCreateRequest req) {
        Tree t = getTreeScoped(currentUser, id);
        if (!canEdit(currentUser, t)) {
            throw new ApiException(HttpStatus.FORBIDDEN, "FORBIDDEN", "You cannot edit this tree in its current state");
        }

        boolean draft = t.getStatus() == TreeStatus.DRAFT || t.getStatus() == TreeStatus.REJECTED;

        if (req.getProjectId() != null && !req.getProjectId().equals(t.getProject().getId())) {
            Project p = projectRepository.findById(req.getProjectId())
                    .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "NOT_FOUND", "Project not found"));
            t.setProject(p);
            t.setOrganization(p.getOrganization());
        }

        TreeSpecies sp = (req.getSpeciesId() != null || req.getNewSpecies() != null) ?
                resolveSpecies(req.getSpeciesId(), req.getNewSpecies()) : t.getSpecies();

        SpeciesSource src = t.getSpeciesSource();
        if ("AI_PREDICTED".equalsIgnoreCase(req.getSpeciesSource())) src = SpeciesSource.AI_PREDICTED;
        if ("MANUAL".equalsIgnoreCase(req.getSpeciesSource())) src = SpeciesSource.MANUAL;
        if (t.getSpeciesSource() == SpeciesSource.VERIFIED && sp != null && sp.equals(t.getSpecies())) {
            src = SpeciesSource.VERIFIED;
        }

        t.setSpecies(sp);
        t.setSpeciesSource(src);
        t.setCity(req.getCity());
        t.setArea(req.getArea());
        t.setLocationText(req.getLocationText());

        if (draft) {
            if (req.getMeasurement() != null) measurementRepository.deleteByTreeId(t.getId());
            if (req.getHealth() != null) healthRepository.deleteByTreeId(t.getId());
        }

        boolean isMgr = "ADMIN".equals(currentUser.getRole().getName().name()) || "ORG_MANAGER".equals(currentUser.getRole().getName().name());
        writeTreeParts(currentUser, t, sp, req, !draft && isMgr);

        if (draft) {
            t.setStatus(TreeStatus.DRAFT);
            t.setReviewComment(null);
            if (Boolean.TRUE.equals(req.getSubmit())) {
                checkSubmittable(t.getId());
                t.setStatus(TreeStatus.SUBMITTED);
            }
        }

        treeRepository.save(t);
        auditService.log(currentUser, "TREE_UPDATE", "tree", t.getId(), null);
    }

    @Transactional
    public void deleteTree(User currentUser, Long id) {
        Tree t = getTreeScoped(currentUser, id);
        boolean isMgr = "ADMIN".equals(currentUser.getRole().getName().name()) || "ORG_MANAGER".equals(currentUser.getRole().getName().name());
        boolean isSurveyorDraft = "SURVEYOR".equals(currentUser.getRole().getName().name()) && t.getRegisteredBy().getId().equals(currentUser.getId()) && t.getStatus() == TreeStatus.DRAFT;

        if (!isMgr && !isSurveyorDraft) {
            throw new ApiException(HttpStatus.FORBIDDEN, "FORBIDDEN", "You are not allowed to delete this tree");
        }

        // The child tables reference trees with database foreign keys but no Hibernate cascade, so a
        // plain delete of the tree (the normal case: every tree has a location) fails on the constraint.
        // Remove the dependants first, deepest reference first.
        carbonRepository.deleteByTreeId(id);
        measurementRepository.deleteByTreeId(id);
        healthRepository.deleteByTreeId(id);
        imageRepository.deleteByTreeId(id);
        locationRepository.deleteByTreeId(id);
        aiPredictionRepository.deleteByTreeId(id);

        treeRepository.delete(t);
        auditService.log(currentUser, "TREE_DELETE", "tree", id, t.getTreeCode());
    }

    @Transactional
    public Map<String, Object> submitTree(User currentUser, Long id) {
        Tree t = getTreeScoped(currentUser, id);
        if (!canEdit(currentUser, t) || (t.getStatus() != TreeStatus.DRAFT && t.getStatus() != TreeStatus.REJECTED)) {
            throw new ApiException(HttpStatus.FORBIDDEN, "FORBIDDEN", "Only draft or rejected trees can be submitted");
        }
        checkSubmittable(id);
        t.setStatus(TreeStatus.SUBMITTED);
        t.setReviewComment(null);
        treeRepository.save(t);
        auditService.log(currentUser, "TREE_SUBMIT", "tree", id, null);
        return Map.of("status", "SUBMITTED");
    }

    @Transactional
    public Map<String, Object> reviewTree(User currentUser, Long id, ReviewRequest req) {
        Tree t = getTreeScoped(currentUser, id);
        if (t.getStatus() != TreeStatus.SUBMITTED) {
            throw new ApiException(HttpStatus.CONFLICT, "BAD_STATE", "Only submitted trees can be reviewed");
        }

        String decision = req.getDecision() != null ? req.getDecision().toUpperCase() : "";
        if ("APPROVE".equals(decision)) {
            t.setStatus(TreeStatus.APPROVED);
            t.setApprovedBy(currentUser);
            t.setApprovedAt(LocalDateTime.now());
            t.setReviewComment(req.getComment());
            if (t.getSpecies() != null) {
                t.setSpeciesSource(SpeciesSource.VERIFIED);
            }

            measurementRepository.findFirstByTreeIdOrderByIdDesc(t.getId()).ifPresent(m -> {
                m.setDataSource(DataSource.VERIFIED);
                measurementRepository.save(m);

                healthRepository.findFirstByTreeIdOrderByIdDesc(t.getId()).ifPresent(h -> {
                    h.setDataSource(DataSource.VERIFIED);
                    healthRepository.save(h);
                });

                Double density = t.getSpecies() != null && t.getSpecies().getWoodDensityGcm3() != null ?
                        t.getSpecies().getWoodDensityGcm3().doubleValue() : null;
                Double inc = t.getSpecies() != null && t.getSpecies().getDbhGrowthCmPerYear() != null ?
                        t.getSpecies().getDbhGrowthCmPerYear().doubleValue() : null;

                Map<String, Object> settings = settingService.getSettings();
                double rs = Double.parseDouble(String.valueOf(settings.get("root_shoot")));
                double cf = Double.parseDouble(String.valueOf(settings.get("carbon_fraction")));

                CarbonResultDto r = allometryService.estimateCarbon(
                        m.getDbhCm().doubleValue(), m.getHeightM().doubleValue(),
                        density, inc, rs, cf, t.getSpecies() != null, true
                );

                try {
                    CarbonAssessment ca = CarbonAssessment.builder()
                            .tree(t)
                            .measurement(m)
                            .method(r.getMethod())
                            .woodDensityUsed(r.getWoodDensityUsed())
                            .agbKg(r.getAgbKg())
                            .bgbKg(r.getBgbKg())
                            .totalBiomassKg(r.getTotalBiomassKg())
                            .carbonKg(r.getCarbonKg())
                            .co2eKg(r.getCo2eKg())
                            .annualCo2eKg(r.getAnnualCo2eKg())
                            .parametersJson(objectMapper.writeValueAsString(r.getParameters()))
                            .dataQuality(DataQuality.valueOf(r.getDataQuality()))
                            .build();
                    carbonRepository.save(ca);
                } catch (Exception ignored) {}
            });

        } else if ("REJECT".equals(decision)) {
            if (req.getComment() == null || req.getComment().trim().isEmpty()) {
                throw new ApiException(HttpStatus.BAD_REQUEST, "VALIDATION", "A rejection comment is required");
            }
            t.setStatus(TreeStatus.REJECTED);
            t.setReviewComment(req.getComment().trim());
            t.setApprovedBy(null);
        } else {
            throw new ApiException(HttpStatus.BAD_REQUEST, "VALIDATION", "decision must be APPROVE or REJECT");
        }

        treeRepository.save(t);
        auditService.log(currentUser, "TREE_" + decision, "tree", id, null);
        return Map.of("status", t.getStatus().name());
    }

    @Transactional
    public Map<String, Object> addAssessment(User currentUser, Long id, AssessmentRequest req) {
        Tree t = getTreeScoped(currentUser, id);
        if (!canContribute(currentUser, t)) {
            throw new ApiException(HttpStatus.FORBIDDEN, "FORBIDDEN", "You cannot assess this tree");
        }
        if (t.getStatus() == TreeStatus.DRAFT) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "VALIDATION", "Edit the draft directly; assessments apply to submitted/approved trees");
        }
        if (req.getMeasurement() == null && req.getHealth() == null) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "VALIDATION", "Provide a measurement and/or a health assessment");
        }

        boolean isMgr = "ADMIN".equals(currentUser.getRole().getName().name()) || "ORG_MANAGER".equals(currentUser.getRole().getName().name());
        if (req.getMeasurement() != null) {
            insertMeasurement(currentUser, t, t.getSpecies(), req.getMeasurement(), isMgr);
        }
        if (req.getHealth() != null) {
            insertHealth(currentUser, t, req.getHealth(), isMgr);
        }

        if (!isMgr && t.getStatus() == TreeStatus.APPROVED) {
            t.setStatus(TreeStatus.SUBMITTED);
        }
        treeRepository.save(t);
        auditService.log(currentUser, "TREE_ASSESS", "tree", id, null);
        return Map.of("ok", true, "status", t.getStatus().name());
    }

    @Transactional
    public Map<String, Object> uploadImage(User currentUser, Long treeId, ImageUploadRequest req) {
        Tree t = getTreeScoped(currentUser, treeId);
        if (!canContribute(currentUser, t)) {
            throw new ApiException(HttpStatus.FORBIDDEN, "FORBIDDEN", "You cannot upload images for this tree");
        }

        ImageType type;
        try {
            type = ImageType.valueOf(req.getImageType());
        } catch (Exception e) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "VALIDATION", "Invalid image type");
        }

        byte[] raw;
        try {
            raw = Base64.getDecoder().decode(req.getDataBase64());
        } catch (Exception e) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "VALIDATION", "data_base64 is not valid base64");
        }

        if (raw == null || raw.length == 0 || raw.length > 8 * 1024 * 1024) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "VALIDATION", "Image must be between 1 byte and 8 MB");
        }

        String ext = ".jpg";
        String contentType = "image/jpeg";
        if (raw.length > 8 && raw[0] == (byte) 0x89 && raw[1] == (byte) 0x50 && raw[2] == (byte) 0x4E && raw[3] == (byte) 0x47) {
            ext = ".png"; contentType = "image/png";
        }

        Map<String, Object> q = aiService.checkQuality(req.getDataBase64());
        String qStatus = (String) q.getOrDefault("status", "UNCHECKED");
        String qDetail = (String) q.getOrDefault("detail", "");

        File dir = new File(uploadDir, "tree_" + treeId);
        dir.mkdirs();
        String filename = UUID.randomUUID().toString().replace("-", "") + ext;
        File file = new File(dir, filename);
        try (FileOutputStream fos = new FileOutputStream(file)) {
            fos.write(raw);
        } catch (Exception e) {
            throw new ApiException(HttpStatus.INTERNAL_SERVER_ERROR, "FILE_ERROR", "Could not save image");
        }

        QualityStatus qualityStatus = QualityStatus.UNCHECKED;
        try { qualityStatus = QualityStatus.valueOf(qStatus); } catch (Exception ignored) {}

        TreeImage image = TreeImage.builder()
                .tree(t)
                .imageType(type)
                .filePath("tree_" + treeId + "/" + filename)
                .contentType(contentType)
                .sizeBytes((long) raw.length)
                .qualityStatus(qualityStatus)
                .qualityDetail(qDetail)
                .uploadedBy(currentUser)
                .build();

        imageRepository.save(image);
        auditService.log(currentUser, "IMAGE_UPLOAD", "tree", treeId, null);

        return Map.of("id", image.getId(), "quality_status", qStatus, "quality_detail", qDetail);
    }

    private void writeTreeParts(User user, Tree tree, TreeSpecies species, TreeCreateRequest req, boolean verified) {
        if (req.getMeasurement() != null) {
            insertMeasurement(user, tree, species, req.getMeasurement(), verified);
        }
        if (req.getHealth() != null) {
            insertHealth(user, tree, req.getHealth(), verified);
        }
        if (req.getLatitude() != null && req.getLongitude() != null) {
            locationRepository.deleteByTreeId(tree.getId());
            LocationSource src = LocationSource.MAP_PICK;
            if (req.getLocationSource() != null) {
                try { src = LocationSource.valueOf(req.getLocationSource()); } catch (Exception ignored) {}
            }
            TreeLocation loc = TreeLocation.builder()
                    .tree(tree)
                    .latitude(req.getLatitude())
                    .longitude(req.getLongitude())
                    .gpsAccuracyM(req.getGpsAccuracyM())
                    .source(src)
                    .build();
            locationRepository.save(loc);
        }
        if (req.getAiPrediction() != null && req.getAiPrediction().getTopLabel() != null) {
            try {
                AiPrediction pred = AiPrediction.builder()
                        .tree(tree)
                        .predictionType(PredictionType.SPECIES)
                        .engine(req.getAiPrediction().getEngine() != null ? req.getAiPrediction().getEngine() : "plantnet")
                        .modelVersion(req.getAiPrediction().getModelVersion())
                        .topLabel(req.getAiPrediction().getTopLabel())
                        .confidence(req.getAiPrediction().getConfidence())
                        .alternativesJson(objectMapper.writeValueAsString(req.getAiPrediction().getAlternatives()))
                        .acceptedByUser(req.getAiPrediction().getAccepted())
                        .createdBy(user)
                        .build();
                aiPredictionRepository.save(pred);
            } catch (Exception ignored) {}
        }
    }

    private void insertMeasurement(User user, Tree tree, TreeSpecies species, MeasurementRequest m, boolean verified) {
        if (m.getHeightM() == null || m.getHeightM().doubleValue() <= 0) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "VALIDATION", "Tree height (m) is required and must be > 0");
        }
        if (m.getHeightM().doubleValue() > MAX_TREE_HEIGHT_M) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "VALIDATION",
                    "Tree height " + m.getHeightM().stripTrailingZeros().toPlainString() + " m looks implausible; "
                            + "enter the height in metres (maximum " + (int) MAX_TREE_HEIGHT_M + " m)");
        }
        BigDecimal dbh = m.getDbhCm();
        if (dbh == null || dbh.doubleValue() <= 0) {
            if (m.getGirthCm() == null || m.getGirthCm().doubleValue() <= 0) {
                throw new ApiException(HttpStatus.BAD_REQUEST, "VALIDATION", "Provide trunk girth or DBH");
            }
            dbh = BigDecimal.valueOf(m.getGirthCm().doubleValue() / Math.PI).setScale(2, RoundingMode.HALF_UP);
        }
        if (dbh.doubleValue() > MAX_DBH_CM) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "VALIDATION",
                    "DBH " + dbh.stripTrailingZeros().toPlainString() + " cm looks implausible; "
                            + "enter DBH (not girth) in centimetres, at most " + (int) MAX_DBH_CM + " cm");
        }
        if (m.getCanopyWidthM() != null
                && (m.getCanopyWidthM().doubleValue() <= 0 || m.getCanopyWidthM().doubleValue() > MAX_CANOPY_WIDTH_M)) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "VALIDATION",
                    "Canopy width must be between 0 and " + (int) MAX_CANOPY_WIDTH_M + " m");
        }

        LocalDate on = LocalDate.now();
        if (m.getMeasuredOn() != null && !m.getMeasuredOn().isEmpty()) {
            try { on = LocalDate.parse(m.getMeasuredOn()); } catch (Exception ignored) {}
        }

        Double density = species != null && species.getWoodDensityGcm3() != null ? species.getWoodDensityGcm3().doubleValue() : null;
        Double inc = species != null && species.getDbhGrowthCmPerYear() != null ? species.getDbhGrowthCmPerYear().doubleValue() : null;

        Map<String, Object> settings = settingService.getSettings();
        double rs = Double.parseDouble(String.valueOf(settings.get("root_shoot")));
        double cf = Double.parseDouble(String.valueOf(settings.get("carbon_fraction")));

        CarbonResultDto r = allometryService.estimateCarbon(dbh.doubleValue(), m.getHeightM().doubleValue(), density, inc, rs, cf, species != null, verified);
        var ageEst = allometryService.estimateAge(dbh.doubleValue(), inc);

        BigDecimal ageYears = m.getAgeYears() != null ? m.getAgeYears() : ageEst.getAgeYears();
        AgeSource ageSource = m.getAgeYears() != null ? AgeSource.KNOWN : AgeSource.ESTIMATED;

        TreeMeasurement meas = TreeMeasurement.builder()
                .tree(tree)
                .heightM(m.getHeightM())
                .girthCm(m.getGirthCm())
                .dbhCm(dbh)
                .canopyWidthM(m.getCanopyWidthM())
                .ageYears(ageYears)
                .ageSource(ageSource)
                .multiStem(Boolean.TRUE.equals(m.getMultiStem()))
                .measuredOn(on)
                .dataSource(verified ? DataSource.VERIFIED : DataSource.MANUAL)
                .measuredBy(user)
                .build();

        measurementRepository.save(meas);

        try {
            CarbonAssessment ca = CarbonAssessment.builder()
                    .tree(tree)
                    .measurement(meas)
                    .method(r.getMethod())
                    .woodDensityUsed(r.getWoodDensityUsed())
                    .agbKg(r.getAgbKg())
                    .bgbKg(r.getBgbKg())
                    .totalBiomassKg(r.getTotalBiomassKg())
                    .carbonKg(r.getCarbonKg())
                    .co2eKg(r.getCo2eKg())
                    .annualCo2eKg(r.getAnnualCo2eKg())
                    .parametersJson(objectMapper.writeValueAsString(r.getParameters()))
                    .dataQuality(DataQuality.valueOf(r.getDataQuality()))
                    .build();
            carbonRepository.save(ca);
        } catch (Exception ignored) {}
    }

    private void insertHealth(User user, Tree tree, HealthRequest h, boolean verified) {
        LeafCondition lc = LeafCondition.valueOf(h.getLeafCondition());
        BranchCondition bc = BranchCondition.valueOf(h.getBranchCondition());
        TrunkCondition tc = TrunkCondition.valueOf(h.getTrunkCondition());
        OverallCondition oc = OverallCondition.valueOf(h.getOverallCondition());

        TreeHealthAssessment tha = TreeHealthAssessment.builder()
                .tree(tree)
                .leafCondition(lc)
                .branchCondition(bc)
                .trunkCondition(tc)
                .pestDamage(Boolean.TRUE.equals(h.getPestDamage()))
                .diseaseSymptoms(Boolean.TRUE.equals(h.getDiseaseSymptoms()))
                .notes(h.getNotes())
                .overallCondition(oc)
                .dataSource(verified ? DataSource.VERIFIED : DataSource.MANUAL)
                .assessedBy(user)
                .build();

        healthRepository.save(tha);
    }

    private TreeSpecies resolveSpecies(Long speciesId, NewSpeciesRequest newSpecies) {
        if (speciesId != null) {
            return speciesRepository.findById(speciesId)
                    .orElseThrow(() -> new ApiException(HttpStatus.BAD_REQUEST, "VALIDATION", "Unknown species_id"));
        }
        if (newSpecies != null && newSpecies.getScientificName() != null && !newSpecies.getScientificName().trim().isEmpty()) {
            String sn = newSpecies.getScientificName().trim();
            return speciesRepository.findByScientificNameIgnoreCase(sn).orElseGet(() -> {
                TreeSpecies s = TreeSpecies.builder()
                        .scientificName(sn)
                        .commonName(newSpecies.getCommonName())
                        .family(newSpecies.getFamily())
                        .referenceNote("Added from AI result; default parameters")
                        .build();
                return speciesRepository.save(s);
            });
        }
        return null;
    }

    private void checkSubmittable(Long treeId) {
        List<String> missing = new ArrayList<>();
        Tree t = treeRepository.findById(treeId).orElseThrow();
        if (t.getSpecies() == null) missing.add("species");
        if (measurementRepository.findFirstByTreeIdOrderByIdDesc(treeId).isEmpty()) missing.add("measurements");
        if (healthRepository.findFirstByTreeIdOrderByIdDesc(treeId).isEmpty()) missing.add("health assessment");
        if (locationRepository.findByTreeId(treeId).isEmpty()) missing.add("GPS location");

        if (!missing.isEmpty()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "VALIDATION", "Cannot submit - missing: " + String.join(", ", missing));
        }
    }

    public Tree getTreeScoped(User currentUser, Long id) {
        Tree t = treeRepository.findById(id)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "NOT_FOUND", "Tree not found"));

        String role = currentUser.getRole().getName().name();
        if ("ADMIN".equals(role)) return t;

        if (!t.getOrganization().getId().equals(currentUser.getOrganization().getId())) {
            throw new ApiException(HttpStatus.NOT_FOUND, "NOT_FOUND", "Tree not found");
        }
        if ("VIEWER".equals(role) && t.getStatus() != TreeStatus.APPROVED) {
            throw new ApiException(HttpStatus.NOT_FOUND, "NOT_FOUND", "Tree not found");
        }
        if ("SURVEYOR".equals(role) && !t.getRegisteredBy().getId().equals(currentUser.getId()) && t.getStatus() != TreeStatus.APPROVED) {
            throw new ApiException(HttpStatus.NOT_FOUND, "NOT_FOUND", "Tree not found");
        }
        return t;
    }

    public boolean canEdit(User u, Tree t) {
        String role = u.getRole().getName().name();
        if ("ADMIN".equals(role) || "ORG_MANAGER".equals(role)) return true;
        return "SURVEYOR".equals(role) && t.getRegisteredBy().getId().equals(u.getId()) &&
                (t.getStatus() == TreeStatus.DRAFT || t.getStatus() == TreeStatus.REJECTED);
    }

    public boolean canContribute(User u, Tree t) {
        String role = u.getRole().getName().name();
        if ("ADMIN".equals(role) || "ORG_MANAGER".equals(role)) return true;
        if ("SURVEYOR".equals(role)) {
            return t.getRegisteredBy().getId().equals(u.getId()) ||
                    assignmentRepository.existsByProjectIdAndSurveyorId(t.getProject().getId(), u.getId());
        }
        return false;
    }

    public TreeDto toDto(User currentUser, Tree t, boolean fullDetails) {
        Optional<TreeLocation> loc = locationRepository.findByTreeId(t.getId());
        Optional<TreeMeasurement> meas = measurementRepository.findFirstByTreeIdOrderByIdDesc(t.getId());
        Optional<TreeHealthAssessment> ha = healthRepository.findFirstByTreeIdOrderByIdDesc(t.getId());
        Optional<CarbonAssessment> ca = carbonRepository.findFirstByTreeIdOrderByIdDesc(t.getId());

        TreeDto.TreeDtoBuilder builder = TreeDto.builder()
                .id(t.getId())
                .treeCode(t.getTreeCode())
                .organizationId(t.getOrganization().getId())
                .projectId(t.getProject().getId())
                .projectName(t.getProject().getName())
                .speciesId(t.getSpecies() != null ? t.getSpecies().getId() : null)
                .scientificName(t.getSpecies() != null ? t.getSpecies().getScientificName() : null)
                .commonName(t.getSpecies() != null ? t.getSpecies().getCommonName() : null)
                .speciesSource(t.getSpeciesSource().name())
                .status(t.getStatus().name())
                .city(t.getCity())
                .area(t.getArea())
                .locationText(t.getLocationText())
                .registeredBy(t.getRegisteredBy().getId())
                .registeredByName(t.getRegisteredBy().getFullName())
                .approvedBy(t.getApprovedBy() != null ? t.getApprovedBy().getId() : null)
                .approvedAt(t.getApprovedAt())
                .reviewComment(t.getReviewComment())
                .createdAt(t.getCreatedAt())
                .updatedAt(t.getUpdatedAt())
                .canEdit(canEdit(currentUser, t))
                .canContribute(canContribute(currentUser, t));

        loc.ifPresent(l -> {
            builder.latitude(l.getLatitude());
            builder.longitude(l.getLongitude());
            builder.gpsAccuracyM(l.getGpsAccuracyM());
            builder.locationSource(l.getSource().name());
        });

        meas.ifPresent(m -> {
            builder.heightM(m.getHeightM());
            builder.girthCm(m.getGirthCm());
            builder.dbhCm(m.getDbhCm());
            builder.canopyWidthM(m.getCanopyWidthM());
            builder.ageYears(m.getAgeYears());
            builder.ageSource(m.getAgeSource() != null ? m.getAgeSource().name() : null);
            builder.measuredOn(m.getMeasuredOn());
            builder.measSource(m.getDataSource().name());
        });

        ha.ifPresent(h -> {
            builder.overallCondition(h.getOverallCondition().name());
            builder.leafCondition(h.getLeafCondition().name());
            builder.branchCondition(h.getBranchCondition().name());
            builder.trunkCondition(h.getTrunkCondition().name());
            builder.pestDamage(h.getPestDamage());
            builder.diseaseSymptoms(h.getDiseaseSymptoms());
            builder.assessedAt(h.getAssessedAt());
            builder.healthSource(h.getDataSource().name());
        });

        ca.ifPresent(c -> {
            builder.agbKg(c.getAgbKg());
            builder.bgbKg(c.getBgbKg());
            builder.totalBiomassKg(c.getTotalBiomassKg());
            builder.carbonKg(c.getCarbonKg());
            builder.co2eKg(c.getCo2eKg());
            builder.annualCo2eKg(c.getAnnualCo2eKg());
            builder.dataQuality(c.getDataQuality().name());
        });

        if (fullDetails) {
            builder.measurements(measurementRepository.findByTreeIdOrderByIdDesc(t.getId()).stream().map(m ->
                MeasurementDto.builder()
                        .id(m.getId())
                        .heightM(m.getHeightM())
                        .girthCm(m.getGirthCm())
                        .dbhCm(m.getDbhCm())
                        .canopyWidthM(m.getCanopyWidthM())
                        .ageYears(m.getAgeYears())
                        .ageSource(m.getAgeSource() != null ? m.getAgeSource().name() : null)
                        .multiStem(m.getMultiStem())
                        .measuredOn(m.getMeasuredOn())
                        .dataSource(m.getDataSource().name())
                        .measuredBy(m.getMeasuredBy().getId())
                        .measuredByName(m.getMeasuredBy().getFullName())
                        .build()
            ).collect(Collectors.toList()));

            builder.healthHistory(healthRepository.findByTreeIdOrderByIdDesc(t.getId()).stream().map(h ->
                HealthDto.builder()
                        .id(h.getId())
                        .leafCondition(h.getLeafCondition().name())
                        .branchCondition(h.getBranchCondition().name())
                        .trunkCondition(h.getTrunkCondition().name())
                        .pestDamage(h.getPestDamage())
                        .diseaseSymptoms(h.getDiseaseSymptoms())
                        .overallCondition(h.getOverallCondition().name())
                        .notes(h.getNotes())
                        .dataSource(h.getDataSource().name())
                        .assessedBy(h.getAssessedBy().getId())
                        .assessedByName(h.getAssessedBy().getFullName())
                        .assessedAt(h.getAssessedAt())
                        .build()
            ).collect(Collectors.toList()));

            builder.carbonHistory(carbonRepository.findByTreeIdOrderByIdDesc(t.getId()).stream().map(c -> {
                Map<String, Object> p = Collections.emptyMap();
                try { p = objectMapper.readValue(c.getParametersJson(), new TypeReference<Map<String, Object>>(){}); } catch (Exception ignored) {}
                return CarbonAssessmentDto.builder()
                        .id(c.getId())
                        .method(c.getMethod())
                        .woodDensityUsed(c.getWoodDensityUsed())
                        .agbKg(c.getAgbKg())
                        .bgbKg(c.getBgbKg())
                        .totalBiomassKg(c.getTotalBiomassKg())
                        .carbonKg(c.getCarbonKg())
                        .co2eKg(c.getCo2eKg())
                        .annualCo2eKg(c.getAnnualCo2eKg())
                        .dataQuality(c.getDataQuality().name())
                        .parameters(p)
                        .calculatedAt(c.getCalculatedAt())
                        .build();
            }).collect(Collectors.toList()));

            builder.images(imageRepository.findByTreeIdOrderByIdAsc(t.getId()).stream().map(i ->
                ImageDto.builder()
                        .id(i.getId())
                        .imageType(i.getImageType().name())
                        .contentType(i.getContentType())
                        .sizeBytes(i.getSizeBytes())
                        .qualityStatus(i.getQualityStatus().name())
                        .qualityDetail(i.getQualityDetail())
                        .uploadedAt(i.getUploadedAt())
                        .build()
            ).collect(Collectors.toList()));

            builder.aiPredictions(aiPredictionRepository.findByTreeIdOrderByIdDesc(t.getId()).stream().map(a -> {
                List<Map<String, Object>> alts = Collections.emptyList();
                try { alts = objectMapper.readValue(a.getAlternativesJson(), new TypeReference<List<Map<String, Object>>>(){}); } catch (Exception ignored) {}
                return AiPredictionDto.builder()
                        .id(a.getId())
                        .engine(a.getEngine())
                        .modelVersion(a.getModelVersion())
                        .topLabel(a.getTopLabel())
                        .confidence(a.getConfidence())
                        .alternatives(alts)
                        .acceptedByUser(a.getAcceptedByUser())
                        .createdAt(a.getCreatedAt())
                        .build();
            }).collect(Collectors.toList()));
        }

        if (!fullDetails) {
            imageRepository.findByTreeIdOrderByIdAsc(t.getId()).stream().findFirst()
                    .ifPresent(img -> builder.thumbnailImageId(img.getId()));
        }

        return builder.build();
    }
}
