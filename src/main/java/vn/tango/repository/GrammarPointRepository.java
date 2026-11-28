package vn.tango.repository;

import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import vn.tango.model.GrammarPoint;
import vn.tango.model.Language;

import java.time.LocalDate;
import java.util.List;

public interface GrammarPointRepository extends JpaRepository<GrammarPoint, Long> {

    /** Mẫu ngữ pháp đã học và đến hạn ôn (lang = null: mọi ngôn ngữ). */
    @Query("""
            select g from GrammarPoint g
            where g.lastReviewed is not null and g.dueDate <= :today
              and (:lang is null or g.language = :lang)
            order by g.dueDate, g.id""")
    List<GrammarPoint> findDueReviews(@Param("lang") Language lang, @Param("today") LocalDate today);

    /** Mẫu ngữ pháp chưa học, thêm trước học trước. */
    @Query("select g from GrammarPoint g where g.lastReviewed is null and g.language = :lang order by g.id")
    List<GrammarPoint> findNew(@Param("lang") Language lang, Pageable pageable);

    List<GrammarPoint> findByLanguageOrderByIdAsc(Language language);

    /** Mỗi dòng: [ngôn ngữ, tổng, chưa học, đã thuộc, đến hạn ôn]. */
    @Query("""
            select g.language,
                   count(g),
                   sum(case when g.lastReviewed is null then 1 else 0 end),
                   sum(case when g.lastReviewed is not null and g.intervalDays >= 21 then 1 else 0 end),
                   sum(case when g.lastReviewed is not null and g.dueDate <= :today then 1 else 0 end)
            from GrammarPoint g
            group by g.language""")
    List<Object[]> summarize(@Param("today") LocalDate today);
}
