package vn.tango;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;
import vn.tango.dto.*;
import vn.tango.exception.BadRequestException;
import vn.tango.model.*;
import vn.tango.repository.GrammarPointRepository;
import vn.tango.repository.ReadingPassageRepository;
import vn.tango.repository.WordRepository;
import vn.tango.service.*;

import java.nio.file.Files;
import java.nio.file.Path;
import java.time.LocalDate;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/**
 * Chạy toàn bộ ứng dụng với CSDL H2 trong bộ nhớ (không đụng tới dữ liệu thật trong ./data).
 * Nguồn KanjiVG trỏ tới địa chỉ không tồn tại để test không cần mạng.
 */
@SpringBootTest(properties = {
        "spring.datasource.url=jdbc:h2:mem:tango-test;DB_CLOSE_DELAY=-1",
        "tango.kanjivg.cache-dir=target/test-kanjivg",
        "tango.kanjivg.urls=http://127.0.0.1:9/"
})
@AutoConfigureMockMvc
class TangoApplicationTests {

    @Autowired MockMvc mvc;
    @Autowired KanjiService kanjiService;
    @Autowired WordRepository words;
    @Autowired GrammarPointRepository grammar;
    @Autowired ReadingPassageRepository readings;
    @Autowired WordService wordService;
    @Autowired ReviewService reviewService;
    @Autowired QuizService quizService;
    @Autowired StatsService statsService;
    @Autowired PracticeService practiceService;
    @Autowired WritingService writingService;

    @Test
    void sampleDataIsSeededOnFirstRun() {
        assertThat(words.findByLanguage(Language.EN)).hasSizeGreaterThanOrEqualTo(20);
        assertThat(words.findByLanguage(Language.JA)).hasSizeGreaterThanOrEqualTo(20);
        assertThat(grammar.findByLanguageOrderByIdAsc(Language.EN)).hasSizeGreaterThanOrEqualTo(10);
        assertThat(grammar.findByLanguageOrderByIdAsc(Language.JA)).hasSizeGreaterThanOrEqualTo(10);
        // 6 bài mẫu ban đầu + 7 bài đọc N5 bổ sung
        assertThat(readings.findAll()).hasSize(13).allSatisfy(p -> assertThat(p.getQuestions()).hasSizeBetween(2, 3));
        // bộ N5 đầy đủ (seed/n5): không trùng với dữ liệu mẫu cũ
        assertThat(words.findByLanguage(Language.JA)).hasSizeGreaterThanOrEqualTo(600)
                .extracting(w -> w.getTerm()).doesNotHaveDuplicates();
        assertThat(grammar.findByLanguageOrderByIdAsc(Language.JA)).hasSizeGreaterThanOrEqualTo(65)
                .extracting(g -> g.getTitle()).doesNotHaveDuplicates();
    }

    /**
     * Bản đóng gói ghi mọi file cùng mốc thời gian cố định (01/02/1980): nếu gửi Last-Modified, trình duyệt được trả lời
     * 304 "chưa đổi" và giữ giao diện bản cũ sau khi cập nhật app.
     */
    @Test
    void pageFilesAreAlwaysServedFreshSoAppUpdatesShowAtOnce() throws Exception {
        mvc.perform(get("/js/controllers/review.js").header("If-Modified-Since", "Fri, 01 Feb 1980 00:00:00 GMT"))
                .andExpect(status().isOk())
                .andExpect(header().doesNotExist("Last-Modified"))
                .andExpect(header().string("Cache-Control", org.hamcrest.Matchers.containsString("no-cache")));
    }

    @Test
    void reviewingWordAndGrammarCardsSchedulesThemAndCountsTowardsToday() {
        List<ReviewCard> due = reviewService.dueCards(Language.JA);
        assertThat(due).isNotEmpty().allMatch(ReviewCard::newCard);
        assertThat(due).anyMatch(c -> c.type().equals("GRAMMAR"));

        ReviewCard word = due.stream().filter(c -> c.type().equals("WORD")).findFirst().orElseThrow();
        ReviewCard after = reviewService.review(ItemType.WORD, word.word().getId(), SrsScheduler.GOOD);
        assertThat(after.newCard()).isFalse();
        assertThat(after.word().getDueDate()).isEqualTo(LocalDate.now().plusDays(1));

        ReviewCard point = due.stream().filter(c -> c.type().equals("GRAMMAR")).findFirst().orElseThrow();
        ReviewCard graded = reviewService.review(ItemType.GRAMMAR, point.grammar().getId(), SrsScheduler.EASY);
        assertThat(graded.grammar().getIntervalDays()).isEqualTo(4);

        Dashboard d = statsService.dashboard();
        assertThat(d.reviewsToday()).isGreaterThanOrEqualTo(2);
        assertThat(d.studiedToday()).isTrue();
        assertThat(d.streak()).isEqualTo(1);
        assertThat(d.skills()).anyMatch(s -> s.skill().equals("GRAMMAR") && s.today() >= 1);
        assertThat(d.skills()).anyMatch(s -> s.skill().equals("VOCAB") && s.today() >= 1);
    }

