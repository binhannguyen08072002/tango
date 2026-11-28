package vn.tango.security;

import org.junit.jupiter.api.Test;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;

import java.net.CookieManager;
import java.net.HttpCookie;
import java.net.URI;
import java.net.URLEncoder;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;

import static org.assertj.core.api.Assertions.assertThat;

/**
 * Đi đúng đường của trình duyệt chạy AngularJS, qua server thật (cổng ngẫu nhiên) chứ không qua MockMvc:
 * cookie do server đặt, trình duyệt tự gửi lại, header X-XSRF-TOKEN lấy từ cookie XSRF-TOKEN như $http của AngularJS.
 */
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT, properties = {
        "spring.datasource.url=jdbc:h2:mem:tango-browser;DB_CLOSE_DELAY=-1",
        "tango.kanjivg.cache-dir=target/test-kanjivg",
        "tango.kanjivg.urls=http://127.0.0.1:9/",
        "tango.auth.enabled=true",
        "tango.auth.username=owner"
})
class BrowserFlowTest {

    @DynamicPropertySource
    static void passwordHash(DynamicPropertyRegistry registry) {
        registry.add("tango.auth.password-hash", () -> PasswordHashTool.hash(SecurityTest.PASSWORD.toCharArray()));
    }

    @LocalServerPort int port;

    private final CookieManager cookies = new CookieManager();
    private final HttpClient http = HttpClient.newBuilder().cookieHandler(cookies).build();

    @Test
    void guestReadsThenOwnerLogsInAndSaves() throws Exception {
        // 1. Mở app: server đặt cookie XSRF-TOKEN ngay ở request đầu tiên
        assertThat(send(get("/api/auth/me")).body()).contains("\"authenticated\":false");
        String token = xsrf();
        assertThat(token).isNotBlank();

        // 2. Khách gửi đúng CSRF token nhưng chưa đăng nhập: 401
        assertThat(send(postJson("/api/words", "{}", token)).statusCode()).isEqualTo(401);
        // Không có header CSRF (giống trang web lạ lợi dụng cookie): 403
        assertThat(send(postJson("/api/words", "{}", null)).statusCode()).isEqualTo(403);

        // 3. Đăng nhập: form username/password kèm CSRF token
        String form = "username=owner&password=" + URLEncoder.encode(SecurityTest.PASSWORD, StandardCharsets.UTF_8);
        HttpResponse<String> login = send(HttpRequest.newBuilder(uri(SecurityConfig.LOGIN_URL))
                .header("Content-Type", "application/x-www-form-urlencoded")
                .header("X-XSRF-TOKEN", token)
                .POST(HttpRequest.BodyPublishers.ofString(form)).build());
        assertThat(login.statusCode()).isEqualTo(204);
        assertThat(login.headers().allValues("Set-Cookie")).anyMatch(c -> c.startsWith("remember-me=") && c.contains("HttpOnly"));

        // 4. Đăng nhập xong token đổi (chống tấn công cố định token). Giao diện gọi lại /api/auth/me để nhận token mới.
        assertThat(send(get("/api/auth/me")).body()).contains("\"authenticated\":true");
        String newToken = xsrf();
        assertThat(newToken).isNotEqualTo(token);

        // 5. Chủ app ghi được: tới controller, body rỗng nên 400 do validate (không phải 401/403)
        assertThat(send(postJson("/api/words", "{}", newToken)).statusCode()).isEqualTo(400);
        // Token cũ không dùng được nữa
        assertThat(send(postJson("/api/words", "{}", token)).statusCode()).isEqualTo(403);
    }

    private URI uri(String path) {
        return URI.create("http://localhost:" + port + path);
    }

    private HttpRequest get(String path) {
        return HttpRequest.newBuilder(uri(path)).GET().build();
    }

    private HttpRequest postJson(String path, String json, String xsrfToken) {
        HttpRequest.Builder b = HttpRequest.newBuilder(uri(path))
                .header("Content-Type", "application/json")
                .POST(HttpRequest.BodyPublishers.ofString(json));
        if (xsrfToken != null) b.header("X-XSRF-TOKEN", xsrfToken);
        return b.build();
    }

    private HttpResponse<String> send(HttpRequest request) throws Exception {
        return http.send(request, HttpResponse.BodyHandlers.ofString());
    }

    private String xsrf() {
        return cookies.getCookieStore().getCookies().stream()
                .filter(c -> c.getName().equals("XSRF-TOKEN"))
                .map(HttpCookie::getValue)
                .findFirst().orElse(null);
    }
}
