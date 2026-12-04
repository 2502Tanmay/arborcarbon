package com.arborcarbon.platform.controller;

import com.arborcarbon.platform.dto.CarbonDtos.*;
import com.arborcarbon.platform.entity.TreeSpecies;
import com.arborcarbon.platform.repository.TreeSpeciesRepository;
import com.arborcarbon.platform.service.AiService;
import com.arborcarbon.platform.service.AllometryService;
import com.arborcarbon.platform.service.SettingService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.*;

@RestController
@RequestMapping("/api")
@RequiredArgsConstructor
public class AiController {

    private final AiService aiService;
    private final AllometryService allometryService;
    private final TreeSpeciesRepository speciesRepository;
    private final SettingService settingService;

    @PostMapping("/ai/species")
    public ResponseEntity<Map<String, Object>> identifySpecies(@RequestBody Map<String, Object> body) {
        List<Map<String, String>> images = (List<Map<String, String>>) body.get("images");
        Map<String, Object> res = aiService.identifySpecies(images);
        if (res.containsKey("error")) {
            return ResponseEntity.status(HttpStatus.BAD_GATEWAY).body(res);
        }
        if (res.containsKey("top") && res.get("top") instanceof Map) {
            Map<String, Object> top = (Map<String, Object>) res.get("top");
            String sci = (String) top.get("scientific_name");
            speciesRepository.findByScientificNameIgnoreCase(sci).ifPresent(sp -> top.put("species_id", sp.getId()));
        }
        return ResponseEntity.ok(res);
    }

    @PostMapping("/ai/measurements")
    public ResponseEntity<Map<String, Object>> estimatePhotoMeasurements(@RequestBody Map<String, Object> body) {
        try {
            return ResponseEntity.ok(aiService.estimatePhotoMeasurements(body));
        } catch (IllegalArgumentException e) {
            Map<String, Object> error = new HashMap<>();
            error.put("error", "INVALID_PHOTO_MEASUREMENT_REQUEST");
            error.put("message", e.getMessage());
            return ResponseEntity.badRequest().body(error);
        } catch (IllegalStateException e) {
            Map<String, Object> error = new HashMap<>();
            error.put("error", "AI_MEASUREMENT_SERVICE_UNAVAILABLE");
            error.put("message", e.getMessage());
            return ResponseEntity.status(HttpStatus.SERVICE_UNAVAILABLE).body(error);
        }
    }

    @PostMapping("/ai/quality")
    public ResponseEntity<Map<String, Object>> checkQuality(@RequestBody Map<String, String> body) {
        return ResponseEntity.ok(aiService.checkQuality(body.get("data_base64")));
    }

    @PostMapping("/ai/health-suggest")
    public ResponseEntity<Map<String, Object>> suggestHealth(@RequestBody Map<String, Object> body) {
        return ResponseEntity.ok(aiService.suggestHealth(body));
    }

    @PostMapping("/carbon/estimate")
    public ResponseEntity<CarbonEstimateResponse> estimateCarbon(@RequestBody CarbonEstimateRequest req) {
        double height = req.getHeightM() != null ? req.getHeightM().doubleValue() : 5.0;
        double dbh;
        if (req.getDbhCm() != null && req.getDbhCm().doubleValue() > 0) {
            dbh = req.getDbhCm().doubleValue();
        } else if (req.getGirthCm() != null && req.getGirthCm().doubleValue() > 0) {
            dbh = allometryService.dbhFromGirth(req.getGirthCm().doubleValue());
        } else {
            dbh = 15.0;
        }

        TreeSpecies sp = req.getSpeciesId() != null ? speciesRepository.findById(req.getSpeciesId()).orElse(null) : null;
        Double density = sp != null && sp.getWoodDensityGcm3() != null ? sp.getWoodDensityGcm3().doubleValue() : null;
        Double inc = sp != null && sp.getDbhGrowthCmPerYear() != null ? sp.getDbhGrowthCmPerYear().doubleValue() : null;

        Map<String, Object> settings = settingService.getSettings();
        double rs = Double.parseDouble(String.valueOf(settings.get("root_shoot")));
        double cf = Double.parseDouble(String.valueOf(settings.get("carbon_fraction")));

        CarbonResultDto r = allometryService.estimateCarbon(dbh, height, density, inc, rs, cf, sp != null, false);
        AgeEstimateDto age = allometryService.estimateAge(dbh, inc);

        return ResponseEntity.ok(CarbonEstimateResponse.builder()
                .dbhCm(BigDecimal.valueOf(dbh).setScale(2, RoundingMode.HALF_UP))
                .carbon(r)
                .age(age)
                .build());
    }
}
