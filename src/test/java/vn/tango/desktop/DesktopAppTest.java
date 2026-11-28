package vn.tango.desktop;

import org.junit.jupiter.api.Test;

import java.awt.image.BufferedImage;
import java.nio.file.Path;

import static org.assertj.core.api.Assertions.assertThat;

class DesktopAppTest {

    @Test
    void putsDatabaseStrokeCacheAndLogInTheDataFolder() {
        String[] args = DesktopApp.withDataArgs(new String[] {"--server.port=8080"}, Path.of("D:", "Hoc", "data"));

        assertThat(args).containsExactly(
                "--spring.datasource.url=jdbc:h2:file:D:/Hoc/data/tango",
                "--tango.kanjivg.cache-dir=D:/Hoc/data/kanjivg",
                "--logging.file.name=D:/Hoc/data/logs/tango.log",
                "--server.port=8080");
    }

    @Test
    void keepsWhatIsGivenOnTheCommandLine() {
        String[] args = DesktopApp.withDataArgs(new String[] {"--spring.datasource.url=jdbc:h2:mem:x"}, Path.of("D:", "data"));

        assertThat(args).contains("--spring.datasource.url=jdbc:h2:mem:x")
                .noneMatch(a -> a.startsWith("--spring.datasource.url=jdbc:h2:file:"));
    }

    @Test
    void drawsTheAppIcon() {
        BufferedImage icon = DesktopApp.tile(32);

        assertThat(icon.getWidth()).isEqualTo(32);
        assertThat(icon.getRGB(16, 2) & 0xFFFFFF).isEqualTo(0xEB6834);          // nền cam
        assertThat(icon.getRGB(0, 0) >>> 24).isLessThan(128);                    // góc bo tròn trong suốt
    }
}
