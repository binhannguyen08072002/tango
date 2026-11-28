package vn.tango.dto;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;

/** Kết quả đọc một bài: điểm đọc hiểu (null nếu bài không có câu hỏi) và số câu hỏi đã làm. */
public record ReadingResultRequest(
        @Min(0) @Max(100) Integer score,
        @Min(0) @Max(30) int questions) {
}
