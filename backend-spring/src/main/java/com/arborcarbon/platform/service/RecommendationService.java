package com.arborcarbon.platform.service;

import com.arborcarbon.platform.entity.*;
import com.arborcarbon.platform.repository.*;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.*;
import java.util.stream.Collectors;

/**
 * Removal and replacement recommendations.
 *
 * The scoring is a transparent checklist rule (not a trained model): the latest
 * health assessment contributes points for the overall condition, pest/disease
 * pressure and the poor leaf/branch/trunk conditions. Replacement species are
 * proposed from the species list using the 10-20-30 diversity guideline.
 */
@Service
@RequiredArgsConstructor
public class RecommendationService {

    private final TreeRepository treeRepository;
    private final TreeHealthAssessmentRepository healthRepository;
    private final CarbonAssessmentRepository carbonRepository;
    private final TreeSpeciesRepository speciesRepository;
    private final ProjectRepository projectRepository;

    @Transactional(readOnly = true)
    public Map<String, Object> getRecommendations(User currentUser, Long projectId) {
        String role = currentUser.getRole().getName().name();
        List<Tree> inScope = treeRepository.findAll().stream()
                .filter(t -> {
                    if ("ADMIN".equals(role)) return true;
                    if (!t.getOrganization().getId().equals(currentUser.getOrganization().getId())) return false;
                    return "VIEWER".equals(role) ? t.getStatus() == TreeStatus.APPROVED : true;
                })
                .filter(t -> projectId == null || t.getProject().getId().equals(projectId))
                .collect(Collectors.toList());

        Map<Long, Long> speciesCounts = new HashMap<>();
        for (Tree t : inScope) {
            if (t.getSpecies() != null) {
                speciesCounts.merge(t.getSpecies().getId(), 1L, Long::sum);
            }
        }
        long total = Math.max(1, inScope.size());

        List<TreeSpecies> allSpecies = speciesRepository.findAllByOrderByCommonNameAscScientificNameAsc();

        List<Map<String, Object>> candidates = new ArrayList<>();
        int remove = 0, replace = 0, monitor = 0;

        for (Tree t : inScope) {
            Optional<TreeHealthAssessment> ha = healthRepository.findFirstByTreeIdOrderByIdDesc(t.getId());
            String condition = ha.map(h -> h.getOverallCondition().name()).orElse(null);
            if (condition == null) continue;

            List<String> reasons = new ArrayList<>();
            int score = switch (condition) {
                case "CRITICAL" -> 9;
                case "UNHEALTHY" -> 6;
                case "MODERATE" -> 2;
                default -> 0;
            };
            if (score == 0) continue;
            if ("CRITICAL".equals(condition)) reasons.add("Critical overall condition");
            else if ("UNHEALTHY".equals(condition)) reasons.add("Unhealthy overall condition");
            else reasons.add("Moderate condition - monitor");

            TreeHealthAssessment h = ha.get();
            if (Boolean.TRUE.equals(h.getPestDamage())) { score += 2; reasons.add("Pest damage recorded"); }
            if (Boolean.TRUE.equals(h.getDiseaseSymptoms())) { score += 3; reasons.add("Disease symptoms recorded"); }
            if (h.getTrunkCondition() == TrunkCondition.POOR) { score += 2; reasons.add("Poor trunk condition (structural risk)"); }
            if (h.getBranchCondition() == BranchCondition.POOR) { score += 2; reasons.add("Poor branch condition (drop risk)"); }
            if (h.getLeafCondition() == LeafCondition.POOR) { score += 1; reasons.add("Poor leaf condition"); }

            String action;
            if (score >= 10) { action = "REMOVE"; remove++; }
            else if (score >= 6) { action = "REPLACE"; replace++; }
            else { action = "MONITOR"; monitor++; }

            Map<String, Object> item = new LinkedHashMap<>();
            item.put("tree_id", t.getId());
            item.put("tree_code", t.getTreeCode());
            item.put("species", t.getSpecies() != null
                    ? (t.getSpecies().getCommonName() != null ? t.getSpecies().getCommonName() : t.getSpecies().getScientificName())
                    : "Unidentified");
            item.put("scientific_name", t.getSpecies() != null ? t.getSpecies().getScientificName() : null);
            item.put("project_id", t.getProject().getId());
            item.put("project_name", t.getProject().getName());
            item.put("overall_condition", condition);
            item.put("score", score);
            item.put("action", action);
            item.put("reasons", reasons);
            item.put("assessed_at", h.getAssessedAt());
            carbonRepository.findFirstByTreeIdOrderByIdDesc(t.getId()).ifPresent(c ->
                    item.put("carbon_kg", c.getCarbonKg()));

            if (!"MONITOR".equals(action)) {
                Map<String, Object> replacement = suggestReplacement(t, allSpecies, speciesCounts, total);
                item.put("replacement", replacement);
            }
            candidates.add(item);
        }

        candidates.sort(Comparator.comparingInt((Map<String, Object> m) -> (int) m.get("score")).reversed());

        List<Map<String, Object>> plantingPlan = new ArrayList<>();
        for (TreeSpecies species : allSpecies) {
            long count = speciesCounts.getOrDefault(species.getId(), 0L);
            double share = 100.0 * count / total;
            Map<String, Object> row = new LinkedHashMap<>();
            row.put("species_id", species.getId());
            row.put("scientific_name", species.getScientificName());
            row.put("common_name", species.getCommonName());
            row.put("family", species.getFamily());
            row.put("native", species.getIsNative());
            row.put("trees", count);
            row.put("share_pct", BigDecimal.valueOf(share).setScale(1, RoundingMode.HALF_UP));
            row.put("over_represented", share > 30.0);
            row.put("recommended", share > 30.0 || (count == 0 && Boolean.TRUE.equals(species.getIsNative())));
            plantingPlan.add(row);
        }
        plantingPlan.sort(Comparator.comparingLong(r -> (long) r.get("trees")));

        Map<String, Object> summary = new LinkedHashMap<>();
        summary.put("assessed_trees", inScope.size());
        summary.put("remove", remove);
        summary.put("replace", replace);
        summary.put("monitor", monitor);

        Map<String, Object> out = new LinkedHashMap<>();
        out.put("scope_note", "Recommendations cover " + inScope.size() + " tree(s) in scope with a health assessment.");
        out.put("method_note",
                "Rule-based triage from the latest health assessment: overall condition, pest/disease, and poor "
                        + "trunk/branch/leaf condition. Scores of 10+ suggest removal, 6-9 replacement, 3-5 monitoring. "
                        + "A qualified arborist must confirm every removal decision on site.");
        out.put("project_id", projectId);
        out.put("project_name", projectId != null
                ? projectRepository.findById(projectId).map(Project::getName).orElse(null)
                : null);
        out.put("summary", summary);
        out.put("candidates", candidates);
        out.put("planting_plan", plantingPlan);
        return out;
    }

