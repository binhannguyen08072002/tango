package vn.tango.dto;

/** Kết quả nhập hàng loạt: số từ đã thêm, số từ trùng bị bỏ qua, số dòng không hợp lệ. */
public record BulkImportResult(int created, int duplicates, int invalid) {
}
