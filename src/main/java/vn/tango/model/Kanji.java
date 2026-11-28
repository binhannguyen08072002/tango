package vn.tango.model;

import jakarta.persistence.*;

import java.time.LocalDateTime;

/**
 * Một chữ Hán (Kanji) kèm âm Hán Việt, cách đọc On / Kun và từ ví dụ.
 * Ôn tập bằng flashcard giống từ vựng (trạng thái SM-2 ở lớp cha {@link SrsItem}).
 */
@Entity
@Table(name = "kanji",
        indexes = @Index(name = "idx_kanji_level", columnList = "study_level"),
        uniqueConstraints = @UniqueConstraint(name = "uk_kanji_char", columnNames = "kanji_char"))
public class Kanji extends SrsItem {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    /** Chữ Hán, ví dụ "学". */
    @Column(name = "kanji_char", nullable = false, length = 4)
    private String character;

    /** Âm Hán Việt, ví dụ "HỌC". */
    @Column(length = 100)
    private String hanViet;

    /** Nghĩa tiếng Việt. */
    @Column(nullable = false, length = 300)
    private String meaning;

    /** Âm On (音読み) viết bằng katakana, ví dụ "ガク". */
    @Column(length = 200)
    private String onyomi;

    /** Âm Kun (訓読み) viết bằng hiragana, phần đuôi để trong ngoặc, ví dụ "まな(ぶ)". */
    @Column(length = 200)
    private String kunyomi;

    /** Số nét. */
    private Integer strokes;

    /** Cấp độ JLPT: N5…N1. */
    @Column(name = "study_level", length = 20)
    private String level;

    /** Từ ví dụ, mỗi dòng: từ | cách đọc | nghĩa. */
    @Column(length = 3000)
    private String examples;

    /** Mẹo nhớ, ghi chú. */
    @Column(length = 1000)
    private String notes;

    @Column(nullable = false, updatable = false)
    private LocalDateTime createdAt;

    @PrePersist
    void prePersist() {
        if (createdAt == null) createdAt = LocalDateTime.now();
    }

    @Override
    public Long getId() { return id; }

    /** Chữ Hán luôn thuộc phần tiếng Nhật. */
    @Override
    public Language getLanguage() { return Language.JA; }

    public String getCharacter() { return character; }
    public void setCharacter(String character) { this.character = character; }

    public String getHanViet() { return hanViet; }
    public void setHanViet(String hanViet) { this.hanViet = hanViet; }

    public String getMeaning() { return meaning; }
    public void setMeaning(String meaning) { this.meaning = meaning; }

    public String getOnyomi() { return onyomi; }
    public void setOnyomi(String onyomi) { this.onyomi = onyomi; }

    public String getKunyomi() { return kunyomi; }
    public void setKunyomi(String kunyomi) { this.kunyomi = kunyomi; }

    public Integer getStrokes() { return strokes; }
    public void setStrokes(Integer strokes) { this.strokes = strokes; }

    public String getLevel() { return level; }
    public void setLevel(String level) { this.level = level; }

    public String getExamples() { return examples; }
    public void setExamples(String examples) { this.examples = examples; }

    public String getNotes() { return notes; }
    public void setNotes(String notes) { this.notes = notes; }

    public LocalDateTime getCreatedAt() { return createdAt; }
}
