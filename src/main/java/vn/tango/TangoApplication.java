package vn.tango;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import vn.tango.desktop.DesktopApp;

/**
 * Tango (単語) - website hỗ trợ học từ vựng tiếng Anh và tiếng Nhật.
 * Chạy xong mở http://localhost:8080
 * Bản đóng gói thành ứng dụng trên máy (desktop/build.cmd) chạy với -Dtango.desktop=true, xem {@link DesktopApp}.
 */
@SpringBootApplication
public class TangoApplication {

    public static void main(String[] args) {
        if (DesktopApp.requested()) {
            DesktopApp.launch(TangoApplication.class, args);
        } else {
            SpringApplication.run(TangoApplication.class, args);
        }
    }
}
