package vn.tango.repository;

import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import vn.tango.model.Language;
import vn.tango.model.Word;

import java.time.LocalDate;
import java.util.List;

public interface WordRepository extends JpaRepository<Word, Long>, JpaSpecificationExecutor<Word> {

    /** Các từ đã học và đến hạn ôn (lang = null: mọi ngôn ngữ), từ quá hạn lâu nhất đứng trước. */
    @Query("""
            select w from Word w
            where w.lastReviewed is not null and w.dueDate <= :today
              and (:lang is null or w.language = :lang)
            order by w.dueDate, w.id""")
    List<Word> findDueReviews(@Param("lang") Language lang, @Param("today") LocalDate today);

    /** Các từ chưa học; từ thêm vào trước được học trước. */
    @Query("select w from Word w where w.lastReviewed is null and w.language = :lang order by w.id")
    List<Word> findNewWords(@Param("lang") Language lang, Pageable pageable);

    List<Word> findByLanguage(Language language);

    List<Word> findByLanguageOrderByIdAsc(Language language);

    boolean existsByLanguageAndTermIgnoreCase(Language language, String term);

    @Query("select w.tags from Word w where w.tags is not null and (:lang is null or w.language = :lang)")
    List<String> findTagStrings(@Param("lang") Language lang);

    /**
     * Thống kê theo ngôn ngữ, mỗi dòng gồm:
     * [ngôn ngữ, tổng số từ, từ mới, đang học, đã thuộc (khoảng cách ôn >= 21 ngày), đến hạn ôn]
     */
    @Query("""
            select w.language,
                   count(w),
                   sum(case when w.lastReviewed is null then 1 else 0 end),
                   sum(case when w.lastReviewed is not null and w.intervalDays < 21 then 1 else 0 end),
                   sum(case when w.lastReviewed is not null and w.intervalDays >= 21 then 1 else 0 end),
                   sum(case when w.lastReviewed is not null and w.dueDate <= :today then 1 else 0 end)
            from Word w
            group by w.language""")
    List<Object[]> summarize(@Param("today") LocalDate today);
}
