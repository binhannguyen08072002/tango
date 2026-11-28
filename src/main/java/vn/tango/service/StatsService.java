package vn.tango.service;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import vn.tango.dto.Dashboard;
import vn.tango.model.*;
import vn.tango.repository.*;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.*;
import java.util.stream.Collectors;

/** Thống kê: tiến độ từng ngôn ngữ, mục tiêu hôm nay, chuỗi ngày học, lịch sử, cân bằng kỹ năng. */
@Service
public class StatsService {

    /** Số ngày lịch sử trả về cho biểu đồ hoạt động (21 tuần). */
    static final int ACTIVITY_DAYS = 7 * 21;
    static final List<String> SKILLS = List.of("VOCAB", "GRAMMAR", "KANJI", "LISTENING", "SPEAKING", "READING", "WRITING");

    private final WordRepository words;
    private final GrammarPointRepository grammar;
    private final KanjiRepository kanji;
    private final ReviewLogRepository reviewLogs;
    private final QuizResultRepository quizzes;
    private final PracticeLogRepository practiceLogs;
    private final DailyStatRepository daily;
    private final SettingsService settings;

    public StatsService(WordRepository words, GrammarPointRepository grammar, KanjiRepository kanji,
                        ReviewLogRepository reviewLogs, QuizResultRepository quizzes, PracticeLogRepository practiceLogs,
                        DailyStatRepository daily, SettingsService settings) {
        this.words = words;
        this.grammar = grammar;
        this.kanji = kanji;
        this.reviewLogs = reviewLogs;
        this.quizzes = quizzes;
        this.practiceLogs = practiceLogs;
        this.daily = daily;
        this.settings = settings;
    }

    /** Cộng số liệu học tập vào ngày hôm nay. */
    @Transactional
    public void record(int reviews, int newLearned, int quizQuestions, int quizCorrect, int practiceItems) {
        LocalDate today = LocalDate.now();
        if (daily.increment(today, reviews, newLearned, quizQuestions, quizCorrect, practiceItems) == 0) {
            DailyStat d = new DailyStat(today);
            d.add(reviews, newLearned, quizQuestions, quizCorrect, practiceItems);
            daily.save(d);
        }
    }

    @Transactional(readOnly = true)
    public Dashboard dashboard() {
        return dashboard(null);
    }

    /**
     * @param skillLang chỉ tính số lượt luyện kỹ năng của ngôn ngữ này (null = cả hai).
     *                  Mục tiêu hôm nay, chuỗi ngày học và biểu đồ hoạt động luôn tính chung.
     */
    @Transactional(readOnly = true)
    public Dashboard dashboard(Language skillLang) {
        LocalDate today = LocalDate.now();
        LocalDateTime startOfDay = today.atStartOfDay();
        AppSettings s = settings.get();

        // ---- Tiến độ từng ngôn ngữ (từ vựng + ngữ pháp) ----
        Map<Language, long[]> wordCounts = counts(words.summarize(today), 5);
        Map<Language, long[]> grammarCounts = counts(grammar.summarize(today), 4);
        long[] kanjiCounts = new long[4];   // [tổng, chưa học, đã thuộc, đến hạn ôn]
        for (Object[] row : kanji.summarize(today)) {
            for (int i = 0; i < kanjiCounts.length; i++) {
                kanjiCounts[i] = row[i] == null ? 0 : ((Number) row[i]).longValue();
            }
        }
        long kanjiToday = reviewLogs.countByItemTypeAndLanguageAndNewCardTrueAndReviewedAtGreaterThanEqual(ItemType.KANJI, Language.JA, startOfDay);
        long kanjiNewAvailable = Math.min(kanjiCounts[1], Math.max(0, s.getNewKanjiPerDay() - kanjiToday));

        List<Dashboard.LanguageStats> languages = new ArrayList<>();
        for (Language lang : Language.values()) {
            long[] w = wordCounts.getOrDefault(lang, new long[5]);
            long[] g = grammarCounts.getOrDefault(lang, new long[4]);
            long[] k = lang == Language.JA ? kanjiCounts : new long[4];
            long wordsToday = reviewLogs.countByItemTypeAndLanguageAndNewCardTrueAndReviewedAtGreaterThanEqual(ItemType.WORD, lang, startOfDay);
            long grammarToday = reviewLogs.countByItemTypeAndLanguageAndNewCardTrueAndReviewedAtGreaterThanEqual(ItemType.GRAMMAR, lang, startOfDay);
            languages.add(new Dashboard.LanguageStats(lang,
                    w[0], w[1], w[2], w[3], w[4], Math.min(w[1], Math.max(0, s.getNewPerDay() - wordsToday)),
                    g[0], g[2], g[3], Math.min(g[1], Math.max(0, s.getNewGrammarPerDay() - grammarToday)),
                    k[0], k[2], k[3], lang == Language.JA ? kanjiNewAvailable : 0));
        }

        // ---- Hôm nay, chuỗi ngày học, lịch sử ----
        List<DailyStat> days = daily.findAllByOrderByStatDateDesc();
        DailyStat todayStat = days.stream()
                .filter(d -> d.getStatDate().equals(today))
                .findFirst()
                .orElseGet(() -> new DailyStat(today));
        Set<LocalDate> active = days.stream()
                .filter(DailyStat::isActive)
                .map(DailyStat::getStatDate)
                .collect(Collectors.toSet());
        int streak = currentStreak(active, today);

        LocalDate from = today.minusDays(ACTIVITY_DAYS - 1);
        List<Dashboard.DayActivity> activity = days.stream()
                .filter(d -> d.isActive() && !d.getStatDate().isBefore(from))
                .sorted(Comparator.comparing(DailyStat::getStatDate))
                .map(d -> new Dashboard.DayActivity(d.getStatDate(), d.getReviews(), d.getQuizQuestions(), d.getPracticeItems()))
                .toList();

        return new Dashboard(languages,
                todayStat.getReviews(), todayStat.getNewLearned(),
                todayStat.getQuizQuestions(), todayStat.getQuizCorrect(), todayStat.getPracticeItems(),
                s.getDailyGoal(), s.getNewPerDay(),
                streak, Math.max(bestStreak(active), streak), active.contains(today),
                activity, skills(today, skillLang));
    }

