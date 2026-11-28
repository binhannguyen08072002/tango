package vn.tango.controller;

import jakarta.validation.Valid;
import org.springframework.web.bind.annotation.*;
import vn.tango.dto.QuizQuestion;
import vn.tango.dto.QuizResultRequest;
import vn.tango.model.Language;
import vn.tango.model.QuizMode;
import vn.tango.service.QuizService;

import java.util.List;
import java.util.Map;

/** API kiểm tra từ vựng. */
@RestController
@RequestMapping("/api/quiz")
public class QuizController {

    private final QuizService service;

    public QuizController(QuizService service) {
        this.service = service;
    }

    /** GET /api/quiz?lang=EN&mode=MEANING&count=10&tag=work&weakFirst=true */
    @GetMapping
    public List<QuizQuestion> generate(@RequestParam Language lang,
                                       @RequestParam(defaultValue = "MEANING") QuizMode mode,
                                       @RequestParam(defaultValue = "10") int count,
                                       @RequestParam(required = false) String tag,
                                       @RequestParam(defaultValue = "false") boolean weakFirst) {
        return service.generate(lang, mode, count, tag, weakFirst);
    }

    @PostMapping("/results")
    public Map<String, Integer> saveResult(@Valid @RequestBody QuizResultRequest req) {
        return Map.of("rescheduled", service.saveResult(req));
    }
}
