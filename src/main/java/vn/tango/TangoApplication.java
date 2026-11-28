package vn.tango;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import vn.tango.desktop.DesktopApp;
import vn.tango.security.PasswordHashTool;

/**
 * Tango (単語) - website hỗ trợ học từ vựng tiếng Anh và tiếng Nhật.
 * Chạy xong mở http://localhost:8080
 * Bản đóng gói thành ứng dụng trên máy (desktop/build.cmd) chạy với -Dtango.desktop=true, xem {@link DesktopApp}.
 * {@code java -jar tango.jar hash-password}: chỉ băm mật khẩu cho production rồi thoát, xem {@link PasswordHashTool}.
 */
@SpringBootApplication
public class TangoApplication {

    public static void main(String[] args) {
        if (args.length > 0 && "hash-password".equals(args[0])) {
            System.exit(PasswordHashTool.run());
        } else if (DesktopApp.requested()) {
            DesktopApp.launch(TangoApplication.class, args);
        } else {
            SpringApplication.run(TangoApplication.class, args);
        }
    }
}