    private Map<String, Object> suggestReplacement(Tree removed, List<TreeSpecies> allSpecies,
                                                   Map<Long, Long> speciesCounts, long total) {
        String removedFamily = removed.getSpecies() != null ? removed.getSpecies().getFamily() : null;
        String removedScientific = removed.getSpecies() != null ? removed.getSpecies().getScientificName() : null;

        List<TreeSpecies> candidates = allSpecies.stream()
                .filter(s -> !s.getScientificName().equalsIgnoreCase(removedScientific))
                .filter(s -> removedFamily == null || s.getFamily() == null
                        || !s.getFamily().equalsIgnoreCase(removedFamily))
                .sorted(Comparator
                        .comparing((TreeSpecies s) -> speciesCounts.getOrDefault(s.getId(), 0L))
                        .thenComparing(s -> !Boolean.TRUE.equals(s.getIsNative())))
                .collect(Collectors.toList());

        if (candidates.isEmpty()) {
            candidates = allSpecies.stream()
                    .filter(s -> !s.getScientificName().equalsIgnoreCase(removedScientific))
                    .collect(Collectors.toList());
        }

        Map<String, Object> out = new LinkedHashMap<>();
        if (candidates.isEmpty()) {
            out.put("note", "No alternative species is available in the species list; add one before replanting.");
            return out;
        }

        TreeSpecies pick = candidates.get(0);
        long pickCount = speciesCounts.getOrDefault(pick.getId(), 0L);
        List<String> reasons = new ArrayList<>();
        reasons.add("Different plant family from the removed tree");
        if (Boolean.TRUE.equals(pick.getIsNative())) reasons.add("Native species");
        if (pickCount == 0) reasons.add("Not yet represented in this scope");
        else reasons.add(String.format(Locale.ROOT, "Low current share (%.1f%%)", 100.0 * pickCount / total));

        out.put("species_id", pick.getId());
        out.put("scientific_name", pick.getScientificName());
        out.put("common_name", pick.getCommonName());
        out.put("family", pick.getFamily());
        out.put("native", pick.getIsNative());
        out.put("reasons", reasons);
        out.put("alternatives", candidates.stream().skip(1).limit(3).map(TreeSpecies::getScientificName)
                .collect(Collectors.toList()));
        return out;
    }
}
