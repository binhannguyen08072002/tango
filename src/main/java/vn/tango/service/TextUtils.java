package vn.tango.service;

import vn.tango.model.Language;

import java.util.*;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/** Các hàm xử lý chữ dùng chung (cùng quy tắc với js/services/text.js ở giao diện). */
public final class TextUtils {

    private static final Pattern RUBY = Pattern.compile("\\{[^{}]*\\}");
    private static final Pattern KEY = Pattern.compile("\\[([^\\]]*)\\]");
    private static final int MAX_TAGS_LENGTH = 300;

    private TextUtils() {
    }

    public static String trimToNull(String s) {
        if (s == null) return null;
        String t = s.trim();
        return t.isEmpty() ? null : t;
    }

    /** "n5 ,  động từ,,N5" → "n5, động từ" (bỏ nhãn rỗng, bỏ trùng; chấp nhận cả dấu ; 、 ，). */
    public static String normalizeTags(String tags) {
        if (tags == null) return null;
        Set<String> kept = new LinkedHashSet<>();
        Set<String> lower = new HashSet<>();
        for (String t : tags.split("[,;、，]")) {
            String v = t.trim();
            if (!v.isEmpty() && lower.add(v.toLowerCase(Locale.ROOT))) kept.add(v);
        }
        if (kept.isEmpty()) return null;
        String joined = String.join(", ", kept);
        return joined.length() > MAX_TAGS_LENGTH ? joined.substring(0, MAX_TAGS_LENGTH) : joined;
    }

    /** Bỏ khoảng trắng thừa đầu/cuối mỗi dòng và các dòng trống. */
    public static String cleanLines(String text) {
        if (text == null) return null;
        String joined = String.join("\n", text.lines().map(String::trim).filter(l -> !l.isEmpty()).toList());
        return joined.isEmpty() ? null : joined;
    }

    /** Bỏ phần furigana: "私{わたし}は" → "私は". */
    public static String stripRuby(String s) {
        return s == null ? null : RUBY.matcher(s).replaceAll("");
    }

    /**
     * Một dòng ví dụ ngữ pháp "câu | nghĩa" → {câu, nghĩa}.
     * Câu trả về đã bỏ dấu [ ], phương án sai sau dấu /, furigana; tiếng Nhật bỏ luôn dấu cách.
     */
    public static String[] parseExample(String line, Language lang) {
        int depth = 0;
        int cut = -1;
        for (int i = 0; i < line.length(); i++) {
            char c = line.charAt(i);
            if (c == '[') depth++;
            else if (c == ']') depth = Math.max(0, depth - 1);
            else if (c == '|' && depth == 0) {
                cut = i;
                break;
            }
        }
        String sentence = cut < 0 ? line : line.substring(0, cut);
        String translation = cut < 0 ? null : trimToNull(line.substring(cut + 1));
        sentence = KEY.matcher(sentence).replaceAll(m -> Matcher.quoteReplacement(m.group(1).split("/", -1)[0].trim()));
        sentence = stripRuby(sentence).trim();
        sentence = lang == Language.JA ? sentence.replaceAll("[\\s\\u3000]+", "") : sentence.replaceAll("\\s+", " ");
        return new String[]{sentence, translation};
    }

    /**
     * Tách đoạn văn thành câu. Tiếng Nhật tách sau 。！？; tiếng Anh / Việt tách sau . ! ? khi câu sau
     * bắt đầu bằng chữ hoa hoặc số (để "7 a.m. today" không bị cắt đôi).
     */
    public static List<String> splitSentences(String text) {
        List<String> out = new ArrayList<>();
        if (text == null) return out;
        for (String para : text.split("\\r?\\n")) {
            String p = para.trim();
            int start = 0;
            for (int i = 0; i < p.length(); i++) {
                char c = p.charAt(i);
                int end = -1;
                if (c == '。' || c == '！' || c == '？') {
                    end = i + 1;
                } else if (c == '.' || c == '!' || c == '?') {
                    int j = i + 1;
                    while (j < p.length() && isCloser(p.charAt(j))) j++;
                    if (j >= p.length()) {
                        end = j;
                    } else if (Character.isWhitespace(p.charAt(j))) {
                        int k = j;
                        while (k < p.length() && Character.isWhitespace(p.charAt(k))) k++;
                        char next = k < p.length() ? p.charAt(k) : ' ';
                        if (Character.isUpperCase(next) || Character.isDigit(next) || isOpener(next)) end = j;
                    }
                }
                if (end > 0) {
                    while (end < p.length() && isCloser(p.charAt(end))) end++;
                    String s = p.substring(start, end).trim();
                    if (!s.isEmpty()) out.add(s);
                    start = end;
                    i = end - 1;
                }
            }
            String rest = p.substring(start).trim();
            if (!rest.isEmpty()) out.add(rest);
        }
        return out;
    }

    /** Số từ (tiếng Anh) hoặc số chữ (tiếng Nhật, không tính dấu câu, khoảng trắng và furigana). */
    public static int countWords(String text, Language lang) {
        if (text == null || text.isBlank()) return 0;
        String plain = stripRuby(text);
        if (lang == Language.JA) {
            return (int) plain.codePoints().filter(Character::isLetterOrDigit).count();
        }
        return (int) Arrays.stream(plain.trim().split("\\s+"))
                .filter(t -> t.codePoints().anyMatch(Character::isLetterOrDigit))
                .count();
    }

    private static boolean isCloser(char c) {
        return "\"'”’)」』）".indexOf(c) >= 0;
    }

    private static boolean isOpener(char c) {
        return "\"“'‘(「『（".indexOf(c) >= 0;
    }
}
