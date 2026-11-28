package vn.tango.service;

import org.junit.jupiter.api.Test;
import vn.tango.model.Language;

import static org.assertj.core.api.Assertions.assertThat;

class TextUtilsTest {

    @Test
    void parsesEnglishGrammarExample() {
        String[] ex = TextUtils.parseExample("She [drinks/drink/drinking] coffee every morning. | Sáng nào cô ấy cũng uống cà phê.", Language.EN);
        assertThat(ex[0]).isEqualTo("She drinks coffee every morning.");
        assertThat(ex[1]).isEqualTo("Sáng nào cô ấy cũng uống cà phê.");
    }

    @Test
    void parsesJapaneseGrammarExampleWithFuriganaAndChunks() {
        String[] ex = TextUtils.parseExample("ここで 写真{しゃしん}を [撮{と}ってもいいですか/撮{と}るもいいですか]。 | Tôi chụp ảnh ở đây được không?", Language.JA);
        assertThat(ex[0]).isEqualTo("ここで写真を撮ってもいいですか。");
        assertThat(ex[1]).isEqualTo("Tôi chụp ảnh ở đây được không?");
    }

    @Test
    void exampleWithoutTranslation() {
        String[] ex = TextUtils.parseExample("I have lived here since 2015.", Language.EN);
        assertThat(ex[0]).isEqualTo("I have lived here since 2015.");
        assertThat(ex[1]).isNull();
    }

    @Test
    void splitsSentencesWithoutBreakingAbbreviations() {
        assertThat(TextUtils.splitSentences("The train leaves at 7 a.m. every day. Then we go home!\n今日は暑いですね。明日は雨です。"))
                .containsExactly("The train leaves at 7 a.m. every day.", "Then we go home!", "今日は暑いですね。", "明日は雨です。");
        assertThat(TextUtils.splitSentences("Tôi dậy lúc sáu giờ. Đầu tiên, tôi uống nước."))
                .containsExactly("Tôi dậy lúc sáu giờ.", "Đầu tiên, tôi uống nước.");
    }

    @Test
    void countsWordsAndJapaneseCharacters() {
        assertThat(TextUtils.countWords("I don't like rainy days.", Language.EN)).isEqualTo(5);
        assertThat(TextUtils.countWords("私{わたし}はりんごが好{す}きです。", Language.JA)).isEqualTo(10);
        assertThat(TextUtils.countWords("   ", Language.EN)).isZero();
    }

    @Test
    void stripsFurigana() {
        assertThat(TextUtils.stripRuby("毎朝{まいあさ}六時{ろくじ}に起{お}きます")).isEqualTo("毎朝六時に起きます");
    }
}
