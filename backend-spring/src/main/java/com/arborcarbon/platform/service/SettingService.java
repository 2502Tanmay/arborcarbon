package com.arborcarbon.platform.service;

import com.arborcarbon.platform.entity.Setting;
import com.arborcarbon.platform.entity.User;
import com.arborcarbon.platform.exception.ApiException;
import com.arborcarbon.platform.repository.SettingRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.HashMap;
import java.util.Map;

@Service
@RequiredArgsConstructor
public class SettingService {

    private final SettingRepository settingRepository;
    private final AuditService auditService;

    @Transactional(readOnly = true)
    public Map<String, Object> getSettings() {
        Map<String, Object> map = new HashMap<>();
        settingRepository.findAll().forEach(s -> map.put(s.getKey(), s.getValue()));
        map.putIfAbsent("root_shoot", "0.26");
        map.putIfAbsent("carbon_fraction", "0.47");
        return map;
    }

    @Transactional
    public Map<String, Object> updateSettings(User currentUser, Map<String, Object> body) {
        if (body.containsKey("root_shoot")) {
            String val = String.valueOf(body.get("root_shoot"));
            settingRepository.save(new Setting("root_shoot", val));
        }
        if (body.containsKey("carbon_fraction")) {
            String val = String.valueOf(body.get("carbon_fraction"));
            settingRepository.save(new Setting("carbon_fraction", val));
        }
        auditService.log(currentUser, "SETTINGS_UPDATE", "settings", null, body.toString());
        return Map.of("ok", true, "note", "Applies to new calculations; existing records keep the parameters stored with them.");
    }
}
