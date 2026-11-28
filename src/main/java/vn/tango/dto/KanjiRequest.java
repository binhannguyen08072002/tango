package vn.tango.dto;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

/** Dữ liệu gửi lên khi thêm / sửa một chữ Hán. */
public record KanjiRequest(
        @NotBlank(message = "Hãy nhập chữ Hán")
        @Size(max = 4, message = "Chỉ nhập một chữ Hán")
        String character,

        @Size(max = 100, message = "Âm Hán Việt tối đa 100 ký tự")
        String hanViet,

        @NotBlank(message = "Hãy nhập nghĩa")
        @Size(max = 300, message = "Nghĩa tối đa 300 ký tự")
        String meaning,

        @Size(max = 200, message = "Âm On tối đa 200 ký tự")
        String onyomi,

        @Size(max = 200, message = "Âm Kun tối đa 200 ký tự")
        String kunyomi,

        @Min(value = 1, message = "Số nét phải từ 1 đến 40")
        @Max(value = 40, message = "Số nét phải từ 1 đến 40")
        Integer strokes,

        @Size(max = 20, message = "Cấp độ tối đa 20 ký tự")
        String level,

        @Size(max = 3000, message = "Phần từ ví dụ tối đa 3000 ký tự")
        String examples,

        @Size(max = 1000, message = "Ghi chú tối đa 1000 ký tự")
        String notes) {
}
