# Tango 単語 — web học tiếng Anh & tiếng Nhật

**Dùng thử:** https://tango-cno8.onrender.com (gói miễn phí: server ngủ khi không ai dùng, lần mở đầu chờ khoảng 1–2 phút)

Ứng dụng web cá nhân để học **từ vựng, ngữ pháp, Kanji** và luyện **nghe, nói, đọc, viết** cho tiếng Anh và tiếng Nhật.
Backend **Java 21 + Spring Boot 4.1** (REST API), giao diện **AngularJS 1.8**, dữ liệu **PostgreSQL** khi chạy production và **H2** khi chạy trên máy.
Có thuật toán ôn tập ngắt quãng **SM-2** (giống Anki), máy chấm chữ Hán viết tay theo thứ tự nét và bộ dữ liệu JLPT N5.

| Ôn tập (SM-2) | Luyện viết Kanji, máy chấm theo thứ tự nét |
|---|---|
| ![Màn Ôn tập](docs/screenshot-review.png) | ![Luyện viết Kanji](docs/screenshot-kanji-write.png) |

| | |
|---|---|
| **Backend** | Java 21, Spring Boot 4.1 (Web MVC, Data JPA, Validation, Security, Actuator), PostgreSQL + Flyway, H2 |
| **Frontend** | AngularJS 1.8 (SPA), Web Speech API (đọc và nhận dạng giọng nói) |
| **Hạ tầng** | Docker (multi-stage, chạy non-root), GitHub Actions → GHCR, Render + Neon PostgreSQL; có hướng dẫn Nginx + systemd trên Ubuntu |
| **Quy mô** | khoảng 4.700 dòng Java, 10 nhóm REST API, 10 entity, **61 test** (unit + integration, có test trên PostgreSQL thật và test đăng nhập) |

## Kiến trúc

```mermaid
flowchart LR
    B["Trình duyệt<br/>AngularJS SPA"] -- "REST /api/*" --> C["Controller<br/>@Valid · DTO record"]
    C --> S["Service<br/>@Transactional · SM-2"]
    S --> R["Repository<br/>Spring Data JPA"]
    R --> H[("H2<br/>data/tango.mv.db")]
    S -- "lần đầu mở chữ" --> K["KanjiVG<br/>(GitHub raw)"]
    S -- "lần sau" --> D[("cache<br/>data/kanjivg/")]
```

Tách lớp rõ ràng: **controller** chỉ nhận request và validate, **service** giữ nghiệp vụ và transaction,
**repository** làm việc với database. Dữ liệu vào và ra API là `record` (19 DTO), không trả thẳng entity.

## Điểm kỹ thuật đáng chú ý

**1. Thuật toán ôn tập SM-2** · [`SrsScheduler`](src/main/java/vn/tango/service/SrsScheduler.java)
Sau mỗi lần ôn, người học chấm *Quên / Khó / Nhớ / Dễ*. Thuật toán tính khoảng cách tới lần ôn sau và hệ số dễ của thẻ:
từ khó gặp lại thường xuyên, từ dễ thưa dần. Viết thành hàm thuần (không phụ thuộc Spring) nên test độc lập được (8 test:
khoảng cách tăng đúng thứ tự, hệ số dễ không xuống dưới 1,3, khoảng cách có trần 10 năm…).
Từ vựng, ngữ pháp và Kanji dùng chung lớp cha `SrsItem` (`@MappedSuperclass`), nên một màn ôn tập xử lý được cả ba loại.

**2. Xử lý lỗi thống nhất** · [`ApiExceptionHandler`](src/main/java/vn/tango/exception/ApiExceptionHandler.java)
`@RestControllerAdvice` đổi mọi lỗi thành JSON cùng một dạng với đúng mã HTTP: 404 không tìm thấy, 400 dữ liệu sai
(kèm thông báo validate dễ đọc), 503 khi dịch vụ ngoài không truy cập được.

