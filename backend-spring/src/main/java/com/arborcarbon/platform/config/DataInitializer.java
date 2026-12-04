package com.arborcarbon.platform.config;

import com.arborcarbon.platform.entity.*;
import com.arborcarbon.platform.repository.*;
import lombok.RequiredArgsConstructor;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.CommandLineRunner;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.util.Arrays;
import java.util.List;

@Component
@RequiredArgsConstructor
public class DataInitializer implements CommandLineRunner {

    private final RoleRepository roleRepository;
    private final SettingRepository settingRepository;
    private final TreeSpeciesRepository speciesRepository;
    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;

    @Value("${app.admin.email:admin@utc.local}")
    private String adminEmail;

    @Value("${app.admin.password:Admin@123}")
    private String adminPassword;

    @Override
    @Transactional
    public void run(String... args) {
        // 1. Initialize Roles
        for (RoleName rName : RoleName.values()) {
            if (roleRepository.findByName(rName).isEmpty()) {
                roleRepository.save(Role.builder().name(rName).build());
            }
        }

        // 2. Initialize Settings
        if (settingRepository.findById("root_shoot").isEmpty()) {
            settingRepository.save(new Setting("root_shoot", "0.26"));
        }
        if (settingRepository.findById("carbon_fraction").isEmpty()) {
            settingRepository.save(new Setting("carbon_fraction", "0.47"));
        }

        // 3. Initialize Default Species
        List<TreeSpecies> defaultSpecies = Arrays.asList(
            TreeSpecies.builder().scientificName("Azadirachta indica").commonName("Neem").family("Meliaceae").woodDensityGcm3(new BigDecimal("0.690")).dbhGrowthCmPerYear(new BigDecimal("1.20")).isNative(true).referenceNote("density approx; growth assumed").build(),
            TreeSpecies.builder().scientificName("Ficus benghalensis").commonName("Banyan").family("Moraceae").woodDensityGcm3(new BigDecimal("0.520")).dbhGrowthCmPerYear(new BigDecimal("1.50")).isNative(true).referenceNote("density approx; growth assumed").build(),
            TreeSpecies.builder().scientificName("Ficus religiosa").commonName("Peepal").family("Moraceae").woodDensityGcm3(new BigDecimal("0.470")).dbhGrowthCmPerYear(new BigDecimal("1.40")).isNative(true).referenceNote("density approx; growth assumed").build(),
            TreeSpecies.builder().scientificName("Pongamia pinnata").commonName("Karanj (Indian Beech)").family("Fabaceae").woodDensityGcm3(new BigDecimal("0.650")).dbhGrowthCmPerYear(new BigDecimal("1.30")).isNative(true).referenceNote("density approx; growth assumed").build(),
            TreeSpecies.builder().scientificName("Cassia fistula").commonName("Amaltas (Golden Shower)").family("Fabaceae").woodDensityGcm3(new BigDecimal("0.700")).dbhGrowthCmPerYear(new BigDecimal("1.00")).isNative(true).referenceNote("density approx; growth assumed").build(),
            TreeSpecies.builder().scientificName("Saraca asoca").commonName("Ashoka").family("Fabaceae").woodDensityGcm3(new BigDecimal("0.600")).dbhGrowthCmPerYear(new BigDecimal("0.80")).isNative(true).referenceNote("default density; growth assumed").build(),
            TreeSpecies.builder().scientificName("Mangifera indica").commonName("Mango").family("Anacardiaceae").woodDensityGcm3(new BigDecimal("0.550")).dbhGrowthCmPerYear(new BigDecimal("1.10")).isNative(true).referenceNote("density approx; growth assumed").build(),
            TreeSpecies.builder().scientificName("Tamarindus indica").commonName("Tamarind").family("Fabaceae").woodDensityGcm3(new BigDecimal("0.750")).dbhGrowthCmPerYear(new BigDecimal("0.80")).isNative(true).referenceNote("density approx; growth assumed").build(),
            TreeSpecies.builder().scientificName("Delonix regia").commonName("Gulmohar").family("Fabaceae").woodDensityGcm3(new BigDecimal("0.600")).dbhGrowthCmPerYear(new BigDecimal("1.60")).isNative(false).referenceNote("default density; growth assumed").build(),
            TreeSpecies.builder().scientificName("Syzygium cumini").commonName("Jamun").family("Myrtaceae").woodDensityGcm3(new BigDecimal("0.650")).dbhGrowthCmPerYear(new BigDecimal("1.00")).isNative(true).referenceNote("density approx; growth assumed").build()
        );

        for (TreeSpecies s : defaultSpecies) {
            if (speciesRepository.findByScientificNameIgnoreCase(s.getScientificName()).isEmpty()) {
                speciesRepository.save(s);
            }
        }

        // 4. Initialize Platform Admin User
        Role adminRole = roleRepository.findByName(RoleName.ADMIN).orElse(null);
        if (adminRole != null && userRepository.findByEmailIgnoreCase(adminEmail).isEmpty()) {
            User admin = User.builder()
                    .fullName("Platform Administrator")
                    .email(adminEmail.toLowerCase())
                    .passwordHash(passwordEncoder.encode(adminPassword))
                    .role(adminRole)
                    .active(true)
                    .organization(null)
                    .build();
            userRepository.save(admin);
        }
    }
}
