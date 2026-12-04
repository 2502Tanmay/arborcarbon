package com.arborcarbon.platform.service;

import com.arborcarbon.platform.dto.DashboardDto;
import com.arborcarbon.platform.dto.DashboardDto.*;
import com.arborcarbon.platform.dto.GeoJsonDto;
import com.arborcarbon.platform.entity.*;
import com.arborcarbon.platform.repository.*;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.*;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
public class DashboardService {

    private final TreeRepository treeRepository;
    private final ProjectRepository projectRepository;
    private final TreeLocationRepository locationRepository;
    private final TreeMeasurementRepository measurementRepository;
    private final TreeHealthAssessmentRepository healthRepository;
    private final CarbonAssessmentRepository carbonRepository;

    @Transactional(readOnly = true)
    public DashboardDto getDashboard(User currentUser, Long projectId) {
        String role = currentUser.getRole().getName().name();
        List<Tree> all = treeRepository.findAll();

        List<Tree> inScope = all.stream().filter(t -> {
            if ("ADMIN".equals(role)) {
                // all
            } else if (!t.getOrganization().getId().equals(currentUser.getOrganization().getId())) {
                return false;
            }

            if ("VIEWER".equals(role)) {
                return t.getStatus() == TreeStatus.APPROVED;
            } else {
                return t.getStatus() == TreeStatus.SUBMITTED || t.getStatus() == TreeStatus.APPROVED;
            }
        }).filter(t -> projectId == null || t.getProject().getId().equals(projectId)).collect(Collectors.toList());

        long n = inScope.size();
        Set<Long> speciesSet = new HashSet<>();
        long healthyCount = 0;
        long unhealthyCount = 0;
        double totalBiomass = 0.0;
        double totalCarbon = 0.0;
        double totalCo2e = 0.0;
        double totalAnnual = 0.0;

        Map<String, Long> spCounts = new HashMap<>();
        Map<String, Long> healthCounts = new HashMap<>();
        Map<String, Long> projCounts = new HashMap<>();
        Map<String, double[]> spCarbon = new HashMap<>(); // [count, biomass, carbon, co2e, annual]
        Map<String, double[]> monthCounts = new TreeMap<>(); // month -> [count, annual]
        Map<Long, double[]> projCarbon = new HashMap<>(); // project id -> [carbon, trees]
        List<GeoPinItem> geoPins = new ArrayList<>();

        for (Tree t : inScope) {
            String spName = t.getSpecies() != null ? (t.getSpecies().getCommonName() != null ? t.getSpecies().getCommonName() : t.getSpecies().getScientificName()) : "Unidentified";
            if (t.getSpecies() != null) speciesSet.add(t.getSpecies().getId());

            spCounts.put(spName, spCounts.getOrDefault(spName, 0L) + 1);
            projCounts.put(t.getProject().getName(), projCounts.getOrDefault(t.getProject().getName(), 0L) + 1);

            Optional<TreeHealthAssessment> ha = healthRepository.findFirstByTreeIdOrderByIdDesc(t.getId());
            String hCond = ha.map(h -> h.getOverallCondition().name()).orElse("Not assessed");
            healthCounts.put(hCond, healthCounts.getOrDefault(hCond, 0L) + 1);
            if ("HEALTHY".equals(hCond)) healthyCount++;
            if ("UNHEALTHY".equals(hCond) || "CRITICAL".equals(hCond)) unhealthyCount++;

            Optional<CarbonAssessment> ca = carbonRepository.findFirstByTreeIdOrderByIdDesc(t.getId());
            double cKg = ca.map(c -> c.getCarbonKg().doubleValue()).orElse(0.0);
            double bKg = ca.map(c -> c.getTotalBiomassKg().doubleValue()).orElse(0.0);
            double co2Kg = ca.map(c -> c.getCo2eKg().doubleValue()).orElse(0.0);
            double aKg = ca.map(c -> c.getAnnualCo2eKg().doubleValue()).orElse(0.0);

            totalCarbon += cKg; totalBiomass += bKg; totalCo2e += co2Kg; totalAnnual += aKg;

            double[] sc = spCarbon.computeIfAbsent(spName, k -> new double[5]);
            sc[0]++; sc[1] += bKg; sc[2] += cKg; sc[3] += co2Kg; sc[4] += aKg;

            String mKey = t.getCreatedAt() != null ? t.getCreatedAt().toString().substring(0, 7) : "";
            if (!mKey.isEmpty()) {
                double[] mc = monthCounts.computeIfAbsent(mKey, k -> new double[2]);
                mc[0]++; mc[1] += aKg;
            }

            double[] pc = projCarbon.computeIfAbsent(t.getProject().getId(), k -> new double[2]);
            pc[0] += cKg; pc[1]++;

            locationRepository.findByTreeId(t.getId()).ifPresent(loc -> {
                geoPins.add(GeoPinItem.builder()
                        .id(t.getId())
                        .treeCode(t.getTreeCode())
                        .lat(loc.getLatitude())
                        .lng(loc.getLongitude())
                        .health(hCond)
                        .build());
            });
        }

        List<CountItem> spDist = spCounts.entrySet().stream()
                .map(e -> CountItem.builder().name(e.getKey()).count(e.getValue()).build())
                .sorted(Comparator.comparing(CountItem::getCount).reversed())
                .collect(Collectors.toList());

        List<CountItem> hDist = healthCounts.entrySet().stream()
                .map(e -> CountItem.builder().name(e.getKey()).count(e.getValue()).build())
                .sorted(Comparator.comparing(CountItem::getCount).reversed())
                .collect(Collectors.toList());

        List<CountItem> pDist = projCounts.entrySet().stream()
                .map(e -> CountItem.builder().name(e.getKey()).count(e.getValue()).build())
                .sorted(Comparator.comparing(CountItem::getCount).reversed())
                .collect(Collectors.toList());

        List<CarbonSpeciesItem> cBySpecies = spCarbon.entrySet().stream()
                .map(e -> CarbonSpeciesItem.builder()
                        .name(e.getKey())
                        .count((long) e.getValue()[0])
                        .biomassKg(BigDecimal.valueOf(e.getValue()[1]).setScale(1, RoundingMode.HALF_UP))
                        .carbonKg(BigDecimal.valueOf(e.getValue()[2]).setScale(1, RoundingMode.HALF_UP))
                        .co2eKg(BigDecimal.valueOf(e.getValue()[3]).setScale(1, RoundingMode.HALF_UP))
                        .annualCo2eKg(BigDecimal.valueOf(e.getValue()[4]).setScale(1, RoundingMode.HALF_UP))
                        .build())
                .sorted(Comparator.comparing(CarbonSpeciesItem::getCarbonKg).reversed())
                .collect(Collectors.toList());

        List<MonthCountItem> overTime = new ArrayList<>();
        List<TrendItem> trend = new ArrayList<>();
        double cumAnnual = 0;
        long cumTrees = 0;
        for (var entry : monthCounts.entrySet()) {
            overTime.add(MonthCountItem.builder().month(entry.getKey()).count((long) entry.getValue()[0]).build());
            cumAnnual += entry.getValue()[1];
            cumTrees += (long) entry.getValue()[0];
            trend.add(TrendItem.builder().month(entry.getKey()).annualCo2eKg(BigDecimal.valueOf(cumAnnual).setScale(2, RoundingMode.HALF_UP)).cumulativeTrees(cumTrees).build());
        }

        List<RecentTreeItem> recent = inScope.stream()
                .sorted(Comparator.comparing(Tree::getCreatedAt).reversed())
                .limit(8)
                .map(t -> {
                    String cName = t.getSpecies() != null ? t.getSpecies().getCommonName() : null;
                    String sName = t.getSpecies() != null ? t.getSpecies().getScientificName() : null;
                    String h = healthRepository.findFirstByTreeIdOrderByIdDesc(t.getId()).map(x -> x.getOverallCondition().name()).orElse(null);
                    return RecentTreeItem.builder()
                            .id(t.getId())
                            .treeCode(t.getTreeCode())
                            .commonName(cName)
                            .scientificName(sName)
                            .projectName(t.getProject().getName())
                            .status(t.getStatus().name())
                            .overallCondition(h)
                            .createdAt(t.getCreatedAt())
                            .build();
                }).collect(Collectors.toList());

        List<String> insights = new ArrayList<>();
        if (n > 0) {
            CountItem top = spDist.get(0);
            double share = 100.0 * top.getCount() / n;
            String msg = String.format("%s is the most common species (%.0f%% of trees).", top.getName(), share);
            if (share > 30) msg += " This exceeds the 30% single-species guideline (10-20-30 rule) - consider diversifying.";
            insights.add(msg);

            insights.add(String.format("%d tree(s) (%.0f%%) are unhealthy or critical.", unhealthyCount, 100.0 * unhealthyCount / n));
            insights.add(String.format("Average carbon stored per tree: %.0f kg C (estimate).", totalCarbon / n));
        } else {
            insights.add("No trees in scope yet. Register and submit trees to see analytics.");
        }

        List<ProjectOverviewItem> projs = projectRepository.findAll().stream().map(p -> {
            List<Tree> pts = inScope.stream().filter(t -> t.getProject().getId().equals(p.getId())).collect(Collectors.toList());
            Double prog = (p.getTargetTreeCount() != null && p.getTargetTreeCount() > 0) ? Math.round(1000.0 * pts.size() / p.getTargetTreeCount()) / 10.0 : null;
            return ProjectOverviewItem.builder()
                    .id(p.getId())
                    .name(p.getName())
                    .status(p.getStatus().name())
                    .targetTreeCount(p.getTargetTreeCount())
                    .trees(pts.size())
                    .carbonKg(BigDecimal.valueOf(projCarbon.getOrDefault(p.getId(), new double[2])[0]).setScale(1, RoundingMode.HALF_UP))
                    .progressPct(prog)
                    .build();
        }).collect(Collectors.toList());

        Set<Long> scopeIds = inScope.stream().map(Tree::getId).collect(Collectors.toSet());
        Map<Long, Tree> treeById = inScope.stream().collect(Collectors.toMap(Tree::getId, t -> t));
        List<RecentAssessmentItem> recentAssessments = healthRepository.findAll().stream()
                .filter(h -> scopeIds.contains(h.getTree().getId()))
                .sorted(Comparator.comparing(TreeHealthAssessment::getAssessedAt,
                        Comparator.nullsLast(Comparator.reverseOrder())))
                .limit(8)
                .map(h -> {
                    Tree t = treeById.get(h.getTree().getId());
                    return RecentAssessmentItem.builder()
                            .treeId(t.getId())
                            .treeCode(t.getTreeCode())
                            .commonName(t.getSpecies() != null ? t.getSpecies().getCommonName() : null)
                            .overallCondition(h.getOverallCondition().name())
                            .dataSource(h.getDataSource() != null ? h.getDataSource().name() : null)
                            .assessedAt(h.getAssessedAt())
                            .build();
                }).collect(Collectors.toList());

        KpiDto kpis = KpiDto.builder()
                .totalTrees(n)
                .totalSpecies(speciesSet.size())
                .healthy(healthyCount)
                .unhealthy(unhealthyCount)
                .biomassKg(BigDecimal.valueOf(totalBiomass).setScale(1, RoundingMode.HALF_UP))
                .carbonKg(BigDecimal.valueOf(totalCarbon).setScale(1, RoundingMode.HALF_UP))
                .co2eKg(BigDecimal.valueOf(totalCo2e).setScale(1, RoundingMode.HALF_UP))
                .annualCo2eKg(BigDecimal.valueOf(totalAnnual).setScale(1, RoundingMode.HALF_UP))
                .build();

        return DashboardDto.builder()
                .scopeNote("VIEWER".equals(role) ? "Counts include approved trees only" : "Counts include submitted and approved trees")
                .kpis(kpis)
                .speciesDistribution(spDist)
                .healthDistribution(hDist)
                .carbonBySpecies(cBySpecies)
                .registeredOverTime(overTime)
                .projectDistribution(pDist)
                .sequestrationTrend(trend)
                .recentRegistrations(recent)
                .recentAssessments(recentAssessments)
                .projects(projs)
                .insights(insights)
                .geo(geoPins)
                .build();
    }

