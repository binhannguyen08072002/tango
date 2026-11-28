package vn.tango.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import vn.tango.model.Language;

/** Dữ liệu gửi lên khi thêm / sửa một từ. */
public record WordRequest(
        @NotNull(message = "Hãy chọn ngôn ngữ")
        Language language,

        @NotBlank(message = "Hãy nhập từ vựng")
        @Size(max = 200, message = "Từ vựng tối đa 200 ký tự")
        String term,

        @Size(max = 200, message = "Phiên âm tối đa 200 ký tự")
        String reading,

        @NotBlank(message = "Hãy nhập nghĩa của từ")
        @Size(max = 500, message = "Nghĩa tối đa 500 ký tự")
        String meaning,

        @Size(max = 1000, message = "Câu ví dụ tối đa 1000 ký tự")
        String example,

        @Size(max = 1000, message = "Nghĩa câu ví dụ tối đa 1000 ký tự")
        String exampleMeaning,

        @Size(max = 300, message = "Nhãn tối đa 300 ký tự")
        String tags,

        @Size(max = 2000, message = "Ghi chú tối đa 2000 ký tự")
        String notes) {
}
