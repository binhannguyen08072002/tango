package vn.tango.controller;

import jakarta.validation.Valid;
import org.springframework.http.CacheControl;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import vn.tango.dto.KanjiRequest;
import vn.tango.dto.StrokeData;
import vn.tango.model.Kanji;
import vn.tango.service.KanjiService;
import vn.tango.service.KanjiStrokeService;

import java.time.Duration;
import java.util.List;

/** API sổ chữ Hán. */
@RestController
@RequestMapping("/api/kanji")
public class KanjiController {

    private final KanjiService service;
    private final KanjiStrokeService strokes;

    public KanjiController(KanjiService service, KanjiStrokeService strokes) {
        this.service = service;
        this.strokes = strokes;
    }

    /** GET /api/kanji?level=N5&status=NEW&q=hoc */
    @GetMapping
    public List<Kanji> list(@RequestParam(required = false) String level,
                            @RequestParam(required = false) String status,
                            @RequestParam(required = false) String q) {
        return service.list(level, status, q);
    }

    @GetMapping("/levels")
    public List<String> levels() {
        return service.levels();
    }

    /** Các chữ Hán có trong sổ xuất hiện trong một từ / câu: GET /api/kanji/lookup?text=学校 */
    @GetMapping("/lookup")
    public List<Kanji> lookup(@RequestParam(defaultValue = "") String text) {
        return service.lookup(text.length() > 2000 ? text.substring(0, 2000) : text);
    }

    /** Thứ tự nét viết của một chữ Hán hoặc Kana: GET /api/kanji/strokes?char=学 (hoặc char=あ) */
    @GetMapping("/strokes")
    public ResponseEntity<StrokeData> strokes(@RequestParam("char") String character) {
        return ResponseEntity.ok()
                .cacheControl(CacheControl.maxAge(Duration.ofDays(7)))
                .body(strokes.strokes(character));
    }

    @GetMapping("/{id}")
    public Kanji get(@PathVariable Long id) {
        return service.get(id);
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public Kanji create(@Valid @RequestBody KanjiRequest req) {
        return service.create(req);
    }

    @PutMapping("/{id}")
    public Kanji update(@PathVariable Long id, @Valid @RequestBody KanjiRequest req) {
        return service.update(id, req);
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(@PathVariable Long id) {
        service.delete(id);
    }

    /** Học lại từ đầu (xoá tiến độ ôn tập). */
    @PostMapping("/{id}/reset")
    public Kanji reset(@PathVariable Long id) {
        return service.resetProgress(id);
    }
}
