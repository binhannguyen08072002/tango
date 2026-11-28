package vn.tango.security;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.boot.context.properties.EnableConfigurationProperties;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpMethod;
import org.springframework.http.HttpStatus;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.annotation.web.configurers.AbstractHttpConfigurer;
import org.springframework.security.core.userdetails.User;
import org.springframework.security.core.userdetails.UserDetailsService;
import org.springframework.security.crypto.factory.PasswordEncoderFactories;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.provisioning.InMemoryUserDetailsManager;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.authentication.UsernamePasswordAuthenticationFilter;
import org.springframework.security.web.authentication.logout.HttpStatusReturningLogoutSuccessHandler;
import org.springframework.security.web.authentication.www.BasicAuthenticationFilter;
import org.springframework.security.web.csrf.CsrfException;
import org.springframework.security.web.csrf.CsrfToken;
import org.springframework.security.web.savedrequest.NullRequestCache;
import org.springframework.security.web.servlet.util.matcher.PathPatternRequestMatcher;
import org.springframework.security.web.util.matcher.RequestMatcher;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;
import java.time.Duration;

/**
 * Ai được làm gì.
 *
 * <p><b>Tắt đăng nhập</b> (chạy trên máy): mọi request đều được phép, như trước khi có Spring Security.
 *
 * <p><b>Bật đăng nhập</b> (production):
 * <ul>
 *   <li>GET (xem) mở cho mọi người: người xem portfolio dùng thử được mà không cần tài khoản.</li>
 *   <li>POST, PUT, DELETE (thay đổi dữ liệu) chỉ chủ app đã đăng nhập (vai trò OWNER).</li>
 *   <li>Đăng nhập bằng <b>session cookie</b>: giao diện và API cùng một địa chỉ nên cookie là cách đơn giản và an toàn nhất.
 *       Cookie có HttpOnly nên JavaScript (kể cả mã độc chèn vào trang) không đọc được, khác với token cất trong localStorage.</li>
 *   <li>Dùng cookie thì phải chống <b>CSRF</b>: trang web lạ có thể khiến trình duyệt gửi request kèm cookie của mình.
 *       Server đặt cookie XSRF-TOKEN; AngularJS tự đọc cookie đó và gửi lại trong header X-XSRF-TOKEN.
 *       Trang lạ không đọc được cookie của tango nên không gửi được header đúng, request bị từ chối.</li>
 *   <li>Ghi nhớ đăng nhập 30 ngày: session nằm trong bộ nhớ, server khởi động lại (gói miễn phí ngủ sau 15 phút) là mất.
 *       Cookie remember-me được ký bằng khoá bí mật nên server tự đăng nhập lại mà không cần lưu gì.</li>
 *   <li>API trả lỗi dạng JSON (401, 403, 429) thay vì chuyển hướng sang trang đăng nhập như ứng dụng web truyền thống.</li>
 * </ul>
 */
@Configuration
@EnableConfigurationProperties(AuthProperties.class)
public class SecurityConfig {

    static final String LOGIN_URL = "/api/auth/login";
    static final String LOGOUT_URL = "/api/auth/logout";
    private static final int REMEMBER_ME_SECONDS = (int) Duration.ofDays(30).toSeconds();

