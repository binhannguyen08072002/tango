package vn.tango.service;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import vn.tango.dto.StrokeData;
import vn.tango.exception.BadRequestException;
import vn.tango.exception.NotFoundException;
import vn.tango.exception.UnavailableException;

import java.io.IOException;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.StandardCopyOption;
import java.time.Duration;
import java.util.ArrayList;
import java.util.List;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * Thứ tự nét viết chữ Hán lấy từ KanjiVG (https://kanjivg.tagaini.net, giấy phép CC BY-SA 3.0, tác giả Ulrich Apel).
 * Lần đầu xem một chữ sẽ tải file SVG về và lưu vào thư mục cache, những lần sau dùng được cả khi không có mạng.
 */
@Service
public class KanjiStrokeService {

    private static final Logger log = LoggerFactory.getLogger(KanjiStrokeService.class);
    private static final Pattern PATH = Pattern.compile("<path\\b[^>]*?\\sd=\"([^\"]+)\"");
    private static final Pattern NUMBER =
            Pattern.compile("<text[^>]*?transform=\"matrix\\(1 0 0 1 ([-\\d.]+) ([-\\d.]+)\\)\"[^>]*>(\\d+)</text>");
    /** Chỉ chấp nhận lệnh vẽ đường (không có gì có thể chạy được). */
    private static final Pattern SAFE_PATH = Pattern.compile("[MmLlHhVvCcSsQqTtAaZz0-9.,\\-\\s]+");

    private final Path cacheDir;
    private final List<String> sources;
    private final HttpClient http = HttpClient.newBuilder()
            .connectTimeout(Duration.ofSeconds(5))
            .followRedirects(HttpClient.Redirect.NORMAL)
            .build();

    public KanjiStrokeService(@Value("${tango.kanjivg.cache-dir:./data/kanjivg}") String cacheDir,
                              @Value("${tango.kanjivg.urls}") List<String> sources) {
        this.cacheDir = Path.of(cacheDir);
        this.sources = sources;
    }

    public StrokeData strokes(String character) {
        String ch = character == null ? "" : character.strip();
        int cp = codePointOf(ch);
        String file = String.format("%05x.svg", cp);
        String svg = readCache(file);
        if (svg == null) {
            svg = download(file);
            writeCache(file, svg);
        }
        StrokeData data = parse(ch, svg);
        if (data.strokes().isEmpty()) {
            throw new NotFoundException("Không đọc được thứ tự nét của chữ “" + ch + "”");
        }
        return data;
    }

    /**
     * Kiểm tra đúng một chữ Hán hoặc Kana (Hiragana, Katakana) và trả về mã Unicode của nó.
     * KanjiVG có thứ tự nét cho cả Kana, kể cả chữ có dấu (が, ぱ) và chữ viết nhỏ (ゃ, ッ): trang luyện Kana dùng để chấm chữ tự viết.
     */
    static int codePointOf(String ch) {
        if (ch == null || ch.isBlank()) throw new BadRequestException("Hãy nhập một chữ Hán hoặc Kana");
        if (ch.codePointCount(0, ch.length()) != 1) throw new BadRequestException("Chỉ nhập đúng một chữ");
        int cp = ch.codePointAt(0);
        Character.UnicodeScript script = Character.UnicodeScript.of(cp);
        if (script != Character.UnicodeScript.HAN && script != Character.UnicodeScript.HIRAGANA
                && script != Character.UnicodeScript.KATAKANA) {
            throw new BadRequestException("“" + ch + "” không phải chữ Hán hay Kana");
        }
        return cp;
    }

    /** Lấy các nét (theo thứ tự) và vị trí số thứ tự nét từ file SVG của KanjiVG. */
    static StrokeData parse(String ch, String svg) {
        List<String> strokes = new ArrayList<>();
        Matcher m = PATH.matcher(svg);
        while (m.find()) {
            String d = m.group(1);
            if (SAFE_PATH.matcher(d).matches()) strokes.add(d);
        }
        List<StrokeData.StrokeNumber> numbers = new ArrayList<>();
        Matcher n = NUMBER.matcher(svg);
        while (n.find()) {
            numbers.add(new StrokeData.StrokeNumber(Integer.parseInt(n.group(3)),
                    Double.parseDouble(n.group(1)), Double.parseDouble(n.group(2))));
        }
        return new StrokeData(ch, strokes, numbers);
    }

    private String readCache(String file) {
        Path p = cacheDir.resolve(file);
        try {
            return Files.isRegularFile(p) ? Files.readString(p, StandardCharsets.UTF_8) : null;
        } catch (IOException e) {
            log.warn("Không đọc được {}: {}", p, e.getMessage());
            return null;
        }
    }

    private void writeCache(String file, String svg) {
        try {
            Files.createDirectories(cacheDir);
            Path tmp = Files.createTempFile(cacheDir, "kanjivg", ".tmp");
            Files.writeString(tmp, svg, StandardCharsets.UTF_8);
            Files.move(tmp, cacheDir.resolve(file), StandardCopyOption.REPLACE_EXISTING, StandardCopyOption.ATOMIC_MOVE);
        } catch (IOException e) {
            log.warn("Không lưu được thứ tự nét vào {}: {}", cacheDir, e.getMessage());
        }
    }

    private String download(String file) {
        for (String base : sources) {
            String url = base.strip() + file;
            try {
                HttpRequest req = HttpRequest.newBuilder(URI.create(url))
                        .timeout(Duration.ofSeconds(10))
                        .header("User-Agent", "Tango-learning-app")
                        .GET()
                        .build();
                HttpResponse<String> res = http.send(req, HttpResponse.BodyHandlers.ofString(StandardCharsets.UTF_8));
                if (res.statusCode() == 200 && res.body().contains("<svg")) return res.body();
                if (res.statusCode() == 404) {
                    throw new NotFoundException("KanjiVG chưa có dữ liệu thứ tự nét cho chữ này");
                }
                log.warn("Tải {} lỗi HTTP {}", url, res.statusCode());
            } catch (IOException | IllegalArgumentException e) {
                log.warn("Không tải được {}: {}", url, e.toString());
            } catch (InterruptedException e) {
                Thread.currentThread().interrupt();
                break;
            }
        }
        throw new UnavailableException("Không tải được thứ tự nét. Lần đầu xem mỗi chữ cần có mạng Internet.");
    }
}
