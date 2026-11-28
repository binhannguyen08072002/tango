package vn.tango.security;

import org.springframework.security.authentication.AnonymousAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/**
 * Giao diện hỏi "mình đang là ai" để biết hiện nút Đăng nhập hay Đăng xuất.
 * Đăng nhập (POST /api/auth/login) và đăng xuất (POST /api/auth/logout) do Spring Security xử lý, xem {@link SecurityConfig}.
 */
@RestController
@RequestMapping("/api/auth")
public class AuthController {

    /**
     * @param authEnabled   app có bật đăng nhập không (tắt khi chạy trên máy)
     * @param authenticated người dùng hiện tại sửa được dữ liệu không
     * @param username      tên đăng nhập, null nếu là khách
     */
    public record Me(boolean authEnabled, boolean authenticated, String username) {}

    private final AuthProperties auth;

    public AuthController(AuthProperties auth) {
        this.auth = auth;
    }

    @GetMapping("/me")
    public Me me(Authentication authentication) {
        if (!auth.enabled()) return new Me(false, true, null);
        boolean owner = authentication != null && authentication.isAuthenticated()
                && !(authentication instanceof AnonymousAuthenticationToken);
        return new Me(true, owner, owner ? authentication.getName() : null);
    }
}
