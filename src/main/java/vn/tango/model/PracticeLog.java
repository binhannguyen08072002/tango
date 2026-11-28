package vn.tango.model;

import jakarta.persistence.*;

import java.time.LocalDateTime;

/** Lịch sử một lượt luyện kỹ năng (nghe, nói, đọc, viết, bài tập ngữ pháp). */
@Entity
@Table(name = "practice_logs", indexes = @Index(name = "idx_practice_logs_time", columnList = "created_at"))
public class PracticeLog {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 12)
    private Skill skill;

    @Enumerated(EnumType.STRING)
    @Column(length = 2)
    private Language language;

    /** Số câu / số bài đã luyện. */
    private int items;

    /** Điểm trung bình 0–100. */
    private int score;

    @Column(name = "created_at")
    private LocalDateTime createdAt;

    protected PracticeLog() {
    }

    public PracticeLog(Skill skill, Language language, int items, int score) {
        this.skill = skill;
        this.language = language;
        this.items = items;
        this.score = score;
        this.createdAt = LocalDateTime.now();
    }

    public Long getId() { return id; }
    public Skill getSkill() { return skill; }
    public Language getLanguage() { return language; }
    public int getItems() { return items; }
    public int getScore() { return score; }
    public LocalDateTime getCreatedAt() { return createdAt; }
}
