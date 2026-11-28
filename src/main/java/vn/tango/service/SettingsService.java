package vn.tango.service;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import vn.tango.dto.SettingsRequest;
import vn.tango.model.AppSettings;
import vn.tango.repository.AppSettingsRepository;

@Service
public class SettingsService {

    private final AppSettingsRepository repo;

    public SettingsService(AppSettingsRepository repo) {
        this.repo = repo;
    }

    /** Cài đặt hiện tại (giá trị mặc định nếu chưa từng lưu). */
    @Transactional(readOnly = true)
    public AppSettings get() {
        return repo.findById(AppSettings.SINGLETON_ID).orElseGet(AppSettings::new);
    }

    @Transactional
    public AppSettings update(SettingsRequest req) {
        AppSettings s = repo.findById(AppSettings.SINGLETON_ID).orElseGet(AppSettings::new);
        s.setNewPerDay(req.newPerDay());
        s.setNewGrammarPerDay(req.newGrammarPerDay());
        s.setNewKanjiPerDay(req.newKanjiPerDay());
        s.setDailyGoal(req.dailyGoal());
        return repo.save(s);
    }
}
