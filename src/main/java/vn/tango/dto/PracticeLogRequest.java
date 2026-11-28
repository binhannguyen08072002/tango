package vn.tango.dto;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;
import vn.tango.model.Language;
import vn.tango.model.Skill;

/** Ghi nhận một lượt luyện kỹ năng: số câu đã làm và điểm trung bình (0–100). */
public record PracticeLogRequest(
        @NotNull(message = "Thiếu kỹ năng")
        Skill skill,

        Language language,

        @Min(value = 1, message = "Cần ít nhất 1 câu")
        @Max(500)
        int items,

        @Min(0) @Max(100)
        int score) {
}
