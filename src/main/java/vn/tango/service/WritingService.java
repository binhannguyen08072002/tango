package vn.tango.service;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import vn.tango.dto.WritingRequest;
import vn.tango.exception.NotFoundException;
import vn.tango.model.Language;
import vn.tango.model.Skill;
import vn.tango.model.WritingEntry;
import vn.tango.repository.WritingEntryRepository;

import java.util.List;

/** Nhật ký / bài viết của người học. */
@Service
@Transactional(readOnly = true)
public class WritingService {

    private final WritingEntryRepository repo;
    private final PracticeService practice;

    public WritingService(WritingEntryRepository repo, PracticeService practice) {
        this.repo = repo;
        this.practice = practice;
    }

    public List<WritingEntry> list(Language lang) {
        return lang == null ? repo.findAllByOrderByCreatedAtDesc() : repo.findByLanguageOrderByCreatedAtDesc(lang);
    }

    public WritingEntry get(Long id) {
        return repo.findById(id).orElseThrow(() -> new NotFoundException("Không tìm thấy bài viết #" + id));
    }

    /** Lưu bài mới và tính 1 lượt vào kỹ năng Viết. */
    @Transactional
    public WritingEntry create(WritingRequest req) {
        WritingEntry e = new WritingEntry();
        copy(req, e);
        WritingEntry saved = repo.save(e);
        practice.log(Skill.WRITING, saved.getLanguage(), 1, 0);
        return saved;
    }

    @Transactional
    public WritingEntry update(Long id, WritingRequest req) {
        WritingEntry e = get(id);
        copy(req, e);
        return e;
    }

    @Transactional
    public void delete(Long id) {
        if (!repo.existsById(id)) throw new NotFoundException("Không tìm thấy bài viết #" + id);
        repo.deleteById(id);
    }

    private static void copy(WritingRequest r, WritingEntry e) {
        e.setLanguage(r.language());
        e.setPrompt(TextUtils.trimToNull(r.prompt()));
        e.setContent(r.content().strip());
        e.setCorrection(TextUtils.trimToNull(r.correction()));
        e.setNotes(TextUtils.trimToNull(r.notes()));
        e.setWordCount(TextUtils.countWords(e.getContent(), r.language()));
    }
}