**3. Gọi dịch vụ ngoài có cache và dự phòng** · [`KanjiStrokeService`](src/main/java/vn/tango/service/KanjiStrokeService.java)
Thứ tự nét chữ Hán lấy từ KanjiVG. Lần đầu tải về từ GitHub (có nguồn dự phòng), lưu cache ra đĩa bằng **file tạm + `ATOMIC_MOVE`**
nên không bao giờ để lại file cache hỏng giữa chừng. Lần sau dùng được khi mất mạng. Không tải được thì trả 503 và giao diện
quay về cách tự chấm, các phần khác của app vẫn chạy. Dữ liệu SVG được lọc trước khi trả cho trình duyệt (có test bỏ path không an toàn).

**4. Nâng cấp dữ liệu mẫu không làm mất dữ liệu người dùng** · [`DataSeeder`](src/main/java/vn/tango/config/DataSeeder.java)
Khi bản mới có dữ liệu mẫu tốt hơn, app so từng mục với bản mẫu cũ (`seed/legacy/`): mục người dùng **chưa sửa** thì cập nhật,
mục **đã sửa** thì giữ nguyên, mục còn thiếu thì thêm; tiến độ ôn tập giữ nguyên. Có integration test riêng cho trường hợp này.

**5. Truy vấn và nhập dữ liệu**
17 truy vấn `@Query`, lọc và phân trang danh sách. Nhập nhiều từ một lúc (dán từ Excel hoặc CSV): bỏ qua dòng trùng và dòng sai,
trả về số từ đã thêm, số từ trùng và số dòng không hợp lệ. Xuất CSV.

**6. Đóng gói và triển khai theo nhiều cách**
- File jar chạy độc lập (`java -jar`).
- Docker image 2 bước (build bằng Maven, chạy bằng JRE), user không phải root, dữ liệu nằm trong volume.
- Chạy sau **Nginx (reverse proxy) + systemd** trên Ubuntu: [hướng dẫn](deploy/HUONG-DAN-DEPLOY-MAY-AO.md).
- Ứng dụng desktop cho Windows đóng gói bằng `jpackage`, chạy ở khay hệ thống ([`desktop/`](desktop/)).

## Chạy thử

**Bằng Docker** (chỉ cần Docker):

```bash
docker compose up --build
```

Mở <http://localhost:8080>. Dữ liệu lưu trong volume `tango-data`, xoá container không mất dữ liệu.

**Bằng Maven** (cần JDK 21, Maven 3.9+):

```bash
mvn spring-boot:run     # chạy dev
mvn test                # chạy toàn bộ test (2 test PostgreSQL tự bỏ qua nếu không đặt TEST_POSTGRES_URL)
mvn package && java -jar target/tango-1.0.0.jar
```

Dùng Chrome hoặc Edge để có giọng đọc và nhận dạng giọng nói.

## Kiểm thử

| Test | Kiểm tra gì |
|---|---|
| [`TangoApplicationTests`](src/test/java/vn/tango/TangoApplicationTests.java) (19) | Integration test với MockMvc và H2 in-memory: luồng ôn thẻ và đếm tiến độ, nhập từ bỏ qua dòng trùng, validate trả thông báo dễ đọc, JSON trả ngày theo ISO, thống kê theo ngôn ngữ, Kanji khi mất mạng |
| [`SrsSchedulerTest`](src/test/java/vn/tango/service/SrsSchedulerTest.java) (8) | Thuật toán SM-2 |
| [`DataSeederTest`](src/test/java/vn/tango/config/DataSeederTest.java), [`DataSeederUpgradeTest`](src/test/java/vn/tango/config/DataSeederUpgradeTest.java) (5) | Đọc file dữ liệu mẫu, nâng cấp giữ nguyên phần người dùng đã sửa |
| [`KanjiStrokeServiceTest`](src/test/java/vn/tango/service/KanjiStrokeServiceTest.java), [`TextUtilsTest`](src/test/java/vn/tango/service/TextUtilsTest.java), [`DesktopAppTest`](src/test/java/vn/tango/desktop/DesktopAppTest.java) (12) | Đọc SVG nét chữ, tìm kiếm không dấu, tham số bản desktop |
| [`SecurityTest`](src/test/java/vn/tango/security/SecurityTest.java) (7), [`BrowserFlowTest`](src/test/java/vn/tango/security/BrowserFlowTest.java) (1), [`AuthUnitTest`](src/test/java/vn/tango/security/AuthUnitTest.java) (7) | Khách chỉ xem, chủ app đăng nhập mới ghi được, thiếu CSRF token bị chặn, cookie ghi nhớ đăng nhập, khoá khi đăng nhập sai nhiều lần. `BrowserFlowTest` chạy server thật và đi đúng đường của trình duyệt: nhận cookie, gửi header, token đổi sau khi đăng nhập |
| [`PostgresMigrationTest`](src/test/java/vn/tango/PostgresMigrationTest.java) (2) | Chạy trên PostgreSQL thật (CI): Flyway tạo bảng, Hibernate kiểm tra khớp entity, nạp dữ liệu mẫu |

