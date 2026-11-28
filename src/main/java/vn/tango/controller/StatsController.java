package vn.tango.controller;

import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import vn.tango.dto.Dashboard;
import vn.tango.model.Language;
import vn.tango.service.StatsService;

@RestController
@RequestMapping("/api/stats")
public class StatsController {

    private final StatsService service;

    public StatsController(StatsService service) {
        this.service = service;
    }

    /** ?lang=EN|JA: số lượt luyện kỹ năng chỉ tính ngôn ngữ đó (bỏ trống = cả hai). */
    @GetMapping
    public Dashboard dashboard(@RequestParam(required = false) Language lang) {
        return service.dashboard(lang);
    }
}
