package vn.tango.service;

import jakarta.persistence.criteria.Predicate;
import jakarta.validation.Validator;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import vn.tango.dto.BulkImportRequest;
import vn.tango.dto.BulkImportResult;
import vn.tango.dto.PageResponse;
import vn.tango.dto.WordRequest;
import vn.tango.exception.BadRequestException;
import vn.tango.exception.NotFoundException;
import vn.tango.model.Language;
import vn.tango.model.Word;
import vn.tango.repository.WordRepository;

import java.time.LocalDate;
import java.util.*;

/** Quản lý sổ từ vựng: tìm kiếm, thêm, sửa, xoá, nhập / xuất hàng loạt. */
@Service
@Transactional(readOnly = true)
public class WordService {

    static final int MAX_IMPORT = 5000;

    private final WordRepository words;
    private final Validator validator;

    public WordService(WordRepository words, Validator validator) {
        this.words = words;
        this.validator = validator;
    }

    /**
     * @param status NEW | LEARNING | MASTERED | DUE (null = tất cả)
     * @param sort   newest (mặc định) | az | due | hard
     */
    public PageResponse<Word> search(Language lang, String q, String tag, String status, String sort, int page, int size) {
        Sort order = switch (sort == null ? "" : sort) {
            case "az" -> Sort.by("term").ascending();
            case "due" -> Sort.by("dueDate").ascending().and(Sort.by("id"));
            case "hard" -> Sort.by(Sort.Order.desc("lapses"), Sort.Order.asc("easeFactor"), Sort.Order.desc("id"));
            default -> Sort.by("id").descending();
        };
        Pageable pageable = PageRequest.of(Math.max(page, 0), Math.clamp(size, 1, 200), order);
        return PageResponse.of(words.findAll(filter(lang, q, tag, status), pageable));
    }

    public Word get(Long id) {
        return words.findById(id).orElseThrow(() -> new NotFoundException("Không tìm thấy từ #" + id));
    }

    @Transactional
    public Word create(WordRequest req) {
        Word w = new Word();
        copy(req, w);
        return words.save(w);
    }

    @Transactional
    public Word update(Long id, WordRequest req) {
        Word w = get(id);
        copy(req, w);
        return w;
    }

    @Transactional
    public void delete(Long id) {
        if (!words.existsById(id)) throw new NotFoundException("Không tìm thấy từ #" + id);
        words.deleteById(id);
    }

    /** Học lại từ đầu: đưa từ về trạng thái "mới". */
    @Transactional
    public Word resetProgress(Long id) {
        Word w = get(id);
        w.resetProgress();
        return w;
    }

    /** Nhập nhiều từ: dòng không hợp lệ bị bỏ qua, có thể bỏ qua cả từ đã có trong sổ. */
    @Transactional
    public BulkImportResult importWords(BulkImportRequest req) {
        if (req == null || req.words() == null || req.words().isEmpty()) {
            throw new BadRequestException("Danh sách từ đang trống");
        }
        if (req.words().size() > MAX_IMPORT) {
            throw new BadRequestException("Mỗi lần chỉ nhập được tối đa " + MAX_IMPORT + " từ");
        }

        int duplicates = 0;
        int invalid = 0;
        Set<String> seen = new HashSet<>();
        List<Word> toSave = new ArrayList<>();
        for (WordRequest r : req.words()) {
            if (r == null || !validator.validate(r).isEmpty()) {
                invalid++;
                continue;
            }
            String term = r.term().trim();
            if (req.skipDuplicates()
                    && (!seen.add(r.language() + "|" + term.toLowerCase(Locale.ROOT))
                        || words.existsByLanguageAndTermIgnoreCase(r.language(), term))) {
                duplicates++;
                continue;
            }
            Word w = new Word();
            copy(r, w);
            toSave.add(w);
        }
        words.saveAll(toSave);
        return new BulkImportResult(toSave.size(), duplicates, invalid);
    }

