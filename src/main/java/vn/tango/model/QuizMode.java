package vn.tango.model;

/** Các dạng bài kiểm tra. */
public enum QuizMode {
    /** Cho từ, chọn nghĩa đúng (trắc nghiệm) */
    MEANING,
    /** Cho nghĩa, chọn từ đúng (trắc nghiệm) */
    TERM,
    /** Cho nghĩa, gõ lại từ */
    TYPING,
    /** Nghe phát âm, gõ lại từ */
    LISTENING;

    public boolean isMultipleChoice() {
        return this == MEANING || this == TERM;
    }
}
