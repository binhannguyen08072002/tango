# Tango 単語: hướng dẫn chi tiết

> Tổng quan kỹ thuật, kiến trúc và cách chạy nhanh nằm ở [README](../README.md). File này mô tả đầy đủ tính năng và cách dùng.

Website cá nhân giúp học **tiếng Anh** và **tiếng Nhật**: từ vựng, ngữ pháp, **Kanji** và luyện đủ **4 kỹ năng nghe, nói, đọc, viết**.
Viết bằng **Java (Spring Boot 4.1)** cho REST API và **AngularJS 1.8** cho giao diện.

## Tính năng

### Học từng ngôn ngữ riêng
Ở đầu menu (trên điện thoại là đầu trang) có nút **Đang học: Tiếng Anh / Tiếng Nhật**. Chọn ngôn ngữ nào thì mọi trang
(Ôn tập, Từ vựng, Ngữ pháp, Nghe, Nói, Đọc, Viết, Kiểm tra, Tổng quan) chỉ hiện nội dung của ngôn ngữ đó, thêm từ / mẫu câu / bài đọc
mới cũng vào đúng ngôn ngữ đó. **Bảng Kana, Kanji**, **Thi thử JLPT N5** và **Đề JLPT chính thức** chỉ có khi học tiếng Nhật.
Lựa chọn được nhớ lại cho lần mở sau. Riêng mục tiêu hôm nay, chuỗi ngày học và biểu đồ hoạt động tính chung cho cả hai ngôn ngữ.

### Học
| Trang | Làm được gì |
|---|---|
| **Ôn tập** | **Lặp lại ngắt quãng SM-2** (giống Anki) cho cả **từ vựng, ngữ pháp và Kanji**, **máy chấm** rồi tự đánh giá *Quên / Khó / Nhớ* để xếp lịch ôn. **Từ vựng**: thấy nghĩa tiếng Việt → gõ từ (tiếng Nhật gõ chữ Hán, kana hoặc romaji), rồi thấy từ → gõ nghĩa tiếng Việt (gõ không dấu vẫn được, chỉ cần đúng một nghĩa); chọn được hai chiều hoặc một chiều. **Kanji**: viết lại chữ theo âm Hán Việt và nghĩa, rồi viết cả **từ ghép** có chữ đó (水 → 水泳 すいえい, 花 → 花火 はなび), máy chấm từng nét. **Ngữ pháp**: 3 câu ví dụ của mẫu, gõ phần ngữ pháp còn thiếu (có gợi ý phương án) hoặc sắp xếp lại câu. Thẻ mới được xem trước rồi mới kiểm tra; máy chấm nhầm thì bấm *Tính là đúng*. Phím tắt `Enter`, `P`. |
| **Từ vựng** | Sổ từ: phiên âm / cách đọc, nghĩa, câu ví dụ, nhãn, âm Hán Việt cho từ tiếng Nhật. Tìm kiếm, lọc, **nhập nhiều từ** từ Excel / CSV, **xuất CSV**. |
| **Ngữ pháp** | Sổ tay mẫu ngữ pháp: ý nghĩa, cấu trúc, giải thích, câu ví dụ có **furigana** và phần ngữ pháp được tô sáng. **Luyện tập** tự tạo từ ví dụ: *điền vào chỗ trống* và *sắp xếp câu*. |
| **Bảng Kana** | Hiragana / Katakana đầy đủ, bấm để nghe. Luyện mặt chữ theo 3 cách: **tự viết chữ** khi nhìn romaji (máy chấm đủ nét, đúng thứ tự, đúng chiều; âm ghép như きゃ viết lần lượt từng chữ; sai thì xem chữ mẫu rồi *Viết lại*), gõ romaji, hoặc chọn chữ. Chọn thứ tự **lần lượt theo bảng** hoặc **ngẫu nhiên**; mỗi lượt đi qua mỗi chữ một lần, hết lượt thì luyện lại riêng các chữ sai. Đang luyện thì bảng chữ được ẩn đi để viết bằng trí nhớ. Phím tắt `Enter`, `R`. |
| **Kanji** | Sổ chữ Hán: **âm Hán Việt**, nghĩa, âm On / Kun, số nét, cấp độ JLPT, từ ví dụ (kèm âm Hán Việt của cả từ), các từ trong sổ từ vựng có chứa chữ đó. **Hoạt hình thứ tự nét**, xem từng nét, hiện số thứ tự nét; **bảng tập viết** bằng chuột / ngón tay, tô theo chữ mờ, **viết đủ nét là máy tự chấm**. Tìm bằng âm Hán Việt gõ không dấu (`hoc` → 学), hoặc dán cả một từ (`学校`) để ra các chữ trong từ. **Luyện tập** 4 dạng: *đoán nghĩa*, *chọn cách đọc*, *nhận mặt chữ* (chữ nhiễu có số nét gần giống), *tự viết theo trí nhớ, máy chấm từng nét*. Phím tắt `←` `→` sang chữ khác, `R` vẽ lại. |

