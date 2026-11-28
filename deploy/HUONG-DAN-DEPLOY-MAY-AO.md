# Deploy Tango lên máy ảo Ubuntu (Hyper-V)

Mục tiêu: chạy Tango trên một "server" Ubuntu giống VPS thật, theo đúng cách công ty chạy app Java:

```
Trình duyệt trên Windows ──► Nginx (cổng 80) ──► Tango (Spring Boot, cổng 8080, chỉ nghe nội bộ)
                                                     └─► H2: /opt/tango/data/tango.mv.db
```

- **Nginx** là cửa trước: nhận mọi request rồi chuyển vào app (reverse proxy).
- **systemd** giữ app luôn chạy: tự bật khi khởi động máy, tự bật lại khi app chết.
- App chỉ nghe ở `127.0.0.1`, nên từ bên ngoài không gọi thẳng cổng 8080 được, phải đi qua Nginx.

Chỗ nào ghi `<IP>` thì thay bằng IP của máy ảo, chỗ nào ghi `an` thì thay bằng tên user bạn tạo khi cài Ubuntu.

---

## Bước 1. Bật Hyper-V (làm một lần)

Mở PowerShell **bằng quyền Administrator**:

```powershell
Enable-WindowsOptionalFeature -Online -FeatureName Microsoft-Hyper-V -All
```

Khởi động lại máy. Docker Desktop và WSL vẫn chạy bình thường vì dùng chung Hyper-V.

## Bước 2. Tạo máy ảo

1. Tải **Ubuntu Server** bản LTS (24.04 hoặc mới hơn) từ trang ubuntu.com → *Download* → *Ubuntu Server*. Chọn bản Server, không có giao diện đồ họa, giống VPS thật.
2. Mở **Hyper-V Manager** → *New* → *Virtual Machine*:
   - Tên: `tango-server`. Nên chọn ổ **D:** để lưu (ổ D còn trống nhiều).
   - **Generation 2**.
   - RAM: **2048 MB**.
   - Network: **Default Switch**. Máy ảo vào được internet, và Windows gọi được vào máy ảo.
   - Ổ cứng: **25 GB**.
   - *Install an operating system from a bootable image file* → chọn file ISO vừa tải.
3. **Quan trọng:** trước khi bật, vào *Settings* của máy ảo → *Security* → *Template*, chọn **Microsoft UEFI Certificate Authority**. Để mặc định thì Ubuntu không khởi động được.
4. Bật máy ảo → *Connect* → cài Ubuntu:
   - Đặt tên user, mật khẩu (ví dụ user `an`).
   - Màn hình **SSH**: tích **Install OpenSSH server**.
   - Các phần khác để mặc định.
5. Cài xong, đăng nhập trong cửa sổ máy ảo rồi gõ `ip a`. Tìm dòng `inet` của card `eth0`, ví dụ `172.25.48.10`. Đó là `<IP>`.
6. Trong Hyper-V Manager, chuột phải máy ảo → **Checkpoint**. Đây là "ảnh chụp" lúc vừa cài xong; làm hỏng thì quay về đây.

> IP của Default Switch có thể đổi sau khi khởi động lại Windows. Không vào được thì gõ `ip a` trong máy ảo để xem IP mới.

## Bước 3. Vào máy ảo bằng SSH từ Windows

Từ đây làm hết trên Windows Terminal, như khi làm với VPS thật:

```powershell
ssh an@<IP>
```

Lần đầu gõ `yes` để tin máy này, rồi nhập mật khẩu.

## Bước 4. Cài Java và Nginx trên máy ảo

```bash
sudo apt update && sudo apt upgrade -y
sudo apt install -y openjdk-21-jre-headless nginx
java -version          # phải ra 21
systemctl status nginx # active (running) là được, bấm q để thoát
```

Mở trình duyệt Windows, vào `http://<IP>`. Thấy trang "Welcome to nginx!" là Nginx đã chạy.

## Bước 5. Đóng gói app và chép lên máy ảo

**Trên Windows** (PowerShell, trong thư mục dự án):

```powershell
cd D:\Learning_Languages
mvn -DskipTests package
```

Ra file `target\tango-1.0.0.jar` (khoảng 55 MB). Muốn mang theo từ vựng đang có thì **thoát Tango ở khay hệ thống trước** (chuột phải biểu tượng → Thoát Tango). App đang chạy thì file dữ liệu đang mở, chép lúc đó có thể hỏng.

