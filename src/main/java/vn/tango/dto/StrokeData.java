package vn.tango.dto;

import java.util.List;

/**
 * Thứ tự nét của một chữ Hán (dữ liệu KanjiVG, khung toạ độ 109 × 109).
 *
 * @param strokes đường vẽ SVG của từng nét, theo đúng thứ tự viết
 * @param numbers vị trí đặt số thứ tự của từng nét
 */
public record StrokeData(String character, List<String> strokes, List<StrokeNumber> numbers) {

    public record StrokeNumber(int n, double x, double y) {
    }
}
