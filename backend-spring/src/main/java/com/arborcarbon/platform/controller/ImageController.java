package com.arborcarbon.platform.controller;

import com.arborcarbon.platform.entity.TreeImage;
import com.arborcarbon.platform.entity.User;
import com.arborcarbon.platform.exception.ApiException;
import com.arborcarbon.platform.repository.TreeImageRepository;
import com.arborcarbon.platform.repository.UserRepository;
import com.arborcarbon.platform.security.UserDetailsImpl;
import com.arborcarbon.platform.service.TreeService;
import lombok.RequiredArgsConstructor;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.*;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.io.File;
import java.io.FileInputStream;
import java.util.Map;

@RestController
@RequestMapping("/api/images")
@RequiredArgsConstructor
public class ImageController {

    private final TreeImageRepository imageRepository;
    private final TreeService treeService;
    private final UserRepository userRepository;

    @Value("${app.upload.dir:data/uploads}")
    private String uploadDir;

    @GetMapping("/{id}/file")
    public ResponseEntity<byte[]> getImageFile(@PathVariable Long id) {
        TreeImage img = imageRepository.findById(id)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "NOT_FOUND", "Image not found"));

        File file = new File(uploadDir, img.getFilePath());
        if (!file.exists()) {
            throw new ApiException(HttpStatus.NOT_FOUND, "NOT_FOUND", "Image file missing");
        }

        try (FileInputStream fis = new FileInputStream(file)) {
            byte[] bytes = fis.readAllBytes();
            HttpHeaders headers = new HttpHeaders();
            headers.setContentType(MediaType.parseMediaType(img.getContentType() != null ? img.getContentType() : "image/jpeg"));
            headers.setCacheControl(CacheControl.noCache());
            return new ResponseEntity<>(bytes, headers, HttpStatus.OK);
        } catch (Exception e) {
            throw new ApiException(HttpStatus.INTERNAL_SERVER_ERROR, "FILE_ERROR", "Error reading image file");
        }
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Map<String, Object>> deleteImage(
            @AuthenticationPrincipal UserDetailsImpl userDetails,
            @PathVariable Long id) {
        User currentUser = userRepository.findById(userDetails.getId()).orElseThrow();
        TreeImage img = imageRepository.findById(id)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "NOT_FOUND", "Image not found"));

        // Reuse the tree scoping rules: 404 outside the organization, 403 when the
        // user may view the tree but is not allowed to contribute records to it.
        treeService.getTreeScoped(currentUser, img.getTree().getId());
        if (!treeService.canContribute(currentUser, img.getTree())) {
            throw new ApiException(HttpStatus.FORBIDDEN, "FORBIDDEN", "You cannot delete images for this tree");
        }

        File file = new File(uploadDir, img.getFilePath());
        if (file.exists()) file.delete();
        imageRepository.delete(img);
        return ResponseEntity.ok(Map.of("ok", true));
    }
}
