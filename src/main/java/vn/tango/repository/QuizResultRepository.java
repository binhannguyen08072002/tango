package vn.tango.repository;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import vn.tango.model.Language;
import vn.tango.model.QuizResult;

import java.time.LocalDateTime;
import java.util.List;

public interface QuizResultRepository extends JpaRepository<QuizResult, Long> {

    /** Số câu của từng bài kiểm tra đã làm kể từ {@code from}. */
    @Query("select q.totalQuestions from QuizResult q where q.takenAt >= :from")
    List<Integer> findQuestionCountsSince(@Param("from") LocalDateTime from);

    /** Như trên nhưng chỉ tính một ngôn ngữ. */
    @Query("select q.totalQuestions from QuizResult q where q.takenAt >= :from and q.language = :lang")
    List<Integer> findQuestionCountsSince(@Param("from") LocalDateTime from, @Param("lang") Language lang);
}
