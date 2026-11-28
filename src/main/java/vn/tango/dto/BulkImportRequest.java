package vn.tango.dto;

import java.util.List;

/** Nhập nhiều từ cùng lúc. skipDuplicates = true: bỏ qua từ đã có trong sổ. */
public record BulkImportRequest(List<WordRequest> words, boolean skipDuplicates) {
}
