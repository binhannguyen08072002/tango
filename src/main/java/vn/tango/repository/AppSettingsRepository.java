package vn.tango.repository;

import org.springframework.data.jpa.repository.JpaRepository;
import vn.tango.model.AppSettings;

public interface AppSettingsRepository extends JpaRepository<AppSettings, Long> {
}
