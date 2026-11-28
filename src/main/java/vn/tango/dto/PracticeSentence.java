package vn.tango.dto;

/**
 * Một câu dùng để luyện nghe / nói / viết.
 *
 * @param text        câu tiếng Anh hoặc tiếng Nhật (đã bỏ furigana)
 * @param translation nghĩa tiếng Việt (có thể null)
 * @param source      nguồn: WORDS (câu ví dụ của từ vựng), GRAMMAR (ví dụ ngữ pháp), READING (bài đọc)
 * @param sourceTitle từ / mẫu ngữ pháp / tên bài đọc chứa câu này
 */
public record PracticeSentence(String text, String translation, String source, String sourceTitle) {
}
