package vn.tango.security;

import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.util.StringUtils;

/**
 * Cấu hình đăng nhập, đọc từ các thuộc tính tango.auth.*
 *
 * <ul>
 *   <li>enabled=false (mặc định, chạy trên máy và bản desktop): không có đăng nhập, ai dùng cũng là chủ app.</li>
 *   <li>enabled=true (profile prod): khách chỉ xem, chủ app đăng nhập mới thêm, sửa, xoá được.</li>
 * </ul>
 *
 * Mật khẩu không bao giờ nằm trong code hay cấu hình, chỉ có <b>chuỗi đã băm</b> (BCrypt), truyền qua biến môi trường.
 * Lộ chuỗi băm thì kẻ xấu vẫn phải dò từng mật khẩu, mỗi lần dò BCrypt cố tình tốn ~0,1 giây.
 * Tạo chuỗi băm: {@code java -jar tango.jar hash-password} (xem {@link PasswordHashTool}).
 *
 * @param enabled      bật đăng nhập
 * @param username     tên đăng nhập của chủ app
 * @param passwordHash mật khẩu đã băm, dạng {@code {bcrypt}$2a$10$...}
 */
@ConfigurationProperties("tango.auth")
public record AuthProperties(boolean enabled, String username, String passwordHash) {

    public AuthProperties {
        if (passwordHash != null) {
            passwordHash = passwordHash.strip();       // dán từ terminal hay dính dấu xuống dòng
            // Chuỗi BCrypt thô ($2a$10$...) thiếu tiền tố {bcrypt}: hay gặp khi copy, vì bấm đúp không chọn dấu ngoặc nhọn.
            // Vẫn là chuỗi băm hợp lệ nên tự thêm tiền tố, không bắt người dùng làm lại.
            if (passwordHash.matches("\\$2[aby]?\\$\\d{2}\\$[./A-Za-z0-9]{53}")) passwordHash = "{bcrypt}" + passwordHash;
        }
        // Kiểm tra ngay lúc khởi động: cấu hình sai thì app không chạy, thay vì chạy mà không ai đăng nhập được
        if (enabled) {
            if (!StringUtils.hasText(username)) {
                throw new IllegalArgumentException("Thiếu tên đăng nhập: đặt biến môi trường TANGO_OWNER_USERNAME");
            }
            if (passwordHash == null || !passwordHash.matches("\\{[a-z0-9]+}.+")) {
                throw new IllegalArgumentException("TANGO_OWNER_PASSWORD_HASH phải là mật khẩu ĐÃ BĂM, dạng {bcrypt}$2a$10$..."
                        + " (không phải mật khẩu gốc). Tạo bằng lệnh: java -jar tango.jar hash-password");
            }
        }
    }
}
