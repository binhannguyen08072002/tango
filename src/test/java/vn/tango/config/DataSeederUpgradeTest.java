package vn.tango.config;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import vn.tango.model.AppSettings;
import vn.tango.model.GrammarPoint;
import vn.tango.model.Kanji;
import vn.tango.model.Language;
import vn.tango.repository.AppSettingsRepository;
import vn.tango.repository.GrammarPointRepository;
import vn.tango.repository.KanjiRepository;

import java.util.ArrayList;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;

/** Nâng cấp dữ liệu mẫu lên bản 5 trên một CSDL đang ở bản 4 (giống máy người dùng). */
@SpringBootTest(properties = {
        "spring.datasource.url=jdbc:h2:mem:upgrade-test;DB_CLOSE_DELAY=-1",
        "tango.kanjivg.cache-dir=target/test-kanjivg",
        "tango.kanjivg.urls=http://127.0.0.1:9/"
})
class DataSeederUpgradeTest {

    @Autowired DataSeeder seeder;
    @Autowired GrammarPointRepository grammar;
    @Autowired KanjiRepository kanji;
    @Autowired AppSettingsRepository settings;

    @Test
    void updatesUntouchedSeedContentKeepsYourEditsAndAddsMissingPoints() throws Exception {
        // CSDL như sau khi chạy bản 4: ngữ pháp và chữ Hán lấy từ bản mẫu cũ
        grammar.deleteAll();
        kanji.deleteAll();
        List<GrammarPoint> old = new ArrayList<>(DataSeeder.grammarFrom("seed/legacy/grammar-ja.v4.txt", Language.JA));
        old.addAll(DataSeeder.grammarFrom("seed/legacy/n5-grammar.v4.txt", Language.JA));
        GrammarPoint mine = new GrammarPoint();                   // mẫu bạn tự tạo
        mine.setLanguage(Language.JA);
        mine.setTitle("Mẫu của tôi");
        mine.setMeaning("nghĩa tôi tự viết");
        old.add(mine);
        grammar.saveAll(old);
        kanji.saveAll(DataSeeder.kanjiFrom("seed/legacy/kanji-n5.v4.txt"));

        // bạn đã sửa nghĩa của 〜も và thêm một câu ví dụ riêng cho 〜を
        GrammarPoint mo = byTitle("〜も (cũng)");
        mo.setMeaning("Cũng (tôi tự ghi chú)");
        GrammarPoint wo = byTitle("〜を (tân ngữ của động từ)");
        wo.setExamples(wo.getExamples() + "\n私{わたし}は 本{ほん}[を/が/に] 読{よ}みます。 | Tôi đọc sách.");
        grammar.saveAll(List.of(mo, wo));
        // đã ôn chữ 水 vài lần
        Kanji water = kanji.findAll().stream().filter(k -> k.getCharacter().equals("水")).findFirst().orElseThrow();
        water.setRepetitions(3);
        kanji.save(water);

        AppSettings s = settings.findById(AppSettings.SINGLETON_ID).orElseGet(AppSettings::new);
        s.setSeedVersion(4);
        settings.save(s);

        seeder.run(null);

        // mẫu chưa sửa: đủ 3 câu ví dụ, có nhãn bài Minna
        GrammarPoint kara = byTitle("〜から〜まで (từ … đến …)");
        assertThat(kara.getExamples().lines()).hasSize(3);
        assertThat(kara.getTags()).contains("Minna 4");
        assertThat(byTitle("〜の (của, thuộc về)").getExamples()).contains("ミラーさん").doesNotContain("会社{かいしゃ}の 人{ひと}[です");
        assertThat(byTitle("〜たことがあります").getLevel()).isEqualTo("N5");

        // phần bạn đã sửa được giữ nguyên; câu ví dụ của bạn vẫn còn, câu mới được thêm vào
        GrammarPoint mo2 = byTitle("〜も (cũng)");
        assertThat(mo2.getMeaning()).isEqualTo("Cũng (tôi tự ghi chú)");
        assertThat(mo2.getExamples().lines()).hasSize(3);
        GrammarPoint wo2 = byTitle("〜を (tân ngữ của động từ)");
        assertThat(wo2.getExamples()).contains("私{わたし}は 本{ほん}[を/が/に] 読{よ}みます。");
        assertThat(wo2.getExamples().lines()).hasSize(4);
        assertThat(byTitle("Mẫu của tôi").getMeaning()).isEqualTo("nghĩa tôi tự viết");

        // mẫu còn thiếu trong sách được thêm vào, mỗi tiêu đề chỉ có một
        assertThat(byTitle("〜たら").getExamples().lines()).hasSize(3);
        assertThat(byTitle("〜てあげます・〜てもらいます・〜てくれます")).isNotNull();
        assertThat(grammar.findAll().stream().map(GrammarPoint::getTitle).distinct().count()).isEqualTo(grammar.count());

        // chữ Hán: thêm từ ghép, giữ tiến độ ôn
        Kanji water2 = kanji.findAll().stream().filter(k -> k.getCharacter().equals("水")).findFirst().orElseThrow();
        assertThat(water2.getExamples()).contains("水泳 | すいえい | bơi lội");
        assertThat(water2.getRepetitions()).isEqualTo(3);
        assertThat(settings.findById(AppSettings.SINGLETON_ID).orElseThrow().getSeedVersion()).isEqualTo(DataSeeder.SEED_VERSION);

        // chạy lại lần nữa không thay đổi gì
        long count = grammar.count();
        s = settings.findById(AppSettings.SINGLETON_ID).orElseThrow();
        s.setSeedVersion(4);
        settings.save(s);
        seeder.run(null);
        assertThat(grammar.count()).isEqualTo(count);
        assertThat(byTitle("〜を (tân ngữ của động từ)").getExamples().lines()).hasSize(4);
    }

    private GrammarPoint byTitle(String title) {
        return grammar.findAll().stream()
                .filter(g -> g.getLanguage() == Language.JA && g.getTitle().equals(title))
                .findFirst().orElse(null);
    }
}
