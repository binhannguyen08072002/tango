package vn.tango.security;

import jakarta.servlet.http.Cookie;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.mock.web.MockHttpSession;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;
import org.springframework.test.web.servlet.request.RequestPostProcessor;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.cookie;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/**
 * Chế độ production: bật đăng nhập. Khách xem được, chỉ chủ app sửa được.
 * Mỗi test đăng nhập từ một IP riêng để bộ đếm đăng nhập sai (dùng chung trong context) không ảnh hưởng nhau.
 */
@SpringBootTest(properties = {
        "spring.datasource.url=jdbc:h2:mem:tango-security;DB_CLOSE_DELAY=-1",
        "tango.kanjivg.cache-dir=target/test-kanjivg",
        "tango.kanjivg.urls=http://127.0.0.1:9/",
        "tango.auth.enabled=true",
        "tango.auth.username=owner"
})
@AutoConfigureMockMvc
class SecurityTest {

    static final String PASSWORD = "mat-khau-chi-de-test";

    @DynamicPropertySource
    static void passwordHash(DynamicPropertyRegistry registry) {
        // Băm lúc chạy test, giống hệt cách production nhận chuỗi băm từ biến môi trường
        registry.add("tango.auth.password-hash", () -> PasswordHashTool.hash(PASSWORD.toCharArray()));
    }

    @Autowired MockMvc mvc;

    private static RequestPostProcessor from(String ip) {
        return request -> {
            request.setRemoteAddr(ip);
            return request;
        };
    }

    /** Giống giao diện gửi lên: form username/password kèm CSRF token, từ một IP cho trước */
    private static MockHttpServletRequestBuilder loginRequest(String password, String ip) {
        return post(SecurityConfig.LOGIN_URL).param("username", "owner").param("password", password)
                .with(csrf()).with(from(ip));
    }

    private MvcResult login(String ip) throws Exception {
        return mvc.perform(loginRequest(PASSWORD, ip))
                .andExpect(status().isNoContent())
                .andReturn();
    }

    @Test
    void guestCanReadEverything() throws Exception {
        mvc.perform(get("/api/words")).andExpect(status().isOk());
        mvc.perform(get("/api/stats")).andExpect(status().isOk());
        mvc.perform(get("/actuator/health")).andExpect(status().isOk());
        mvc.perform(get("/api/auth/me"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.authEnabled").value(true))
                .andExpect(jsonPath("$.authenticated").value(false));
    }

    @Test
    void guestCannotChangeData() throws Exception {
        mvc.perform(post("/api/words").with(csrf()).contentType(MediaType.APPLICATION_JSON).content("{}"))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.message").value("Bản dùng thử chỉ cho xem. Đăng nhập để lưu thay đổi."));
    }

    @Test
    void ownerCanChangeDataAfterLogin() throws Exception {
        MockHttpSession session = (MockHttpSession) login("10.0.0.1").getRequest().getSession(false);

        mvc.perform(get("/api/auth/me").session(session))
                .andExpect(jsonPath("$.authenticated").value(true))
                .andExpect(jsonPath("$.username").value("owner"));
        // Qua được lớp bảo mật: tới controller, body rỗng nên bị validate trả 400 (không phải 401)
        mvc.perform(post("/api/words").session(session).with(csrf())
                        .contentType(MediaType.APPLICATION_JSON).content("{}"))
                .andExpect(status().isBadRequest());
    }

    @Test
    void writeWithoutCsrfTokenIsRejectedEvenWhenLoggedIn() throws Exception {
        MockHttpSession session = (MockHttpSession) login("10.0.0.2").getRequest().getSession(false);
        mvc.perform(post("/api/words").session(session).contentType(MediaType.APPLICATION_JSON).content("{}"))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.message").value("Phiên làm việc đã thay đổi. Tải lại trang rồi thử lại."));
    }

    @Test
    void rememberMeCookieLogsInAgainAfterServerRestart() throws Exception {
        Cookie rememberMe = login("10.0.0.3").getResponse().getCookie("remember-me");
        assertThat(rememberMe).isNotNull();
        assertThat(rememberMe.isHttpOnly()).isTrue();
        // Không gửi session (giống server vừa khởi động lại, mất hết session), chỉ gửi cookie ghi nhớ
        mvc.perform(get("/api/auth/me").cookie(rememberMe))
                .andExpect(jsonPath("$.authenticated").value(true));
    }

    @Test
    void logoutEndsTheSession() throws Exception {
        MockHttpSession session = (MockHttpSession) login("10.0.0.4").getRequest().getSession(false);
        mvc.perform(post(SecurityConfig.LOGOUT_URL).session(session).with(csrf()))
                .andExpect(status().isNoContent())
                .andExpect(cookie().maxAge("remember-me", 0));
        mvc.perform(get("/api/auth/me").session(session))
                .andExpect(jsonPath("$.authenticated").value(false));
    }

    @Test
    void wrongPasswordIs401AndTooManyAttemptsAre429() throws Exception {
        String ip = "10.0.0.66";
        for (int i = 0; i < LoginThrottle.MAX_PER_IP; i++) {
            mvc.perform(loginRequest("sai-mat-khau", ip))
                    .andExpect(status().isUnauthorized())
                    .andExpect(jsonPath("$.message").value("Sai tên đăng nhập hoặc mật khẩu"));
        }
        // Bị khoá: kể cả mật khẩu đúng cũng không được thử
        mvc.perform(loginRequest(PASSWORD, ip))
                .andExpect(status().isTooManyRequests())
                .andExpect(header().exists("Retry-After"));
        // IP khác không bị ảnh hưởng
        login("10.0.0.67");
    }
}
