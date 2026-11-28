package vn.tango.controller;

import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;
import vn.tango.dto.WritingRequest;
import vn.tango.model.Language;
import vn.tango.model.WritingEntry;
import vn.tango.service.WritingService;

import java.util.List;

/** API nhật ký / bài viết. */
@RestController
@RequestMapping("/api/writing")
public class WritingController {

    private final WritingService service;

    public WritingController(WritingService service) {
        this.service = service;
    }

    @GetMapping
    public List<WritingEntry> list(@RequestParam(required = false) Language lang) {
        return service.list(lang);
    }

    @GetMapping("/{id}")
    public WritingEntry get(@PathVariable Long id) {
        return service.get(id);
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public WritingEntry create(@Valid @RequestBody WritingRequest req) {
        return service.create(req);
    }

    @PutMapping("/{id}")
    public WritingEntry update(@PathVariable Long id, @Valid @RequestBody WritingRequest req) {
        return service.update(id, req);
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(@PathVariable Long id) {
        service.delete(id);
    }
}
