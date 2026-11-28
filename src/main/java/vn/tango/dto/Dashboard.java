package vn.tango.dto;

import vn.tango.model.Language;

import java.time.LocalDate;
import java.util.List;

/** Số liệu cho trang Tổng quan. */
public record Dashboard(
        List<LanguageStats> languages,
        int reviewsToday,
        int newLearnedToday,
        int quizQuestionsToday,
        int quizCorrectToday,
        int practiceToday,
        int dailyGoal,
        int newPerDay,
        int streak,
        int bestStreak,
        boolean studiedToday,
        List<DayActivity> activity,
        List<SkillStats> skills) {

    /**
     * Tiến độ của một ngôn ngữ (phần chữ Hán chỉ có ở tiếng Nhật).
     * newAvailable / grammarNewAvailable / kanjiNewAvailable = số thẻ mới còn được học hôm nay.
     */
    public record LanguageStats(Language language,
                                long total, long newWords, long learning, long mastered,
                                long dueReviews, long newAvailable,
                                long grammarTotal, long grammarMastered, long grammarDue, long grammarNewAvailable,
                                long kanjiTotal, long kanjiMastered, long kanjiDue, long kanjiNewAvailable) {
    }

    /** Hoạt động của một ngày (chỉ gồm các ngày có học). */
    public record DayActivity(LocalDate date, int reviews, int quizQuestions, int practice) {
    }

    /**
     * Số lượt luyện của một kỹ năng hôm nay và trong 7 ngày gần nhất.
     * skill: VOCAB, GRAMMAR, KANJI, LISTENING, SPEAKING, READING, WRITING
     */
    public record SkillStats(String skill, long today, long week) {
    }
}
