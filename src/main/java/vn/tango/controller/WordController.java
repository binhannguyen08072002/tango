package vn.tango.controller;

import jakarta.validation.Valid;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import vn.tango.dto.BulkImportRequest;
import vn.tango.dto.BulkImportResult;
import vn.tango.dto.PageResponse;
import vn.tango.dto.WordRequest;
import vn.tango.model.Language;
import vn.tango.model.Word;
import vn.tango.service.WordService;

import java.nio.charset.StandardCharsets;
import java.time.LocalDate;
import java.util.List;
import java.util.Locale;

/** API sổ từ vựng. */
@RestController
@RequestMapping("/api/words")
public class WordController {

    private final WordService service;

    public WordController(WordService service) {
        this.service = service;
    }

    /** GET /api/words?lang=JA&q=ăn&tag=N5&status=NEW&sort=newest&page=0&size=30 */
    @GetMapping
    public PageResponse<Word> list(@RequestParam(required = false) Language lang,
                                   @RequestParam(required = false) String q,
                                   @RequestParam(required = false) String tag,
                                   @RequestParam(required = false) String status,
                                   @RequestParam(defaultValue = "newest") String sort,
                                   @RequestParam(defaultValue = "0") int page,
                                   @RequestParam(defaultValue = "30") int size) {
        return service.search(lang, q, tag, status, sort, page, size);
    }

    @GetMapping("/{id}")
    public Word get(@PathVariable Long id) {
        return service.get(id);
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public Word create(@Valid @RequestBody WordRequest req) {
        return service.create(req);
    }

    @PutMapping("/{id}")
    public Word update(@PathVariable Long id, @Valid @RequestBody WordRequest req) {
        return service.update(id, req);
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(@PathVariable Long id) {
        service.delete(id);
    }

    /** Học lại từ đầu (xoá tiến độ ôn tập của từ). */
    @PostMapping("/{id}/reset")
    public Word reset(@PathVariable Long id) {
        return service.resetProgress(id);
    }

    /** Nhập nhiều từ cùng lúc. */
    @PostMapping("/bulk")
    public BulkImportResult bulk(@RequestBody BulkImportRequest req) {
        return service.importWords(req);
    }

    @GetMapping("/tags")
    public List<String> tags(@RequestParam(required = false) Language lang) {
        return service.tags(lang);
    }

    /** Tải file CSV mở được bằng Excel / Google Sheets. */
    @GetMapping("/export")
    public ResponseEntity<byte[]> export(@RequestParam(required = false) Language lang) {
        byte[] body = service.exportCsv(lang).getBytes(StandardCharsets.UTF_8);
        String name = "tango-" + (lang == null ? "all" : lang.name().toLowerCase(Locale.ROOT)) + "-" + LocalDate.now() + ".csv";
        return ResponseEntity.ok()
                .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"" + name + "\"")
                .contentType(new MediaType("text", "csv", StandardCharsets.UTF_8))
                .body(body);
    }
}
