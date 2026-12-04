import math, os, sys, unittest
sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))
from app.allometry import *

class AllometryTests(unittest.TestCase):
    def test_dbh_matches_reference_screenshot(self):
        # Reference prototype screenshot: girth 125 cm -> DBH 39.79 cm
        self.assertAlmostEqual(dbh_from_girth(125), 39.79, places=2)

    def test_agb_hand_calculation(self):
        # rho=0.69, D=39.79, H=16.4  -> 0.0673*(0.69*39.79^2*16.4)^0.976
        expected = 0.0673 * (0.69 * 39.79**2 * 16.4) ** 0.976
        self.assertAlmostEqual(above_ground_biomass_kg(39.79, 16.4, 0.69), expected, places=6)

    def test_chain_is_consistent(self):
        r = estimate_carbon(39.79, 16.4, 0.69, 1.2)
        self.assertAlmostEqual(r.total_biomass_kg, r.agb_kg + r.bgb_kg, delta=0.002)
        self.assertAlmostEqual(r.carbon_kg, r.total_biomass_kg * 0.47, delta=0.002)
        self.assertAlmostEqual(r.co2e_kg, r.carbon_kg * 44 / 12, delta=0.003)
        self.assertGreater(r.annual_co2e_kg, 0)
        self.assertEqual(r.data_quality, "MEDIUM")

    def test_reproducible(self):
        self.assertEqual(estimate_carbon(30, 12, 0.6).to_dict(), estimate_carbon(30, 12, 0.6).to_dict())

    def test_bigger_tree_stores_more(self):
        self.assertGreater(estimate_carbon(50, 15, .6).carbon_kg, estimate_carbon(20, 15, .6).carbon_kg)

    def test_unknown_species_is_low_quality_and_flagged(self):
        r = estimate_carbon(30, 10)
        self.assertEqual(r.data_quality, "LOW"); self.assertTrue(r.parameters["notes"])

    def test_verified_known_is_high(self):
        self.assertEqual(estimate_carbon(30, 10, .6, 1.0, measurements_verified=True).data_quality, "HIGH")

    def test_invalid_inputs(self):
        for bad in [(0, 10, .6), (10, 0, .6), (10, 10, 0)]:
            with self.assertRaises(ValueError): above_ground_biomass_kg(*bad)
        with self.assertRaises(ValueError): dbh_from_girth(-1)

    def test_age(self):
        a = estimate_age(39.79, 1.2)
        self.assertAlmostEqual(a["age_years"], 33.2, places=1)
        self.assertEqual(a["confidence"], "MEDIUM")
        self.assertEqual(estimate_age(20)["confidence"], "LOW")

if __name__ == "__main__":
    unittest.main(verbosity=2)