```powershell
scp target\tango-1.0.0.jar an@<IP>:~/
scp data\tango.mv.db an@<IP>:~/
scp -r data\kanjivg an@<IP>:~/      # không bắt buộc: các nét chữ Hán đã tải sẵn
```

**Trên máy ảo**: tạo user riêng để chạy app (không chạy bằng root) và xếp file vào `/opt/tango`:

```bash
sudo useradd --system --no-create-home --shell /usr/sbin/nologin tango
sudo mkdir -p /opt/tango/data
sudo mv ~/tango-1.0.0.jar /opt/tango/app.jar
sudo mv ~/tango.mv.db /opt/tango/data/
sudo mv ~/kanjivg /opt/tango/data/ 2>/dev/null || true
sudo chown -R tango:tango /opt/tango
ls -la /opt/tango /opt/tango/data
```

## Bước 6. Chạy thử bằng tay

```bash
cd /opt/tango
sudo -u tango java -jar app.jar --spring.h2.console.enabled=false
```

Chờ dòng `Started TangoApplication`, rồi vào `http://<IP>:8080` trên Windows. Thấy Tango là app đã chạy được trên Linux.
Bấm **Ctrl+C** để tắt.

- `--spring.h2.console.enabled=false`: tắt trang `/h2-console`. Trang đó cho xem và sửa thẳng database với user `sa` không mật khẩu. Trên server không bao giờ được để mở.
- App đọc dữ liệu ở `./data`, tức là tính từ **thư mục đang đứng**. Vì vậy phải `cd /opt/tango` trước khi chạy. Bước 7 cũng khai đúng thư mục này.

## Bước 7. Cho systemd giữ app luôn chạy

```bash
sudo tee /etc/systemd/system/tango.service > /dev/null <<'EOF'
[Unit]
Description=Tango - hoc tu vung Anh Nhat
After=network.target

[Service]
User=tango
WorkingDirectory=/opt/tango
ExecStart=/usr/bin/java -Xmx512m -jar /opt/tango/app.jar --server.address=127.0.0.1 --spring.h2.console.enabled=false
SuccessExitStatus=143
Restart=always
RestartSec=5

[Install]
WantedBy=multi-user.target
EOF

sudo systemctl daemon-reload
sudo systemctl enable --now tango      # bật ngay + tự bật khi khởi động máy
systemctl status tango
journalctl -u tango -f                 # xem log trực tiếp, Ctrl+C để thoát
```

Ý nghĩa từng dòng:

- `User=tango`: chạy bằng user riêng, ít quyền. App có lỗ hổng thì kẻ xấu cũng không thành root.
- `-Xmx512m`: giới hạn RAM cho Java.
- `--server.address=127.0.0.1`: app chỉ nhận request từ chính máy này, tức là từ Nginx.
- `SuccessExitStatus=143`: Java thoát với mã 143 khi bị tắt bằng `systemctl stop`; dòng này báo systemd đó là tắt bình thường.
- `Restart=always`: app chết thì 5 giây sau tự bật lại.

Kiểm tra trong máy ảo: `curl -s http://127.0.0.1:8080 | head` phải ra HTML.

## Bước 8. Đặt Nginx làm cửa trước

```bash
sudo tee /etc/nginx/sites-available/tango > /dev/null <<'EOF'
server {
    listen 80;
    server_name _;

    client_max_body_size 10m;

    location / {
        proxy_pass http://127.0.0.1:8080;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }
}
EOF

sudo ln -s /etc/nginx/sites-available/tango /etc/nginx/sites-enabled/tango
sudo rm /etc/nginx/sites-enabled/default
sudo nginx -t                # kiểm tra cú pháp, phải ra "syntax is ok"
sudo systemctl reload nginx
```

Vào `http://<IP>` (không cần `:8080` nữa) là thấy Tango.

## Bước 9. Bật firewall

```bash
sudo ufw allow OpenSSH       # LUÔN mở SSH trước, không là tự khóa mình ở ngoài
sudo ufw allow 'Nginx HTTP'
sudo ufw enable
sudo ufw status
```

Lúc này chỉ cổng 22 (SSH) và 80 (web) được mở. Thử `http://<IP>:8080` sẽ không vào được nữa, đúng như mong muốn.

