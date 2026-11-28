package vn.tango.repository;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import vn.tango.model.DailyStat;

import java.time.LocalDate;
import java.util.List;

public interface DailyStatRepository extends JpaRepository<DailyStat, LocalDate> {

    List<DailyStat> findAllByOrderByStatDateDesc();

    /** Cộng dồn số liệu của một ngày ngay trong CSDL. Trả về 0 nếu ngày đó chưa có dòng nào. */
    @Modifying(flushAutomatically = true)
    @Query("""
            update DailyStat d
               set d.reviews = d.reviews + :reviews,
                   d.newLearned = d.newLearned + :newLearned,
                   d.quizQuestions = d.quizQuestions + :quizQuestions,
                   d.quizCorrect = d.quizCorrect + :quizCorrect,
                   d.practiceItems = d.practiceItems + :practiceItems
             where d.statDate = :day""")
    int increment(@Param("day") LocalDate day,
                  @Param("reviews") int reviews,
                  @Param("newLearned") int newLearned,
                  @Param("quizQuestions") int quizQuestions,
                  @Param("quizCorrect") int quizCorrect,
                  @Param("practiceItems") int practiceItems);
}
