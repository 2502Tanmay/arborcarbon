"""
Biomass, carbon and age estimation - pure Python, no web/ML dependencies, fully unit-tested.

METHODS (all values are ESTIMATES, never measurements):
  AGB  : Chave et al. (2014), Global Change Biology 20:3177-3190, Eq. 7
         AGB[kg] = 0.0673 * (rho * D^2 * H) ** 0.976
         rho = wood density (g/cm3), D = DBH (cm), H = total height (m).
         Pan-tropical model; accuracy for individual open-grown urban trees is limited.
  BGB  : root:shoot ratio. IPCC 2006 Guidelines Vol.4 Table 4.4 gives defaults of roughly 0.20-0.37
         depending on forest type/biomass; platform default 0.26 (configurable, VERIFY for your region).
  C    : carbon fraction 0.47 of dry biomass (IPCC 2006 default for tropical/subtropical species).
  CO2e : C * 44/12 (molecular weight ratio CO2:C).
  Annual sequestration: biomass at (DBH + annual DBH increment, H grown by same relative factor)
         minus current biomass, converted to CO2e. Increment is a per-species ASSUMPTION.
  Age  : DBH / annual DBH increment (growth-factor method). Rough; use known age when available.
"""
from __future__ import annotations
import math
from dataclasses import dataclass, asdict

CHAVE_COEFF, CHAVE_EXP = 0.0673, 0.976
DEFAULT_ROOT_SHOOT = 0.26
DEFAULT_CARBON_FRACTION = 0.47
CO2_PER_C = 44.0 / 12.0
DEFAULT_WOOD_DENSITY = 0.60
DEFAULT_DBH_GROWTH = 1.00          # cm/year
STANDARD_GIRTH_HEIGHT_M = 1.37     # breast height used in the survey protocol


def dbh_from_girth(girth_cm: float) -> float:
    """DBH = girth / pi  (girth measured at 1.37 m above ground)."""
    if girth_cm <= 0:
        raise ValueError("girth_cm must be > 0")
    return girth_cm / math.pi


def above_ground_biomass_kg(dbh_cm: float, height_m: float, wood_density: float) -> float:
    if dbh_cm <= 0 or height_m <= 0 or wood_density <= 0:
        raise ValueError("dbh_cm, height_m and wood_density must be > 0")
    return CHAVE_COEFF * (wood_density * dbh_cm ** 2 * height_m) ** CHAVE_EXP


@dataclass
class CarbonResult:
    agb_kg: float
    bgb_kg: float
    total_biomass_kg: float
    carbon_kg: float
    co2e_kg: float
    annual_co2e_kg: float
    method: str
    wood_density_used: float
    data_quality: str
    parameters: dict

    def to_dict(self) -> dict:
        return asdict(self)


def estimate_carbon(dbh_cm: float, height_m: float, wood_density: float | None = None,
                    annual_dbh_increment_cm: float | None = None,
                    root_shoot: float = DEFAULT_ROOT_SHOOT,
                    carbon_fraction: float = DEFAULT_CARBON_FRACTION,
                    species_known: bool = True, measurements_verified: bool = False) -> CarbonResult:
    notes = []
    if wood_density is None:
        wood_density, species_known = DEFAULT_WOOD_DENSITY, False
        notes.append("species wood density unknown; default 0.60 g/cm3 used")
    if annual_dbh_increment_cm is None:
        annual_dbh_increment_cm = DEFAULT_DBH_GROWTH
        notes.append("species growth rate unknown; default 1.0 cm/yr used")

    agb = above_ground_biomass_kg(dbh_cm, height_m, wood_density)
    bgb = agb * root_shoot
    total = agb + bgb
    carbon = total * carbon_fraction
    co2e = carbon * CO2_PER_C

    # next-year state: DBH grows by increment; height scaled by the same relative factor (conservative-simple)
    f = (dbh_cm + annual_dbh_increment_cm) / dbh_cm
    agb_next = above_ground_biomass_kg(dbh_cm + annual_dbh_increment_cm, height_m * f ** 0.5, wood_density)
    annual = max(0.0, (agb_next - agb) * (1 + root_shoot) * carbon_fraction * CO2_PER_C)

    if species_known and measurements_verified:
        quality = "HIGH"
    elif species_known:
        quality = "MEDIUM"
    else:
        quality = "LOW"

    return CarbonResult(
        agb_kg=round(agb, 3), bgb_kg=round(bgb, 3), total_biomass_kg=round(total, 3),
        carbon_kg=round(carbon, 3), co2e_kg=round(co2e, 3), annual_co2e_kg=round(annual, 3),
        method="Chave2014-Eq7 + root:shoot + IPCC carbon fraction",
        wood_density_used=wood_density, data_quality=quality,
        parameters={"carbon_fraction": carbon_fraction, "root_shoot": root_shoot,
                    "annual_dbh_increment_cm": annual_dbh_increment_cm,
                    "height_growth": "height scaled by sqrt of relative DBH growth (assumption)",
                    "notes": notes, "is_estimate": True})


def estimate_age(dbh_cm: float, annual_dbh_increment_cm: float | None = None) -> dict:
    inc = annual_dbh_increment_cm or DEFAULT_DBH_GROWTH
    age = dbh_cm / inc
    return {"age_years": round(age, 1), "range_years": [round(age * 0.7, 1), round(age * 1.3, 1)],
            "method": "DBH / species annual DBH increment (growth-factor method)",
            "used_default_growth": annual_dbh_increment_cm is None,
            "confidence": "LOW" if annual_dbh_increment_cm is None else "MEDIUM",
            "is_estimate": True}
