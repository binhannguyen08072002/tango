package vn.tango.model;

import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import org.hibernate.annotations.ColumnDefault;

/** Cài đặt học tập (chỉ có 1 dòng, id = 1). */
@Entity
@Table(name = "app_settings")
public class AppSettings {

    public static final long SINGLETON_ID = 1L;

    @Id
    private Long id = SINGLETON_ID;

    /** Số từ mới tối đa được học mỗi ngày, tính riêng cho từng ngôn ngữ. */
    private int newPerDay = 20;

    /** Số mẫu ngữ pháp mới mỗi ngày, tính riêng cho từng ngôn ngữ. */
    @ColumnDefault("3")
    private int newGrammarPerDay = 3;

    /** Số chữ Hán mới mỗi ngày. */
    @ColumnDefault("5")
    private int newKanjiPerDay = 5;

    /** Mục tiêu số lượt học mỗi ngày (1 thẻ ôn, 1 câu kiểm tra hoặc 1 câu luyện = 1 lượt). */
    private int dailyGoal = 50;

    /** Phiên bản dữ liệu mẫu đã thêm (để bản cập nhật sau thêm được nội dung mới). */
    @ColumnDefault("1")
    private int seedVersion;

    public Long getId() { return id; }

    public int getNewPerDay() { return newPerDay; }
    public void setNewPerDay(int newPerDay) { this.newPerDay = newPerDay; }

    public int getNewGrammarPerDay() { return newGrammarPerDay; }
    public void setNewGrammarPerDay(int newGrammarPerDay) { this.newGrammarPerDay = newGrammarPerDay; }

    public int getNewKanjiPerDay() { return newKanjiPerDay; }
    public void setNewKanjiPerDay(int newKanjiPerDay) { this.newKanjiPerDay = newKanjiPerDay; }

    public int getDailyGoal() { return dailyGoal; }
    public void setDailyGoal(int dailyGoal) { this.dailyGoal = dailyGoal; }

    public int getSeedVersion() { return seedVersion; }
    public void setSeedVersion(int seedVersion) { this.seedVersion = seedVersion; }
}
