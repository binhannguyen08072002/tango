package vn.tango.model;

import jakarta.persistence.MappedSuperclass;
import jakarta.persistence.PrePersist;

import java.time.LocalDate;
import java.time.LocalDateTime;

/**
 * Phần dùng chung của mọi thứ ôn bằng flashcard (từ vựng, ngữ pháp):
 * trạng thái lặp lại ngắt quãng theo thuật toán SM-2.
 */
@MappedSuperclass
public abstract class SrsItem {

    /** Khoảng cách ôn (ngày) từ mức này trở lên thì coi là "đã thuộc". */
    public static final int MASTERED_INTERVAL = 21;
    public static final double DEFAULT_EASE = 2.5;

    /** Số lần nhớ liên tiếp (về 0 khi bấm "Quên"). */
    private int repetitions;
    /** Hệ số dễ: càng cao thì khoảng cách giữa các lần ôn tăng càng nhanh. */
    private double easeFactor = DEFAULT_EASE;
    /** Khoảng cách ôn hiện tại (ngày). */
    private int intervalDays;
    /** Tổng số lần quên. */
    private int lapses;
    /** Ngày cần ôn lại. */
    private LocalDate dueDate;
    /** Lần ôn gần nhất; null nghĩa là chưa học. */
    private LocalDateTime lastReviewed;

    public abstract Long getId();

    public abstract Language getLanguage();

    @PrePersist
    void initSchedule() {
        if (dueDate == null) dueDate = LocalDate.now();
    }

    /** NEW: chưa học · LEARNING: đang học · MASTERED: khoảng cách ôn từ 21 ngày trở lên. */
    public String getStatus() {
        if (lastReviewed == null) return "NEW";
        return intervalDays >= MASTERED_INTERVAL ? "MASTERED" : "LEARNING";
    }

    /** Học lại từ đầu: đưa về trạng thái "chưa học". */
    public void resetProgress() {
        repetitions = 0;
        easeFactor = DEFAULT_EASE;
        intervalDays = 0;
        lapses = 0;
        dueDate = LocalDate.now();
        lastReviewed = null;
    }

    public int getRepetitions() { return repetitions; }
    public void setRepetitions(int repetitions) { this.repetitions = repetitions; }

    public double getEaseFactor() { return easeFactor; }
    public void setEaseFactor(double easeFactor) { this.easeFactor = easeFactor; }

    public int getIntervalDays() { return intervalDays; }
    public void setIntervalDays(int intervalDays) { this.intervalDays = intervalDays; }

    public int getLapses() { return lapses; }
    public void setLapses(int lapses) { this.lapses = lapses; }

    public LocalDate getDueDate() { return dueDate; }
    public void setDueDate(LocalDate dueDate) { this.dueDate = dueDate; }

    public LocalDateTime getLastReviewed() { return lastReviewed; }
    public void setLastReviewed(LocalDateTime lastReviewed) { this.lastReviewed = lastReviewed; }
}