### Luyện 4 kỹ năng
| Kỹ năng | Làm được gì |
|---|---|
| **Nghe** | *Chép chính tả*: nghe câu, gõ lại, máy so từng từ (tiếng Nhật so từng chữ) và chỉ chỗ sai. *Nghe hiểu*: nghe rồi chọn nghĩa đúng. Chỉnh tốc độ, nghe chậm, phím `Esc` nghe lại. |
| **Nói** | Bấm micro rồi nói, trình duyệt nhận dạng giọng nói và **chấm % phát âm** so với câu mẫu, tô đỏ từ chưa rõ. 3 dạng: *Đọc theo*, *Nghe & nhắc lại* (câu bị che), *Dịch nói* (nhìn tiếng Việt, nói tiếng Anh / Nhật). |
| **Đọc** | Thư viện bài đọc có **furigana** (bật / tắt), bản dịch từng đoạn, chỉnh cỡ chữ, **máy đọc cả bài** và tô sáng câu đang đọc, bấm câu nào nghe câu đó, **bôi đen một từ để thêm vào sổ từ vựng** (tự lấy cách đọc từ furigana và câu ví dụ). Câu hỏi đọc hiểu có giải thích. |
| **Viết** | *Dịch câu*: nhìn câu tiếng Việt, viết bằng tiếng Anh / Nhật rồi so với câu mẫu. *Nhật ký*: viết theo đề gợi ý, đếm từ / chữ, gợi ý **dùng các từ đang học**, dán **bản đã sửa** (của thầy cô, bạn bè, AI) để thấy rõ chỗ sai. |

Câu để luyện nghe / nói / viết được lấy từ **chính dữ liệu của bạn**: câu ví dụ của từ vựng, ví dụ ngữ pháp và bài đọc.
Thêm nội dung càng nhiều, bài luyện càng phong phú.

### Bộ JLPT N5 đầy đủ và thi thử
- **Dữ liệu N5** ([`seed/n5/`](../src/main/resources/seed/n5)): **616 từ vựng** theo chủ đề (mỗi từ có câu ví dụ), **70 mẫu ngữ pháp** N5, **7 bài đọc** kiểu đề N5.
  Được thêm vào cả khi đã có dữ liệu, mục trùng (cùng từ / cùng tiêu đề) được bỏ qua.
- **Ngữ pháp N5 theo sách**: cả 81 mẫu tiếng Nhật (11 mẫu cơ bản + 70 mẫu N5) được soát theo phạm vi giáo trình
  **Minna no Nihongo Sơ cấp 1 (bài 1–25)**, bộ sách N5 phổ biến nhất ở Việt Nam; nhãn *Minna N* là số bài trong sách để đối chiếu
  (riêng mẫu あとで sách dạy ở bài 34). **Mỗi mẫu đúng 3 câu ví dụ** có furigana, nghĩa tiếng Việt, phần ngữ pháp trong `[ ]`
  kèm 2 phương án sai; nhãn *đợt 1* … *đợt 4* chia lộ trình 4 tuần.
