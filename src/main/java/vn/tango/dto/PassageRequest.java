package vn.tango.dto;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import vn.tango.model.Language;

import java.util.List;

/** Dữ liệu gửi lên khi thêm / sửa một bài đọc. */
public record PassageRequest(
        @NotNull(message = "Hãy chọn ngôn ngữ")
        Language language,

        @NotBlank(message = "Hãy nhập tiêu đề")
        @Size(max = 200, message = "Tiêu đề tối đa 200 ký tự")
        String title,

        @Size(max = 20, message = "Trình độ tối đa 20 ký tự")
        String level,

        @NotBlank(message = "Hãy nhập nội dung bài đọc")
        @Size(max = 20000, message = "Bài đọc tối đa 20000 ký tự")
        String content,

        @Size(max = 20000, message = "Bản dịch tối đa 20000 ký tự")
        String translation,

        @Size(max = 300, message = "Nhãn tối đa 300 ký tự")
        String tags,

        @Valid
        @Size(max = 30, message = "Mỗi bài tối đa 30 câu hỏi")
        List<QuestionRequest> questions) {
}
