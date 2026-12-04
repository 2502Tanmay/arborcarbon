-- Reference species. wood_density: approximate Global Wood Density Database values - VERIFY before publication.
-- dbh_growth_cm_per_year: ASSUMED urban growth rates for age estimation - calibrate with local data.
USE urban_tree_carbon;
INSERT INTO tree_species(scientific_name,common_name,family,wood_density_g_cm3,dbh_growth_cm_per_year,is_native,reference_note) VALUES
('Azadirachta indica','Neem','Meliaceae',0.690,1.20,TRUE,'density approx; growth assumed'),
('Ficus benghalensis','Banyan','Moraceae',0.520,1.50,TRUE,'density approx; growth assumed'),
('Ficus religiosa','Peepal','Moraceae',0.470,1.40,TRUE,'density approx; growth assumed'),
('Pongamia pinnata','Karanj (Indian Beech)','Fabaceae',0.650,1.30,TRUE,'density approx; growth assumed'),
('Cassia fistula','Amaltas (Golden Shower)','Fabaceae',0.700,1.00,TRUE,'density approx; growth assumed'),
('Saraca asoca','Ashoka','Fabaceae',0.600,0.80,TRUE,'default density; growth assumed'),
('Mangifera indica','Mango','Anacardiaceae',0.550,1.10,TRUE,'density approx; growth assumed'),
('Tamarindus indica','Tamarind','Fabaceae',0.750,0.80,TRUE,'density approx; growth assumed'),
('Delonix regia','Gulmohar','Fabaceae',0.600,1.60,FALSE,'default density; growth assumed'),
('Syzygium cumini','Jamun','Myrtaceae',0.650,1.00,TRUE,'density approx; growth assumed');
