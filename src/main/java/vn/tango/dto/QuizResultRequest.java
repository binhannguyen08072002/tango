package vn.tango.dto;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;
import vn.tango.model.Language;
import vn.tango.model.QuizMode;

import java.util.List;

/** Kết quả bài kiểm tra gửi lên sau khi làm xong. Các từ làm sai sẽ được đưa vào ôn tập hôm nay. */
public record QuizResultRequest(
        @NotNull(message = "Thiếu ngôn ngữ") Language language,
        @NotNull(message = "Thiếu dạng bài") QuizMode mode,
        @Min(value = 1, message = "Bài kiểm tra phải có ít nhất 1 câu") @Max(200) int total,
        @Min(0) int correct,
        List<Long> wrongWordIds) {
}
