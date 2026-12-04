package com.arborcarbon.platform.controller;

import com.arborcarbon.platform.entity.User;
import com.arborcarbon.platform.repository.UserRepository;
import com.arborcarbon.platform.security.UserDetailsImpl;
import com.arborcarbon.platform.service.ReportService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.*;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/reports")
@RequiredArgsConstructor
public class ReportController {

    private final ReportService reportService;
    private final UserRepository userRepository;

    @GetMapping
    public ResponseEntity<List<Map<String, Object>>> getReports(@AuthenticationPrincipal UserDetailsImpl userDetails) {
        User u = userRepository.findById(userDetails.getId()).orElseThrow();
        return ResponseEntity.ok(reportService.getReportHistory(u));
    }

    @GetMapping("/download")
    public ResponseEntity<byte[]> downloadReport(
            @AuthenticationPrincipal UserDetailsImpl userDetails,
            @RequestParam String type,
            @RequestParam String format,
            @RequestParam(name = "project_id", required = false) Long projectId) {
        User u = userRepository.findById(userDetails.getId()).orElseThrow();
        byte[] data = reportService.downloadReport(u, type, format, projectId);

        MediaType mediaType;
        if ("PDF".equalsIgnoreCase(format)) mediaType = MediaType.APPLICATION_PDF;
        else if ("XLSX".equalsIgnoreCase(format)) mediaType = MediaType.parseMediaType("application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
        else mediaType = MediaType.parseMediaType("text/csv; charset=utf-8");

        HttpHeaders headers = new HttpHeaders();
        headers.setContentType(mediaType);
        headers.setContentDisposition(ContentDisposition.attachment().filename(type.toLowerCase() + "_report." + format.toLowerCase()).build());

        return new ResponseEntity<>(data, headers, HttpStatus.OK);
    }
}
