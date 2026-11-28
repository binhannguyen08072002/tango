package vn.tango.model;

import jakarta.persistence.*;

import java.time.LocalDateTime;

/** Kết quả một lần làm bài kiểm tra. */
@Entity
@Table(name = "quiz_results")
public class QuizResult {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Enumerated(EnumType.STRING)
    @Column(length = 2)
    private Language language;

    @Enumerated(EnumType.STRING)
    @Column(length = 20)
    private QuizMode mode;

    private int totalQuestions;

    private int correctAnswers;

    private LocalDateTime takenAt;

    protected QuizResult() {
    }

    public QuizResult(Language language, QuizMode mode, int totalQuestions, int correctAnswers) {
        this.language = language;
        this.mode = mode;
        this.totalQuestions = totalQuestions;
        this.correctAnswers = correctAnswers;
        this.takenAt = LocalDateTime.now();
    }

    public Long getId() { return id; }
    public Language getLanguage() { return language; }
    public QuizMode getMode() { return mode; }
    public int getTotalQuestions() { return totalQuestions; }
    public int getCorrectAnswers() { return correctAnswers; }
    public LocalDateTime getTakenAt() { return takenAt; }
}
