package vn.tango.controller;

import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;
import vn.tango.dto.PracticeLogRequest;
import vn.tango.dto.PracticeSentence;
import vn.tango.model.Language;
import vn.tango.service.PracticeService;

import java.util.List;

/** API luyện kỹ năng nghe / nói / viết. */
@RestController
@RequestMapping("/api/practice")
public class PracticeController {

    private final PracticeService service;

    public PracticeController(PracticeService service) {
        this.service = service;
    }

    /** GET /api/practice/sentences?lang=JA&source=GRAMMAR&count=10&translated=true */
    @GetMapping("/sentences")
    public List<PracticeSentence> sentences(@RequestParam Language lang,
                                            @RequestParam(defaultValue = "ALL") String source,
                                            @RequestParam(defaultValue = "10") int count,
                                            @RequestParam(defaultValue = "false") boolean translated) {
        return service.sentences(lang, source, count, translated);
    }

    /** Ghi nhận kết quả: {"skill": "LISTENING", "language": "EN", "items": 10, "score": 85} */
    @PostMapping("/log")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void log(@Valid @RequestBody PracticeLogRequest req) {
        service.log(req.skill(), req.language(), req.items(), req.score());
    }
}
