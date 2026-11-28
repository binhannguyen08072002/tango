package vn.tango.repository;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import vn.tango.model.ItemType;
import vn.tango.model.Language;
import vn.tango.model.ReviewLog;

import java.time.LocalDateTime;
import java.util.List;

public interface ReviewLogRepository extends JpaRepository<ReviewLog, Long> {

    /** Số thẻ mới (từ vựng hoặc ngữ pháp) đã học lần đầu kể từ {@code from} (thường là 0h hôm nay). */
    long countByItemTypeAndLanguageAndNewCardTrueAndReviewedAtGreaterThanEqual(
            ItemType itemType, Language language, LocalDateTime from);

    /** Mỗi dòng: [loại thẻ, số lần ôn] kể từ {@code from}. */
    @Query("select r.itemType, count(r) from ReviewLog r where r.reviewedAt >= :from group by r.itemType")
    List<Object[]> countByTypeSince(@Param("from") LocalDateTime from);

    /** Như trên nhưng chỉ tính một ngôn ngữ. */
    @Query("select r.itemType, count(r) from ReviewLog r where r.reviewedAt >= :from and r.language = :lang group by r.itemType")
    List<Object[]> countByTypeSince(@Param("from") LocalDateTime from, @Param("lang") Language lang);
}
