package vn.tango.controller;

import jakarta.validation.Valid;
import org.springframework.web.bind.annotation.*;
import vn.tango.dto.SettingsRequest;
import vn.tango.model.AppSettings;
import vn.tango.service.SettingsService;

@RestController
@RequestMapping("/api/settings")
public class SettingsController {

    private final SettingsService service;

    public SettingsController(SettingsService service) {
        this.service = service;
    }

    @GetMapping
    public AppSettings get() {
        return service.get();
    }

    @PutMapping
    public AppSettings update(@Valid @RequestBody SettingsRequest req) {
        return service.update(req);
    }
}
