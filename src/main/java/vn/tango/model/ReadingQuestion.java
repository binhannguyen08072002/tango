package vn.tango.model;

import jakarta.persistence.Column;
import jakarta.persistence.Embeddable;

import java.util.List;

/** Một câu hỏi đọc hiểu (trắc nghiệm) của bài đọc. */
@Embeddable
public class ReadingQuestion {

    @Column(length = 500)
    private String question;

    /** Các lựa chọn, mỗi dòng một lựa chọn (trả ra JSON dưới dạng mảng "options"). */
    @Column(name = "options_text", length = 2000)
    private String optionsText;

    /** Vị trí đáp án đúng trong danh sách lựa chọn (bắt đầu từ 0). */
    @Column(name = "answer_index")
    private int answer;

    @Column(length = 1000)
    private String explanation;

    protected ReadingQuestion() {
    }

    public ReadingQuestion(String question, List<String> options, int answer, String explanation) {
        this.question = question;
        this.optionsText = String.join("\n", options.stream().map(o -> o.replace('\n', ' ').trim()).toList());
        this.answer = answer;
        this.explanation = explanation;
    }

    public String getQuestion() { return question; }

    public List<String> getOptions() {
        return optionsText == null || optionsText.isEmpty() ? List.of() : List.of(optionsText.split("\n"));
    }

    public int getAnswer() { return answer; }

    public String getExplanation() { return explanation; }
}
