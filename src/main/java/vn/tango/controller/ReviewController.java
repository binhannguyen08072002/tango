package vn.tango.controller;

import jakarta.validation.Valid;
import org.springframework.web.bind.annotation.*;
import vn.tango.dto.RatingRequest;
import vn.tango.dto.ReviewCard;
import vn.tango.exception.BadRequestException;
import vn.tango.model.ItemType;
import vn.tango.model.Language;
import vn.tango.service.ReviewService;

import java.util.List;
import java.util.Locale;

/** API ôn tập flashcard (từ vựng + ngữ pháp). */
@RestController
@RequestMapping("/api/review")
public class ReviewController {

    private final ReviewService service;

    public ReviewController(ReviewService service) {
        this.service = service;
    }

    /** Các thẻ cần học hôm nay (bỏ trống lang = cả hai ngôn ngữ). */
    @GetMapping("/due")
    public List<ReviewCard> due(@RequestParam(required = false) Language lang) {
        return service.dueCards(lang);
    }

    /** Chấm một thẻ: POST /api/review/word/12, /api/review/grammar/3 hoặc /api/review/kanji/5 với {"rating": 3} */
    @PostMapping("/{type}/{id}")
    public ReviewCard review(@PathVariable String type, @PathVariable Long id, @Valid @RequestBody RatingRequest req) {
        ItemType itemType = switch (type.toLowerCase(Locale.ROOT)) {
            case "word" -> ItemType.WORD;
            case "grammar" -> ItemType.GRAMMAR;
            case "kanji" -> ItemType.KANJI;
            default -> throw new BadRequestException("Loại thẻ không hợp lệ: " + type);
        };
        return service.review(itemType, id, req.rating());
    }
}
