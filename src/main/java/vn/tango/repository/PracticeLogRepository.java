package vn.tango.repository;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import vn.tango.model.Language;
import vn.tango.model.PracticeLog;

import java.time.LocalDateTime;
import java.util.List;

public interface PracticeLogRepository extends JpaRepository<PracticeLog, Long> {

    /** Mỗi dòng: [kỹ năng, tổng số câu/bài] kể từ thời điểm {@code from}. */
    @Query("select p.skill, sum(p.items) from PracticeLog p where p.createdAt >= :from group by p.skill")
    List<Object[]> sumItemsBySkillSince(@Param("from") LocalDateTime from);

    /** Như trên nhưng chỉ tính một ngôn ngữ. */
    @Query("select p.skill, sum(p.items) from PracticeLog p where p.createdAt >= :from and p.language = :lang group by p.skill")
    List<Object[]> sumItemsBySkillSince(@Param("from") LocalDateTime from, @Param("lang") Language lang);
}