Trong Hyper-V, tạo thêm một **Checkpoint** "app chạy ổn".

## Bước 10. Nghe nói và micro: dùng SSH tunnel

Trình duyệt chỉ cho dùng **micro** (trang Nói) trên trang **HTTPS** hoặc **localhost**. `http://<IP>` không phải cả hai, nên trang Nói sẽ không xin được micro. Giọng đọc vẫn chạy bình thường.

Cách làm trên máy ảo: mở đường hầm SSH, biến máy ảo thành "localhost" của Windows:

```powershell
ssh -L 9090:localhost:80 an@<IP>
```

Để cửa sổ đó mở, rồi vào `http://localhost:9090`: micro dùng được. (Dùng 9090 vì cổng 8080 trên Windows là của bản Tango desktop.)

Lên VPS thật có tên miền thì cài HTTPS bằng Certbot, là hết vấn đề này.

---

## Bài tập "làm hỏng rồi tự sửa"

Mỗi bài: làm hỏng → xem trình duyệt báo gì → đọc log → sửa. Đây là phần người phỏng vấn hay hỏi nhất.

| Làm hỏng | Trình duyệt thấy | Xem log ở đâu | Sửa |
|---|---|---|---|
| `sudo systemctl stop tango` | **502 Bad Gateway** | `sudo tail -n 20 /var/log/nginx/error.log` → `connect() failed (111: Connection refused)` | `sudo systemctl start tango` |
| `sudo kill -9 $(pgrep -f app.jar)` | 502 trong vài giây rồi tự hết | `systemctl status tango` → thấy app vừa bị bật lại | Không cần, `Restart=always` tự lo |
| `sudo chown root:root /opt/tango/data/tango.mv.db` rồi `sudo systemctl restart tango` | 502 | `journalctl -u tango -n 50` → lỗi không ghi được file | `sudo chown tango:tango /opt/tango/data/tango.mv.db` |
| Xóa một dấu `;` trong file Nginx | (chưa reload thì chưa sao) | `sudo nginx -t` báo đúng dòng lỗi | Sửa file, `nginx -t`, rồi reload |
| Đổi `proxy_pass` sang cổng `8081` | 502 | error.log: connection refused tới `:8081` | Đổi lại `8080` |

**Nhớ:** 502 nghĩa là Nginx vẫn sống nhưng không gọi được app phía sau. Kiểm tra lần lượt: app có chạy không (`systemctl status`), app đang nghe cổng nào (`sudo ss -ltnp`), log của app nói gì (`journalctl`).

## Cập nhật bản mới (deploy lại)

Sửa code xong:

```powershell
# Windows
mvn -DskipTests package
scp target\tango-1.0.0.jar an@<IP>:~/
```

```bash
# Máy ảo
sudo mv ~/tango-1.0.0.jar /opt/tango/app.jar
sudo chown tango:tango /opt/tango/app.jar
sudo systemctl restart tango
journalctl -u tango -f
```

Gom các lệnh này vào một script `deploy.ps1` là bạn đã có bước đầu của CD. Bước tiếp theo là để GitHub Actions chạy script đó mỗi khi push.

## Sao lưu dữ liệu

```bash
sudo systemctl stop tango
sudo tar czf ~/tango-data-$(date +%F).tar.gz -C /opt/tango data
sudo systemctl start tango
```

Lấy file về Windows: `scp an@<IP>:~/tango-data-*.tar.gz D:\Learning_Languages\data\backup\`

---

## Khi lên VPS thật (thêm 3 việc)

1. **Tên miền + HTTPS:** trỏ bản ghi A của tên miền về IP VPS, đổi `server_name _;` thành tên miền, rồi chạy `sudo apt install -y certbot python3-certbot-nginx && sudo certbot --nginx`. Nhớ `sudo ufw allow 'Nginx Full'` để mở thêm cổng 443.
2. **Khóa cửa:** Tango không có đăng nhập, ai vào cũng sửa được từ vựng. Thêm mật khẩu ở Nginx (`auth_basic`), hoặc làm chức năng đăng nhập.
3. **SSH bằng key, tắt đăng nhập bằng mật khẩu** (`ssh-keygen` trên Windows, `ssh-copy-id` hoặc chép key vào `~/.ssh/authorized_keys`).
