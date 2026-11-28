package vn.tango.service;

import org.junit.jupiter.api.Test;
import vn.tango.model.Word;

import java.time.LocalDate;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static vn.tango.service.SrsScheduler.*;

class SrsSchedulerTest {

    private static final LocalDate TODAY = LocalDate.of(2026, 11, 9);

    @Test
    void newCardGoodIsDueTomorrow() {
        Word w = new Word();
        apply(w, GOOD, TODAY);
        assertThat(w.getIntervalDays()).isEqualTo(1);
        assertThat(w.getDueDate()).isEqualTo(TODAY.plusDays(1));
        assertThat(w.getRepetitions()).isEqualTo(1);
        assertThat(w.getStatus()).isEqualTo("LEARNING");
    }

    @Test
    void newCardEasyJumpsFourDays() {
        Word w = new Word();
        apply(w, EASY, TODAY);
        assertThat(w.getIntervalDays()).isEqualTo(4);
        assertThat(w.getEaseFactor()).isEqualTo(Word.DEFAULT_EASE); // chưa thuộc lần nào thì chưa đổi hệ số
    }

    @Test
    void intervalsGrowWithEase() {
        Word w = new Word();
        apply(w, GOOD, TODAY);   // 1 ngày
        apply(w, GOOD, TODAY);   // round(1 * 2.5) = 3 ngày
        assertThat(w.getIntervalDays()).isEqualTo(3);
        apply(w, GOOD, TODAY);   // round(3 * 2.5) = 8 ngày
        assertThat(w.getIntervalDays()).isEqualTo(8);
    }

    @Test
    void hardGoodEasyAreStrictlyIncreasing() {
        for (int interval = 1; interval < 400; interval += 7) {
            for (double ease = 1.3; ease <= 3.0; ease += 0.1) {
                int hard = nextInterval(3, interval, ease, HARD);
                int good = nextInterval(3, interval, ease, GOOD);
                int easy = nextInterval(3, interval, ease, EASY);
                assertThat(hard).isGreaterThan(interval);
                assertThat(good).isGreaterThan(hard);
                assertThat(easy).isGreaterThan(good);
            }
        }
    }

    @Test
    void forgettingAReviewCardResetsItAndCountsALapse() {
        Word w = new Word();
        apply(w, GOOD, TODAY);
        apply(w, GOOD, TODAY);
        apply(w, AGAIN, TODAY);
        assertThat(w.getRepetitions()).isZero();
        assertThat(w.getIntervalDays()).isZero();
        assertThat(w.getDueDate()).isEqualTo(TODAY);
        assertThat(w.getLapses()).isEqualTo(1);
        assertThat(w.getEaseFactor()).isEqualTo(2.3);
    }

    @Test
    void easeNeverDropsBelowMinimum() {
        Word w = new Word();
        for (int i = 0; i < 20; i++) {
            apply(w, GOOD, TODAY);
            apply(w, AGAIN, TODAY);
        }
        assertThat(w.getEaseFactor()).isEqualTo(MIN_EASE);
    }

    @Test
    void intervalIsCapped() {
        assertThat(nextInterval(10, 3000, 3.0, EASY)).isEqualTo(MAX_INTERVAL);
    }

    @Test
    void ratingOutsideOneToFourIsRejected() {
        assertThatThrownBy(() -> nextInterval(0, 0, 2.5, 5)).isInstanceOf(IllegalArgumentException.class);
        assertThatThrownBy(() -> apply(new Word(), 0, TODAY)).isInstanceOf(IllegalArgumentException.class);
    }
}
