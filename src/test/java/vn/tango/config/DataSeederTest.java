package vn.tango.config;

import org.junit.jupiter.api.Test;
import vn.tango.model.Kanji;
import vn.tango.model.ReadingQuestion;

import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;

class DataSeederTest {

    @Test
    void parsesBlocksWithMultiLineAndRepeatedFields() {
        List<DataSeeder.Block> blocks = DataSeeder.parseBlocks(List.of(
                "# ghi chú",
                "## Bài 1",
                "level: A2",
                "content:",
                "Đoạn một.",
                "Đoạn hai.",
                "question: Q1 | A | B | 2 | giải thích",
                "question: Q2 | A | B | C | 1",
                "## Bài 2",
                "example: câu 1 | nghĩa 1",
                "example: câu 2 | nghĩa 2"));

        assertThat(blocks).hasSize(2);
        assertThat(blocks.get(0).title()).isEqualTo("Bài 1");
        assertThat(blocks.get(0).get("level")).isEqualTo("A2");
        assertThat(blocks.get(0).get("content")).isEqualTo("Đoạn một.\nĐoạn hai.");
        assertThat(blocks.get(0).list("question")).hasSize(2);
        assertThat(blocks.get(1).list("example")).containsExactly("câu 1 | nghĩa 1", "câu 2 | nghĩa 2");
    }

    @Test
    void parsesQuestionLine() {
        ReadingQuestion q = DataSeeder.parseQuestion("How? | By car | By bus | By train | 2 | \"take the bus\"");
        assertThat(q).isNotNull();
        assertThat(q.getQuestion()).isEqualTo("How?");
        assertThat(q.getOptions()).containsExactly("By car", "By bus", "By train");
        assertThat(q.getAnswer()).isEqualTo(1);
        assertThat(q.getExplanation()).isEqualTo("\"take the bus\"");
    }

    @Test
    void parsesKanjiLine() {
        Kanji k = DataSeeder.parseKanji("学 | HỌC | học | ガク | まな(ぶ) | 8 | N5 | 学校:がっこう:trường học; 大学:だいがく:đại học");
        assertThat(k).isNotNull();
        assertThat(k.getCharacter()).isEqualTo("学");
        assertThat(k.getHanViet()).isEqualTo("HỌC");
        assertThat(k.getOnyomi()).isEqualTo("ガク");
        assertThat(k.getKunyomi()).isEqualTo("まな(ぶ)");
        assertThat(k.getStrokes()).isEqualTo(8);
        assertThat(k.getLevel()).isEqualTo("N5");
        assertThat(k.getExamples()).isEqualTo("学校 | がっこう | trường học\n大学 | だいがく | đại học");

        Kanji noKun = DataSeeder.parseKanji("百 | BÁCH | trăm | ヒャク |  | 6 | N5 | 百円:ひゃくえん:100 yên");
        assertThat(noKun.getKunyomi()).isNull();
        assertThat(DataSeeder.parseKanji("# ghi chú")).isNull();
    }

    @Test
    void rejectsQuestionWithBadAnswer() {
        assertThat(DataSeeder.parseQuestion("How? | A | B | 5")).isNull();
        assertThat(DataSeeder.parseQuestion("How? | A")).isNull();
    }
}
