package com.arborcarbon.platform.service;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import lombok.RequiredArgsConstructor;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.*;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestTemplate;

import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.util.*;

@Service
@RequiredArgsConstructor
public class AiService {

    @Value("${plantnet.api.key:}")
    private String plantnetApiKey;

    @Value("${plantnet.api.url:https://my-api.plantnet.org/v2/identify/all}")
    private String plantnetApiUrl;

    @Value("${app.ai.service.url:http://127.0.0.1:8001}")
    private String aiServiceUrl;

    private final ObjectMapper objectMapper = new ObjectMapper();
    private final RestTemplate restTemplate = new RestTemplate();

    public Map<String, Object> identifySpecies(List<Map<String, String>> images) {
        if (plantnetApiKey == null || plantnetApiKey.trim().isEmpty()) {
            Map<String, Object> err = new HashMap<>();
            err.put("error", "MODEL_UNAVAILABLE");
            err.put("message", "No species model is configured. Enter the species manually.");
            return err;
        }

        try {
            String boundary = "----utc" + UUID.randomUUID().toString().replace("-", "");
            String query = "?api-key=" + plantnetApiKey + "&nb-results=5&lang=en";
            URL url = new URL(plantnetApiUrl + query);
            HttpURLConnection conn = (HttpURLConnection) url.openConnection();
            conn.setRequestMethod("POST");
            conn.setDoOutput(true);
            conn.setRequestProperty("Content-Type", "multipart/form-data; boundary=" + boundary);
            conn.setConnectTimeout(40000);
            conn.setReadTimeout(40000);

            ByteArrayOutputStream baos = new ByteArrayOutputStream();
            for (Map<String, String> im : images) {
                String organ = im.getOrDefault("organ", "auto");
                String b64 = im.get("data_base64");
                byte[] raw = Base64.getDecoder().decode(b64);

                baos.write(("--" + boundary + "\r\n").getBytes(StandardCharsets.UTF_8));
                baos.write(("Content-Disposition: form-data; name=\"organs\"\r\n\r\n" + organ + "\r\n").getBytes(StandardCharsets.UTF_8));

                baos.write(("--" + boundary + "\r\n").getBytes(StandardCharsets.UTF_8));
                baos.write(("Content-Disposition: form-data; name=\"images\"; filename=\"" + UUID.randomUUID().toString() + ".jpg\"\r\nContent-Type: image/jpeg\r\n\r\n").getBytes(StandardCharsets.UTF_8));
                baos.write(raw);
                baos.write("\r\n".getBytes(StandardCharsets.UTF_8));
            }
            baos.write(("--" + boundary + "--\r\n").getBytes(StandardCharsets.UTF_8));

            conn.getOutputStream().write(baos.toByteArray());
            conn.getOutputStream().flush();

            int code = conn.getResponseCode();
            InputStream is = (code >= 200 && code < 300) ? conn.getInputStream() : conn.getErrorStream();
            JsonNode data = objectMapper.readTree(is);
            if (code < 200 || code >= 300) {
                String detail = data.has("message") ? data.get("message").asText()
                        : data.has("error") ? data.get("error").asText() : "PlantNet request failed";
                throw new IllegalStateException("PlantNet returned HTTP " + code + ": " + detail);
            }

            List<Map<String, Object>> results = new ArrayList<>();
            if (data.has("results")) {
                for (JsonNode x : data.get("results")) {
                    JsonNode sp = x.get("species");
                    Map<String, Object> item = new HashMap<>();
                    String sciName = sp.has("scientificNameWithoutAuthor") ? sp.get("scientificNameWithoutAuthor").asText() : sp.get("scientificName").asText();
                    item.put("scientific_name", sciName);
                    String commonName = null;
                    if (sp.has("commonNames") && sp.get("commonNames").size() > 0) {
                        commonName = sp.get("commonNames").get(0).asText();
                    }
                    item.put("common_name", commonName);
                    String family = null;
                    if (sp.has("family") && sp.get("family").has("scientificNameWithoutAuthor")) {
                        family = sp.get("family").get("scientificNameWithoutAuthor").asText();
                    }
                    item.put("family", family);
                    double score = x.has("score") ? x.get("score").asDouble() * 100.0 : 0.0;
                    item.put("confidence", Math.round(score * 100.0) / 100.0);
                    results.add(item);
                }
            }

            Map<String, Object> out = new HashMap<>();
            out.put("engine", "plantnet");
            out.put("model_version", data.has("version") ? data.get("version").asText() : "plantnet-v2");
            out.put("top", results.isEmpty() ? null : results.get(0));
            out.put("alternatives", results.size() > 1 ? results.subList(1, Math.min(5, results.size())) : Collections.emptyList());
            out.put("ai_generated", true);
            if (results.isEmpty()) {
                out.put("error", "NO_SPECIES_MATCH");
                out.put("message", "PlantNet did not return a species match. Upload a clear leaf, flower, fruit or full-tree photograph, or select the species manually.");
            }
            return out;

        } catch (Exception e) {
            Map<String, Object> err = new HashMap<>();
            err.put("error", "PLANTNET_ERROR");
            err.put("message", e.getMessage() != null ? e.getMessage() : "PlantNet identification failed");
            return err;
        }
    }

