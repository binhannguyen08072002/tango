package vn.tango.model;

import jakarta.persistence.*;
import org.hibernate.annotations.ColumnDefault;

import java.time.LocalDateTime;

/** Lịch sử từng lần ôn thẻ (dùng cho thống kê và giới hạn số thẻ mới mỗi ngày). */
@Entity
@Table(name = "review_logs", indexes = @Index(name = "idx_review_logs_time", columnList = "reviewed_at"))
public class ReviewLog {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    /** Thẻ từ vựng hay thẻ ngữ pháp. */
    @Enumerated(EnumType.STRING)
    @Column(length = 10)
    @ColumnDefault("'WORD'")
    private ItemType itemType;

    private Long itemId;

    @Enumerated(EnumType.STRING)
    @Column(length = 2)
    private Language language;

    /** 1 = Quên, 2 = Khó, 3 = Nhớ, 4 = Dễ */
    private int rating;

    /** true nếu đây là lần đầu học thẻ này. */
    private boolean newCard;

    /** Khoảng cách ôn (ngày) sau lần ôn này. */
    private int intervalDays;

    private LocalDateTime reviewedAt;

    protected ReviewLog() {
    }

    public ReviewLog(ItemType itemType, Long itemId, Language language, int rating, boolean newCard, int intervalDays) {
        this.itemType = itemType;
        this.itemId = itemId;
        this.language = language;
        this.rating = rating;
        this.newCard = newCard;
        this.intervalDays = intervalDays;
        this.reviewedAt = LocalDateTime.now();
    }

    public Long getId() { return id; }
    public ItemType getItemType() { return itemType; }
    public Long getItemId() { return itemId; }
    public Language getLanguage() { return language; }
    public int getRating() { return rating; }
    public boolean isNewCard() { return newCard; }
    public int getIntervalDays() { return intervalDays; }
    public LocalDateTime getReviewedAt() { return reviewedAt; }
}
