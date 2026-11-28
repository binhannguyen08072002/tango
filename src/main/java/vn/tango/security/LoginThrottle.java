package vn.tango.security;

import org.springframework.stereotype.Component;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.ArrayDeque;
import java.util.Deque;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

/**
 * Chặn dò mật khẩu: đăng nhập sai nhiều lần thì tạm khoá.
 *
 * <ul>
 *   <li>Theo từng IP: sai {@value #MAX_PER_IP} lần trong 15 phút thì IP đó bị khoá tới khi lần sai cũ nhất hết hạn.</li>
 *   <li>Toàn app: tổng {@value #MAX_TOTAL} lần sai trong 15 phút thì khoá mọi IP. Kẻ dò có thể đổi IP liên tục,
 *       mức chung này giới hạn tổng số lần thử. Chủ app vẫn dùng bình thường nhờ cookie ghi nhớ đăng nhập.</li>
 * </ul>
 *
 * Lưu trong bộ nhớ: đủ cho app chạy một máy. Chạy nhiều máy thì phải chuyển sang nơi dùng chung (Redis, database).
 */
@Component
public class LoginThrottle {

    static final int MAX_PER_IP = 5;
    static final int MAX_TOTAL = 30;
    static final Duration WINDOW = Duration.ofMinutes(15);
    private static final String ALL = "*";

    private final Map<String, Deque<Instant>> failures = new ConcurrentHashMap<>();
    private final Clock clock;

    public LoginThrottle() {
        this(Clock.systemUTC());
    }

    LoginThrottle(Clock clock) {
        this.clock = clock;
    }

    /** Còn bao lâu nữa mới được thử lại; {@link Duration#ZERO} nếu không bị khoá. */
    public synchronized Duration retryAfter(String ip) {
        Instant now = clock.instant();
        Duration ipWait = waitFor(ip, MAX_PER_IP, now);
        Duration allWait = waitFor(ALL, MAX_TOTAL, now);
        return ipWait.compareTo(allWait) >= 0 ? ipWait : allWait;
    }

    public synchronized void recordFailure(String ip) {
        Instant now = clock.instant();
        for (String key : new String[] {ip, ALL}) {
            Deque<Instant> q = failures.computeIfAbsent(key, k -> new ArrayDeque<>());
            prune(q, now);
            q.addLast(now);
        }
        // Dọn các IP đã hết hạn để bộ nhớ không phình mãi
        failures.values().forEach(q -> prune(q, now));
        failures.values().removeIf(Deque::isEmpty);
    }

    /** Đăng nhập đúng thì xoá lịch sử sai của IP đó (mức chung giữ nguyên). */
    public synchronized void recordSuccess(String ip) {
        failures.remove(ip);
    }

    private Duration waitFor(String key, int max, Instant now) {
        Deque<Instant> q = failures.get(key);
        if (q == null) return Duration.ZERO;
        prune(q, now);
        if (q.size() < max) return Duration.ZERO;
        return Duration.between(now, q.peekFirst().plus(WINDOW));
    }

    private static void prune(Deque<Instant> q, Instant now) {
        while (!q.isEmpty() && !q.peekFirst().plus(WINDOW).isAfter(now)) q.pollFirst();
    }
}
