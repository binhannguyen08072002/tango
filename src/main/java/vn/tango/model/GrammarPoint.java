package vn.tango.model;

import jakarta.persistence.*;

import java.time.LocalDateTime;

/**
 * Một mẫu ngữ pháp, ví dụ "〜てもいいです" hoặc "Present Perfect".
 *
 * <p>Ví dụ lưu mỗi dòng một câu theo dạng {@code câu | nghĩa tiếng Việt}. Trong câu có thể:
 * <ul>
 *   <li>đánh dấu phần ngữ pháp bằng [ ] để làm bài điền chỗ trống: {@code I [have lived] here.}</li>
 *   <li>thêm phương án sai sau dấu /: {@code I [have lived/live/am living] here.}</li>
 *   <li>(tiếng Nhật) thêm furigana: {@code 写真{しゃしん}}, và cách các cụm bằng dấu cách để làm bài sắp xếp câu</li>
 * </ul>
 */
@Entity
@Table(name = "grammar_points", indexes = @Index(name = "idx_grammar_language", columnList = "language"))
public class GrammarPoint extends SrsItem {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 2)
    private Language language;

    /** Mẫu ngữ pháp: "〜てもいいです", "Present Perfect". */
    @Column(nullable = false, length = 200)
    private String title;

    /** Trình độ: N5…N1 hoặc A1…C2. */
    @Column(name = "study_level", length = 20)
    private String level;

    /** Ý nghĩa ngắn gọn bằng tiếng Việt. */
    @Column(nullable = false, length = 500)
    private String meaning;

    /** Công thức: "V-て + もいいです". */
    @Column(length = 500)
    private String structure;

    /** Giải thích cách dùng, lưu ý. */
    @Column(length = 4000)
    private String explanation;

    /** Các câu ví dụ, mỗi dòng: câu | nghĩa. */
    @Column(length = 4000)
    private String examples;

    @Column(length = 300)
    private String tags;

    @Column(nullable = false, updatable = false)
    private LocalDateTime createdAt;

    @PrePersist
    void prePersist() {
        if (createdAt == null) createdAt = LocalDateTime.now();
    }

    @Override
    public Long getId() { return id; }

    @Override
    public Language getLanguage() { return language; }
    public void setLanguage(Language language) { this.language = language; }

    public String getTitle() { return title; }
    public void setTitle(String title) { this.title = title; }

    public String getLevel() { return level; }
    public void setLevel(String level) { this.level = level; }

    public String getMeaning() { return meaning; }
    public void setMeaning(String meaning) { this.meaning = meaning; }

    public String getStructure() { return structure; }
    public void setStructure(String structure) { this.structure = structure; }

    public String getExplanation() { return explanation; }
    public void setExplanation(String explanation) { this.explanation = explanation; }

    public String getExamples() { return examples; }
    public void setExamples(String examples) { this.examples = examples; }

    public String getTags() { return tags; }
    public void setTags(String tags) { this.tags = tags; }

    public LocalDateTime getCreatedAt() { return createdAt; }
}
