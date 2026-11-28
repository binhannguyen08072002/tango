package vn.tango.service;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import vn.tango.dto.PassageRequest;
import vn.tango.dto.QuestionRequest;
import vn.tango.dto.ReadingResultRequest;
import vn.tango.exception.BadRequestException;
import vn.tango.exception.NotFoundException;
import vn.tango.model.Language;
import vn.tango.model.ReadingPassage;
import vn.tango.model.ReadingQuestion;
import vn.tango.model.Skill;
import vn.tango.repository.ReadingPassageRepository;

import java.util.ArrayList;
import java.util.List;

/** Thư viện bài đọc và câu hỏi đọc hiểu. */
@Service
@Transactional(readOnly = true)
public class ReadingService {

    private final ReadingPassageRepository repo;
    private final PracticeService practice;

    public ReadingService(ReadingPassageRepository repo, PracticeService practice) {
        this.repo = repo;
        this.practice = practice;
    }

    public List<ReadingPassage> list(Language lang) {
        return lang == null ? repo.findAllByOrderByLanguageAscIdAsc() : repo.findByLanguageOrderByIdAsc(lang);
    }

    public ReadingPassage get(Long id) {
        return repo.findById(id).orElseThrow(() -> new NotFoundException("Không tìm thấy bài đọc #" + id));
    }

    @Transactional
    public ReadingPassage create(PassageRequest req) {
        ReadingPassage p = new ReadingPassage();
        copy(req, p);
        return repo.save(p);
    }

    @Transactional
    public ReadingPassage update(Long id, PassageRequest req) {
        ReadingPassage p = get(id);
        copy(req, p);
        return p;
    }

    @Transactional
    public void delete(Long id) {
        if (!repo.existsById(id)) throw new NotFoundException("Không tìm thấy bài đọc #" + id);
        repo.deleteById(id);
    }

    /** Đọc xong một bài: lưu điểm cao nhất và tính vào thống kê kỹ năng Đọc. */
    @Transactional
    public ReadingPassage complete(Long id, ReadingResultRequest r) {
        ReadingPassage p = get(id);
        p.markRead(r.score());
        practice.log(Skill.READING, p.getLanguage(), Math.max(1, r.questions()), r.score() == null ? 0 : r.score());
        return p;
    }

    private static void copy(PassageRequest r, ReadingPassage p) {
        p.setLanguage(r.language());
        p.setTitle(r.title().trim());
        p.setLevel(TextUtils.trimToNull(r.level()));
        p.setContent(TextUtils.cleanLines(r.content()));
        p.setTranslation(TextUtils.cleanLines(r.translation()));
        p.setTags(TextUtils.normalizeTags(r.tags()));

        List<ReadingQuestion> questions = new ArrayList<>();
        if (r.questions() != null) {
            for (QuestionRequest q : r.questions()) {
                List<String> options = q.options().stream().map(String::trim).toList();
                if (q.answer() >= options.size()) {
                    throw new BadRequestException("Câu hỏi “" + q.question().trim() + "” chưa chọn đáp án đúng");
                }
                questions.add(new ReadingQuestion(q.question().trim(), options, q.answer(), TextUtils.trimToNull(q.explanation())));
            }
        }
        p.getQuestions().clear();
        p.getQuestions().addAll(questions);
    }
}