    @Test
    void importSkipsDuplicatesAndInvalidRows() {
        BulkImportResult result = wordService.importWords(new BulkImportRequest(List.of(
                new WordRequest(Language.EN, "achieve", null, "đạt được", null, null, null, null),      // có sẵn trong từ mẫu
                new WordRequest(Language.EN, "resilient", "/rɪˈzɪl.jənt/", "kiên cường", null, null, "adjective", null),
                new WordRequest(Language.EN, "Resilient", null, "kiên cường", null, null, null, null),   // trùng trong cùng lô
                new WordRequest(Language.EN, "   ", null, "thiếu từ", null, null, null, null)),           // không hợp lệ
                true));
        assertThat(result.created()).isEqualTo(1);
        assertThat(result.duplicates()).isEqualTo(2);
        assertThat(result.invalid()).isEqualTo(1);
    }

    @Test
    void multipleChoiceQuizHasFourDistinctOptions() {
        List<QuizQuestion> questions = quizService.generate(Language.EN, QuizMode.MEANING, 10, null, false);
        assertThat(questions).hasSize(10);
        for (QuizQuestion q : questions) {
            assertThat(q.options()).hasSize(4).doesNotHaveDuplicates();
            assertThat(q.options().get(q.answerIndex())).isEqualTo(q.word().getMeaning());
        }
    }

    @Test
    void quizWithUnknownTagIsRejected() {
        assertThatThrownBy(() -> quizService.generate(Language.JA, QuizMode.TYPING, 5, "không-có-nhãn-này", false))
                .isInstanceOf(BadRequestException.class);
    }

    @Test
    void practiceSentencesAreCleanAndTranslated() {
        List<PracticeSentence> grammarSentences = practiceService.sentences(Language.JA, "GRAMMAR", 10, true);
        assertThat(grammarSentences).hasSize(10).allSatisfy(s -> {
            assertThat(s.text()).doesNotContain("[", "]", "{", "}", " ");
            assertThat(s.translation()).isNotBlank();
        });
        // các bài đọc mẫu có bản dịch khớp từng câu (tiếng Nhật đã có hơn 50 câu, server trả tối đa 50)
        assertThat(practiceService.sentences(Language.EN, "READING", 50, true)).hasSize(25);
        assertThat(practiceService.sentences(Language.JA, "READING", 50, true)).hasSize(50)
                .allSatisfy(s -> assertThat(s.sourceTitle()).doesNotContain("{"));
    }

    @Test
    void writingEntryCountsWordsAndCharacters() {
        WritingEntry en = writingService.create(new WritingRequest(Language.EN, "My day", "I like apples. They are sweet.", null, null));
        assertThat(en.getWordCount()).isEqualTo(6);
        WritingEntry ja = writingService.create(new WritingRequest(Language.JA, null, "私はりんごが好きです。", null, null));
        assertThat(ja.getWordCount()).isEqualTo(10);
    }

