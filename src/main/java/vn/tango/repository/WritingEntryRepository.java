package vn.tango.repository;

import org.springframework.data.jpa.repository.JpaRepository;
import vn.tango.model.Language;
import vn.tango.model.WritingEntry;

import java.util.List;

public interface WritingEntryRepository extends JpaRepository<WritingEntry, Long> {

    List<WritingEntry> findAllByOrderByCreatedAtDesc();

    List<WritingEntry> findByLanguageOrderByCreatedAtDesc(Language language);
}
