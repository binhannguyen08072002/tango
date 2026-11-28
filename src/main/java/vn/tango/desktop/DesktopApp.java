package vn.tango.desktop;

import org.springframework.boot.SpringApplication;
import org.springframework.context.ConfigurableApplicationContext;

import javax.swing.JComponent;
import javax.swing.JOptionPane;
import javax.swing.JWindow;
import javax.swing.Timer;
import javax.swing.UIManager;
import java.awt.AWTException;
import java.awt.Color;
import java.awt.Desktop;
import java.awt.EventQueue;
import java.awt.Font;
import java.awt.Graphics;
import java.awt.Graphics2D;
import java.awt.GraphicsDevice;
import java.awt.GraphicsEnvironment;
import java.awt.Image;
import java.awt.MenuItem;
import java.awt.PopupMenu;
import java.awt.RenderingHints;
import java.awt.SystemTray;
import java.awt.TrayIcon;
import java.awt.font.GlyphVector;
import java.awt.geom.Rectangle2D;
import java.awt.geom.RoundRectangle2D;
import java.awt.image.BaseMultiResolutionImage;
import java.awt.image.BufferedImage;
import java.io.IOException;
import java.net.BindException;
import java.net.ConnectException;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.channels.FileChannel;
import java.nio.channels.FileLock;
import java.nio.channels.OverlappingFileLockException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.StandardOpenOption;
import java.time.Duration;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.concurrent.TimeUnit;

/**
 * Chạy Tango như một ứng dụng trên máy tính (bản đóng gói bằng jpackage, xem thư mục desktop/ của dự án).
 * <ul>
 *   <li>Bấm biểu tượng Tango: hiện màn hình chờ, chạy server rồi mở cửa sổ ứng dụng
 *       (Edge / Chrome ở chế độ app: không có thanh địa chỉ, trông như một ứng dụng riêng).</li>
 *   <li>Tango đã chạy rồi (kể cả bản chạy bằng mvn spring-boot:run) thì chỉ mở thêm cửa sổ.</li>
 *   <li>Đóng cửa sổ thì Tango vẫn chạy ở khay hệ thống nên mở lại tức thì; tắt hẳn bằng menu "Thoát Tango".</li>
 * </ul>
 * Bật bằng {@code -Dtango.desktop=true}; thư mục dữ liệu {@code -Dtango.data} (mặc định ./data, giống bản chạy bằng Maven).
 */
public final class DesktopApp {

    private static final int PORT = 8080;
    private static final String URL = "http://localhost:" + PORT + "/";
    private static final Color BRAND = new Color(0xEB6834);
    private static final String[] CJK_FONTS = {"Yu Gothic UI", "Meiryo UI", "Meiryo", "MS Gothic"};
    private static final String[] UI_FONTS = {"Segoe UI", "Arial"};

    private static FileLock instanceLock;      // giữ suốt lúc chạy: mỗi lúc chỉ một bản Tango desktop chạy server
    private static TrayIcon trayIcon;

    private enum Probe { NONE, TANGO, OTHER }

    private DesktopApp() {
    }

    public static boolean requested() {
        return Boolean.getBoolean("tango.desktop");
    }

    public static void launch(Class<?> appClass, String[] args) {
        System.setProperty("java.awt.headless", "false");
        Path data = Path.of(System.getProperty("tango.data", "data")).toAbsolutePath().normalize();
        Path state = data.resolve("desktop");

        // Tango đã chạy (bản desktop khác, hoặc bản chạy bằng mvn spring-boot:run): chỉ cần mở cửa sổ
        Probe probe = probe();
        if (probe == Probe.TANGO) {
            openWindow();
            System.exit(0);
        }
        if (probe == Probe.OTHER) {
            showError("Cổng " + PORT + " đang bị một chương trình khác dùng.\nHãy tắt chương trình đó rồi mở lại Tango.");
            System.exit(1);
        }
        // Một bản Tango khác đang khởi động: xong nó tự mở cửa sổ
        if (!lockInstance(state)) {
            System.exit(0);
        }

        Path quitFlag = state.resolve("quit");
        deleteQuietly(quitFlag);                 // cờ "thoát" cũ còn sót lại từ lần trước
        JWindow splash = showSplash();
        ConfigurableApplicationContext ctx;
        try {
            SpringApplication app = new SpringApplication(appClass);
            app.setHeadless(false);              // cần cho biểu tượng ở khay hệ thống
            ctx = app.run(withDataArgs(args, data));
        } catch (Throwable e) {
            close(splash);
            showError(reason(e) + "\n\nNhật ký: " + data.resolve("logs").resolve("tango.log"));
            System.exit(1);
            return;
        }
        openWindow();
        installTray(ctx, state);
        watchQuitFlag(ctx, quitFlag);
        Timer closer = new Timer(1500, e -> close(splash));   // đợi cửa sổ ứng dụng hiện lên rồi mới tắt màn hình chờ
        closer.setRepeats(false);
        closer.start();
    }

