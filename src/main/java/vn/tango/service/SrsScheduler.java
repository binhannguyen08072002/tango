package vn.tango.service;

import vn.tango.model.SrsItem;

import java.time.LocalDate;
import java.time.LocalDateTime;

/**
 * Thuật toán lặp lại ngắt quãng (Spaced Repetition), biến thể SM-2 giống Anki.
 *
 * <p>Sau khi lật thẻ, người học tự đánh giá:
 * <ul>
 *   <li>1 = Quên: học lại từ đầu, thẻ quay lại ngay trong phiên</li>
 *   <li>2 = Khó: khoảng cách tăng chậm (x1.2), hệ số dễ giảm</li>
 *   <li>3 = Nhớ: khoảng cách nhân với hệ số dễ (mặc định 2.5)</li>
 *   <li>4 = Dễ: khoảng cách tăng nhanh hơn nữa, hệ số dễ tăng</li>
 * </ul>
 * Từ khó sẽ gặp lại thường xuyên, từ dễ thưa dần: ít thời gian ôn mà vẫn nhớ lâu.
 */
public final class SrsScheduler {

    public static final int AGAIN = 1;
    public static final int HARD = 2;
    public static final int GOOD = 3;
    public static final int EASY = 4;

    static final double MIN_EASE = 1.3;
    static final int MAX_INTERVAL = 3650;

    private SrsScheduler() {
    }

    /** Số ngày tới lần ôn tiếp theo nếu chọn mức {@code rating} (0 = ôn lại ngay hôm nay). */
    public static int nextInterval(int repetitions, int intervalDays, double ease, int rating) {
        checkRating(rating);
        if (rating == AGAIN) return 0;

        int hard, good, easy;
        if (repetitions == 0) {            // từ mới, hoặc vừa bị quên
            hard = 1;
            good = 1;
            easy = 4;
        } else {
            hard = Math.max(intervalDays + 1, (int) Math.round(intervalDays * 1.2));
            good = Math.max(hard + 1, (int) Math.round(intervalDays * ease));
            easy = Math.max(good + 1, (int) Math.round(intervalDays * ease * 1.3));
        }
        int days = switch (rating) {
            case HARD -> hard;
            case GOOD -> good;
            default -> easy;
        };
        return Math.min(days, MAX_INTERVAL);
    }

    /** Cập nhật trạng thái ôn tập của thẻ (từ vựng hoặc ngữ pháp) sau khi người học đánh giá. */
    public static void apply(SrsItem w, int rating, LocalDate today) {
        checkRating(rating);
        int interval = nextInterval(w.getRepetitions(), w.getIntervalDays(), w.getEaseFactor(), rating);

        // Hệ số dễ chỉ thay đổi với từ đã thuộc ít nhất 1 lần (giống Anki),
        // để những lần học đầu tiên còn bỡ ngỡ không làm từ bị "khó" mãi.
        boolean graduated = w.getRepetitions() > 0;
        double ease = w.getEaseFactor();
        if (rating == AGAIN) {
            if (graduated) {
                ease -= 0.20;
                w.setLapses(w.getLapses() + 1);
            }
            w.setRepetitions(0);
        } else {
            if (graduated && rating == HARD) ease -= 0.15;
            if (graduated && rating == EASY) ease += 0.15;
            w.setRepetitions(w.getRepetitions() + 1);
        }

        w.setEaseFactor(Math.max(MIN_EASE, Math.round(ease * 100) / 100.0));
        w.setIntervalDays(interval);
        w.setDueDate(today.plusDays(interval));
        w.setLastReviewed(LocalDateTime.now());
    }

    private static void checkRating(int rating) {
        if (rating < AGAIN || rating > EASY) {
            throw new IllegalArgumentException("Mức đánh giá phải từ 1 đến 4");
        }
    }
}
