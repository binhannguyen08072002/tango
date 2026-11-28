package vn.tango.service;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import vn.tango.dto.QuizQuestion;
import vn.tango.dto.QuizResultRequest;
import vn.tango.exception.BadRequestException;
import vn.tango.model.Language;
import vn.tango.model.QuizMode;
import vn.tango.model.QuizResult;
import vn.tango.model.Word;
import vn.tango.repository.QuizResultRepository;
import vn.tango.repository.WordRepository;

import java.time.LocalDate;
import java.util.*;
import java.util.function.Function;

/** Tạo bài kiểm tra từ sổ từ vựng và lưu kết quả. */
@Service
public class QuizService {

    static final int MAX_QUESTIONS = 50;

    private final WordRepository words;
    private final QuizResultRepository results;
    private final StatsService stats;
    private final Random random = new Random();

    public QuizService(WordRepository words, QuizResultRepository results, StatsService stats) {
        this.words = words;
        this.results = results;
        this.stats = stats;
    }

    /**
     * @param tag       chỉ lấy từ có nhãn này (null = tất cả)
     * @param weakFirst ưu tiên các từ hay quên
     */
    @Transactional(readOnly = true)
    public List<QuizQuestion> generate(Language lang, QuizMode mode, int count, String tag, boolean weakFirst) {
        String langName = lang == Language.EN ? "tiếng Anh" : "tiếng Nhật";
        List<Word> all = words.findByLanguage(lang);

        List<Word> pool = new ArrayList<>(all);
        if (tag != null && !tag.isBlank()) {
            String wanted = tag.trim().toLowerCase(Locale.ROOT);
            pool.removeIf(w -> w.getTags() == null || Arrays.stream(w.getTags().split(","))
                    .noneMatch(t -> t.trim().toLowerCase(Locale.ROOT).equals(wanted)));
        }
        if (pool.isEmpty()) {
            throw new BadRequestException(tag == null || tag.isBlank()
                    ? "Sổ từ " + langName + " đang trống. Hãy thêm vài từ trước nhé!"
                    : "Không có từ " + langName + " nào gắn nhãn \"" + tag.trim() + "\"");
        }
        if (mode.isMultipleChoice() && distinctValues(all, mode) < 4) {
            throw new BadRequestException("Cần ít nhất 4 từ " + langName + " khác nhau để làm trắc nghiệm");
        }

        Collections.shuffle(pool, random);
        if (weakFirst) {
            pool.sort(Comparator.comparingDouble(QuizService::weakness).reversed());
        }
        List<Word> picked = new ArrayList<>(pool.subList(0, Math.clamp(count, 1, Math.min(pool.size(), MAX_QUESTIONS))));
        Collections.shuffle(picked, random);
        return picked.stream().map(w -> toQuestion(w, mode, all)).toList();
    }

    /** Lưu kết quả; các từ làm sai (đã từng học) được đưa vào danh sách ôn hôm nay. Trả về số từ được dời lịch. */
    @Transactional
    public int saveResult(QuizResultRequest r) {
        if (r.correct() > r.total()) {
            throw new BadRequestException("Số câu đúng không được lớn hơn tổng số câu");
        }
        results.save(new QuizResult(r.language(), r.mode(), r.total(), r.correct()));
        stats.record(0, 0, r.total(), r.correct(), 0);

        int rescheduled = 0;
        if (r.wrongWordIds() != null && !r.wrongWordIds().isEmpty()) {
            LocalDate today = LocalDate.now();
            for (Word w : words.findAllById(r.wrongWordIds())) {
                if (w.getLastReviewed() != null && w.getDueDate().isAfter(today)) {
                    w.setDueDate(today);
                    rescheduled++;
                }
            }
        }
        return rescheduled;
    }

    // ------------------------------------------------------------------

    /** Điểm "hay quên": quên nhiều lần, hệ số dễ thấp, khoảng cách ôn ngắn → điểm cao. */
    static double weakness(Word w) {
        return w.getLapses() * 3.0
                + (Word.DEFAULT_EASE - w.getEaseFactor()) * 5.0
                + 2.0 / (1 + w.getIntervalDays());
    }

    private static long distinctValues(List<Word> all, QuizMode mode) {
        return all.stream()
                .map(w -> mode == QuizMode.MEANING ? w.getMeaning() : w.getTerm())
                .map(s -> s.toLowerCase(Locale.ROOT))
                .distinct()
                .count();
    }

    private QuizQuestion toQuestion(Word w, QuizMode mode, List<Word> all) {
        return switch (mode) {
            case MEANING -> multipleChoice(w, w.getTerm(), Word::getMeaning, all);
            case TERM -> multipleChoice(w, w.getMeaning(), Word::getTerm, all);
            case TYPING -> new QuizQuestion(w.getId(), w.getMeaning(), List.of(), -1, w);
            case LISTENING -> new QuizQuestion(w.getId(), null, List.of(), -1, w);
        };
    }

    /** Đáp án đúng + 3 phương án nhiễu lấy ngẫu nhiên từ các từ khác (không trùng nhau). */
    private QuizQuestion multipleChoice(Word w, String prompt, Function<Word, String> field, List<Word> all) {
        String answer = field.apply(w);
        Set<String> used = new HashSet<>();
        used.add(answer.toLowerCase(Locale.ROOT));

        List<Word> others = new ArrayList<>(all);
        Collections.shuffle(others, random);
        List<String> options = new ArrayList<>();
        options.add(answer);
        for (Word o : others) {
            if (options.size() == 4) break;
            String value = field.apply(o);
            if (used.add(value.toLowerCase(Locale.ROOT))) options.add(value);
        }
        Collections.shuffle(options, random);
        return new QuizQuestion(w.getId(), prompt, options, options.indexOf(answer), w);
    }
}
