package vn.tango;

import org.flywaydb.core.Flyway;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.condition.EnabledIfEnvironmentVariable;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import vn.tango.repository.GrammarPointRepository;
import vn.tango.repository.KanjiRepository;
import vn.tango.repository.WordRepository;

import static org.assertj.core.api.Assertions.assertThat;

/**
 * Chạy app trên PostgreSQL thật, giống hệt production: Flyway tạo bảng, Hibernate chỉ "validate".
 *
 * Bắt được lỗi mà test trên H2 không thấy:
 *  - thêm field vào entity nhưng quên viết migration -> Hibernate validate báo lệch, context không khởi động;
 *  - migration viết sai cú pháp PostgreSQL -> Flyway báo lỗi;
 *  - câu lệnh chỉ chạy được trên H2 -> DataSeeder lỗi khi nạp dữ liệu mẫu.
 *
 * Chỉ chạy khi có biến TEST_POSTGRES_URL (CI có sẵn một container PostgreSQL), máy không có PostgreSQL thì bỏ qua.
 * Chạy trên máy:  TEST_POSTGRES_URL=jdbc:postgresql://localhost:5432/tango_test TEST_POSTGRES_USER=... mvn test
 */
@SpringBootTest(properties = {
        "spring.flyway.enabled=true",
        "spring.jpa.hibernate.ddl-auto=validate",
})
@EnabledIfEnvironmentVariable(named = "TEST_POSTGRES_URL", matches = ".+")
class PostgresMigrationTest {

    @DynamicPropertySource
    static void postgres(DynamicPropertyRegistry registry) {
        registry.add("spring.datasource.url", () -> System.getenv("TEST_POSTGRES_URL"));
        registry.add("spring.datasource.username", () -> System.getenv().getOrDefault("TEST_POSTGRES_USER", "postgres"));
        registry.add("spring.datasource.password", () -> System.getenv().getOrDefault("TEST_POSTGRES_PASSWORD", ""));
    }

    @Autowired Flyway flyway;
    @Autowired WordRepository words;
    @Autowired GrammarPointRepository grammar;
    @Autowired KanjiRepository kanji;

    @Test
    void migrationsDaChayHetVaKhopVoiEntity() {
        // Context khởi động được nghĩa là Hibernate validate đã thấy bảng khớp entity
        assertThat(flyway.info().pending()).as("migration chưa chạy").isEmpty();
        assertThat(flyway.info().current()).isNotNull();
    }

    @Test
    void duLieuMauNapDuocTrenPostgres() {
        assertThat(words.count()).isGreaterThan(600);
        assertThat(grammar.count()).isGreaterThan(80);
        assertThat(kanji.count()).isGreaterThan(100);
    }
}