## CI/CD

[GitHub Actions](.github/workflows/ci.yml) chạy mỗi lần push lên `main` (pull request chỉ chạy bước 1 và build thử bước 2):

```
push main ─▶ Test ─▶ Image ─▶ Deploy ─▶ chờ bản mới chạy ─▶ smoke test ─┬─ qua: gắn nhãn production
             H2 +    sha-<commit>  deploy hook                          └─ hỏng: quay lại bản production trước
             PostgreSQL 18   trên GHCR    của Render
```

1. **Test:** `mvn verify` chạy toàn bộ test trên H2, kèm một container **PostgreSQL 18** (cùng phiên bản với Neon) cho
   [`PostgresMigrationTest`](src/test/java/vn/tango/PostgresMigrationTest.java).
2. **Image:** build Docker image và đẩy lên GitHub Container Registry với nhãn `sha-<commit>` (bất biến) và `latest`.
   Phiên bản được gắn vào image, xem ở `/actuator/info`.
3. **Deploy** (môi trường `production` trên GitHub, secret `RENDER_DEPLOY_HOOK_URL`: link riêng của Render, chỉ deploy được đúng service này):
   - Gọi deploy hook của Render với đúng image `sha-<commit>` vừa test: build một lần, deploy đúng thứ đã test.
   - Chờ `/actuator/info` báo phiên bản mới. Render chạy bản mới cạnh bản cũ, health check qua mới chuyển người dùng sang.
   - Smoke test từ bên ngoài: health `UP`, đủ dữ liệu Kanji, trang chủ tải được, khách ghi dữ liệu phải bị 401.
   - Qua hết thì gắn nhãn `production` cho image. Cài đặt image của Render trỏ vào nhãn này, nên mỗi khi Render tự deploy
     lại (đổi biến môi trường, bấm Manual Deploy) nó luôn lấy bản tốt gần nhất.
   - Hỏng thì gọi lại deploy hook không kèm image: Render chạy nhãn `production`, tức bản tốt trước đó. Job báo đỏ.

Production chạy profile `prod` ([application-prod.properties](src/main/resources/application-prod.properties)):
PostgreSQL, cấu trúc bảng do [Flyway](src/main/resources/db/migration) quản lý, cấu hình đọc từ biến môi trường,
health check ở `/actuator/health`.

| Biến môi trường trên Render | Ý nghĩa |
|---|---|
| `SPRING_PROFILES_ACTIVE` | `prod` |
| `JDBC_DATABASE_URL`, `JDBC_DATABASE_USERNAME`, `JDBC_DATABASE_PASSWORD` | kết nối PostgreSQL (Neon) |
| `TANGO_OWNER_USERNAME` | tên đăng nhập của chủ app |
| `TANGO_OWNER_PASSWORD_HASH` | mật khẩu **đã băm**, tạo bằng `java -jar target/tango-1.0.0.jar hash-password` |

## Bảo mật (bản production)

- **Khách xem, chủ app sửa:** mọi request `GET` mở cho tất cả; `POST`, `PUT`, `DELETE` cần đăng nhập
  ([`SecurityConfig`](src/main/java/vn/tango/security/SecurityConfig.java)). Chạy trên máy thì tắt đăng nhập như trước.