    @Bean
    SecurityFilterChain securityFilterChain(HttpSecurity http, AuthProperties auth, UserDetailsService users,
                                            LoginThrottle throttle) throws Exception {
        // Trang /h2-console (chỉ có khi chạy trên máy) hiển thị trong iframe cùng địa chỉ
        http.headers(h -> h.frameOptions(f -> f.sameOrigin()));

        if (!auth.enabled()) {
            return http
                    .authorizeHttpRequests(a -> a.anyRequest().permitAll())
                    .csrf(AbstractHttpConfigurer::disable)
                    .build();
        }

        return http
                .authorizeHttpRequests(a -> a
                        .requestMatchers(HttpMethod.GET, "/**").permitAll()
                        .requestMatchers(HttpMethod.HEAD, "/**").permitAll()
                        .anyRequest().hasRole("OWNER"))
                .csrf(c -> c.spa())
                .addFilterAfter(new CsrfCookieFilter(), BasicAuthenticationFilter.class)
                .addFilterBefore(new LoginThrottleFilter(throttle), UsernamePasswordAuthenticationFilter.class)
                .formLogin(f -> f
                        .loginPage("/")                        // không dùng trang đăng nhập mặc định của Spring
                        .loginProcessingUrl(LOGIN_URL)         // nhận username, password dạng form
                        .successHandler((req, res, a) -> {
                            throttle.recordSuccess(req.getRemoteAddr());
                            res.setStatus(HttpStatus.NO_CONTENT.value());
                        })
                        .failureHandler((req, res, e) -> {
                            throttle.recordFailure(req.getRemoteAddr());
                            writeError(res, HttpStatus.UNAUTHORIZED, "Sai tên đăng nhập hoặc mật khẩu");
                        }))
                .rememberMe(r -> r
                        .key(auth.passwordHash())              // đổi mật khẩu là mọi cookie ghi nhớ cũ hết hiệu lực
                        .userDetailsService(users)
                        .alwaysRemember(true)
                        .tokenValiditySeconds(REMEMBER_ME_SECONDS))
                .logout(l -> l
                        .logoutUrl(LOGOUT_URL)
                        .logoutSuccessHandler(new HttpStatusReturningLogoutSuccessHandler(HttpStatus.NO_CONTENT)))
                // Khách gọi API bị chặn thì không lưu request vào session (không tạo session cho khách)
                .requestCache(c -> c.requestCache(new NullRequestCache()))
                .exceptionHandling(e -> e
                        .authenticationEntryPoint((req, res, ex) -> writeError(res, HttpStatus.UNAUTHORIZED,
                                "Bản dùng thử chỉ cho xem. Đăng nhập để lưu thay đổi."))
                        .accessDeniedHandler((req, res, ex) -> writeError(res, HttpStatus.FORBIDDEN,
                                ex instanceof CsrfException
                                        ? "Phiên làm việc đã thay đổi. Tải lại trang rồi thử lại."
                                        : "Bạn không có quyền làm việc này")))
                .build();
    }

    @Bean
    PasswordEncoder passwordEncoder() {
        // Đọc tiền tố {bcrypt}, {argon2}... trong chuỗi băm để chọn thuật toán: sau này đổi thuật toán không phải đổi code
        return PasswordEncoderFactories.createDelegatingPasswordEncoder();
    }

    @Bean
    UserDetailsService users(AuthProperties auth) {
        if (!auth.enabled()) return new InMemoryUserDetailsManager();   // không ai đăng nhập
        return new InMemoryUserDetailsManager(User.withUsername(auth.username())
                .password(auth.passwordHash())
                .roles("OWNER")
                .build());
    }

    /** Lỗi cùng dạng với ApiExceptionHandler: {"message": "...", "errors": {}} */
    static void writeError(HttpServletResponse res, HttpStatus status, String message) throws IOException {
        res.setStatus(status.value());
        res.setContentType("application/json;charset=UTF-8");
        res.getWriter().write("{\"message\":\"" + message + "\",\"errors\":{}}");
    }

    /**
     * Spring Security chỉ tạo CSRF token khi có ai đó cần tới (lazy). Giao diện cần cookie XSRF-TOKEN có sẵn
     * TRƯỚC lần gửi POST đầu tiên, nên filter này đọc token ở mọi request để cookie luôn được đặt.
     */
    static final class CsrfCookieFilter extends OncePerRequestFilter {
        @Override
        protected void doFilterInternal(HttpServletRequest req, HttpServletResponse res, FilterChain chain)
                throws ServletException, IOException {
            CsrfToken token = (CsrfToken) req.getAttribute(CsrfToken.class.getName());
            if (token != null) token.getToken();
            chain.doFilter(req, res);
        }
    }

    /** Chặn POST /api/auth/login khi IP (hoặc cả app) đang bị khoá vì sai mật khẩu nhiều lần. */
    static final class LoginThrottleFilter extends OncePerRequestFilter {
        private final RequestMatcher login = PathPatternRequestMatcher.withDefaults().matcher(HttpMethod.POST, LOGIN_URL);
        private final LoginThrottle throttle;

        LoginThrottleFilter(LoginThrottle throttle) {
            this.throttle = throttle;
        }

        @Override
        protected void doFilterInternal(HttpServletRequest req, HttpServletResponse res, FilterChain chain)
                throws ServletException, IOException {
            if (login.matches(req)) {
                Duration wait = throttle.retryAfter(req.getRemoteAddr());
                if (!wait.isZero()) {
                    long minutes = Math.max(1, (wait.toSeconds() + 59) / 60);
                    res.setHeader("Retry-After", String.valueOf(wait.toSeconds()));
                    writeError(res, HttpStatus.TOO_MANY_REQUESTS,
                            "Đăng nhập sai quá nhiều lần. Thử lại sau " + minutes + " phút.");
                    return;
                }
            }
            chain.doFilter(req, res);
        }
    }
}
