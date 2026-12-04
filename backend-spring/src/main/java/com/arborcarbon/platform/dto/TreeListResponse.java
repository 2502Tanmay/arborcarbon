package com.arborcarbon.platform.dto;

import lombok.*;

import java.util.List;

@Getter @Setter @NoArgsConstructor @AllArgsConstructor @Builder
public class TreeListResponse {
    private List<TreeDto> items;
    private long total;
    private int page;
    private int size;
    private int pages;
}
