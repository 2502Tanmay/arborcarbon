package com.arborcarbon.platform.entity;

import jakarta.persistence.*;
import lombok.*;
import org.hibernate.annotations.CreationTimestamp;

import java.time.LocalDateTime;

@Entity
@Table(name = "tree_images", indexes = {
    @Index(name = "idx_img_tree", columnList = "tree_id")
})
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class TreeImage {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "tree_id", nullable = false)
    private Tree tree;

    @Enumerated(EnumType.STRING)
    @Column(name = "image_type", length = 30, nullable = false)
    private ImageType imageType;

    @Column(name = "file_path", length = 500, nullable = false)
    private String filePath;

    @Column(name = "content_type", length = 60)
    private String contentType;

    @Column(name = "size_bytes")
    private Long sizeBytes;

    @Enumerated(EnumType.STRING)
    @Column(name = "quality_status", length = 20, nullable = false)
    @Builder.Default
    private QualityStatus qualityStatus = QualityStatus.UNCHECKED;

    @Column(name = "quality_detail", length = 255)
    private String qualityDetail;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "uploaded_by", nullable = false)
    private User uploadedBy;

    @CreationTimestamp
    @Column(name = "uploaded_at", nullable = false, updatable = false)
    private LocalDateTime uploadedAt;
}
