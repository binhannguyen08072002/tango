package vn.tango.service;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import vn.tango.dto.KanjiRequest;
import vn.tango.exception.BadRequestException;
import vn.tango.exception.NotFoundException;
import vn.tango.model.Kanji;
import vn.tango.repository.KanjiRepository;

import java.text.Normalizer;
import java.util.*;
import java.util.stream.Collectors;
import java.util.stream.Stream;

/** Sổ chữ Hán: tìm kiếm, thêm, sửa, xoá, tra các chữ Hán trong một từ. */
@Service
@Transactional(readOnly = true)
public class KanjiService {

    private final KanjiRepository repo;

    public KanjiService(KanjiRepository repo) {
        this.repo = repo;
    }

    /**
     * @param q tìm theo chữ (dán cả một từ cũng được), âm Hán Việt (gõ không dấu được), nghĩa, cách đọc
     */
    public List<Kanji> list(String level, String status, String q) {
        String query = q == null ? "" : q.strip();
        String plainQuery = plain(query);
        return repo.findAllByOrderByIdAsc().stream()
                .filter(k -> level == null || level.isBlank() || level.strip().equalsIgnoreCase(k.getLevel()))
                .filter(k -> status == null || status.isBlank() || status.equals(k.getStatus()))
                .filter(k -> query.isEmpty() || matches(k, query, plainQuery))
                .toList();
    }

    public List<String> levels() {
        Set<String> levels = new TreeSet<>(Comparator.reverseOrder());   // N5, N4, … N1
        repo.findAll().forEach(k -> {
            if (k.getLevel() != null && !k.getLevel().isBlank()) levels.add(k.getLevel());
        });
        return List.copyOf(levels);
    }

    public Kanji get(Long id) {
        return repo.findById(id).orElseThrow(() -> new NotFoundException("Không tìm thấy chữ Hán #" + id));
    }

    /** Các chữ Hán có trong sổ xuất hiện trong đoạn chữ, theo thứ tự xuất hiện (không trùng). */
    public List<Kanji> lookup(String text) {
        if (text == null || text.isBlank()) return List.of();
        LinkedHashSet<String> chars = new LinkedHashSet<>();
        text.codePoints()
                .filter(cp -> Character.UnicodeScript.of(cp) == Character.UnicodeScript.HAN)
                .limit(300)
                .forEach(cp -> chars.add(new String(Character.toChars(cp))));
        if (chars.isEmpty()) return List.of();
        Map<String, Kanji> found = repo.findByCharacterIn(chars).stream()
                .collect(Collectors.toMap(Kanji::getCharacter, k -> k, (a, b) -> a));
        return chars.stream().map(found::get).filter(Objects::nonNull).toList();
    }

    @Transactional
    public Kanji create(KanjiRequest req) {
        String ch = character(req.character());
        if (repo.findByCharacter(ch).isPresent()) {
            throw new BadRequestException("Chữ “" + ch + "” đã có trong sổ");
        }
        Kanji k = new Kanji();
        copy(req, ch, k);
        return repo.save(k);
    }

    @Transactional
    public Kanji update(Long id, KanjiRequest req) {
        Kanji k = get(id);
        String ch = character(req.character());
        repo.findByCharacter(ch).filter(other -> !other.getId().equals(id)).ifPresent(other -> {
            throw new BadRequestException("Chữ “" + ch + "” đã có trong sổ");
        });
        copy(req, ch, k);
        return k;
    }

    @Transactional
    public void delete(Long id) {
        if (!repo.existsById(id)) throw new NotFoundException("Không tìm thấy chữ Hán #" + id);
        repo.deleteById(id);
    }

    @Transactional
    public Kanji resetProgress(Long id) {
        Kanji k = get(id);
        k.resetProgress();
        return k;
    }

    // ------------------------------------------------------------------

    private static String character(String raw) {
        String ch = raw == null ? "" : raw.strip();
        KanjiStrokeService.codePointOf(ch);   // báo lỗi nếu không phải đúng một chữ Hán
        return ch;
    }

    private static void copy(KanjiRequest r, String ch, Kanji k) {
        k.setCharacter(ch);
        String hv = TextUtils.trimToNull(r.hanViet());
        k.setHanViet(hv == null ? null : hv.toUpperCase(Locale.ROOT));
        k.setMeaning(r.meaning().strip());
        k.setOnyomi(TextUtils.trimToNull(r.onyomi()));
        k.setKunyomi(TextUtils.trimToNull(r.kunyomi()));
        k.setStrokes(r.strokes());
        String level = TextUtils.trimToNull(r.level());
        k.setLevel(level == null ? null : level.toUpperCase(Locale.ROOT));
        k.setExamples(TextUtils.cleanLines(r.examples()));
        k.setNotes(TextUtils.trimToNull(r.notes()));
    }

    private static boolean matches(Kanji k, String query, String plainQuery) {
        if (query.contains(k.getCharacter())) return true;
        String lower = query.toLowerCase(Locale.ROOT);
        boolean text = Stream.of(k.getMeaning(), k.getOnyomi(), k.getKunyomi(), k.getExamples())
                .anyMatch(s -> s != null && s.toLowerCase(Locale.ROOT).contains(lower));
        return text || (k.getHanViet() != null && plain(k.getHanViet()).contains(plainQuery));
    }

    /** "HỌC" → "hoc", "ĐIỆN" → "dien": để gõ âm Hán Việt không dấu vẫn tìm được. */
    static String plain(String s) {
        String noMarks = Normalizer.normalize(s, Normalizer.Form.NFD).replaceAll("\\p{M}+", "");
        return noMarks.replace('đ', 'd').replace('Đ', 'D').toLowerCase(Locale.ROOT);
    }
}
