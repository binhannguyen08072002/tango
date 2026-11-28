package vn.tango.config;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.core.io.ClassPathResource;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;
import vn.tango.model.*;
import vn.tango.repository.AppSettingsRepository;
import vn.tango.repository.GrammarPointRepository;
import vn.tango.repository.KanjiRepository;
import vn.tango.repository.ReadingPassageRepository;
import vn.tango.repository.WordRepository;
import vn.tango.service.TextUtils;

import java.io.BufferedReader;
import java.io.IOException;
import java.io.InputStreamReader;
import java.nio.charset.StandardCharsets;
import java.util.*;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * Thêm sẵn dữ liệu mẫu (resources/seed/*.txt) để có cái học ngay:
 * từ vựng, mẫu ngữ pháp và bài đọc tiếng Anh + tiếng Nhật.
 * Mỗi phần chỉ thêm một lần, kể cả khi sau đó bạn đã xoá hết.
 * Khi dữ liệu mẫu được sửa (bản 5), mục bạn chưa sửa được cập nhật theo bản mới, mục bạn đã sửa được giữ nguyên
 * (so với bản mẫu cũ lưu trong resources/seed/legacy).
 */
@Component
public class DataSeeder implements ApplicationRunner {

    /**
     * 1 = từ vựng; 2 = thêm ngữ pháp và bài đọc; 3 = thêm chữ Hán; 4 = bộ đầy đủ N5 (từ vựng, ngữ pháp, bài đọc);
     * 5 = ngữ pháp N5 soát theo Minna no Nihongo Sơ cấp 1 (mỗi mẫu 3 câu ví dụ, thêm mẫu còn thiếu) và từ ghép cho chữ Hán.
     */
    static final int SEED_VERSION = 5;

    private static final Logger log = LoggerFactory.getLogger(DataSeeder.class);
    private static final Pattern KEY_LINE =
            Pattern.compile("^(level|tags|meaning|structure|explanation|example|content|translation|question):\\s?(.*)$");
    private static final Set<String> MULTI_LINE = Set.of("content", "translation");
    private static final Set<String> REPEATED = Set.of("example", "question");

    private final WordRepository words;
    private final GrammarPointRepository grammar;
    private final ReadingPassageRepository readings;
    private final KanjiRepository kanji;
    private final AppSettingsRepository settings;

    public DataSeeder(WordRepository words, GrammarPointRepository grammar, ReadingPassageRepository readings,
                      KanjiRepository kanji, AppSettingsRepository settings) {
        this.words = words;
        this.grammar = grammar;
        this.readings = readings;
        this.kanji = kanji;
        this.settings = settings;
    }

    @Override
    @Transactional
    public void run(ApplicationArguments args) throws IOException {
        AppSettings s = settings.findById(AppSettings.SINGLETON_ID).orElse(null);
        int version = s == null ? 0 : s.getSeedVersion();
        if (version >= SEED_VERSION) return;

        int addedWords = 0;
        int addedGrammar = 0;
        int addedReadings = 0;
        int addedKanji = 0;
        if (s == null && words.count() == 0) {
            addedWords = loadWords("seed/words-en.txt", Language.EN) + loadWords("seed/words-ja.txt", Language.JA);
        }
        if (version < 2) {
            if (grammar.count() == 0) {
                addedGrammar = loadGrammar("seed/grammar-en.txt", Language.EN) + loadGrammar("seed/grammar-ja.txt", Language.JA);
            }
            if (readings.count() == 0) {
                addedReadings = loadReadings("seed/reading-en.txt", Language.EN) + loadReadings("seed/reading-ja.txt", Language.JA);
            }
        }
        if (version < 3 && kanji.count() == 0) {
            addedKanji = loadKanji("seed/kanji-n5.txt");
        }
        if (version < 4) {
            // Bộ N5 đầy đủ: thêm vào cả khi đã có dữ liệu, bỏ qua mục trùng (cùng từ / cùng tiêu đề).
            Set<String> haveWords = new HashSet<>();
            words.findAll().forEach(w -> { if (w.getLanguage() == Language.JA) haveWords.add(w.getTerm()); });
            Set<String> haveGrammar = new HashSet<>();
            grammar.findAll().forEach(g -> { if (g.getLanguage() == Language.JA) haveGrammar.add(g.getTitle()); });
            Set<String> haveReadings = new HashSet<>();
            readings.findAll().forEach(p -> { if (p.getLanguage() == Language.JA) haveReadings.add(p.getTitle()); });
            addedWords += loadWords("seed/n5/words.txt", Language.JA, haveWords);
            addedGrammar += loadGrammar("seed/n5/grammar.txt", Language.JA, haveGrammar);
            addedReadings += loadReadings("seed/n5/reading.txt", Language.JA, haveReadings);
        }
        int updatedGrammar = 0;
        int updatedKanji = 0;
        if (version < 5) {
            int[] g = upgradeGrammar();
            addedGrammar += g[0];
            updatedGrammar = g[1];
            updatedKanji = upgradeKanji();
        }
        if (s == null) s = new AppSettings();
        s.setSeedVersion(SEED_VERSION);
        settings.save(s);
        log.info("Đã thêm dữ liệu mẫu: {} từ vựng, {} mẫu ngữ pháp, {} bài đọc, {} chữ Hán; cập nhật {} mẫu ngữ pháp, {} chữ Hán.",
                addedWords, addedGrammar, addedReadings, addedKanji, updatedGrammar, updatedKanji);
    }

    // ------------------------------------------------------------------ Nâng cấp dữ liệu mẫu đã có (bản 5)

    private static final String[] GRAMMAR_FILES = {"seed/grammar-ja.txt", "seed/n5/grammar.txt"};
    private static final String[] LEGACY_GRAMMAR_FILES = {"seed/legacy/grammar-ja.v4.txt", "seed/legacy/n5-grammar.v4.txt"};

    /**
     * Mẫu ngữ pháp tiếng Nhật đã thêm từ bản mẫu trước: trường nào vẫn y như bản mẫu cũ (bạn chưa sửa) thì thay
     * bằng bản mới; trường bạn đã sửa thì giữ nguyên. Câu ví dụ đã sửa thì chỉ thêm các câu mới còn thiếu.
     * Mẫu có trong bản mới mà chưa có thì thêm vào. Mẫu bạn tự tạo (không có trong bản mẫu cũ) không bị đụng tới.
     * Tiến độ ôn tập của từng mẫu giữ nguyên.
     *
     * @return {số mẫu thêm mới, số mẫu được cập nhật}
     */
    private int[] upgradeGrammar() throws IOException {
        Map<String, Block> legacy = new HashMap<>();
        for (String path : LEGACY_GRAMMAR_FILES) {
            for (Block b : readBlocks(path)) legacy.putIfAbsent(b.title(), b);
        }
        Map<String, GrammarPoint> existing = new HashMap<>();
        grammar.findAll().forEach(g -> { if (g.getLanguage() == Language.JA) existing.putIfAbsent(g.getTitle(), g); });

        List<GrammarPoint> changed = new ArrayList<>();
        int added = 0;
        for (String path : GRAMMAR_FILES) {
            for (Block b : readBlocks(path)) {
                if (b.get("meaning") == null) continue;
                GrammarPoint g = existing.get(b.title());
                if (g == null) {
                    g = grammarOf(b, Language.JA);
                    existing.put(b.title(), g);
                    changed.add(g);
                    added++;
                    continue;
                }
                Block old = legacy.get(b.title());
                if (old == null) continue;              // trùng tên với mẫu bạn tự tạo: không đụng tới
                GrammarPoint before = grammarOf(old, Language.JA);
                GrammarPoint after = grammarOf(b, Language.JA);
                boolean dirty = false;
                if (same(g.getLevel(), before.getLevel()) && !same(g.getLevel(), after.getLevel())) {
                    g.setLevel(after.getLevel());
                    dirty = true;
                }
                if (same(g.getMeaning(), before.getMeaning()) && !same(g.getMeaning(), after.getMeaning())) {
                    g.setMeaning(after.getMeaning());
                    dirty = true;
                }
                if (same(g.getStructure(), before.getStructure()) && !same(g.getStructure(), after.getStructure())) {
                    g.setStructure(after.getStructure());
                    dirty = true;
                }
                if (same(g.getExplanation(), before.getExplanation()) && !same(g.getExplanation(), after.getExplanation())) {
                    g.setExplanation(after.getExplanation());
                    dirty = true;
                }
                if (same(g.getTags(), before.getTags()) && !same(g.getTags(), after.getTags())) {
                    g.setTags(after.getTags());
                    dirty = true;
                }
                String examples = same(g.getExamples(), before.getExamples())
                        ? after.getExamples()
                        : mergeLines(g.getExamples(), after.getExamples(), line -> line);
                if (!same(g.getExamples(), examples)) {
                    g.setExamples(examples);
                    dirty = true;
                }
                if (dirty) changed.add(g);
            }
        }
        grammar.saveAll(changed);
        return new int[] {added, changed.size() - added};
    }

    /** Chữ Hán đã thêm từ bản mẫu trước: thêm các từ ví dụ mới (nhất là từ ghép như 水泳, 花見) còn thiếu. */
    private int upgradeKanji() throws IOException {
        Map<String, Kanji> legacy = kanjiMap("seed/legacy/kanji-n5.v4.txt");
        Map<String, Kanji> fresh = kanjiMap("seed/kanji-n5.txt");
        List<Kanji> changed = new ArrayList<>();
        for (Kanji k : kanji.findAll()) {
            Kanji before = legacy.get(k.getCharacter());
            Kanji after = fresh.get(k.getCharacter());
            if (before == null || after == null) continue;   // chữ bạn tự thêm: không đụng tới
            String examples = same(k.getExamples(), before.getExamples())
                    ? after.getExamples()
                    : mergeLines(k.getExamples(), after.getExamples(), line -> line.split("\\|", 2)[0].strip());
            if (!same(k.getExamples(), examples)) {
                k.setExamples(examples);
                changed.add(k);
            }
        }
        kanji.saveAll(changed);
        return changed.size();
    }

    private Map<String, Kanji> kanjiMap(String path) throws IOException {
        Map<String, Kanji> map = new HashMap<>();
        for (String line : readLines(path)) {
            Kanji k = parseKanji(line);
            if (k != null) map.putIfAbsent(k.getCharacter(), k);
        }
        return map;
    }

    /** Giữ các dòng đang có, thêm các dòng mới chưa có (so theo khoá: cả dòng, hoặc chỉ phần từ của chữ Hán). */
    static String mergeLines(String current, String extra, java.util.function.Function<String, String> key) {
        List<String> lines = new ArrayList<>(current == null ? List.of() : current.lines().map(String::strip).filter(l -> !l.isEmpty()).toList());
        Set<String> seen = new HashSet<>();
        lines.forEach(l -> seen.add(key.apply(l)));
        if (extra != null) {
            extra.lines().map(String::strip).filter(l -> !l.isEmpty()).forEach(l -> {
                if (seen.add(key.apply(l))) lines.add(l);
            });
        }
        return lines.isEmpty() ? null : String.join("\n", lines);
    }

    /** So hai giá trị chữ, bỏ qua khoảng trắng đầu / cuối và kiểu xuống dòng. */
    static boolean same(String a, String b) {
        String x = a == null ? "" : a.strip().replace("\r\n", "\n");
        String y = b == null ? "" : b.strip().replace("\r\n", "\n");
        return x.equals(y);
    }

    // ------------------------------------------------------------------ Chữ Hán

    /** Mỗi dòng: chữ | Hán Việt | nghĩa | âm On | âm Kun | số nét | cấp độ | từ:đọc:nghĩa; từ:đọc:nghĩa */
    private int loadKanji(String path) throws IOException {
        List<Kanji> list = new ArrayList<>();
        Set<String> seen = new HashSet<>();
        for (String line : readLines(path)) {
            Kanji k = parseKanji(line);
            if (k != null && seen.add(k.getCharacter())) list.add(k);
        }
        kanji.saveAll(list);
        return list.size();
    }

    static Kanji parseKanji(String line) {
        if (line.isBlank() || line.startsWith("#")) return null;
        String[] c = line.split("\\|", -1);
        if (c.length < 3 || c[0].isBlank() || c[2].isBlank()) return null;
        Kanji k = new Kanji();
        k.setCharacter(c[0].strip());
        k.setHanViet(column(c, 1));
        k.setMeaning(c[2].strip());
        k.setOnyomi(column(c, 3));
        k.setKunyomi(column(c, 4));
        String strokes = column(c, 5);
        k.setStrokes(strokes != null && strokes.matches("\\d+") ? Integer.valueOf(strokes) : null);
        k.setLevel(column(c, 6));
        String examples = column(c, 7);
        if (examples != null) {
            List<String> lines = new ArrayList<>();
            for (String ex : examples.split(";")) {
                String[] p = ex.split(":", 3);
                if (p.length == 3 && !p[0].isBlank()) {
                    lines.add(p[0].strip() + " | " + p[1].strip() + " | " + p[2].strip());
                }
            }
            k.setExamples(lines.isEmpty() ? null : String.join("\n", lines));
        }
        return k;
    }

    // ------------------------------------------------------------------ Từ vựng

    /** Mỗi dòng: từ | phiên âm | nghĩa | câu ví dụ | nghĩa câu ví dụ | nhãn (dòng bắt đầu bằng # là ghi chú). */
    private int loadWords(String path, Language language) throws IOException {
        return loadWords(path, language, new HashSet<>());
    }

    /** {@code skip}: các từ đã có, sẽ không thêm lại (tập này được cập nhật khi thêm). */
    private int loadWords(String path, Language language, Set<String> skip) throws IOException {
        List<Word> list = new ArrayList<>();
        for (String line : readLines(path)) {
            if (line.isBlank() || line.startsWith("#")) continue;
            String[] c = line.split("\\|", -1);
            if (c.length < 3 || c[0].isBlank() || c[2].isBlank()) continue;
            if (!skip.add(c[0].trim())) continue;

            Word w = new Word();
            w.setLanguage(language);
            w.setTerm(c[0].trim());
            w.setReading(column(c, 1));
            w.setMeaning(c[2].trim());
            w.setExample(column(c, 3));
            w.setExampleMeaning(column(c, 4));
            w.setTags(column(c, 5));
            list.add(w);
        }
        words.saveAll(list);
        return list.size();
    }

    // ------------------------------------------------------------------ Ngữ pháp

    private int loadGrammar(String path, Language language) throws IOException {
        return loadGrammar(path, language, new HashSet<>());
    }

    private int loadGrammar(String path, Language language, Set<String> skip) throws IOException {
        List<GrammarPoint> list = new ArrayList<>();
        for (Block b : readBlocks(path)) {
            if (b.get("meaning") == null) continue;
            if (!skip.add(b.title())) continue;
            list.add(grammarOf(b, language));
        }
        grammar.saveAll(list);
        return list.size();
    }

    static GrammarPoint grammarOf(Block b, Language language) {
        GrammarPoint g = new GrammarPoint();
        g.setLanguage(language);
        g.setTitle(b.title());
        g.setLevel(b.get("level"));
        g.setMeaning(b.get("meaning"));
        g.setStructure(b.get("structure"));
        g.setExplanation(b.get("explanation"));
        g.setExamples(TextUtils.cleanLines(String.join("\n", b.list("example"))));
        g.setTags(TextUtils.normalizeTags(b.get("tags")));
        return g;
    }

    /** Các mẫu ngữ pháp trong một file mẫu (chưa lưu), dùng cho kiểm thử. */
    static List<GrammarPoint> grammarFrom(String path, Language language) throws IOException {
        List<GrammarPoint> list = new ArrayList<>();
        for (Block b : readBlocks(path)) {
            if (b.get("meaning") != null) list.add(grammarOf(b, language));
        }
        return list;
    }

    /** Các chữ Hán trong một file mẫu (chưa lưu), dùng cho kiểm thử. */
    static List<Kanji> kanjiFrom(String path) throws IOException {
        List<Kanji> list = new ArrayList<>();
        for (String line : readLines(path)) {
            Kanji k = parseKanji(line);
            if (k != null) list.add(k);
        }
        return list;
    }

    // ------------------------------------------------------------------ Bài đọc

    private int loadReadings(String path, Language language) throws IOException {
        return loadReadings(path, language, new HashSet<>());
    }

    private int loadReadings(String path, Language language, Set<String> skip) throws IOException {
        List<ReadingPassage> list = new ArrayList<>();
        for (Block b : readBlocks(path)) {
            String content = TextUtils.cleanLines(b.fields().get("content"));
            if (content == null) continue;
            if (!skip.add(b.title())) continue;
            ReadingPassage p = new ReadingPassage();
            p.setLanguage(language);
            p.setTitle(b.title());
            p.setLevel(b.get("level"));
            p.setContent(content);
            p.setTranslation(TextUtils.cleanLines(b.fields().get("translation")));
            p.setTags(TextUtils.normalizeTags(b.get("tags")));
            for (String q : b.list("question")) {
                ReadingQuestion question = parseQuestion(q);
                if (question != null) p.getQuestions().add(question);
            }
            list.add(p);
        }
        readings.saveAll(list);
        return list.size();
    }

    /** "Câu hỏi | lựa chọn 1 | lựa chọn 2 | ... | số thứ tự đáp án đúng (từ 1) | giải thích" */
    static ReadingQuestion parseQuestion(String line) {
        String[] parts = line.split("\\|");
        if (parts.length < 4) return null;
        List<String> options = new ArrayList<>();
        int answer = -1;
        int i = 1;
        for (; i < parts.length; i++) {
            String part = parts[i].trim();
            if (part.matches("\\d+")) {
                answer = Integer.parseInt(part) - 1;
                i++;
                break;
            }
            options.add(part);
        }
        if (options.size() < 2 || answer < 0 || answer >= options.size()) return null;
        String explanation = i < parts.length ? String.join("|", Arrays.copyOfRange(parts, i, parts.length)) : null;
        return new ReadingQuestion(parts[0].trim(), options, answer, TextUtils.trimToNull(explanation));
    }

    // ------------------------------------------------------------------ Đọc file mẫu

    /** Một khối trong file mẫu: bắt đầu bằng "## Tiêu đề", tiếp theo là các dòng "khoá: giá trị". */
    record Block(String title, Map<String, String> fields, Map<String, List<String>> lists) {
        String get(String key) {
            return TextUtils.trimToNull(fields.get(key));
        }

        List<String> list(String key) {
            return lists.getOrDefault(key, List.of());
        }
    }

    static List<Block> parseBlocks(List<String> lines) {
        List<Block> blocks = new ArrayList<>();
        String title = null;
        Map<String, String> fields = null;
        Map<String, List<String>> lists = null;
        String current = null;
        for (String line : lines) {
            if (line.startsWith("## ")) {
                if (title != null) blocks.add(new Block(title, fields, lists));
                title = line.substring(3).trim();
                fields = new LinkedHashMap<>();
                lists = new LinkedHashMap<>();
                current = null;
                continue;
            }
            if (title == null || line.startsWith("#")) continue;
            Matcher m = KEY_LINE.matcher(line);
            if (m.matches()) {
                String key = m.group(1);
                String value = m.group(2).trim();
                if (REPEATED.contains(key)) {
                    lists.computeIfAbsent(key, k -> new ArrayList<>()).add(value);
                    current = null;
                } else {
                    fields.put(key, value);
                    current = MULTI_LINE.contains(key) ? key : null;
                }
            } else if (current != null) {
                String prev = fields.get(current);
                fields.put(current, prev == null || prev.isEmpty() ? line : prev + "\n" + line);
            }
        }
        if (title != null) blocks.add(new Block(title, fields, lists));
        return blocks;
    }

    static List<Block> readBlocks(String path) throws IOException {
        return parseBlocks(readLines(path));
    }

    private static List<String> readLines(String path) throws IOException {
        ClassPathResource resource = new ClassPathResource(path);
        if (!resource.exists()) return List.of();
        try (BufferedReader reader = new BufferedReader(
                new InputStreamReader(resource.getInputStream(), StandardCharsets.UTF_8))) {
            return reader.lines().toList();
        }
    }

    private static String column(String[] c, int i) {
        if (i >= c.length || c[i].isBlank()) return null;
        return c[i].trim();
    }
}
