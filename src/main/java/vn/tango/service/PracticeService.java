package vn.tango.service;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import vn.tango.dto.PracticeSentence;
import vn.tango.exception.BadRequestException;
import vn.tango.model.*;
import vn.tango.repository.GrammarPointRepository;
import vn.tango.repository.PracticeLogRepository;
import vn.tango.repository.ReadingPassageRepository;
import vn.tango.repository.WordRepository;

import java.util.*;

/**
 * Luyện kỹ năng: lấy câu luyện nghe / nói / viết từ chính dữ liệu của bạn
 * (câu ví dụ của từ vựng, ví dụ ngữ pháp, câu trong bài đọc) và ghi nhận kết quả.
 */
@Service
public class PracticeService {

    static final int MAX_SENTENCES = 50;

    private final WordRepository words;
    private final GrammarPointRepository grammar;
    private final ReadingPassageRepository readings;
    private final PracticeLogRepository logs;
    private final StatsService stats;
    private final Random random = new Random();

    public PracticeService(WordRepository words, GrammarPointRepository grammar, ReadingPassageRepository readings,
                           PracticeLogRepository logs, StatsService stats) {
        this.words = words;
        this.grammar = grammar;
        this.readings = readings;
        this.logs = logs;
        this.stats = stats;
    }

    /** Ghi nhận một lượt luyện: items câu/bài, điểm trung bình 0–100. */
    @Transactional
    public void log(Skill skill, Language lang, int items, int score) {
        logs.save(new PracticeLog(skill, lang, items, score));
        stats.record(0, 0, 0, 0, items);
    }

    /**
     * Lấy ngẫu nhiên các câu để luyện.
     *
     * @param source         ALL | WORDS | GRAMMAR | READING
     * @param translatedOnly chỉ lấy câu có nghĩa tiếng Việt (cần cho bài nghe hiểu, dịch câu)
     */
    @Transactional(readOnly = true)
    public List<PracticeSentence> sentences(Language lang, String source, int count, boolean translatedOnly) {
        String src = source == null || source.isBlank() ? "ALL" : source.trim().toUpperCase(Locale.ROOT);
        boolean all = src.equals("ALL");
        List<PracticeSentence> pool = new ArrayList<>();

        if (all || src.equals("WORDS")) {
            for (Word w : words.findByLanguage(lang)) {
                String text = TextUtils.trimToNull(TextUtils.stripRuby(w.getExample()));
                if (text != null) pool.add(new PracticeSentence(text, w.getExampleMeaning(), "WORDS", w.getTerm()));
            }
        }
        if (all || src.equals("GRAMMAR")) {
            for (GrammarPoint g : grammar.findByLanguageOrderByIdAsc(lang)) {
                if (g.getExamples() == null) continue;
                for (String line : g.getExamples().split("\\r?\\n")) {
                    if (line.isBlank()) continue;
                    String[] ex = TextUtils.parseExample(line, lang);
                    if (!ex[0].isBlank()) pool.add(new PracticeSentence(ex[0], ex[1], "GRAMMAR", g.getTitle()));
                }
            }
        }
        if (all || src.equals("READING")) {
            for (ReadingPassage r : readings.findByLanguageOrderByIdAsc(lang)) {
                List<String> sentences = TextUtils.splitSentences(TextUtils.stripRuby(r.getContent()));
                List<String> translations = TextUtils.splitSentences(r.getTranslation());
                boolean aligned = translations.size() == sentences.size();
                String title = TextUtils.stripRuby(r.getTitle());
                for (int i = 0; i < sentences.size(); i++) {
                    pool.add(new PracticeSentence(sentences.get(i), aligned ? translations.get(i) : null, "READING", title));
                }
            }
        }
        if (translatedOnly) {
            pool.removeIf(s -> s.translation() == null || s.translation().isBlank());
        }

        Map<String, PracticeSentence> unique = new LinkedHashMap<>();
        for (PracticeSentence s : pool) {
            if (s.text().codePointCount(0, s.text().length()) >= 2) unique.putIfAbsent(s.text(), s);
        }
        if (unique.isEmpty()) {
            throw new BadRequestException("Chưa có câu nào để luyện. Hãy thêm câu ví dụ cho từ vựng, ngữ pháp hoặc thêm bài đọc nhé!");
        }
        List<PracticeSentence> list = new ArrayList<>(unique.values());
        Collections.shuffle(list, random);
        return List.copyOf(list.subList(0, Math.min(Math.clamp(count, 1, MAX_SENTENCES), list.size())));
    }
}