    /**
     * Số lượt luyện của từng kỹ năng: hôm nay và 7 ngày gần nhất.
     * Chỉ tính tiếng Anh thì không có dòng Kanji.
     */
    private List<Dashboard.SkillStats> skills(LocalDate today, Language lang) {
        Map<String, long[]> map = new LinkedHashMap<>();
        SKILLS.stream()
                .filter(k -> lang != Language.EN || !k.equals("KANJI"))
                .forEach(k -> map.put(k, new long[2]));
        LocalDateTime[] since = {today.atStartOfDay(), today.minusDays(6).atStartOfDay()};

        for (int p = 0; p < since.length; p++) {
            LocalDateTime from = since[p];
            List<Object[]> reviews = lang == null ? reviewLogs.countByTypeSince(from) : reviewLogs.countByTypeSince(from, lang);
            for (Object[] row : reviews) {
                String key = switch ((ItemType) row[0]) {
                    case GRAMMAR -> "GRAMMAR";
                    case KANJI -> "KANJI";
                    case WORD -> "VOCAB";
                };
                if (map.containsKey(key)) map.get(key)[p] += ((Number) row[1]).longValue();
            }
            List<Integer> quizCounts = lang == null ? quizzes.findQuestionCountsSince(from) : quizzes.findQuestionCountsSince(from, lang);
            map.get("VOCAB")[p] += quizCounts.stream().mapToLong(Integer::longValue).sum();
            List<Object[]> practice = lang == null ? practiceLogs.sumItemsBySkillSince(from) : practiceLogs.sumItemsBySkillSince(from, lang);
            for (Object[] row : practice) {
                String key = ((Skill) row[0]).name();
                if (map.containsKey(key) && row[1] != null) map.get(key)[p] += ((Number) row[1]).longValue();
            }
        }
        return map.entrySet().stream()
                .map(e -> new Dashboard.SkillStats(e.getKey(), e.getValue()[0], e.getValue()[1]))
                .toList();
    }

    /** Chuyển kết quả truy vấn [ngôn ngữ, số1, số2, ...] thành map ngôn ngữ → mảng số. */
    private static Map<Language, long[]> counts(List<Object[]> rows, int size) {
        Map<Language, long[]> map = new EnumMap<>(Language.class);
        for (Object[] row : rows) {
            long[] c = new long[size];
            for (int i = 0; i < size; i++) {
                c[i] = row[i + 1] == null ? 0 : ((Number) row[i + 1]).longValue();
            }
            map.put((Language) row[0], c);
        }
        return map;
    }

    /** Số ngày học liên tiếp tính đến hôm nay (nếu hôm nay chưa học thì tính đến hôm qua). */
    static int currentStreak(Set<LocalDate> active, LocalDate today) {
        int streak = 0;
        LocalDate d = active.contains(today) ? today : today.minusDays(1);
        while (active.contains(d)) {
            streak++;
            d = d.minusDays(1);
        }
        return streak;
    }

    /** Chuỗi ngày học liên tiếp dài nhất từ trước tới nay. */
    static int bestStreak(Set<LocalDate> active) {
        int best = 0;
        int run = 0;
        LocalDate prev = null;
        for (LocalDate d : new TreeSet<>(active)) {
            run = prev != null && prev.plusDays(1).equals(d) ? run + 1 : 1;
            best = Math.max(best, run);
            prev = d;
        }
        return best;
    }
}