    public Map<String, Object> checkQuality(String base64) {
        try {
            HttpHeaders headers = new HttpHeaders();
            headers.setContentType(MediaType.APPLICATION_JSON);
            Map<String, String> body = Collections.singletonMap("data_base64", base64);
            HttpEntity<Map<String, String>> request = new HttpEntity<>(body, headers);
            ResponseEntity<Map> response = restTemplate.postForEntity(aiServiceUrl + "/quality", request, Map.class);
            return response.getBody();
        } catch (Exception e) {
            Map<String, Object> fallback = new HashMap<>();
            fallback.put("status", "UNCHECKED");
            fallback.put("detail", "Image quality check unavailable");
            return fallback;
        }
    }

    public Map<String, Object> estimatePhotoMeasurements(Map<String, Object> params) {
        try {
            HttpHeaders headers = new HttpHeaders();
            headers.setContentType(MediaType.APPLICATION_JSON);
            HttpEntity<Map<String, Object>> request = new HttpEntity<>(params, headers);
            ResponseEntity<Map> response = restTemplate.postForEntity(aiServiceUrl + "/measurements", request, Map.class);
            return response.getBody();
        } catch (org.springframework.web.client.HttpStatusCodeException e) {
            String message = e.getResponseBodyAsString();
            try {
                JsonNode errorBody = objectMapper.readTree(message);
                if (errorBody.has("message")) message = errorBody.get("message").asText();
                else if (errorBody.has("error")) message = errorBody.get("error").asText();
            } catch (Exception ignored) {
                // Keep the original response body when it is not JSON.
            }
            if (e.getStatusCode().is4xxClientError()) {
                throw new IllegalArgumentException(message, e);
            }
            throw new IllegalStateException("Python AI measurement failed: " + message, e);
        } catch (Exception e) {
            throw new IllegalStateException("Python AI measurement service is unavailable. Check that it is running on port 8001 and that OpenCV is installed: " + e.getMessage(), e);
        }
    }

    public Map<String, Object> suggestHealth(Map<String, Object> params) {
        Map<String, Object> rule = ruleHealth(params);

        Object image = params.get("data_base64");
        if (image instanceof String base64 && !base64.isBlank()) {
            try {
                HttpHeaders headers = new HttpHeaders();
                headers.setContentType(MediaType.APPLICATION_JSON);
                Map<String, String> body = Collections.singletonMap("data_base64", base64);
                ResponseEntity<Map> response = restTemplate.postForEntity(
                        aiServiceUrl + "/health-assessment", new HttpEntity<>(body, headers), Map.class);
                if (response.getStatusCode().is2xxSuccessful() && response.getBody() != null) {
                    Map<String, Object> out = new HashMap<>(response.getBody());
                    out.put("checklist", rule);
                    return out;
                }
            } catch (Exception e) {
                rule.put("model_note", "Trained health model unavailable, using the transparent checklist rule. "
                        + (e.getMessage() != null ? e.getMessage() : ""));
            }
        }
        return rule;
    }

    /** Transparent checklist scoring: the documented fallback when no trained health model is installed. */
    private Map<String, Object> ruleHealth(Map<String, Object> params) {
        String leaf = (String) params.get("leaf_condition");
        String branch = (String) params.get("branch_condition");
        String trunk = (String) params.get("trunk_condition");
        Boolean pest = (Boolean) params.get("pest_damage");
        Boolean disease = (Boolean) params.get("disease_symptoms");

        Map<String, Double> pts = Map.of("GOOD", 0.0, "FAIR", 1.0, "POOR", 2.0);
        double s = pts.getOrDefault(leaf, 0.0) + pts.getOrDefault(branch, 0.0) + 1.5 * pts.getOrDefault(trunk, 0.0);
        if (Boolean.TRUE.equals(pest)) s += 2.0;
        if (Boolean.TRUE.equals(disease)) s += 2.5;

        String lvl = (s <= 1.5) ? "HEALTHY" : (s <= 4.0) ? "MODERATE" : (s <= 7.0) ? "UNHEALTHY" : "CRITICAL";

        Map<String, Object> res = new HashMap<>();
        res.put("suggestion", lvl);
        res.put("score", s);
        res.put("engine", "rule-based");
        res.put("ai_generated", false);
        res.put("note", "Transparent scoring rule from the checklist - not a trained model. The surveyor's judgement is final.");
        return res;
    }
}