    /** Dữ liệu, cache nét chữ và nhật ký nằm trong thư mục dữ liệu (tham số dòng lệnh đứng trước application.properties). */
    static String[] withDataArgs(String[] args, Path data) {
        String dir = data.toString().replace('\\', '/');
        Map<String, String> defaults = new LinkedHashMap<>();
        defaults.put("spring.datasource.url", "jdbc:h2:file:" + dir + "/tango");
        defaults.put("tango.kanjivg.cache-dir", dir + "/kanjivg");
        defaults.put("logging.file.name", dir + "/logs/tango.log");
        List<String> out = new ArrayList<>();
        defaults.forEach((key, value) -> {
            if (Arrays.stream(args).noneMatch(a -> a.startsWith("--" + key + "="))) out.add("--" + key + "=" + value);
        });
        out.addAll(Arrays.asList(args));
        return out.toArray(String[]::new);
    }

    // ------------------------------------------------------------------ Chạy một bản duy nhất

    /** Hỏi cổng 8080: chưa có gì chạy, đang chạy Tango, hay một chương trình khác. */
    private static Probe probe() {
        HttpClient http = HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(1)).build();
        HttpRequest req = HttpRequest.newBuilder(URI.create("http://127.0.0.1:" + PORT + "/"))
                .timeout(Duration.ofSeconds(3))
                .build();
        try {
            String body = http.send(req, HttpResponse.BodyHandlers.ofString()).body();
            return body.contains("Tango") ? Probe.TANGO : Probe.OTHER;
        } catch (IOException e) {
            for (Throwable t = e; t != null; t = t.getCause()) {
                if (t instanceof ConnectException) return Probe.NONE;
            }
            return Probe.OTHER;
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
            return Probe.NONE;
        }
    }

    private static boolean lockInstance(Path state) {
        try {
            Files.createDirectories(state);
            FileChannel channel = FileChannel.open(state.resolve("tango.lock"), StandardOpenOption.CREATE, StandardOpenOption.WRITE);
            instanceLock = channel.tryLock();
            if (instanceLock == null) channel.close();
            return instanceLock != null;
        } catch (IOException | OverlappingFileLockException e) {
            return true;      // không khoá được (VD ổ đĩa chỉ đọc): cứ chạy, có lỗi gì sẽ được báo sau
        }
    }

    private static String reason(Throwable e) {
        for (Throwable t = e; t != null; t = t.getCause()) {
            String message = String.valueOf(t.getMessage());
            if (t.getClass().getSimpleName().contains("PortInUse") || t instanceof BindException
                    || message.matches("(?s).*Port \\d+ (was|is) already in use.*")) {
                return "Cổng " + PORT + " đang bị một chương trình khác dùng.\nHãy tắt chương trình đó rồi mở lại Tango.";
            }
            if (message.contains("Database may be already in use")) {
                return "Dữ liệu đang được một bản Tango khác mở (VD bản chạy bằng mvn spring-boot:run).\n"
                        + "Hãy tắt bản đó rồi mở lại Tango.";
            }
        }
        Throwable root = e;
        while (root.getCause() != null) root = root.getCause();
        return "Không khởi động được Tango: " + root.getMessage();
    }

    // ------------------------------------------------------------------ Cửa sổ ứng dụng

    /** Mở Tango trong cửa sổ riêng (chế độ app của Edge / Chrome); không có thì mở bằng trình duyệt mặc định. */
    static void openWindow() {
        for (Path exe : appBrowsers()) {
            try {
                new ProcessBuilder(exe.toString(), "--app=" + URL)
                        .redirectOutput(ProcessBuilder.Redirect.DISCARD)
                        .redirectError(ProcessBuilder.Redirect.DISCARD)
                        .start();
                return;
            } catch (IOException ignored) {
                // thử trình duyệt tiếp theo
            }
        }
        try {
            Desktop.getDesktop().browse(URI.create(URL));
        } catch (Exception ignored) {
            // không mở được trình duyệt nào: người dùng vẫn mở được http://localhost:8080
        }
    }

    /** Trình duyệt có chế độ app: trình duyệt mặc định nếu là Chrome / Edge / Brave, sau đó tới Edge (luôn có trên Windows), Chrome. */
    private static List<Path> appBrowsers() {
        Map<String, String> exes = new LinkedHashMap<>();
        exes.put("edge", "Microsoft\\Edge\\Application\\msedge.exe");
        exes.put("chrome", "Google\\Chrome\\Application\\chrome.exe");
        exes.put("brave", "BraveSoftware\\Brave-Browser\\Application\\brave.exe");
        List<String> order = new ArrayList<>();
        String preferred = defaultBrowser();
        if (preferred != null) order.add(preferred);
        exes.keySet().forEach(b -> { if (!order.contains(b)) order.add(b); });

        List<Path> roots = new ArrayList<>();
        for (String env : new String[] {"ProgramFiles", "ProgramFiles(x86)", "LOCALAPPDATA"}) {
            String dir = System.getenv(env);
            if (dir != null) roots.add(Path.of(dir));
        }
        List<Path> found = new ArrayList<>();
        for (String browser : order) {
            for (Path root : roots) {
                Path exe = root.resolve(exes.get(browser));
                if (Files.isRegularFile(exe)) found.add(exe);
            }
        }
        return found;
    }

    private static String defaultBrowser() {
        try {
            Process p = new ProcessBuilder("reg", "query",
                    "HKCU\\Software\\Microsoft\\Windows\\Shell\\Associations\\UrlAssociations\\http\\UserChoice", "/v", "ProgId")
                    .redirectErrorStream(true)
                    .start();
            String out = new String(p.getInputStream().readAllBytes(), StandardCharsets.US_ASCII).toLowerCase(Locale.ROOT);
            p.waitFor(3, TimeUnit.SECONDS);
            if (out.contains("chromehtml")) return "chrome";
            if (out.contains("msedgehtm")) return "edge";
            if (out.contains("bravehtml")) return "brave";
        } catch (IOException e) {
            // không đọc được: dùng thứ tự mặc định
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
        }
        return null;
    }

    // ------------------------------------------------------------------ Khay hệ thống

    private static void installTray(ConfigurableApplicationContext ctx, Path state) {
        if (!SystemTray.isSupported()) return;
        EventQueue.invokeLater(() -> {
            PopupMenu menu = new PopupMenu();
            MenuItem open = new MenuItem("Mở Tango");
            open.addActionListener(e -> openWindow());
            MenuItem quit = new MenuItem("Thoát Tango");
            quit.addActionListener(e -> quit(ctx));
            menu.add(open);
            menu.addSeparator();
            menu.add(quit);

            TrayIcon icon = new TrayIcon(trayImage(), "Tango 単語", menu);
            icon.setImageAutoSize(true);
            icon.addActionListener(e -> openWindow());          // bấm đúp biểu tượng
            try {
                SystemTray.getSystemTray().add(icon);
            } catch (AWTException e) {
                return;                                          // không có khay hệ thống: vẫn dùng bình thường
            }
            trayIcon = icon;

            Path welcomed = state.resolve("welcomed");             // lời nhắc chỉ hiện lần đầu
            if (Files.notExists(welcomed)) {
                icon.displayMessage("Tango đang chạy",
                        "Đóng cửa sổ thì Tango vẫn chạy ở đây, mở lại rất nhanh. "
                                + "Muốn tắt hẳn: chuột phải biểu tượng Tango → Thoát Tango.",
                        TrayIcon.MessageType.INFO);
                try {
                    Files.writeString(welcomed, "1");
                } catch (IOException ignored) {
                    // lần sau nhắc lại cũng không sao
                }
            }
        });
    }

    /** Tắt hẳn: gỡ biểu tượng khay, đóng Spring (đóng CSDL cho gọn) rồi thoát. */
    private static void quit(ConfigurableApplicationContext ctx) {
        new Thread(() -> {
            try {
                EventQueue.invokeAndWait(() -> {
                    if (trayIcon != null) SystemTray.getSystemTray().remove(trayIcon);
                });
            } catch (Exception ignored) {
                // vẫn thoát
            }
            System.exit(SpringApplication.exit(ctx, () -> 0));
        }, "tango-quit").start();
    }

    /**
     * Script đóng gói (desktop/build.ps1) tạo file "quit" để tắt Tango đang chạy trước khi cài bản mới.
     * Chỉ nhận file tạo sau khi Tango khởi động (file cũ sót lại, VD xoá không được, thì bỏ qua).
     */
    private static void watchQuitFlag(ConfigurableApplicationContext ctx, Path flag) {
        long since = System.currentTimeMillis() - 2000;
        Thread watcher = new Thread(() -> {
            while (!newerThan(flag, since)) {
                try {
                    Thread.sleep(1000);
                } catch (InterruptedException e) {
                    return;
                }
            }
            deleteQuietly(flag);
            quit(ctx);
        }, "tango-quit-flag");
        watcher.setDaemon(true);
        watcher.start();
    }

    private static boolean newerThan(Path file, long millis) {
        try {
            return Files.getLastModifiedTime(file).toMillis() >= millis;
        } catch (IOException e) {
            return false;                        // chưa có file
        }
    }

    // ------------------------------------------------------------------ Màn hình chờ, thông báo lỗi

    private static JWindow showSplash() {
        JWindow[] holder = new JWindow[1];
        try {
            EventQueue.invokeAndWait(() -> {
                JWindow window = new JWindow();
                GraphicsDevice screen = GraphicsEnvironment.getLocalGraphicsEnvironment().getDefaultScreenDevice();
                if (screen.isWindowTranslucencySupported(GraphicsDevice.WindowTranslucency.PERPIXEL_TRANSLUCENT)) {
                    window.setBackground(new Color(0, 0, 0, 0));    // góc bo tròn mịn
                }
                window.setContentPane(new Splash());
                window.setSize(420, 150);
                window.setLocationRelativeTo(null);
                window.setVisible(true);
                holder[0] = window;
            });
        } catch (Exception e) {
            return null;                                         // không hiện được màn hình chờ cũng không sao
        }
        return holder[0];
    }

    private static void close(JWindow window) {
        if (window != null) EventQueue.invokeLater(window::dispose);
    }

    private static void showError(String message) {
        try {
            EventQueue.invokeAndWait(() -> {
                try {
                    UIManager.setLookAndFeel(UIManager.getSystemLookAndFeelClassName());
                } catch (Exception ignored) {
                    // giữ giao diện mặc định của Java
                }
                JOptionPane.showMessageDialog(null, message, "Tango", JOptionPane.ERROR_MESSAGE);
            });
        } catch (Exception ignored) {
            // không hiện được hộp thoại: lỗi vẫn có trong nhật ký
        }
    }

    /** Màn hình chờ: biểu tượng, tên ứng dụng và một vạch chạy. */
    private static final class Splash extends JComponent {
        private final BufferedImage logo = tile(64);
        private final Timer ticker = new Timer(30, e -> repaint());
        private final long started = System.nanoTime();

        Splash() {
            ticker.start();
        }

        @Override
        public void removeNotify() {
            ticker.stop();
            super.removeNotify();
        }

        @Override
        protected void paintComponent(Graphics graphics) {
            Graphics2D g = (Graphics2D) graphics.create();
            g.setRenderingHint(RenderingHints.KEY_ANTIALIASING, RenderingHints.VALUE_ANTIALIAS_ON);
            g.setRenderingHint(RenderingHints.KEY_TEXT_ANTIALIASING, RenderingHints.VALUE_TEXT_ANTIALIAS_ON);
            g.setRenderingHint(RenderingHints.KEY_RENDERING, RenderingHints.VALUE_RENDER_QUALITY);
            int w = getWidth();
            int h = getHeight();
            g.setColor(new Color(0xFCFCFB));
            g.fill(new RoundRectangle2D.Float(0, 0, w, h, 22, 22));
            g.setColor(new Color(0, 0, 0, 46));
            g.draw(new RoundRectangle2D.Float(0.5f, 0.5f, w - 1f, h - 1f, 22, 22));

            int x = 112;
            g.drawImage(logo, 28, (h - 64) / 2, null);
            g.setColor(new Color(0x121211));
            Font title = font("Tango", Font.BOLD, 26f, UI_FONTS);
            g.setFont(title);
            g.drawString("Tango", x, 66);
            int after = x + g.getFontMetrics().stringWidth("Tango") + 10;
            g.setFont(font("単語", Font.PLAIN, 22f, CJK_FONTS));
            g.drawString("単語", after, 66);
            g.setColor(new Color(0x6B6964));
            g.setFont(font("Đang mở ứng dụng…", Font.PLAIN, 14f, UI_FONTS));
            g.drawString("Đang mở ứng dụng…", x + 1, 91);

            // vạch chạy qua lại
            float bx = x + 1;
            float by = 106;
            float bw = w - bx - 32;
            float bh = 4;
            RoundRectangle2D track = new RoundRectangle2D.Float(bx, by, bw, bh, bh, bh);
            g.setColor(new Color(0xE6E4DD));
            g.fill(track);
            float phase = ((System.nanoTime() - started) / 1_000_000_000f / 1.4f) % 1f;
            float seg = bw * 0.32f;
            g.clip(track);
            g.setColor(BRAND);
            g.fill(new RoundRectangle2D.Float(bx - seg + (bw + seg) * phase, by, seg, bh, bh, bh));
            g.dispose();
        }
    }

    // ------------------------------------------------------------------ Biểu tượng

    private static Image trayImage() {
        int[] sizes = {16, 20, 24, 32, 40, 48, 64};
        Image[] variants = new Image[sizes.length];
        for (int i = 0; i < sizes.length; i++) variants[i] = tile(sizes[i]);
        return new BaseMultiResolutionImage(variants);
    }

    /** Ô vuông màu cam bo góc có chữ 単 màu trắng (giống biểu tượng của trang web). */
    static BufferedImage tile(int size) {
        BufferedImage img = new BufferedImage(size, size, BufferedImage.TYPE_INT_ARGB);
        Graphics2D g = img.createGraphics();
        g.setRenderingHint(RenderingHints.KEY_ANTIALIASING, RenderingHints.VALUE_ANTIALIAS_ON);
        g.setRenderingHint(RenderingHints.KEY_RENDERING, RenderingHints.VALUE_RENDER_QUALITY);
        g.setRenderingHint(RenderingHints.KEY_STROKE_CONTROL, RenderingHints.VALUE_STROKE_PURE);
        float r = size * 0.22f;
        g.setColor(BRAND);
        g.fill(new RoundRectangle2D.Float(0, 0, size, size, 2 * r, 2 * r));
        GlyphVector glyph = font("単", Font.BOLD, size * 0.64f, CJK_FONTS).createGlyphVector(g.getFontRenderContext(), "単");
        Rectangle2D b = glyph.getVisualBounds();
        g.setColor(Color.WHITE);
        g.drawGlyphVector(glyph, (float) ((size - b.getWidth()) / 2 - b.getX()), (float) ((size - b.getHeight()) / 2 - b.getY()));
        g.dispose();
        return img;
    }

    /** Phông đầu tiên có trên máy hiển thị được cả đoạn chữ; không có thì dùng phông Dialog của Java. */
    private static Font font(String text, int style, float size, String... families) {
        for (String family : families) {
            Font f = new Font(family, style, 12);
            if (f.getFamily(Locale.ROOT).equalsIgnoreCase(family) && f.canDisplayUpTo(text) < 0) return f.deriveFont(size);
        }
        return new Font(Font.DIALOG, style, 12).deriveFont(size);
    }

    private static void deleteQuietly(Path file) {
        try {
            Files.deleteIfExists(file);
        } catch (IOException ignored) {
            // không xoá được thì thôi
        }
    }
}
