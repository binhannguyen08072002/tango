package vn.tango.dto;

import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.util.List;

/** Một câu hỏi đọc hiểu: answer là vị trí đáp án đúng trong options (bắt đầu từ 0). */
public record QuestionRequest(
        @NotBlank(message = "Câu hỏi không được để trống")
        @Size(max = 500, message = "Câu hỏi tối đa 500 ký tự")
        String question,

        @NotNull(message = "Câu hỏi cần có các lựa chọn")
        @Size(min = 2, max = 6, message = "Mỗi câu hỏi cần từ 2 đến 6 lựa chọn")
        List<@NotBlank(message = "Lựa chọn không được để trống") @Size(max = 300) String> options,

        @Min(value = 0, message = "Đáp án không hợp lệ")
        int answer,

        @Size(max = 1000, message = "Giải thích tối đa 1000 ký tự")
        String explanation) {
}
