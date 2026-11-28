package vn.tango.service;

import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import vn.tango.dto.ReviewCard;
import vn.tango.exception.BadRequestException;
import vn.tango.exception.NotFoundException;
import vn.tango.model.*;
import vn.tango.repository.GrammarPointRepository;
import vn.tango.repository.KanjiRepository;
import vn.tango.repository.ReviewLogRepository;
import vn.tango.repository.WordRepository;

import java.time.LocalDate;
import java.util.*;

/** Ôn tập bằng flashcard (từ vựng, ngữ pháp, chữ Hán) theo lịch lặp lại ngắt quãng. */
@Service
public class ReviewService {

    private final WordRepository words;
    private final GrammarPointRepository grammar;
    private final KanjiRepository kanji;
    private final ReviewLogRepository logs;
    private final SettingsService settings;
    private final StatsService stats;

    public ReviewService(WordRepository words, GrammarPointRepository grammar, KanjiRepository kanji,
                         ReviewLogRepository logs, SettingsService settings, StatsService stats) {
        this.words = words;
        this.grammar = grammar;
        this.kanji = kanji;
        this.logs = logs;
        this.settings = settings;
        this.stats = stats;
    }

    /**
     * Thẻ cần học hôm nay = thẻ đến hạn ôn + một số thẻ mới (không vượt quá giới hạn mỗi ngày),
     * trộn xen kẽ nhau.
     *
     * @param lang null = cả tiếng Anh và tiếng Nhật (chữ Hán thuộc tiếng Nhật)
     */
    @Transactional(readOnly = true)
    public List<ReviewCard> dueCards(Language lang) {
        LocalDate today = LocalDate.now();
        AppSettings s = settings.get();
        boolean withKanji = lang == null || lang == Language.JA;

        List<SrsItem> due = new ArrayList<>();
        due.addAll(words.findDueReviews(lang, today));
        due.addAll(grammar.findDueReviews(lang, today));
        if (withKanji) due.addAll(kanji.findDueReviews(today));
        due.sort(Comparator.comparing(SrsItem::getDueDate));

        List<List<SrsItem>> fresh = new ArrayList<>();
        for (Language l : lang == null ? Language.values() : new Language[]{lang}) {
            int wordSlots = remainingNew(ItemType.WORD, l, s.getNewPerDay(), today);
            int grammarSlots = remainingNew(ItemType.GRAMMAR, l, s.getNewGrammarPerDay(), today);
            fresh.add(wordSlots == 0 ? List.of() : new ArrayList<>(words.findNewWords(l, PageRequest.of(0, wordSlots))));
            fresh.add(grammarSlots == 0 ? List.of() : new ArrayList<>(grammar.findNew(l, PageRequest.of(0, grammarSlots))));
        }
        if (withKanji) {
            int kanjiSlots = remainingNew(ItemType.KANJI, Language.JA, s.getNewKanjiPerDay(), today);
            fresh.add(kanjiSlots == 0 ? List.of() : new ArrayList<>(kanji.findNew(PageRequest.of(0, kanjiSlots))));
        }

        return interleave(due, roundRobin(fresh)).stream()
                .map(ReviewService::toCard)
                .toList();
    }

    /** Ghi nhận một lần ôn: 1 = Quên, 2 = Khó, 3 = Nhớ, 4 = Dễ. */
    @Transactional
    public ReviewCard review(ItemType type, Long id, int rating) {
        if (rating < SrsScheduler.AGAIN || rating > SrsScheduler.EASY) {
            throw new BadRequestException("Mức đánh giá phải từ 1 đến 4");
        }
        SrsItem item = switch (type) {
            case WORD -> words.findById(id).orElseThrow(() -> new NotFoundException("Không tìm thấy từ #" + id));
            case GRAMMAR -> grammar.findById(id).orElseThrow(() -> new NotFoundException("Không tìm thấy mẫu ngữ pháp #" + id));
            case KANJI -> kanji.findById(id).orElseThrow(() -> new NotFoundException("Không tìm thấy chữ Hán #" + id));
        };
        boolean firstTime = item.getLastReviewed() == null;

        SrsScheduler.apply(item, rating, LocalDate.now());
        logs.save(new ReviewLog(type, item.getId(), item.getLanguage(), rating, firstTime, item.getIntervalDays()));
        stats.record(1, firstTime ? 1 : 0, 0, 0, 0);
        return toCard(item);
    }

    private int remainingNew(ItemType type, Language lang, int perDay, LocalDate today) {
        long learnedToday = logs.countByItemTypeAndLanguageAndNewCardTrueAndReviewedAtGreaterThanEqual(type, lang, today.atStartOfDay());
        return (int) Math.max(0, perDay - learnedToday);
    }

    static ReviewCard toCard(SrsItem item) {
        Map<Integer, Integer> intervals = new LinkedHashMap<>();
        for (int r = SrsScheduler.AGAIN; r <= SrsScheduler.EASY; r++) {
            intervals.put(r, SrsScheduler.nextInterval(item.getRepetitions(), item.getIntervalDays(), item.getEaseFactor(), r));
        }
        boolean isNew = item.getLastReviewed() == null;
        if (item instanceof Word w) {
            return new ReviewCard("WORD", w.getLanguage(), w, null, null, isNew, intervals);
        }
        if (item instanceof Kanji k) {
            return new ReviewCard("KANJI", Language.JA, null, null, k, isNew, intervals);
        }
        return new ReviewCard("GRAMMAR", item.getLanguage(), null, (GrammarPoint) item, null, isNew, intervals);
    }

    /** Trộn 2 danh sách theo tỉ lệ để thẻ mới rải đều giữa các thẻ cần ôn. */
    static <T> List<T> interleave(List<T> a, List<T> b) {
        List<T> out = new ArrayList<>(a.size() + b.size());
        int i = 0;
        int j = 0;
        while (i < a.size() || j < b.size()) {
            boolean takeB = j < b.size() && (i >= a.size() || (double) j / b.size() <= (double) i / a.size());
            out.add(takeB ? b.get(j++) : a.get(i++));
        }
        return out;
    }

    /** Lấy lần lượt từng phần tử của mỗi danh sách: [a1, b1, a2, b2, ...]. */
    static <T> List<T> roundRobin(List<List<T>> lists) {
        List<T> out = new ArrayList<>();
        int max = lists.stream().mapToInt(List::size).max().orElse(0);
        for (int k = 0; k < max; k++) {
            for (List<T> l : lists) {
                if (k < l.size()) out.add(l.get(k));
            }
        }
        return out;
    }
}
