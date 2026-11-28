package vn.tango.model;

import jakarta.persistence.*;

import java.time.LocalDateTime;

/**
 * Một từ vựng trong sổ (tiếng Anh hoặc tiếng Nhật).
 * Trạng thái ôn tập (SM-2) nằm ở lớp cha {@link SrsItem}.
 */
@Entity
@Table(name = "words", indexes = {
        @Index(name = "idx_words_language", columnList = "language"),
        @Index(name = "idx_words_due_date", columnList = "due_date")
})
public class Word extends SrsItem {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 2)
    private Language language;

    /** Từ vựng, ví dụ "achieve", "食べる". */
    @Column(nullable = false, length = 200)
    private String term;

    /** Phiên âm / cách đọc, ví dụ "/əˈtʃiːv/", "たべる". */
    @Column(length = 200)
    private String reading;

    /** Nghĩa tiếng Việt. */
    @Column(nullable = false, length = 500)
    private String meaning;

    @Column(length = 1000)
    private String example;

    @Column(length = 1000)
    private String exampleMeaning;

    /** Nhãn, cách nhau bởi dấu phẩy, ví dụ "N5, động từ". */
    @Column(length = 300)
    private String tags;

    @Column(length = 2000)
    private String notes;

    @Column(nullable = false, updatable = false)
    private LocalDateTime createdAt;

    @PrePersist
    void prePersist() {
        if (createdAt == null) createdAt = LocalDateTime.now();
    }

    @Override
    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }

    @Override
    public Language getLanguage() { return language; }
    public void setLanguage(Language language) { this.language = language; }

    public String getTerm() { return term; }
    public void setTerm(String term) { this.term = term; }

    public String getReading() { return reading; }
    public void setReading(String reading) { this.reading = reading; }

    public String getMeaning() { return meaning; }
    public void setMeaning(String meaning) { this.meaning = meaning; }

    public String getExample() { return example; }
    public void setExample(String example) { this.example = example; }

    public String getExampleMeaning() { return exampleMeaning; }
    public void setExampleMeaning(String exampleMeaning) { this.exampleMeaning = exampleMeaning; }

    public String getTags() { return tags; }
    public void setTags(String tags) { this.tags = tags; }

    public String getNotes() { return notes; }
    public void setNotes(String notes) { this.notes = notes; }

    public LocalDateTime getCreatedAt() { return createdAt; }
}