- **Kanji N5**: 103 chữ, chữ nào cũng có từ ghép (2 chữ Hán trở lên) để luyện viết cả từ: 水泳, 花見, 図書館, 自転車…
- Máy đã có dữ liệu từ bản trước thì lần chạy đầu của bản mới tự nâng cấp: mục bạn chưa sửa được thay bằng bản mới,
  mục bạn đã sửa giữ nguyên (chỉ thêm câu ví dụ / từ ghép còn thiếu), mẫu còn thiếu được thêm vào; tiến độ ôn tập giữ nguyên.
  So sánh với bản mẫu cũ lưu trong [`seed/legacy/`](../src/main/resources/seed/legacy). Cập nhật app bằng `desktop\build.cmd`
  thì dữ liệu được **sao lưu trước** vào `data\backup\` (giữ 5 bản gần nhất).
- **Thi thử JLPT N5** (`#/exam`): đề bốc ngẫu nhiên từ [`static/data/jlpt-n5.txt`](../src/main/resources/static/data/jlpt-n5.txt) theo đúng các dạng của đề thật:
  chữ & từ vựng (đọc chữ Hán, viết chữ Hán, điền từ, câu cùng nghĩa), ngữ pháp & đọc hiểu (chọn ngữ pháp, sắp xếp câu ★, đọc hiểu),
  nghe hiểu (giọng máy đọc hội thoại). Có bản rút gọn và bản gần như thật, bấm giờ từng phần, quy đổi điểm theo thang JLPT (ước tính),
  xem lại câu sai kèm giải thích, lưu lịch sử 20 lần thi. Câu hỏi là câu tự soạn theo dạng đề, không phải đề thi thật; thêm câu bằng cách sửa file trên.
