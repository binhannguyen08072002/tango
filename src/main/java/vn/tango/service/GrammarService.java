package vn.tango.service;

import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import vn.tango.dto.GrammarRequest;
import vn.tango.exception.NotFoundException;
import vn.tango.model.GrammarPoint;
import vn.tango.model.Language;
import vn.tango.repository.GrammarPointRepository;

import java.util.*;
import java.util.stream.Stream;

/** Sổ tay ngữ pháp: tìm kiếm, thêm, sửa, xoá. */
@Service
@Transactional(readOnly = true)
public class GrammarService {

    private final GrammarPointRepository repo;

    public GrammarService(GrammarPointRepository repo) {
        this.repo = repo;
    }

    /** Lọc theo ngôn ngữ, trình độ và từ khoá (tìm trong mẫu, nghĩa, cấu trúc, ví dụ). */
    public List<GrammarPoint> list(Language lang, String level, String q) {
        List<GrammarPoint> all = lang == null ? repo.findAll(Sort.by("language", "id")) : repo.findByLanguageOrderByIdAsc(lang);
        String query = q == null ? "" : q.trim().toLowerCase(Locale.ROOT);
        return all.stream()
                .filter(g -> level == null || level.isBlank() || level.trim().equalsIgnoreCase(g.getLevel()))
                .filter(g -> query.isEmpty() || matches(g, query))
                .toList();
    }

    /** Các trình độ đang có (N5, N4, A2, ...). */
    public List<String> levels(Language lang) {
        List<GrammarPoint> all = lang == null ? repo.findAll() : repo.findByLanguageOrderByIdAsc(lang);
        Set<String> levels = new TreeSet<>(String.CASE_INSENSITIVE_ORDER);
        all.forEach(g -> {
            if (g.getLevel() != null && !g.getLevel().isBlank()) levels.add(g.getLevel());
        });
        return List.copyOf(levels);
    }

    public GrammarPoint get(Long id) {
        return repo.findById(id).orElseThrow(() -> new NotFoundException("Không tìm thấy mẫu ngữ pháp #" + id));
    }

    @Transactional
    public GrammarPoint create(GrammarRequest req) {
        GrammarPoint g = new GrammarPoint();
        copy(req, g);
        return repo.save(g);
    }

    @Transactional
    public GrammarPoint update(Long id, GrammarRequest req) {
        GrammarPoint g = get(id);
        copy(req, g);
        return g;
    }

    @Transactional
    public void delete(Long id) {
        if (!repo.existsById(id)) throw new NotFoundException("Không tìm thấy mẫu ngữ pháp #" + id);
        repo.deleteById(id);
    }

    @Transactional
    public GrammarPoint resetProgress(Long id) {
        GrammarPoint g = get(id);
        g.resetProgress();
        return g;
    }

    private static boolean matches(GrammarPoint g, String q) {
        return Stream.of(g.getTitle(), g.getMeaning(), g.getStructure(), g.getTags(), TextUtils.stripRuby(g.getExamples()))
                .anyMatch(s -> s != null && s.toLowerCase(Locale.ROOT).contains(q));
    }

    private static void copy(GrammarRequest r, GrammarPoint g) {
        g.setLanguage(r.language());
        g.setTitle(r.title().trim());
        g.setLevel(TextUtils.trimToNull(r.level()));
        g.setMeaning(r.meaning().trim());
        g.setStructure(TextUtils.trimToNull(r.structure()));
        g.setExplanation(TextUtils.trimToNull(r.explanation()));
        g.setExamples(TextUtils.cleanLines(r.examples()));
        g.setTags(TextUtils.normalizeTags(r.tags()));
    }
}
