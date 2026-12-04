package com.arborcarbon.platform.service;

import com.arborcarbon.platform.entity.*;
import com.arborcarbon.platform.exception.ApiException;
import com.arborcarbon.platform.repository.*;
import com.lowagie.text.Document;
import com.lowagie.text.Element;
import com.lowagie.text.Font;
import com.lowagie.text.PageSize;
import com.lowagie.text.Paragraph;
import com.lowagie.text.pdf.PdfPCell;
import com.lowagie.text.pdf.PdfPTable;
import com.lowagie.text.pdf.PdfWriter;
import com.opencsv.CSVWriter;
import lombok.RequiredArgsConstructor;
import org.apache.poi.ss.usermodel.*;
import org.apache.poi.xssf.usermodel.XSSFWorkbook;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.io.ByteArrayOutputStream;
import java.io.OutputStreamWriter;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.nio.charset.StandardCharsets;
import java.util.*;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
public class ReportService {

    private final ReportRepository reportRepository;
    private final TreeRepository treeRepository;
    private final ProjectRepository projectRepository;
    private final TreeLocationRepository locationRepository;
    private final TreeMeasurementRepository measurementRepository;
    private final TreeHealthAssessmentRepository healthRepository;
    private final CarbonAssessmentRepository carbonRepository;
    private final SettingService settingService;
    private final AuditService auditService;

    @Transactional(readOnly = true)
    public List<Map<String, Object>> getReportHistory(User currentUser) {
        String role = currentUser.getRole().getName().name();
        List<Report> list = "ADMIN".equals(role) ?
                reportRepository.findAllWithUserDesc() :
                reportRepository.findByOrganizationIdWithUserDesc(currentUser.getOrganization().getId());

        return list.stream().map(r -> {
            Map<String, Object> map = new HashMap<>();
            map.put("id", r.getId());
            map.put("report_type", r.getReportType().name());
            map.put("format", r.getFormat().name());
            map.put("project_id", r.getProject() != null ? r.getProject().getId() : null);
            map.put("project_name", r.getProject() != null ? r.getProject().getName() : null);
            map.put("generated_at", r.getGeneratedAt());
            map.put("generated_by_name", r.getGeneratedBy().getFullName());
            return map;
        }).collect(Collectors.toList());
    }