    @Test
    void apiReturnsJsonWithStatusAndIsoDates() throws Exception {
        mvc.perform(get("/api/words").param("lang", "JA").param("q", "たべる"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.content[0].term").value("食べる"))
                .andExpect(jsonPath("$.content[0].status").exists())
                .andExpect(jsonPath("$.content[0].dueDate").isString());
    }

    @Test
    void readingApiReturnsQuestionsAsArrays() throws Exception {
        mvc.perform(get("/api/reading").param("lang", "JA"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(10))
                .andExpect(jsonPath("$[0].questions[0].options.length()").value(4))
                .andExpect(jsonPath("$[0].questions[0].optionsText").doesNotExist());
    }

    @Test
    void practiceLogCountsTowardsSkillStats() throws Exception {
        mvc.perform(post("/api/practice/log")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"skill\":\"SPEAKING\",\"language\":\"EN\",\"items\":5,\"score\":80}"))
                .andExpect(status().isNoContent());
        Dashboard d = statsService.dashboard();
        assertThat(d.practiceToday()).isGreaterThanOrEqualTo(5);
        assertThat(d.skills()).anyMatch(s -> s.skill().equals("SPEAKING") && s.today() >= 5 && s.week() >= 5);
    }

    @Test
    void skillStatsCanBeLimitedToOneLanguage() throws Exception {
        long enBefore = listeningToday(statsService.dashboard(Language.EN));
        long jaBefore = listeningToday(statsService.dashboard(Language.JA));
        logPractice("LISTENING", "EN", 3);
        logPractice("LISTENING", "JA", 7);

        assertThat(listeningToday(statsService.dashboard(Language.EN))).isEqualTo(enBefore + 3);
        assertThat(listeningToday(statsService.dashboard(Language.JA))).isEqualTo(jaBefore + 7);
        // tiếng Anh không có Kanji
        assertThat(statsService.dashboard(Language.EN).skills()).noneMatch(s -> s.skill().equals("KANJI"));

        mvc.perform(get("/api/stats").param("lang", "JA"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.skills[?(@.skill == 'KANJI')]").exists());
        mvc.perform(get("/api/stats").param("lang", "XX"))
                .andExpect(status().isBadRequest());
    }

    private void logPractice(String skill, String lang, int items) throws Exception {
        mvc.perform(post("/api/practice/log")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"skill\":\"" + skill + "\",\"language\":\"" + lang + "\",\"items\":" + items + ",\"score\":80}"))
                .andExpect(status().isNoContent());
    }

    private static long listeningToday(Dashboard d) {
        return d.skills().stream().filter(s -> s.skill().equals("LISTENING")).findFirst().orElseThrow().today();
    }

    @Test
    void apiValidationMessageIsReadable() throws Exception {
        mvc.perform(post("/api/words")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"language\":\"EN\",\"term\":\"hello\",\"meaning\":\"\"}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value("Hãy nhập nghĩa của từ"))
                .andExpect(jsonPath("$.errors.meaning").exists());
    }

    @Test
    void kanjiAreSeededAndLookedUpInOrder() {
        assertThat(kanjiService.list(null, null, null)).hasSizeGreaterThanOrEqualTo(90);
        assertThat(kanjiService.lookup("学校へ行きます")).extracting(Kanji::getCharacter).containsExactly("学", "校", "行");

        Kanji gaku = kanjiService.lookup("学").getFirst();
        assertThat(gaku.getHanViet()).isEqualTo("HỌC");
        assertThat(gaku.getStrokes()).isEqualTo(8);
        assertThat(gaku.getExamples()).contains("学校 | がっこう | trường học");
        // gõ âm Hán Việt không dấu vẫn tìm được
        assertThat(kanjiService.list(null, null, "hoc")).extracting(Kanji::getCharacter).contains("学");
    }

    @Test
    void duplicateOrInvalidKanjiIsRejected() {
        assertThatThrownBy(() -> kanjiService.create(new KanjiRequest("学", "HỌC", "học", null, null, 8, "N5", null, null)))
                .isInstanceOf(BadRequestException.class);
        assertThatThrownBy(() -> kanjiService.create(new KanjiRequest("a", null, "chữ a", null, null, null, null, null, null)))
                .isInstanceOf(BadRequestException.class);
    }

    @Test
    void kanjiCardsAreReviewedAndCounted() {
        List<ReviewCard> due = reviewService.dueCards(Language.JA);
        ReviewCard card = due.stream().filter(c -> c.type().equals("KANJI")).findFirst().orElseThrow();
        assertThat(card.kanji().getHanViet()).isNotBlank();

        ReviewCard after = reviewService.review(ItemType.KANJI, card.kanji().getId(), SrsScheduler.GOOD);
        assertThat(after.kanji().getIntervalDays()).isEqualTo(1);

        Dashboard d = statsService.dashboard();
        Dashboard.LanguageStats ja = d.languages().stream().filter(l -> l.language() == Language.JA).findFirst().orElseThrow();
        assertThat(ja.kanjiTotal()).isGreaterThanOrEqualTo(90);
        assertThat(d.skills()).anyMatch(s -> s.skill().equals("KANJI") && s.today() >= 1);
        assertThat(reviewService.dueCards(Language.EN)).noneMatch(c -> c.type().equals("KANJI"));
    }

    @Test
    void strokeOrderIsServedFromCacheAndFailsGracefullyOffline() throws Exception {
        Path dir = Path.of("target/test-kanjivg");
        Files.createDirectories(dir);
        Files.writeString(dir.resolve("05b66.svg"), KanjiStrokeServiceTest.SAMPLE_SVG);

        mvc.perform(get("/api/kanji/strokes").param("char", "学"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.strokes.length()").value(2))
                .andExpect(jsonPath("$.numbers[0].n").value(1));
        mvc.perform(get("/api/kanji/strokes").param("char", "犬"))      // chưa có trong cache, không có mạng
                .andExpect(status().isServiceUnavailable())
                .andExpect(jsonPath("$.message").exists());
        mvc.perform(get("/api/kanji/strokes").param("char", "ab"))
                .andExpect(status().isBadRequest());
    }

    /** Chạy trên máy: không có đăng nhập, ghi dữ liệu không cần CSRF token, giao diện coi người dùng là chủ app. */
    @Test
    void localModeNeedsNoLogin() throws Exception {
        mvc.perform(get("/api/auth/me"))
                .andExpect(jsonPath("$.authEnabled").value(false))
                .andExpect(jsonPath("$.authenticated").value(true));
        mvc.perform(get("/actuator/info")).andExpect(jsonPath("$.app.version").value("dev"));
    }

    @Test
    void grammarReviewRouteRejectsUnknownType() throws Exception {
        mvc.perform(post("/api/review/sentence/1")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"rating\":3}"))
                .andExpect(status().isBadRequest());
    }
}
