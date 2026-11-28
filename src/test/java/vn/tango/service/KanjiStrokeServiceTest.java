package vn.tango.service;

import org.junit.jupiter.api.Test;
import vn.tango.dto.StrokeData;
import vn.tango.exception.BadRequestException;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

public class KanjiStrokeServiceTest {

    /** Rút gọn từ file 05b66.svg (学) của KanjiVG, thêm một nét "độc" để kiểm tra bộ lọc. */
    public static final String SAMPLE_SVG = """
            <svg xmlns="http://www.w3.org/2000/svg" width="109" height="109" viewBox="0 0 109 109">
            <g id="kvg:StrokePaths_05b66" style="fill:none;stroke:#000000;">
            <g id="kvg:05b66" kvg:element="学">
            <path id="kvg:05b66-s1" kvg:type="㇔" d="M29.5,17.25c3.5,3,6.5,7.25,7.75,9.75"/>
            <path id="kvg:05b66-s2" kvg:type="㇔" d="M49,12c1.25,2,4.75,8.25,5.25,11.5"/>
            <path id="kvg:05b66-s3" kvg:type="㇒" d="javascript:alert(1)"/>
            </g>
            </g>
            <g id="kvg:StrokeNumbers_05b66" style="font-size:8;fill:#808080">
            <text transform="matrix(1 0 0 1 20.25 13.63)">1</text>
            <text transform="matrix(1 0 0 1 39.75 8.50)">2</text>
            </g>
            </svg>
            """;

    @Test
    void parsesStrokesInOrderAndDropsUnsafePaths() {
        StrokeData data = KanjiStrokeService.parse("学", SAMPLE_SVG);
        assertThat(data.strokes()).containsExactly(
                "M29.5,17.25c3.5,3,6.5,7.25,7.75,9.75",
                "M49,12c1.25,2,4.75,8.25,5.25,11.5");
        assertThat(data.numbers()).hasSize(2);
        assertThat(data.numbers().getFirst().n()).isEqualTo(1);
        assertThat(data.numbers().getFirst().x()).isEqualTo(20.25);
        assertThat(data.numbers().getFirst().y()).isEqualTo(13.63);
    }

    @Test
    void acceptsExactlyOneKanjiOrKana() {
        assertThat(KanjiStrokeService.codePointOf("学")).isEqualTo(0x5b66);
        // Kana dùng cho trang luyện viết Kana: tên file KanjiVG là mã Unicode, vd あ → 03042.svg
        assertThat(KanjiStrokeService.codePointOf("あ")).isEqualTo(0x3042);
        assertThat(KanjiStrokeService.codePointOf("ゃ")).isEqualTo(0x3083);
        assertThat(KanjiStrokeService.codePointOf("ガ")).isEqualTo(0x30ac);
        assertThatThrownBy(() -> KanjiStrokeService.codePointOf("学校")).isInstanceOf(BadRequestException.class);
        assertThatThrownBy(() -> KanjiStrokeService.codePointOf("きゃ")).isInstanceOf(BadRequestException.class);
        assertThatThrownBy(() -> KanjiStrokeService.codePointOf("a")).isInstanceOf(BadRequestException.class);
        assertThatThrownBy(() -> KanjiStrokeService.codePointOf("")).isInstanceOf(BadRequestException.class);
    }

    @Test
    void hanVietSearchIgnoresDiacritics() {
        assertThat(KanjiService.plain("HỌC")).isEqualTo("hoc");
        assertThat(KanjiService.plain("ĐIỆN")).isEqualTo("dien");
    }
}
