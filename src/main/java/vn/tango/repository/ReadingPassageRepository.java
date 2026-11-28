package vn.tango.repository;

import org.springframework.data.jpa.repository.JpaRepository;
import vn.tango.model.Language;
import vn.tango.model.ReadingPassage;

import java.util.List;

public interface ReadingPassageRepository extends JpaRepository<ReadingPassage, Long> {

    List<ReadingPassage> findByLanguageOrderByIdAsc(Language language);

    List<ReadingPassage> findAllByOrderByLanguageAscIdAsc();
}