    @Transactional
    public byte[] downloadReport(User currentUser, String typeStr, String formatStr, Long projectId) {
        ReportType type;
        ReportFormat format;
        try {
            type = ReportType.valueOf(typeStr.toUpperCase());
            format = ReportFormat.valueOf(formatStr.toUpperCase());
        } catch (Exception e) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "VALIDATION", "type and format are required and must be valid");
        }

        ReportModel model = buildModel(currentUser, type, projectId);

        byte[] data;
        switch (format) {
            case CSV: data = generateCsv(model); break;
            case XLSX: data = generateXlsx(model); break;
            case PDF: data = generatePdf(model); break;
            default: throw new ApiException(HttpStatus.BAD_REQUEST, "VALIDATION", "Unsupported format");
        }

        Report report = Report.builder()
                .organization(currentUser.getOrganization())
                .project(projectId != null ? projectRepository.findById(projectId).orElse(null) : null)
                .reportType(type)
                .format(format)
                .generatedBy(currentUser)
                .build();
        reportRepository.save(report);

        auditService.log(currentUser, "REPORT", "report", projectId, type + "." + format);
        return data;
    }

    // ------------------------------------------------------------------
    // Data assembly
    // ------------------------------------------------------------------

    private List<Tree> scopedTrees(User user, Long projectId) {
        String role = user.getRole().getName().name();
        return treeRepository.findAll().stream()
                .filter(t -> {
                    if ("ADMIN".equals(role)) return true;
                    if (!t.getOrganization().getId().equals(user.getOrganization().getId())) return false;
                    if ("VIEWER".equals(role)) return t.getStatus() == TreeStatus.APPROVED;
                    return true;
                })
                .filter(t -> projectId == null || t.getProject().getId().equals(projectId))
                .collect(Collectors.toList());
    }

    private ReportModel buildModel(User user, ReportType type, Long projectId) {
        List<Tree> trees = scopedTrees(user, projectId);
        trees.sort(Comparator.comparing(Tree::getTreeCode, Comparator.nullsLast(Comparator.naturalOrder())));

        ReportModel model = new ReportModel();
        model.title = typeLabel(type) + " Report";
        model.generated = "Generated: " + new Date();
        String projectName = projectId != null
                ? projectRepository.findById(projectId).map(Project::getName).orElse("Unknown project")
                : null;
        model.scope = projectName != null ? "Project: " + projectName : "All projects";
        model.scope += " | " + trees.size() + " tree(s) in scope";

        switch (type) {
            case INVENTORY -> inventory(model, trees);
            case SPECIES_DIVERSITY -> speciesDiversity(model, trees);
            case HEALTH -> health(model, trees);
            case BIOMASS -> biomass(model, trees);
            case CARBON_STORAGE -> carbonStorage(model, trees);
            case ANNUAL_SEQUESTRATION -> annualSequestration(model, trees);
            case PROJECT_PERFORMANCE -> projectPerformance(model, trees);
        }

        model.methods = methodsAndQuality(model, trees);
        return model;
    }

    private void inventory(ReportModel m, List<Tree> trees) {
        m.headers = List.of("Tree Code", "Scientific name", "Common name", "Project", "City", "Area",
                "Status", "Health", "Height (m)", "DBH (cm)", "Measured on", "Carbon (kg C)", "Registered by");
        for (Tree t : trees) {
            Optional<TreeMeasurement> meas = measurementRepository.findFirstByTreeIdOrderByIdDesc(t.getId());
            Optional<TreeHealthAssessment> ha = healthRepository.findFirstByTreeIdOrderByIdDesc(t.getId());
            Optional<CarbonAssessment> ca = carbonRepository.findFirstByTreeIdOrderByIdDesc(t.getId());
            m.rows.add(List.of(
                    nz(t.getTreeCode()),
                    t.getSpecies() != null ? nz(t.getSpecies().getScientificName()) : "Unidentified",
                    t.getSpecies() != null ? nz(t.getSpecies().getCommonName()) : "",
                    nz(t.getProject().getName()),
                    nz(t.getCity()),
                    nz(t.getArea()),
                    t.getStatus().name(),
                    ha.map(h -> h.getOverallCondition().name()).orElse("Not assessed"),
                    meas.map(x -> num(x.getHeightM(), 2)).orElse(""),
                    meas.map(x -> num(x.getDbhCm(), 2)).orElse(""),
                    meas.map(x -> x.getMeasuredOn() != null ? x.getMeasuredOn().toString() : "").orElse(""),
                    ca.map(x -> num(x.getCarbonKg(), 2)).orElse(""),
                    nz(t.getRegisteredBy() != null ? t.getRegisteredBy().getFullName() : null)
            ));
        }
    }

    private void speciesDiversity(ReportModel m, List<Tree> trees) {
        m.headers = List.of("Species", "Scientific name", "Family", "Trees", "Share (%)",
                "Avg DBH (cm)", "Avg height (m)", "Carbon (kg C)", "Native");
        Map<String, List<Tree>> bySpecies = new LinkedHashMap<>();
        for (Tree t : trees) {
            String key = t.getSpecies() != null
                    ? (t.getSpecies().getCommonName() != null ? t.getSpecies().getCommonName()
                        : t.getSpecies().getScientificName())
                    : "Unidentified";
            bySpecies.computeIfAbsent(key, k -> new ArrayList<>()).add(t);
        }
        int total = Math.max(1, trees.size());
        bySpecies.entrySet().stream()
                .sorted((a, b) -> Integer.compare(b.getValue().size(), a.getValue().size()))
                .forEach(e -> {
                    List<Tree> group = e.getValue();
                    double dbh = 0, height = 0, carbon = 0;
                    int nDbh = 0, nHeight = 0;
                    TreeSpecies sp = null;
                    for (Tree t : group) {
                        if (sp == null) sp = t.getSpecies();
                        Optional<TreeMeasurement> meas = measurementRepository.findFirstByTreeIdOrderByIdDesc(t.getId());
                        if (meas.isPresent()) {
                            if (meas.get().getDbhCm() != null) { dbh += meas.get().getDbhCm().doubleValue(); nDbh++; }
                            if (meas.get().getHeightM() != null) { height += meas.get().getHeightM().doubleValue(); nHeight++; }
                        }
                        carbon += carbonRepository.findFirstByTreeIdOrderByIdDesc(t.getId())
                                .map(c -> c.getCarbonKg().doubleValue()).orElse(0.0);
                    }
                    m.rows.add(List.of(
                            e.getKey(),
                            sp != null ? nz(sp.getScientificName()) : "",
                            sp != null ? nz(sp.getFamily()) : "",
                            String.valueOf(group.size()),
                            String.format(Locale.ROOT, "%.1f", 100.0 * group.size() / total),
                            nDbh > 0 ? String.format(Locale.ROOT, "%.2f", dbh / nDbh) : "",
                            nHeight > 0 ? String.format(Locale.ROOT, "%.2f", height / nHeight) : "",
                            String.format(Locale.ROOT, "%.2f", carbon),
                            sp != null && Boolean.TRUE.equals(sp.getIsNative()) ? "Yes"
                                    : sp != null && sp.getIsNative() != null ? "No" : ""
                    ));
                });
    }

    private void health(ReportModel m, List<Tree> trees) {
        m.headers = List.of("Tree Code", "Species", "Project", "Overall", "Leaf", "Branch", "Trunk",
                "Pest damage", "Disease symptoms", "Data source", "Assessed by", "Assessed at", "Notes");
        for (Tree t : trees) {
            Optional<TreeHealthAssessment> ha = healthRepository.findFirstByTreeIdOrderByIdDesc(t.getId());
            if (ha.isEmpty()) {
                m.rows.add(List.of(nz(t.getTreeCode()),
                        t.getSpecies() != null ? nz(t.getSpecies().getScientificName()) : "Unidentified",
                        nz(t.getProject().getName()), "Not assessed", "", "", "", "", "", "", "", "", ""));
                continue;
            }
            TreeHealthAssessment h = ha.get();
            m.rows.add(List.of(
                    nz(t.getTreeCode()),
                    t.getSpecies() != null ? nz(t.getSpecies().getScientificName()) : "Unidentified",
                    nz(t.getProject().getName()),
                    h.getOverallCondition().name(),
                    h.getLeafCondition().name(),
                    h.getBranchCondition().name(),
                    h.getTrunkCondition().name(),
                    Boolean.TRUE.equals(h.getPestDamage()) ? "Yes" : "No",
                    Boolean.TRUE.equals(h.getDiseaseSymptoms()) ? "Yes" : "No",
                    h.getDataSource() != null ? h.getDataSource().name() : "",
                    nz(h.getAssessedBy() != null ? h.getAssessedBy().getFullName() : null),
                    h.getAssessedAt() != null ? h.getAssessedAt().toString() : "",
                    nz(h.getNotes())
            ));
        }
    }

    private void biomass(ReportModel m, List<Tree> trees) {
        m.headers = List.of("Tree Code", "Species", "Project", "ABG (kg)", "BGB (kg)",
                "Total biomass (kg)", "Carbon (kg C)", "CO2e (kg)", "Data quality", "Calculated at");
        for (Tree t : trees) {
            Optional<CarbonAssessment> ca = carbonRepository.findFirstByTreeIdOrderByIdDesc(t.getId());
            if (ca.isEmpty()) continue;
            CarbonAssessment c = ca.get();
            m.rows.add(List.of(
                    nz(t.getTreeCode()),
                    t.getSpecies() != null ? nz(t.getSpecies().getScientificName()) : "Unidentified",
                    nz(t.getProject().getName()),
                    num(c.getAgbKg(), 2), num(c.getBgbKg(), 2), num(c.getTotalBiomassKg(), 2),
                    num(c.getCarbonKg(), 2), num(c.getCo2eKg(), 2),
                    c.getDataQuality() != null ? c.getDataQuality().name() : "",
                    c.getCalculatedAt() != null ? c.getCalculatedAt().toString() : ""
            ));
        }
    }

    private void carbonStorage(ReportModel m, List<Tree> trees) {
        m.headers = List.of("Tree Code", "Species", "Project", "Total biomass (kg)", "Carbon (kg C)",
                "CO2e (kg)", "Wood density (g/cm3)", "Method", "Data quality", "Calculated at");
        for (Tree t : trees) {
            Optional<CarbonAssessment> ca = carbonRepository.findFirstByTreeIdOrderByIdDesc(t.getId());
            if (ca.isEmpty()) continue;
            CarbonAssessment c = ca.get();
            m.rows.add(List.of(
                    nz(t.getTreeCode()),
                    t.getSpecies() != null ? nz(t.getSpecies().getScientificName()) : "Unidentified",
                    nz(t.getProject().getName()),
                    num(c.getTotalBiomassKg(), 2), num(c.getCarbonKg(), 2), num(c.getCo2eKg(), 2),
                    c.getWoodDensityUsed() != null ? num(c.getWoodDensityUsed(), 3) : "",
                    nz(c.getMethod()),
                    c.getDataQuality() != null ? c.getDataQuality().name() : "",
                    c.getCalculatedAt() != null ? c.getCalculatedAt().toString() : ""
            ));
        }
    }

    private void annualSequestration(ReportModel m, List<Tree> trees) {
        m.headers = List.of("Tree Code", "Species", "Project", "Annual CO2e (kg/yr)", "Carbon stored (kg C)",
                "DBH (cm)", "DBH growth (cm/yr)", "Estimated age (yr)", "Data quality");
        for (Tree t : trees) {
            Optional<CarbonAssessment> ca = carbonRepository.findFirstByTreeIdOrderByIdDesc(t.getId());
            if (ca.isEmpty()) continue;
            CarbonAssessment c = ca.get();
            Optional<TreeMeasurement> meas = measurementRepository.findFirstByTreeIdOrderByIdDesc(t.getId());
            Double growth = t.getSpecies() != null && t.getSpecies().getDbhGrowthCmPerYear() != null
                    ? t.getSpecies().getDbhGrowthCmPerYear().doubleValue() : null;
            m.rows.add(List.of(
                    nz(t.getTreeCode()),
                    t.getSpecies() != null ? nz(t.getSpecies().getScientificName()) : "Unidentified",
                    nz(t.getProject().getName()),
                    num(c.getAnnualCo2eKg(), 2),
                    num(c.getCarbonKg(), 2),
                    meas.map(x -> num(x.getDbhCm(), 2)).orElse(""),
                    growth != null ? String.format(Locale.ROOT, "%.2f", growth) : "default 1.00",
                    meas.map(x -> num(x.getAgeYears(), 1)).orElse(""),
                    c.getDataQuality() != null ? c.getDataQuality().name() : ""
            ));
        }
    }

    private void projectPerformance(ReportModel m, List<Tree> trees) {
        m.headers = List.of("Project", "Status", "Target trees", "Registered trees", "Progress (%)",
                "Carbon (kg C)", "CO2e (kg)", "Avg carbon/tree (kg)");
        Map<Long, List<Tree>> byProject = new LinkedHashMap<>();
        for (Tree t : trees) byProject.computeIfAbsent(t.getProject().getId(), k -> new ArrayList<>()).add(t);

        List<Project> projects = projectRepository.findAll().stream()
                .filter(p -> byProject.containsKey(p.getId()))
                .sorted(Comparator.comparing(Project::getName))
                .collect(Collectors.toList());

        for (Project p : projects) {
            List<Tree> group = byProject.get(p.getId());
            double carbon = 0, co2 = 0;
            for (Tree t : group) {
                Optional<CarbonAssessment> ca = carbonRepository.findFirstByTreeIdOrderByIdDesc(t.getId());
                carbon += ca.map(c -> c.getCarbonKg().doubleValue()).orElse(0.0);
                co2 += ca.map(c -> c.getCo2eKg().doubleValue()).orElse(0.0);
            }
            String progress = p.getTargetTreeCount() != null && p.getTargetTreeCount() > 0
                    ? String.format(Locale.ROOT, "%.1f", 100.0 * group.size() / p.getTargetTreeCount()) : "";
            m.rows.add(List.of(
                    nz(p.getName()),
                    p.getStatus().name(),
                    p.getTargetTreeCount() != null ? String.valueOf(p.getTargetTreeCount()) : "",
                    String.valueOf(group.size()),
                    progress,
                    String.format(Locale.ROOT, "%.2f", carbon),
                    String.format(Locale.ROOT, "%.2f", co2),
                    group.isEmpty() ? "" : String.format(Locale.ROOT, "%.2f", carbon / group.size())
            ));
        }
    }

    private List<String> methodsAndQuality(ReportModel m, List<Tree> trees) {
        Map<String, Object> settings = settingService.getSettings();
        String rs = String.valueOf(settings.getOrDefault("root_shoot", "0.26"));
        String cf = String.valueOf(settings.getOrDefault("carbon_fraction", "0.47"));

        Map<String, Long> quality = new HashMap<>();
        for (Tree t : trees) {
            String q = carbonRepository.findFirstByTreeIdOrderByIdDesc(t.getId())
                    .map(c -> c.getDataQuality() != null ? c.getDataQuality().name() : "UNKNOWN")
                    .orElse("NO_CALCULATION");
            quality.merge(q, 1L, Long::sum);
        }

        List<String> lines = new ArrayList<>();
        lines.add("METHODS");
        lines.add("Above-ground biomass: AGB[kg] = 0.0673 * (rho * DBH^2 * H)^0.976 (Chave et al. 2014, Global Change Biology 20:3177-3190, Eq. 7).");
        lines.add("rho = species wood density (g/cm3), DBH = diameter at breast height (cm), H = total tree height (m).");
        lines.add("Below-ground biomass: BGB = AGB * root:shoot ratio (" + rs + ", IPCC 2006 default, configurable).");
        lines.add("Carbon: C = (AGB + BGB) * carbon fraction (" + cf + ", IPCC default).");
        lines.add("CO2 equivalent: CO2e = C * 44/12.");
        lines.add("Annual sequestration: biomass gain after one year of the species' assumed DBH increment, converted to CO2e.");
        lines.add("Tree age: DBH / species annual DBH increment (growth-factor method), or the surveyed known age when supplied.");
        lines.add("All biomass, carbon, CO2e, sequestration and age values are MODEL ESTIMATES, not direct measurements.");
        lines.add("");
        lines.add("DATA QUALITY");
        lines.add("HIGH = known species parameters and a manager-verified measurement.");
        lines.add("MEDIUM = known species parameters, measurement not yet verified.");
        lines.add("LOW = one or more default parameters were used because the species values are unknown.");
        lines.add("Distribution in this report:");
        if (quality.isEmpty()) {
            lines.add("- No carbon calculations available for the trees in scope.");
        } else {
            quality.entrySet().stream()
                    .sorted(Map.Entry.comparingByKey())
                    .forEach(e -> lines.add("- " + e.getKey() + ": " + e.getValue() + " tree(s)"));
        }
        lines.add("Wood density and annual DBH growth are per-species assumptions; review them in Settings > Species before publishing figures.");
        return lines;
    }

    // ------------------------------------------------------------------
    // Renderers
    // ------------------------------------------------------------------

    private byte[] generateCsv(ReportModel m) {
        ByteArrayOutputStream baos = new ByteArrayOutputStream();
        try (CSVWriter writer = new CSVWriter(new OutputStreamWriter(baos, StandardCharsets.UTF_8))) {
            writer.writeNext(new String[]{m.title});
            writer.writeNext(new String[]{m.generated});
            writer.writeNext(new String[]{m.scope});
            writer.writeNext(new String[]{});
            writer.writeNext(m.headers.toArray(new String[0]));
            for (List<String> row : m.rows) writer.writeNext(row.toArray(new String[0]));
            writer.writeNext(new String[]{});
            for (String line : m.methods) writer.writeNext(new String[]{line});
        } catch (Exception e) {
            throw new RuntimeException("Error generating CSV", e);
        }
        return baos.toByteArray();
    }

    private byte[] generateXlsx(ReportModel m) {
        try (Workbook workbook = new XSSFWorkbook(); ByteArrayOutputStream baos = new ByteArrayOutputStream()) {
            Sheet sheet = workbook.createSheet("Data");
            CellStyle headerStyle = workbook.createCellStyle();
            org.apache.poi.ss.usermodel.Font bold = workbook.createFont();
            bold.setBold(true);
            headerStyle.setFont(bold);

            Row titleRow = sheet.createRow(0);
            titleRow.createCell(0).setCellValue(m.title);
            sheet.createRow(1).createCell(0).setCellValue(m.generated);
            sheet.createRow(2).createCell(0).setCellValue(m.scope);

            Row header = sheet.createRow(4);
            for (int c = 0; c < m.headers.size(); c++) {
                Cell cell = header.createCell(c);
                cell.setCellValue(m.headers.get(c));
                cell.setCellStyle(headerStyle);
            }

            int rIdx = 5;
            for (List<String> row : m.rows) {
                Row r = sheet.createRow(rIdx++);
                for (int c = 0; c < row.size(); c++) r.createCell(c).setCellValue(row.get(c));
            }
            for (int c = 0; c < Math.min(m.headers.size(), 20); c++) sheet.autoSizeColumn(c);

            Sheet methodsSheet = workbook.createSheet("Methods & Data Quality");
            int mi = 0;
            for (String line : m.methods) methodsSheet.createRow(mi++).createCell(0).setCellValue(line);
            methodsSheet.setColumnWidth(0, 14000);

            workbook.write(baos);
            return baos.toByteArray();
        } catch (Exception e) {
            throw new RuntimeException("Error generating XLSX", e);
        }
    }

    private byte[] generatePdf(ReportModel m) {
        try (ByteArrayOutputStream baos = new ByteArrayOutputStream()) {
            Document document = new Document(PageSize.A4.rotate());
            PdfWriter.getInstance(document, baos);
            document.open();

            Paragraph title = new Paragraph(m.title, new Font(Font.HELVETICA, 16, Font.BOLD));
            document.add(title);
            document.add(new Paragraph(m.generated));
            document.add(new Paragraph(m.scope));
            document.add(new Paragraph(" "));

            PdfPTable table = new PdfPTable(Math.max(1, m.headers.size()));
            table.setWidthPercentage(100);
            table.setHeaderRows(1);
            for (String h : m.headers) {
                PdfPCell cell = new PdfPCell(new Paragraph(h, new Font(Font.HELVETICA, 8, Font.BOLD)));
                table.addCell(cell);
            }
            for (List<String> row : m.rows) {
                for (String value : row) {
                    table.addCell(new Paragraph(value != null ? value : "", new Font(Font.HELVETICA, 7)));
                }
            }

            document.add(table);
            document.add(new Paragraph(" "));

            Paragraph methodsHeading = new Paragraph("Methods & data quality", new Font(Font.HELVETICA, 12, Font.BOLD));
            methodsHeading.setAlignment(Element.ALIGN_LEFT);
            document.add(methodsHeading);
            for (String line : m.methods) {
                document.add(new Paragraph(line, new Font(Font.HELVETICA, 8)));
            }

            document.close();
            return baos.toByteArray();
        } catch (Exception e) {
            throw new RuntimeException("Error generating PDF", e);
        }
    }

    // ------------------------------------------------------------------
    // Helpers
    // ------------------------------------------------------------------

    private static String typeLabel(ReportType type) {
        return switch (type) {
            case INVENTORY -> "Tree inventory";
            case SPECIES_DIVERSITY -> "Species diversity";
            case HEALTH -> "Tree health";
            case BIOMASS -> "Biomass";
            case CARBON_STORAGE -> "Carbon storage";
            case ANNUAL_SEQUESTRATION -> "Annual sequestration";
            case PROJECT_PERFORMANCE -> "Project performance";
        };
    }

    private static String num(BigDecimal value, int scale) {
        if (value == null) return "";
        return value.setScale(scale, RoundingMode.HALF_UP).toPlainString();
    }

    private static String nz(String value) {
        return value != null ? value : "";
    }

    private static class ReportModel {
        String title;
        String generated;
        String scope;
        List<String> headers = new ArrayList<>();
        List<List<String>> rows = new ArrayList<>();
        List<String> methods = new ArrayList<>();
    }
}
