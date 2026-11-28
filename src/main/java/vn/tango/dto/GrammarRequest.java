package vn.tango.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import vn.tango.model.Language;

/** Dữ liệu gửi lên khi thêm / sửa một mẫu ngữ pháp. */
public record GrammarRequest(
        @NotNull(message = "Hãy chọn ngôn ngữ")
        Language language,

        @NotBlank(message = "Hãy nhập mẫu ngữ pháp")
        @Size(max = 200, message = "Mẫu ngữ pháp tối đa 200 ký tự")
        String title,

        @Size(max = 20, message = "Trình độ tối đa 20 ký tự")
        String level,

        @NotBlank(message = "Hãy nhập ý nghĩa")
        @Size(max = 500, message = "Ý nghĩa tối đa 500 ký tự")
        String meaning,

        @Size(max = 500, message = "Cấu trúc tối đa 500 ký tự")
        String structure,

        @Size(max = 4000, message = "Phần giải thích tối đa 4000 ký tự")
        String explanation,

        @Size(max = 4000, message = "Phần ví dụ tối đa 4000 ký tự")
        String examples,

        @Size(max = 300, message = "Nhãn tối đa 300 ký tự")
        String tags) {
}
