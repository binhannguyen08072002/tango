package vn.tango.model;

import jakarta.persistence.*;

import java.time.LocalDateTime;

/** Một bài viết (nhật ký) của người học, có thể kèm bản đã được sửa để so sánh. */
@Entity
@Table(name = "writing_entries")
public class WritingEntry {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 2)
    private Language language;

    /** Đề bài. */
    @Column(length = 500)
    private String prompt;

    @Lob
    @Column(nullable = false)
    private String content;

    /** Bản đã sửa (của thầy cô, bạn bè hoặc công cụ AI), dùng để so sánh với bài gốc. */
    @Lob
    private String correction;

    @Column(length = 2000)
    private String notes;

    /** Số từ (tiếng Anh) hoặc số chữ (tiếng Nhật). */
    private int wordCount;

    @Column(nullable = false, updatable = false)
    private LocalDateTime createdAt;

    private LocalDateTime updatedAt;

    @PrePersist
    void prePersist() {
        createdAt = LocalDateTime.now();
        updatedAt = createdAt;
    }

    @PreUpdate
    void preUpdate() {
        updatedAt = LocalDateTime.now();
    }

    public Long getId() { return id; }

    public Language getLanguage() { return language; }
    public void setLanguage(Language language) { this.language = language; }

    public String getPrompt() { return prompt; }
    public void setPrompt(String prompt) { this.prompt = prompt; }

    public String getContent() { return content; }
    public void setContent(String content) { this.content = content; }

    public String getCorrection() { return correction; }
    public void setCorrection(String correction) { this.correction = correction; }

    public String getNotes() { return notes; }
    public void setNotes(String notes) { this.notes = notes; }

    public int getWordCount() { return wordCount; }
    public void setWordCount(int wordCount) { this.wordCount = wordCount; }

    public LocalDateTime getCreatedAt() { return createdAt; }
    public LocalDateTime getUpdatedAt() { return updatedAt; }
}
