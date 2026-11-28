package vn.tango.dto;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;

public record SettingsRequest(
        @Min(value = 0, message = "Số từ mới mỗi ngày phải từ 0 đến 500")
        @Max(value = 500, message = "Số từ mới mỗi ngày phải từ 0 đến 500")
        int newPerDay,

        @Min(value = 0, message = "Số mẫu ngữ pháp mới mỗi ngày phải từ 0 đến 50")
        @Max(value = 50, message = "Số mẫu ngữ pháp mới mỗi ngày phải từ 0 đến 50")
        int newGrammarPerDay,

        @Min(value = 0, message = "Số chữ Hán mới mỗi ngày phải từ 0 đến 50")
        @Max(value = 50, message = "Số chữ Hán mới mỗi ngày phải từ 0 đến 50")
        int newKanjiPerDay,

        @Min(value = 1, message = "Mục tiêu mỗi ngày phải từ 1 đến 2000 lượt")
        @Max(value = 2000, message = "Mục tiêu mỗi ngày phải từ 1 đến 2000 lượt")
        int dailyGoal) {
}