- **Session cookie thay vì JWT:** giao diện và API cùng một địa chỉ, cookie `HttpOnly` nên JavaScript không đọc được.
  Cookie ghi nhớ đăng nhập 30 ngày, được ký bằng khoá bí mật, nên server khởi động lại vẫn không phải đăng nhập lại.
- **CSRF:** server đặt cookie `XSRF-TOKEN`, AngularJS tự gửi lại trong header `X-XSRF-TOKEN`. Trang web lạ không đọc được
  cookie đó nên không giả được request.
- **Mật khẩu:** chỉ lưu chuỗi băm BCrypt trong biến môi trường. Thiếu biến hoặc dán nhầm mật khẩu gốc thì app không khởi động.
- **Chống dò mật khẩu:** sai 5 lần trong 15 phút thì khoá IP đó; tổng 30 lần thì khoá mọi IP (HTTP 429).

## Cấu trúc thư mục

```
src/main/java/vn/tango/
├── controller/   REST API /api/... (10 controller)
├── service/      nghiệp vụ: SrsScheduler (SM-2), Review, Word, Grammar, Kanji, KanjiStroke, Reading, Writing, Quiz, Stats
├── repository/   Spring Data JPA
├── model/        entity (Word, GrammarPoint, Kanji kế thừa SrsItem; ReviewLog, PracticeLog, DailyStat…)
├── dto/          dữ liệu vào / ra của API (record)
├── exception/    lỗi trả về dạng JSON
├── config/       DataSeeder: nạp và nâng cấp dữ liệu mẫu
├── security/     đăng nhập, CSRF, chống dò mật khẩu, công cụ băm mật khẩu
└── desktop/      chạy như ứng dụng Windows (khay hệ thống)
src/main/resources/
├── seed/         dữ liệu mẫu dạng text: từ vựng, ngữ pháp, bài đọc, Kanji N5
└── static/       giao diện AngularJS (mỗi trang một controller + view)
deploy/           hướng dẫn deploy lên Ubuntu (Nginx + systemd + UFW)
docs/             hướng dẫn chi tiết tính năng
```

Danh sách API và hướng dẫn dùng từng tính năng: [docs/HUONG-DAN-CHI-TIET.md](docs/HUONG-DAN-CHI-TIET.md).

## Dùng AI trong dự án

Dự án được viết cùng **Claude Code**. Cách tôi làm việc với AI:

- **Tôi quyết định:** tính năng nào, dữ liệu lưu thế nào, chia lớp ra sao, chọn H2 vì app chạy trên một máy.
- **AI viết code theo yêu cầu, tôi đọc lại và chạy thử** từng tính năng trước khi giữ lại.
- **Test là lưới an toàn:** những phần dễ sai (SM-2, nhập dữ liệu, nâng cấp dữ liệu mẫu) đều có test, sửa code xong chạy lại `mvn test`.

## Giới hạn hiện tại và hướng phát triển

- App dành cho **một người dùng** (chủ app). Muốn nhiều người dùng: bảng user, gắn dữ liệu theo user, đăng ký tài khoản.
- Bộ đếm đăng nhập sai và session nằm trong bộ nhớ, hợp với một máy chủ. Chạy nhiều máy thì chuyển sang Redis hoặc database.
- Gói miễn phí của Render ngủ sau 15 phút không dùng, lần mở đầu chờ 1–2 phút.

## Nguồn dữ liệu

- Thứ tự nét chữ Hán: [KanjiVG](https://kanjivg.tagaini.net) © Ulrich Apel, giấy phép [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/).
- Câu hỏi thi thử N5 là câu soạn theo dạng đề, không phải đề thi thật.
- Trang "Đề JLPT chính thức" chỉ mở link tới [jlpt.jp](https://www.jlpt.jp/samples/sampleindex.html). File đáp án dùng để tự học
  **không có trong repo** vì bản quyền thuộc Japan Foundation và JEES.
