package vn.tango.controller;

import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;
import vn.tango.dto.GrammarRequest;
import vn.tango.model.GrammarPoint;
import vn.tango.model.Language;
import vn.tango.service.GrammarService;

import java.util.List;

/** API sổ tay ngữ pháp. */
@RestController
@RequestMapping("/api/grammar")
public class GrammarController {

    private final GrammarService service;

    public GrammarController(GrammarService service) {
        this.service = service;
    }

    /** GET /api/grammar?lang=JA&level=N5&q=てもいい */
    @GetMapping
    public List<GrammarPoint> list(@RequestParam(required = false) Language lang,
                                   @RequestParam(required = false) String level,
                                   @RequestParam(required = false) String q) {
        return service.list(lang, level, q);
    }

    @GetMapping("/levels")
    public List<String> levels(@RequestParam(required = false) Language lang) {
        return service.levels(lang);
    }

    @GetMapping("/{id}")
    public GrammarPoint get(@PathVariable Long id) {
        return service.get(id);
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public GrammarPoint create(@Valid @RequestBody GrammarRequest req) {
        return service.create(req);
    }

    @PutMapping("/{id}")
    public GrammarPoint update(@PathVariable Long id, @Valid @RequestBody GrammarRequest req) {
        return service.update(id, req);
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(@PathVariable Long id) {
        service.delete(id);
    }

    /** Học lại từ đầu (xoá tiến độ ôn tập). */
    @PostMapping("/{id}/reset")
    public GrammarPoint reset(@PathVariable Long id) {
        return service.resetProgress(id);
    }
}
