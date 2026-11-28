package vn.tango.dto;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;

/** Đánh giá sau khi lật thẻ: 1 = Quên, 2 = Khó, 3 = Nhớ, 4 = Dễ. */
public record RatingRequest(
        @Min(value = 1, message = "Mức đánh giá phải từ 1 đến 4")
        @Max(value = 4, message = "Mức đánh giá phải từ 1 đến 4")
        int rating) {
}