    /** Danh sách nhãn (không trùng, sắp xếp A-Z). */
    public List<String> tags(Language lang) {
        Set<String> result = new TreeSet<>(String.CASE_INSENSITIVE_ORDER);
        for (String s : words.findTagStrings(lang)) {
            for (String t : s.split(",")) {
                if (!t.isBlank()) result.add(t.trim());
            }
        }
        return List.copyOf(result);
    }

    /** Xuất CSV (UTF-8 có BOM để Excel hiển thị đúng tiếng Việt / tiếng Nhật). */
    public String exportCsv(Language lang) {
        List<Word> list = lang == null
                ? words.findAll(Sort.by("language", "id"))
                : words.findByLanguageOrderByIdAsc(lang);
        StringBuilder sb = new StringBuilder("﻿");
        sb.append("term,reading,meaning,example,example_meaning,tags,language\r\n");
        for (Word w : list) {
            sb.append(csv(w.getTerm())).append(',')
              .append(csv(w.getReading())).append(',')
              .append(csv(w.getMeaning())).append(',')
              .append(csv(w.getExample())).append(',')
              .append(csv(w.getExampleMeaning())).append(',')
              .append(csv(w.getTags())).append(',')
              .append(w.getLanguage()).append("\r\n");
        }
        return sb.toString();
    }

    // ------------------------------------------------------------------

    /** Điều kiện lọc động cho trang Sổ từ vựng. */
    static Specification<Word> filter(Language lang, String q, String tag, String status) {
        return (root, query, cb) -> {
            List<Predicate> ps = new ArrayList<>();
            if (lang != null) {
                ps.add(cb.equal(root.get("language"), lang));
            }
            if (q != null && !q.isBlank()) {
                String like = "%" + q.trim().toLowerCase(Locale.ROOT) + "%";
                ps.add(cb.or(
                        cb.like(cb.lower(root.<String>get("term")), like),
                        cb.like(cb.lower(root.<String>get("reading")), like),
                        cb.like(cb.lower(root.<String>get("meaning")), like)));
            }
            if (tag != null && !tag.isBlank()) {
                ps.add(cb.like(cb.lower(root.<String>get("tags")), "%" + tag.trim().toLowerCase(Locale.ROOT) + "%"));
            }
            if (status != null && !status.isBlank()) {
                switch (status) {
                    case "NEW" -> ps.add(cb.isNull(root.get("lastReviewed")));
                    case "LEARNING" -> ps.add(cb.and(
                            cb.isNotNull(root.get("lastReviewed")),
                            cb.lessThan(root.<Integer>get("intervalDays"), Word.MASTERED_INTERVAL)));
                    case "MASTERED" -> ps.add(cb.and(
                            cb.isNotNull(root.get("lastReviewed")),
                            cb.greaterThanOrEqualTo(root.<Integer>get("intervalDays"), Word.MASTERED_INTERVAL)));
                    case "DUE" -> ps.add(cb.and(
                            cb.isNotNull(root.get("lastReviewed")),
                            cb.lessThanOrEqualTo(root.<LocalDate>get("dueDate"), LocalDate.now())));
                    default -> {
                        // không lọc
                    }
                }
            }
            return cb.and(ps.toArray(Predicate[]::new));
        };
    }

    private static void copy(WordRequest r, Word w) {
        w.setLanguage(r.language());
        w.setTerm(r.term().trim());
        w.setReading(trimToNull(r.reading()));
        w.setMeaning(r.meaning().trim());
        w.setExample(trimToNull(r.example()));
        w.setExampleMeaning(trimToNull(r.exampleMeaning()));
        w.setTags(normalizeTags(r.tags()));
        w.setNotes(trimToNull(r.notes()));
    }

    private static String trimToNull(String s) {
        return TextUtils.trimToNull(s);
    }

    private static String normalizeTags(String tags) {
        return TextUtils.normalizeTags(tags);
    }

    private static String csv(String s) {
        if (s == null) return "";
        String v = s.replace('\r', ' ').replace('\n', ' ');
        return v.contains(",") || v.contains("\"") ? '"' + v.replace("\"", "\"\"") + '"' : v;
    }
}
