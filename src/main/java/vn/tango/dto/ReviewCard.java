package vn.tango.dto;

import vn.tango.model.GrammarPoint;
import vn.tango.model.Kanji;
import vn.tango.model.Language;
import vn.tango.model.Word;

import java.util.Map;

/**
 * Một thẻ ôn tập: từ vựng (type = WORD), ngữ pháp (GRAMMAR) hoặc chữ Hán (KANJI).
 * Chỉ một trong ba trường word / grammar / kanji có giá trị, đúng với type.
 *
 * @param newCard   true nếu là thẻ mới (chưa học lần nào)
 * @param intervals số ngày tới lần ôn tiếp theo ứng với từng nút 1..4 (Quên, Khó, Nhớ, Dễ)
 */
public record ReviewCard(String type, Language language, Word word, GrammarPoint grammar, Kanji kanji,
                         boolean newCard, Map<Integer, Integer> intervals) {
}
