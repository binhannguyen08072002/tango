package vn.tango.security;

import org.junit.jupiter.api.Test;
import org.springframework.security.crypto.factory.PasswordEncoderFactories;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.ZoneOffset;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

/** Các phần không cần chạy Spring: kiểm tra cấu hình, băm mật khẩu, bộ đếm đăng nhập sai. */
class AuthUnitTest {

    @Test
    void enabledAuthRejectsPlainPasswordOrMissingUser() {
        assertThatThrownBy(() -> new AuthProperties(true, "owner", "matkhauthuong"))
                .hasMessageContaining("ĐÃ BĂM");
        assertThatThrownBy(() -> new AuthProperties(true, " ", "{bcrypt}$2a$10$abc"))
                .hasMessageContaining("TANGO_OWNER_USERNAME");
        // Tắt đăng nhập (chạy trên máy) thì không cần gì
        new AuthProperties(false, null, null);
    }

    @Test
    void bareBcryptHashWithoutPrefixIsAccepted() {
        String full = PasswordHashTool.hash("mot-mat-khau-dai".toCharArray());
        String bare = full.substring("{bcrypt}".length());          // copy thiếu phần {bcrypt}
        AuthProperties p = new AuthProperties(true, "owner", bare + "\n");
        assertThat(p.passwordHash()).isEqualTo(full);
        assertThat(PasswordEncoderFactories.createDelegatingPasswordEncoder().matches("mot-mat-khau-dai", p.passwordHash())).isTrue();
    }

    @Test
    void hashToolProducesBcryptThatMatches() {
        String hash = PasswordHashTool.hash("mot-mat-khau-dai".toCharArray());
        assertThat(hash).startsWith("{bcrypt}$2");
        assertThat(PasswordEncoderFactories.createDelegatingPasswordEncoder().matches("mot-mat-khau-dai", hash)).isTrue();
        // Muối ngẫu nhiên: băm hai lần ra hai chuỗi khác nhau
        assertThat(PasswordHashTool.hash("mot-mat-khau-dai".toCharArray())).isNotEqualTo(hash);
    }

    @Test
    void hashToolRejectsShortOrTooLongPasswords() {
        assertThat(PasswordHashTool.validate("ngan".toCharArray())).isNotNull();
        assertThat(PasswordHashTool.validate("a".repeat(73).toCharArray())).isNotNull();
        assertThat(PasswordHashTool.validate("du-dai-roi-day".toCharArray())).isNull();
    }

    @Test
    void throttleLocksAnIpThenUnlocksAfterTheWindow() {
        MutableClock clock = new MutableClock();
        LoginThrottle t = new LoginThrottle(clock);
        for (int i = 0; i < LoginThrottle.MAX_PER_IP - 1; i++) t.recordFailure("1.1.1.1");
        assertThat(t.retryAfter("1.1.1.1")).isZero();

        t.recordFailure("1.1.1.1");
        assertThat(t.retryAfter("1.1.1.1")).isEqualTo(LoginThrottle.WINDOW);
        assertThat(t.retryAfter("2.2.2.2")).isZero();

        clock.advance(LoginThrottle.WINDOW);
        assertThat(t.retryAfter("1.1.1.1")).isZero();
    }

    @Test
    void throttleLocksEveryoneWhenTotalFailuresAreTooHigh() {
        LoginThrottle t = new LoginThrottle(new MutableClock());
        // Kẻ dò đổi IP liên tục: mỗi IP chỉ sai 1 lần
        for (int i = 0; i < LoginThrottle.MAX_TOTAL; i++) t.recordFailure("9.9.9." + i);
        assertThat(t.retryAfter("8.8.8.8")).isPositive();
    }

    @Test
    void successfulLoginClearsThatIpsFailures() {
        LoginThrottle t = new LoginThrottle(new MutableClock());
        for (int i = 0; i < LoginThrottle.MAX_PER_IP; i++) t.recordFailure("3.3.3.3");
        t.recordSuccess("3.3.3.3");
        assertThat(t.retryAfter("3.3.3.3")).isZero();
    }

    private static final class MutableClock extends Clock {
        private Instant now = Instant.parse("2026-01-01T00:00:00Z");

        void advance(Duration d) { now = now.plus(d); }
        @Override public Instant instant() { return now; }
        @Override public ZoneOffset getZone() { return ZoneOffset.UTC; }
        @Override public Clock withZone(java.time.ZoneId zone) { return this; }
    }
}
