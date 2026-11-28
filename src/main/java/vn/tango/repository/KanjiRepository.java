package vn.tango.repository;

import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import vn.tango.model.Kanji;

import java.time.LocalDate;
import java.util.Collection;
import java.util.List;
import java.util.Optional;

public interface KanjiRepository extends JpaRepository<Kanji, Long> {

    Optional<Kanji> findByCharacter(String character);

    List<Kanji> findByCharacterIn(Collection<String> characters);

    List<Kanji> findAllByOrderByIdAsc();

    /** Chữ đã học và đến hạn ôn. */
    @Query("select k from Kanji k where k.lastReviewed is not null and k.dueDate <= :today order by k.dueDate, k.id")
    List<Kanji> findDueReviews(@Param("today") LocalDate today);

    /** Chữ chưa học, theo thứ tự trong sổ. */
    @Query("select k from Kanji k where k.lastReviewed is null order by k.id")
    List<Kanji> findNew(Pageable pageable);

    /** Một dòng: [tổng, chưa học, đã thuộc, đến hạn ôn]. */
    @Query("""
            select count(k),
                   sum(case when k.lastReviewed is null then 1 else 0 end),
                   sum(case when k.lastReviewed is not null and k.intervalDays >= 21 then 1 else 0 end),
                   sum(case when k.lastReviewed is not null and k.dueDate <= :today then 1 else 0 end)
            from Kanji k""")
    List<Object[]> summarize(@Param("today") LocalDate today);
}
