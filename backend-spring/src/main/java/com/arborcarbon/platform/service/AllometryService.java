package com.arborcarbon.platform.service;

import com.arborcarbon.platform.dto.CarbonDtos.*;
import org.springframework.stereotype.Service;

import java.math.BigDecimal;
import java.math.MathContext;
import java.math.RoundingMode;
import java.util.*;

@Service
public class AllometryService {

    public static final double CHAVE_COEFF = 0.0673;
    public static final double CHAVE_EXP = 0.976;
    public static final double DEFAULT_ROOT_SHOOT = 0.26;
    public static final double DEFAULT_CARBON_FRACTION = 0.47;
    public static final double CO2_PER_C = 44.0 / 12.0;
    public static final double DEFAULT_WOOD_DENSITY = 0.60;
    public static final double DEFAULT_DBH_GROWTH = 1.00;

    public double dbhFromGirth(double girthCm) {
        if (girthCm <= 0) throw new IllegalArgumentException("girthCm must be > 0");
        return girthCm / Math.PI;
    }

    public double aboveGroundBiomassKg(double dbhCm, double heightM, double woodDensity) {
        if (dbhCm <= 0 || heightM <= 0 || woodDensity <= 0) {
            throw new IllegalArgumentException("dbhCm, heightM and woodDensity must be > 0");
        }
        return CHAVE_COEFF * Math.pow(woodDensity * Math.pow(dbhCm, 2) * heightM, CHAVE_EXP);
    }

    public CarbonResultDto estimateCarbon(double dbhCm, double heightM, Double woodDensity,
                                          Double annualDbhIncrementCm, Double rootShoot,
                                          Double carbonFraction, boolean speciesKnown,
                                          boolean measurementsVerified) {
        List<String> notes = new ArrayList<>();
        if (woodDensity == null) {
            woodDensity = DEFAULT_WOOD_DENSITY;
            speciesKnown = false;
            notes.add("species wood density unknown; default 0.60 g/cm3 used");
        }
        if (annualDbhIncrementCm == null) {
            annualDbhIncrementCm = DEFAULT_DBH_GROWTH;
            notes.add("species growth rate unknown; default 1.0 cm/yr used");
        }
        if (rootShoot == null) rootShoot = DEFAULT_ROOT_SHOOT;
        if (carbonFraction == null) carbonFraction = DEFAULT_CARBON_FRACTION;

        double agb = aboveGroundBiomassKg(dbhCm, heightM, woodDensity);
        double bgb = agb * rootShoot;
        double total = agb + bgb;
        double carbon = total * carbonFraction;
        double co2e = carbon * CO2_PER_C;

        double f = (dbhCm + annualDbhIncrementCm) / dbhCm;
        double agbNext = aboveGroundBiomassKg(dbhCm + annualDbhIncrementCm, heightM * Math.pow(f, 0.5), woodDensity);
        double annual = Math.max(0.0, (agbNext - agb) * (1.0 + rootShoot) * carbonFraction * CO2_PER_C);

        String quality;
        if (speciesKnown && measurementsVerified) {
            quality = "HIGH";
        } else if (speciesKnown) {
            quality = "MEDIUM";
        } else {
            quality = "LOW";
        }

        Map<String, Object> params = new HashMap<>();
        params.put("carbon_fraction", carbonFraction);
        params.put("root_shoot", rootShoot);
        params.put("annual_dbh_increment_cm", annualDbhIncrementCm);
        params.put("height_growth", "height scaled by sqrt of relative DBH growth (assumption)");
        params.put("notes", notes);
        params.put("is_estimate", true);

        return CarbonResultDto.builder()
                .agbKg(BigDecimal.valueOf(agb).setScale(3, RoundingMode.HALF_UP))
                .bgbKg(BigDecimal.valueOf(bgb).setScale(3, RoundingMode.HALF_UP))
                .totalBiomassKg(BigDecimal.valueOf(total).setScale(3, RoundingMode.HALF_UP))
                .carbonKg(BigDecimal.valueOf(carbon).setScale(3, RoundingMode.HALF_UP))
                .co2eKg(BigDecimal.valueOf(co2e).setScale(3, RoundingMode.HALF_UP))
                .annualCo2eKg(BigDecimal.valueOf(annual).setScale(3, RoundingMode.HALF_UP))
                .method("Chave2014-Eq7 + root:shoot + IPCC carbon fraction")
                .woodDensityUsed(BigDecimal.valueOf(woodDensity).setScale(3, RoundingMode.HALF_UP))
                .dataQuality(quality)
                .parameters(params)
                .build();
    }

    public AgeEstimateDto estimateAge(double dbhCm, Double annualDbhIncrementCm) {
        boolean usedDefault = (annualDbhIncrementCm == null);
        double inc = usedDefault ? DEFAULT_DBH_GROWTH : annualDbhIncrementCm;
        double age = dbhCm / inc;

        return AgeEstimateDto.builder()
                .ageYears(BigDecimal.valueOf(age).setScale(1, RoundingMode.HALF_UP))
                .rangeYears(Arrays.asList(
                        BigDecimal.valueOf(age * 0.7).setScale(1, RoundingMode.HALF_UP),
                        BigDecimal.valueOf(age * 1.3).setScale(1, RoundingMode.HALF_UP)
                ))
                .method("DBH / species annual DBH increment (growth-factor method)")
                .usedDefaultGrowth(usedDefault)
                .confidence(usedDefault ? "LOW" : "MEDIUM")
                .isEstimate(true)
                .build();
    }
}
