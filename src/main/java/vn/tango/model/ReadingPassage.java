package vn.tango.model;

import jakarta.persistence.*;

import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;

/**
 * Một bài đọc. Nội dung tiếng Nhật có thể kèm furigana theo dạng {@code 漢字{かんじ}}.
 * Mỗi đoạn văn là một dòng.
 */
@Entity
@Table(name = "reading_passages")
public class ReadingPassage {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 2)
    private Language language;

    @Column(nullable = false, length = 200)
    private String title;

    @Column(name = "study_level", length = 20)
    private String level;

    @Lob
    @Column(nullable = false)
    private String content;

    /** Bản dịch tiếng Việt (mỗi đoạn một dòng). */
    @Lob
    private String translation;

    @Column(length = 300)
    private String tags;

    @ElementCollection(fetch = FetchType.EAGER)
    @CollectionTable(name = "reading_questions", joinColumns = @JoinColumn(name = "passage_id"))
    @OrderColumn(name = "question_order")
    private List<ReadingQuestion> questions = new ArrayList<>();

    /** Số lần đã đọc xong. */
    private int timesRead;

    /** Điểm đọc hiểu cao nhất (0–100), null nếu chưa làm câu hỏi. */
    private Integer bestScore;

    private LocalDateTime lastReadAt;

    @Column(nullable = false, updatable = false)
    private LocalDateTime createdAt;

    @PrePersist
    void prePersist() {
        if (createdAt == null) createdAt = LocalDateTime.now();
    }

    /** Ghi nhận một lần đọc xong (score = null nếu bài không có câu hỏi). */
    public void markRead(Integer score) {
        timesRead++;
        lastReadAt = LocalDateTime.now();
        if (score != null && (bestScore == null || score > bestScore)) bestScore = score;
    }

    public Long getId() { return id; }

    public Language getLanguage() { return language; }
    public void setLanguage(Language language) { this.language = language; }

    public String getTitle() { return title; }
    public void setTitle(String title) { this.title = title; }

    public String getLevel() { return level; }
    public void setLevel(String level) { this.level = level; }

    public String getContent() { return content; }
    public void setContent(String content) { this.content = content; }

    public String getTranslation() { return translation; }
    public void setTranslation(String translation) { this.translation = translation; }

    public String getTags() { return tags; }
    public void setTags(String tags) { this.tags = tags; }

    public List<ReadingQuestion> getQuestions() { return questions; }

    public int getTimesRead() { return timesRead; }
    public Integer getBestScore() { return bestScore; }
    public LocalDateTime getLastReadAt() { return lastReadAt; }
    public LocalDateTime getCreatedAt() { return createdAt; }
}