    @Transactional(readOnly = true)
    public GeoJsonDto getGis(User currentUser, Long speciesId, Long projectId, String health) {
        String role = currentUser.getRole().getName().name();
        List<Tree> all = treeRepository.findAll();

        List<Tree> inScope = all.stream().filter(t -> {
            if ("ADMIN".equals(role)) return true;
            if (!t.getOrganization().getId().equals(currentUser.getOrganization().getId())) return false;
            return "VIEWER".equals(role) ? t.getStatus() == TreeStatus.APPROVED : (t.getStatus() == TreeStatus.SUBMITTED || t.getStatus() == TreeStatus.APPROVED);
        }).filter(t -> speciesId == null || (t.getSpecies() != null && t.getSpecies().getId().equals(speciesId)))
          .filter(t -> projectId == null || t.getProject().getId().equals(projectId))
          .collect(Collectors.toList());

        List<GeoJsonDto.Feature> features = new ArrayList<>();
        for (Tree t : inScope) {
            Optional<TreeLocation> loc = locationRepository.findByTreeId(t.getId());
            if (loc.isEmpty()) continue;

            Optional<TreeHealthAssessment> ha = healthRepository.findFirstByTreeIdOrderByIdDesc(t.getId());
            if (health != null && !health.isEmpty()) {
                if (ha.isEmpty() || !ha.get().getOverallCondition().name().equalsIgnoreCase(health)) continue;
            }

            Optional<TreeMeasurement> meas = measurementRepository.findFirstByTreeIdOrderByIdDesc(t.getId());
            Optional<CarbonAssessment> ca = carbonRepository.findFirstByTreeIdOrderByIdDesc(t.getId());

            Map<String, Object> props = new HashMap<>();
            props.put("id", t.getId());
            props.put("tree_code", t.getTreeCode());
            props.put("scientific_name", t.getSpecies() != null ? t.getSpecies().getScientificName() : null);
            props.put("common_name", t.getSpecies() != null ? t.getSpecies().getCommonName() : null);
            props.put("project_name", t.getProject().getName());
            props.put("project_id", t.getProject().getId());
            props.put("species_id", t.getSpecies() != null ? t.getSpecies().getId() : null);
            props.put("city", t.getCity());
            props.put("area", t.getArea());
            props.put("location_text", t.getLocationText());
            props.put("height_m", meas.map(TreeMeasurement::getHeightM).orElse(null));
            props.put("girth_cm", meas.map(TreeMeasurement::getGirthCm).orElse(null));
            props.put("dbh_cm", meas.map(TreeMeasurement::getDbhCm).orElse(null));
            props.put("overall_condition", ha.map(h -> h.getOverallCondition().name()).orElse(null));
            props.put("carbon_kg", ca.map(CarbonAssessment::getCarbonKg).orElse(null));
            props.put("co2e_kg", ca.map(CarbonAssessment::getCo2eKg).orElse(null));
            props.put("status", t.getStatus().name());

            features.add(GeoJsonDto.Feature.builder()
                    .type("Feature")
                    .geometry(GeoJsonDto.Geometry.builder()
                            .type("Point")
                            .coordinates(Arrays.asList(loc.get().getLongitude(), loc.get().getLatitude()))
                            .build())
                    .properties(props)
                    .build());
        }

        return GeoJsonDto.builder()
                .type("FeatureCollection")
                .features(features)
                .build();
    }
}
