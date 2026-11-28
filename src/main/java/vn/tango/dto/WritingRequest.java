package vn.tango.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import vn.tango.model.Language;

/** Dữ liệu gửi lên khi lưu một bài viết. */
public record WritingRequest(
        @NotNull(message = "Hãy chọn ngôn ngữ")
        Language language,

        @Size(max = 500, message = "Đề bài tối đa 500 ký tự")
        String prompt,

        @NotBlank(message = "Bài viết đang trống")
        @Size(max = 20000, message = "Bài viết tối đa 20000 ký tự")
        String content,

        @Size(max = 20000, message = "Bản sửa tối đa 20000 ký tự")
        String correction,

        @Size(max = 2000, message = "Ghi chú tối đa 2000 ký tự")
        String notes) {
}
