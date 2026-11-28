package vn.tango.controller;

import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;
import vn.tango.dto.PassageRequest;
import vn.tango.dto.ReadingResultRequest;
import vn.tango.model.Language;
import vn.tango.model.ReadingPassage;
import vn.tango.service.ReadingService;

import java.util.List;

/** API bài đọc. */
@RestController
@RequestMapping("/api/reading")
public class ReadingController {

    private final ReadingService service;

    public ReadingController(ReadingService service) {
        this.service = service;
    }

    @GetMapping
    public List<ReadingPassage> list(@RequestParam(required = false) Language lang) {
        return service.list(lang);
    }

    @GetMapping("/{id}")
    public ReadingPassage get(@PathVariable Long id) {
        return service.get(id);
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public ReadingPassage create(@Valid @RequestBody PassageRequest req) {
        return service.create(req);
    }

    @PutMapping("/{id}")
    public ReadingPassage update(@PathVariable Long id, @Valid @RequestBody PassageRequest req) {
        return service.update(id, req);
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(@PathVariable Long id) {
        service.delete(id);
    }

    /** Đánh dấu đã đọc xong: {"score": 67, "questions": 3} */
    @PostMapping("/{id}/complete")
    public ReadingPassage complete(@PathVariable Long id, @Valid @RequestBody ReadingResultRequest req) {
        return service.complete(id, req);
    }
}
