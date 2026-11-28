package vn.tango.dto;

import vn.tango.model.Word;

import java.util.List;

/**
 * Một câu hỏi kiểm tra.
 *
 * @param prompt      nội dung câu hỏi (null với dạng "nghe & gõ": trình duyệt sẽ đọc từ lên)
 * @param options     4 lựa chọn với dạng trắc nghiệm, rỗng với dạng gõ từ
 * @param answerIndex vị trí đáp án đúng trong options (-1 nếu là dạng gõ từ)
 * @param word        từ vựng gốc, để hiện giải thích sau khi trả lời
 */
public record QuizQuestion(Long wordId, String prompt, List<String> options, int answerIndex, Word word) {
}
