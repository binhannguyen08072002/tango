package vn.tango.model;

import jakarta.persistence.*;
import org.hibernate.annotations.ColumnDefault;

import java.time.LocalDate;

/** Tổng hợp hoạt động học trong một ngày (dùng cho chuỗi ngày học, mục tiêu và biểu đồ). */
@Entity
@Table(name = "daily_stats")
public class DailyStat {

    @Id
    @Column(name = "stat_date")
    private LocalDate statDate;

    /** Số thẻ đã ôn (từ vựng + ngữ pháp). */
    private int reviews;
    /** Số thẻ mới học lần đầu. */
    private int newLearned;
    /** Số câu kiểm tra từ vựng đã làm. */
    private int quizQuestions;
    /** Số câu kiểm tra làm đúng. */
    private int quizCorrect;
    /** Số câu / bài luyện kỹ năng (nghe, nói, đọc, viết, bài tập ngữ pháp). */
    @ColumnDefault("0")
    private int practiceItems;

    protected DailyStat() {
    }

    public DailyStat(LocalDate statDate) {
        this.statDate = statDate;
    }

    public void add(int reviews, int newLearned, int quizQuestions, int quizCorrect, int practiceItems) {
        this.reviews += reviews;
        this.newLearned += newLearned;
        this.quizQuestions += quizQuestions;
        this.quizCorrect += quizCorrect;
        this.practiceItems += practiceItems;
    }

    /** Tổng số lượt học trong ngày. */
    public int getTotal() {
        return reviews + quizQuestions + practiceItems;
    }

    /** Ngày có học. */
    public boolean isActive() {
        return getTotal() > 0;
    }

    public LocalDate getStatDate() { return statDate; }
    public int getReviews() { return reviews; }
    public int getNewLearned() { return newLearned; }
    public int getQuizQuestions() { return quizQuestions; }
    public int getQuizCorrect() { return quizCorrect; }
    public int getPracticeItems() { return practiceItems; }
}