- **Đề JLPT chính thức** (`#/official`): 2 đề N5 trong bộ đề chính thức do JLPT phát hành, *公式問題集* (2012) và *第二集* (2018).
  Theo [trang chính thức](https://www.jlpt.jp/samples/sampleindex.html), các bộ này gồm những câu đã ra trong kỳ thi thật sau năm 2010.
  Đề (PDF) và file nghe (MP3) mở thẳng trên jlpt.jp. Ứng dụng có phiếu trả lời tô ô, đồng hồ theo thời gian của đề (25 + 50 + 30 phút),
  tự chấm bằng đáp án chính thức (正答表), phiếu đã chấm (đúng / sai / đáp án đúng), quy đổi điểm ước tính và lịch sử các lần làm.
  Làm dở thì lần sau mở lại là làm tiếp. Danh sách đề và đáp án nằm trong
  `src/main/resources/static/data/jlpt-official.json`; muốn thêm cấp N4–N1 chỉ cần thêm đề vào file này.
  Bản quyền đề thuộc Japan Foundation và JEES: ứng dụng không lưu đề, còn file đáp án chỉ dùng để tự học nên
  **không có trong repo công khai** (đã đưa vào `.gitignore`). Thiếu file này thì trang báo không tải được danh sách đề, các trang khác vẫn chạy bình thường.

### Theo dõi
**Tổng quan**: mục tiêu mỗi ngày, chuỗi ngày học 🔥, biểu đồ hoạt động 21 tuần (ba mục này tính chung hai ngôn ngữ);
số thẻ cần học, **thanh cân bằng các mảng trong 7 ngày** (từ vựng, ngữ pháp, nghe, nói, đọc, viết, thêm Kanji nếu học tiếng Nhật),
tiến độ từ vựng / ngữ pháp / Kanji và gợi ý kỹ năng đang bị bỏ quên của **ngôn ngữ đang học**.

Lần chạy đầu có sẵn dữ liệu mẫu: **56 từ vựng**, **21 mẫu ngữ pháp** (10 tiếng Anh A1–B1, 11 tiếng Nhật N5),
**6 bài đọc** kèm câu hỏi và **103 chữ Kanji N5** có âm Hán Việt, âm On / Kun và từ ví dụ.
Đã chạy bản cũ rồi thì lần chạy tới ứng dụng tự thêm phần Kanji mẫu (nếu sổ Kanji đang trống), không đụng tới dữ liệu cũ.

## Mở như một ứng dụng trên máy (Windows)

Bấm đúp biểu tượng **Tango** trên màn hình nền (hoặc gõ "Tango" ở menu Start): hiện màn hình chờ vài giây rồi Tango mở
trong **cửa sổ riêng**, không có thanh địa chỉ (chế độ app của Chrome / Edge, ưu tiên trình duyệt mặc định).
Không cần mở terminal hay cài Java: `Tango.exe` có sẵn Java bên trong.

- **Dữ liệu dùng chung** với bản chạy bằng `mvn spring-boot:run`: vẫn là thư mục `data\` của dự án. Nhật ký ở `data\logs\tango.log`.
- **Đóng cửa sổ thì Tango vẫn chạy ngầm** ở khay hệ thống (góc phải thanh taskbar, có thể nằm trong mũi tên `^`;
  kéo biểu tượng ra ngoài để luôn thấy), nên lần sau bấm là mở ngay. **Tắt hẳn**: chuột phải biểu tượng Tango → **Thoát Tango**.
- Tango đang chạy mà bấm biểu tượng lần nữa thì chỉ mở thêm cửa sổ.
- Muốn chạy bản dev (`mvn spring-boot:run`) thì **thoát Tango ở khay trước**, vì hai bản dùng chung cổng 8080 và file dữ liệu.
  Ngược lại, đang chạy bản dev mà bấm biểu tượng Tango thì nó mở cửa sổ tới bản dev luôn.

**Tạo hoặc cập nhật ứng dụng**: bấm đúp [`desktop\build.cmd`](../desktop/build.cmd), hoặc chạy trong terminal:

```bash
desktop\build.cmd
```

Script ([`build.ps1`](../desktop/build.ps1)) chạy `mvn package`, đóng gói bằng `jpackage` của JDK 21 (kèm bản Java rút gọn,
khoảng 105 MB), cài vào `%LOCALAPPDATA%\Programs\Tango` rồi tạo lối tắt trên màn hình nền và menu Start.
Sửa code xong chạy lại là có bản mới (Tango đang mở sẽ được tắt gọn trước khi thay; cửa sổ Tango còn mở thì đóng đi mở lại
hoặc bấm F5 để nạp giao diện mới). Chuyển thư mục dự án đi nơi khác thì
cũng chạy lại, vì đường dẫn tới `data\` được ghi vào bản đóng gói. Gỡ ứng dụng (giữ nguyên dữ liệu): `desktop\build.cmd -Uninstall`.

## Chạy ứng dụng (cho người phát triển)

Cần **JDK 21** và **Maven 3.9+** (hoặc chỉ cần Docker, xem [README](../README.md#chạy-thử)).

Mở terminal **ngay trong thư mục dự án** (thư mục có file `pom.xml`) rồi chạy:

```bash
mvn spring-boot:run
```

Rồi mở <http://localhost:8080> bằng **Chrome** hoặc **Edge** (để có giọng đọc và nhận dạng giọng nói).

- **IntelliJ IDEA**: *File → Open* → chọn thư mục dự án → chạy `TangoApplication`.
- **Eclipse / Spring Tool Suite**: *File → Import → Existing Maven Projects* → chuột phải `TangoApplication` → *Run As → Spring Boot App*.
- Chạy bằng `mvn spring-boot:run` thì sửa html / js / css xong chỉ cần **F5**.
- Đóng gói: `mvn package` rồi `java -jar target/tango-1.0.0.jar`. Chạy kiểm thử: `mvn test`.

**Gặp lỗi khi chạy**
- `No plugin found for prefix 'spring-boot'`: terminal đang đứng sai chỗ, không phải thư mục dự án.
  Chuyển vào thư mục có file `pom.xml` (lệnh `cd`) rồi chạy lại.
- `Port 8080 was already in use`: đang có một bản Tango khác (hoặc chương trình khác) chiếm cổng 8080.
  Tắt bản đó (bấm **Ctrl+C** trong cửa sổ đang chạy nó; bản ứng dụng thì chuột phải biểu tượng Tango ở khay → **Thoát Tango**) rồi chạy lại.
- Chữ tiếng Việt trong log hiện thành dấu `?` (ví dụ `Đ? thêm d? li?u m?u`): terminal của Windows chưa dùng UTF-8,
  dữ liệu trong ứng dụng vẫn đúng. Muốn log hiện đủ dấu thì gõ `chcp 65001` trong terminal đó trước khi chạy.
- File `.mvn/maven.config` tắt bước Maven 3.10 tự dò danh sách tiền tố ở mọi kho tải, kể cả `repository.apache.org`.
  Thiếu file này mà mạng không vào được kho đó thì mỗi lần chạy phải chờ khoảng 20 giây,
  kèm cảnh báo `Could not transfer metadata /.meta/prefixes.txt`.

**Lưu ý về phát âm và giọng nói**
- Giọng đọc dùng Web Speech API của trình duyệt. Chưa có giọng tiếng Nhật thì cài thêm trong Windows (*Settings → Time & language → Speech → Add voices → Japanese*) hoặc dùng Edge (có sẵn giọng online).
- Nhận dạng giọng nói (trang Nói) chỉ có trên Chrome / Edge, cần mạng và cho phép dùng micro. Trình duyệt khác vẫn luyện được bằng cách tự chấm.

**Lưu ý về thứ tự nét Kanji**
- Dữ liệu nét viết lấy từ dự án [KanjiVG](https://kanjivg.tagaini.net) (© Ulrich Apel, giấy phép
  [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/)). Lần đầu mở mỗi chữ, server tải file SVG của chữ đó
  từ GitHub (cần mạng) rồi lưu vào `data/kanjivg/`; những lần sau xem được cả khi không có mạng.
- Chưa tải được (mất mạng) thì khung nét viết hiện chữ in thường kèm lời nhắc; mọi phần khác vẫn dùng bình thường.
- Đổi thư mục lưu hoặc nguồn tải trong [`application.properties`](../src/main/resources/application.properties)
  (`tango.kanjivg.cache-dir`, `tango.kanjivg.urls`).

**Máy chấm chữ viết tay** ([`stroke-check.js`](../src/main/resources/static/js/services/stroke-check.js), chạy ngay trên trình duyệt)
- Viết đủ số nét rồi dừng bút khoảng nửa giây là máy tự chấm (đang chờ thì đặt bút viết tiếp sẽ huỷ). Viết thiếu nét thì bấm
  **Chấm bài** hoặc `Enter`.
- Chữ bạn viết được căn về cùng khung với chữ chuẩn trước khi so, nên viết to, nhỏ hay lệch trong ô vẫn chấm được.
- Bắt được: **thiếu nét, thừa nét, sai thứ tự, viết ngược chiều**, nét lệch chỗ / sai hình dạng / quá ngắn, quá dài,
  **tách một nét làm hai** (VD nét gập của 口) và **viết liền hai nét làm một**.
- Sau khi chấm, mỗi nét bạn viết được tô màu (xanh đúng, vàng sai thứ tự hoặc chiều, đỏ lệch hoặc thừa) kèm số thứ tự bạn đã viết,
  nét còn thiếu hiện chấm đỏ; chữ chuẩn bên cạnh có số thứ tự nét để so.
- Máy chấm khá dễ với nét run tay, nhưng vẫn có thể nhầm với chữ viết quá ẩu: bấm **Máy chấm nhầm? Tính là đúng**.
- Chưa tải được thứ tự nét (lần đầu mỗi chữ cần mạng) thì quay về cách cũ: xem đáp án rồi tự chấm.

### Dữ liệu

Lưu bằng **H2** trong thư mục `data/` (tự tạo). Sao lưu: tắt ứng dụng rồi copy thư mục `data/`.
Xem bảng dữ liệu tại <http://localhost:8080/h2-console> (JDBC URL `jdbc:h2:file:./data/tango`, user `sa`, mật khẩu trống).
Muốn dùng **MySQL** / **SQL Server**: thêm driver vào `pom.xml` và đổi `spring.datasource.*` trong
[`application.properties`](../src/main/resources/application.properties) (có sẵn mẫu).

## Cách viết nội dung

**Câu ví dụ ngữ pháp** (mỗi dòng một câu):

```
I [have lived/live/am living] here since 2015. | Tôi đã sống ở đây từ năm 2015.
ここで 写真{しゃしん}を [撮{と}ってもいいですか/撮{と}るもいいですか]。 | Tôi chụp ảnh ở đây được không?
```

- `câu | nghĩa`; `[đáp án đúng/phương án sai/…]` đánh dấu phần ngữ pháp → dùng cho bài điền chỗ trống.
- Tiếng Nhật: furigana viết `漢字{かんじ}`; dấu cách chia cụm cho bài sắp xếp câu (được ẩn khi hiển thị).

**Bài đọc**: mỗi đoạn văn một dòng, tiếng Nhật thêm furigana như trên. Viết bản dịch **khớp từng câu** thì các câu trong bài
được dùng lại cho luyện nghe hiểu và dịch câu.

**Nhập nhiều từ vựng**: mỗi dòng `từ | cách đọc | nghĩa | câu ví dụ | nghĩa câu ví dụ | nhãn` (hoặc copy từ Excel, hoặc file CSV).

**Kanji**: âm On viết katakana, âm Kun viết hiragana với phần đuôi trong ngoặc (`まな(ぶ)`); từ ví dụ mỗi dòng
`từ | cách đọc | nghĩa`, ví dụ `学校 | がっこう | trường học`. Số nét tự điền theo dữ liệu KanjiVG.
Âm Hán Việt của một từ chỉ hiện khi **mọi chữ Hán trong từ** đều đã có trong sổ Kanji, nên thêm chữ nào thì âm Hán Việt hiện thêm ở từ đó.
Dữ liệu mẫu nằm ở [`seed/kanji-n5.txt`](../src/main/resources/seed/kanji-n5.txt), mỗi dòng
`chữ | HÁN VIỆT | nghĩa | On | Kun | số nét | cấp độ | từ:cách đọc:nghĩa; …`.

## Cấu trúc dự án

```
src/main/java/vn/tango/
├── model/          # Entity: Word, GrammarPoint, Kanji (cùng kế thừa SrsItem), ReadingPassage, WritingEntry,
│                   #         ReviewLog, PracticeLog, QuizResult, DailyStat, AppSettings
├── repository/     # Spring Data JPA
├── dto/            # dữ liệu vào / ra của API (record)
├── service/        # SrsScheduler (thuật toán ôn), Review, Word, Grammar, Kanji, KanjiStroke (tải + cache KanjiVG),
│                   # Reading, Writing, Practice, Quiz, Stats, TextUtils
├── controller/     # REST API /api/...
├── config/         # DataSeeder: nạp dữ liệu mẫu từ resources/seed
├── desktop/        # DesktopApp: chạy như ứng dụng trên máy (màn hình chờ, cửa sổ app, khay hệ thống)
└── exception/      # trả lỗi dạng JSON dễ đọc
desktop/            # build.cmd / build.ps1 đóng gói Tango.exe và tạo lối tắt; tango.ico là biểu tượng
src/main/resources/
├── seed/           # từ vựng, ngữ pháp, bài đọc, Kanji N5 mẫu (file chữ, sửa được)
└── static/         # giao diện AngularJS
    ├── js/services/    # api, study (ngôn ngữ đang học), tts (đọc), stt (nhận giọng nói), text (furigana, so sánh câu),
    │                   # japanese (kana, romaji), kanji (thứ tự nét, tra âm Hán Việt),
    │                   # stroke-check (chấm chữ Hán viết tay theo thứ tự nét),
    │                   # answer-check (chấm câu trả lời gõ tay ở trang Ôn tập: từ, nghĩa tiếng Việt, ngữ pháp)
    ├── js/directives.js# icon, tooltip, furigana, kanji-strokes (hoạt hình nét), draw-pad (bảng tập viết),
    │                   # study-switch (nút chọn ngôn ngữ đang học)…
    ├── js/controllers/ # mỗi trang một controller
    └── views/          # mỗi trang một file html
```

## REST API

| Method | URL | Mô tả |
|---|---|---|
| GET / POST / PUT / DELETE | `/api/words`, `/api/words/{id}` | Từ vựng (lọc `lang`, `q`, `tag`, `status`, `sort`, phân trang) |
| POST · GET | `/api/words/bulk` · `/api/words/export` | Nhập nhiều từ · xuất CSV |
| GET / POST / PUT / DELETE | `/api/grammar`, `/api/grammar/{id}` | Mẫu ngữ pháp (lọc `lang`, `level`, `q`) |
| GET / POST / PUT / DELETE | `/api/kanji`, `/api/kanji/{id}` | Chữ Hán (lọc `level`, `status`, `q`); `POST /api/kanji/{id}/reset` học lại từ đầu |
| GET | `/api/kanji/levels` · `/api/kanji/lookup?text=学校` | Các cấp độ đang có · các chữ trong sổ xuất hiện trong một từ / câu |
| GET | `/api/kanji/strokes?char=学` | Thứ tự nét `{character, strokes: [path SVG], numbers: [{n, x, y}]}` (khung 109×109) |
| GET / POST / PUT / DELETE | `/api/reading`, `/api/reading/{id}` | Bài đọc kèm câu hỏi |
| POST | `/api/reading/{id}/complete` | Đọc xong: `{score, questions}` |
| GET / POST / PUT / DELETE | `/api/writing`, `/api/writing/{id}` | Nhật ký / bài viết |
| GET | `/api/practice/sentences?lang=&source=&count=&translated=` | Câu luyện nghe / nói / viết |
| POST | `/api/practice/log` | Ghi kết quả luyện: `{skill, language, items, score}` |
| GET | `/api/review/due` | Thẻ cần học hôm nay (từ vựng + ngữ pháp + Kanji) |
| POST | `/api/review/{word\|grammar\|kanji}/{id}` | Chấm thẻ `{rating: 1..4}` |
| GET · POST | `/api/quiz` · `/api/quiz/results` | Kiểm tra từ vựng |
| GET · GET/PUT | `/api/stats?lang=EN\|JA` · `/api/settings` | Tổng quan (`lang`: số lượt luyện kỹ năng chỉ tính ngôn ngữ đó) · cài đặt |

## Có thể làm thêm

1. **Trợ lý AI** (cần API key): tự sửa bài viết, giải thích lỗi ngữ pháp, tạo câu ví dụ và câu hỏi đọc hiểu.
2. **Luyện nghe bằng file âm thanh / video** (podcast, YouTube) có phụ đề chạy theo.
3. **Bộ dữ liệu có sẵn**: từ vựng, ngữ pháp và Kanji JLPT N4–N1, TOEIC, IELTS.
4. **Ghi âm giọng mình** để nghe lại, so với giọng mẫu.
5. **Tài khoản đăng nhập** (Spring Security + JWT) để dùng trên cả điện thoại.
