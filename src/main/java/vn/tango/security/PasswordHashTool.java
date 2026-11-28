package vn.tango.security;

import org.springframework.security.crypto.factory.PasswordEncoderFactories;
import org.springframework.security.crypto.password.PasswordEncoder;

import java.io.BufferedReader;
import java.io.Console;
import java.io.IOException;
import java.io.InputStreamReader;
import java.io.PrintStream;
import java.nio.charset.StandardCharsets;
import java.util.Arrays;

/**
 * Băm mật khẩu cho biến môi trường TANGO_OWNER_PASSWORD_HASH:
 * <pre>
 *   mvn -q -DskipTests package
 *   java -jar target/tango-1.0.0.jar hash-password
 * </pre>
 * Mật khẩu gõ vào không hiện trên màn hình và không nằm trong lịch sử lệnh (không truyền qua tham số).
 * In ra chuỗi dạng {bcrypt}$2a$10$...: mỗi lần chạy ra một chuỗi khác (BCrypt tự thêm "muối" ngẫu nhiên),
 * chuỗi nào cũng đúng.
 *
 * Lời nhắc viết không dấu vì cửa sổ dòng lệnh Windows có thể không hiện đúng tiếng Việt.
 */
public final class PasswordHashTool {

    static final int MIN_LENGTH = 12;
    /** BCrypt chỉ dùng 72 byte đầu, dài hơn sẽ bị Spring Security từ chối */
    static final int MAX_BYTES = 72;

    private static BufferedReader stdin;

    private PasswordHashTool() {}

    public static int run() {
        PrintStream out = System.out;
        try {
            char[] first = read("Mat khau moi (it nhat " + MIN_LENGTH + " ky tu): ");
            String problem = validate(first);
            if (problem != null) {
                out.println(problem);
                return 1;
            }
            char[] again = read("Nhap lai mat khau: ");
            if (!Arrays.equals(first, again)) {
                out.println("Hai lan nhap khong khop.");
                return 1;
            }
            out.println();
            out.println("Dan chuoi duoi day vao bien moi truong TANGO_OWNER_PASSWORD_HASH:");
            out.println(hash(first));
            Arrays.fill(first, ' ');
            Arrays.fill(again, ' ');
            return 0;
        } catch (IOException e) {
            out.println("Khong doc duoc mat khau: " + e.getMessage());
            return 1;
        }
    }

    /** null nếu mật khẩu dùng được, ngược lại là lý do */
    static String validate(char[] password) {
        if (password == null || password.length < MIN_LENGTH) {
            return "Mat khau phai co it nhat " + MIN_LENGTH + " ky tu.";
        }
        if (new String(password).getBytes(StandardCharsets.UTF_8).length > MAX_BYTES) {
            return "Mat khau dai qua (toi da " + MAX_BYTES + " byte).";
        }
        return null;
    }

    static String hash(char[] password) {
        PasswordEncoder encoder = PasswordEncoderFactories.createDelegatingPasswordEncoder();
        return encoder.encode(new String(password));
    }

    private static char[] read(String prompt) throws IOException {
        Console console = System.console();
        if (console != null) {
            char[] pw = console.readPassword(prompt);
            if (pw == null) throw new IOException("da huy");
            return pw;
        }
        // Không có cửa sổ dòng lệnh (vd. chạy qua pipe): đọc một dòng từ stdin.
        // Dùng chung một reader: reader đọc trước cả khối dữ liệu vào bộ đệm, tạo reader mới sẽ mất dòng thứ hai.
        System.out.print(prompt);
        if (stdin == null) stdin = new BufferedReader(new InputStreamReader(System.in, StandardCharsets.UTF_8));
        String line = stdin.readLine();
        if (line == null) throw new IOException("khong co du lieu");
        return line.toCharArray();
    }
}
