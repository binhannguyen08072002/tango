<#
.SYNOPSIS
  Đóng gói Tango thành ứng dụng Windows (Tango.exe, có sẵn Java bên trong), cài vào
  %LOCALAPPDATA%\Programs\Tango và tạo lối tắt "Tango" trên màn hình nền và trong menu Start.

.DESCRIPTION
  Ứng dụng dùng chung dữ liệu với bản chạy bằng "mvn spring-boot:run": thư mục data\ của dự án.
  Sửa code xong muốn cập nhật ứng dụng thì chạy lại script này (Tango đang mở sẽ được tắt rồi thay bản mới).

  Chạy:  desktop\build.cmd              (bấm đúp cũng được)
  Gỡ:    desktop\build.cmd -Uninstall   (gỡ ứng dụng và lối tắt, không đụng tới dữ liệu học)

  Cần: JDK 21 (có jpackage, jdeps; lấy theo JAVA_HOME hoặc PATH) và Maven.
#>
param([switch]$Uninstall)

$ErrorActionPreference = 'Stop'
$root      = Split-Path -Parent $PSScriptRoot
$data      = Join-Path $root 'data'
$install   = Join-Path $env:LOCALAPPDATA 'Programs\Tango'
$exe       = Join-Path $install 'Tango.exe'
$shortcuts = @(
  (Join-Path ([Environment]::GetFolderPath('Desktop')) 'Tango.lnk'),
  (Join-Path ([Environment]::GetFolderPath('Programs')) 'Tango.lnk')
)

function Write-Step([string]$text) {
  Write-Host "==> $text" -ForegroundColor Cyan
}

# Tango đang chạy thì nhờ nó tự thoát (đóng CSDL cho gọn); quá 20 giây mới buộc tắt.
function Stop-Tango {
  $running = @(Get-Process -Name Tango -ErrorAction SilentlyContinue | Where-Object { $_.Path -eq $exe })
  if (-not $running) { return }
  Write-Step 'Tango đang chạy: đang tắt để cài bản mới'
  $state = Join-Path $data 'desktop'
  $flag = Join-Path $state 'quit'
  New-Item -ItemType Directory -Force $state | Out-Null
  Set-Content -Path $flag -Value 'quit' -Encoding ascii
  $running | Wait-Process -Timeout 20 -ErrorAction SilentlyContinue
  $running | Where-Object { -not $_.HasExited } | Stop-Process -Force
  Remove-Item $flag -Force -ErrorAction SilentlyContinue
}

# Sao lưu dữ liệu học trước khi cài bản mới (bản mới có thể nâng cấp dữ liệu mẫu). Giữ 5 bản gần nhất trong data\backup.
function Backup-Data {
  $db = Join-Path $data 'tango.mv.db'
  if (-not (Test-Path $db)) { return }
  $dir = Join-Path $data 'backup'
  New-Item -ItemType Directory -Force $dir | Out-Null
  $target = Join-Path $dir ('tango-' + (Get-Date -Format 'yyyyMMdd-HHmmss') + '.mv.db')
  try {
    Copy-Item $db $target -ErrorAction Stop
    Write-Host "    Đã sao lưu dữ liệu: $target"
    Get-ChildItem $dir -Filter 'tango-*.mv.db' | Sort-Object LastWriteTime -Descending | Select-Object -Skip 5 | Remove-Item -Force
  } catch {
    Write-Host '    Chưa sao lưu được dữ liệu: đang có bản Tango khác mở (VD bản chạy bằng mvn spring-boot:run).' -ForegroundColor Yellow
  }
}

# Biểu tượng: ô vuông cam bo góc, chữ 単 màu trắng (giống biểu tượng của trang web). File .ico chứa nhiều cỡ ảnh PNG.
function New-TangoIcon([string]$path) {
  Add-Type -AssemblyName System.Drawing
  $installed = (New-Object System.Drawing.Text.InstalledFontCollection).Families.Name
  $fontName = @('Yu Gothic UI', 'Meiryo UI', 'Meiryo', 'MS Gothic') | Where-Object { $installed -contains $_ } | Select-Object -First 1
  if (-not $fontName) { $fontName = 'Arial Unicode MS' }
  $family = New-Object System.Drawing.FontFamily $fontName
  $sizes = @(16, 20, 24, 32, 40, 48, 64, 128, 256)
  $pngs = foreach ($s in $sizes) {
    $bmp = New-Object System.Drawing.Bitmap $s, $s, ([System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
    $g = [System.Drawing.Graphics]::FromImage($bmp)
    $g.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::AntiAlias
    $g.PixelOffsetMode = [System.Drawing.Drawing2D.PixelOffsetMode]::HighQuality
    $g.Clear([System.Drawing.Color]::Transparent)
    $d = $s * 0.44                                           # góc bo: bán kính 22% cạnh
    $box = New-Object System.Drawing.Drawing2D.GraphicsPath
    $box.AddArc(0, 0, $d, $d, 180, 90)
    $box.AddArc($s - $d, 0, $d, $d, 270, 90)
    $box.AddArc($s - $d, $s - $d, $d, $d, 0, 90)
    $box.AddArc(0, $s - $d, $d, $d, 90, 90)
    $box.CloseFigure()
    $g.FillPath((New-Object System.Drawing.SolidBrush ([System.Drawing.Color]::FromArgb(255, 235, 104, 52))), $box)
    $glyph = New-Object System.Drawing.Drawing2D.GraphicsPath
    $glyph.AddString([string][char]0x5358, $family, [int][System.Drawing.FontStyle]::Bold, [single]($s * 0.64),
      (New-Object System.Drawing.PointF 0, 0), [System.Drawing.StringFormat]::GenericTypographic)
    $b = $glyph.GetBounds()                                    # căn giữa đúng phần nét chữ
    $move = New-Object System.Drawing.Drawing2D.Matrix
    $move.Translate(($s - $b.Width) / 2 - $b.X, ($s - $b.Height) / 2 - $b.Y)
    $glyph.Transform($move)
    $g.FillPath([System.Drawing.Brushes]::White, $glyph)
    $g.Dispose()
    $ms = New-Object System.IO.MemoryStream
    $bmp.Save($ms, [System.Drawing.Imaging.ImageFormat]::Png)
    $bmp.Dispose()
    , $ms.ToArray()
  }
  $file = [System.IO.File]::Create($path)
  $w = New-Object System.IO.BinaryWriter $file
  $w.Write([uint16]0); $w.Write([uint16]1); $w.Write([uint16]$sizes.Count)
  $offset = 6 + 16 * $sizes.Count
  for ($i = 0; $i -lt $sizes.Count; $i++) {
    $side = [byte]($sizes[$i] % 256)                           # 256 ghi là 0
    $w.Write($side); $w.Write($side); $w.Write([byte]0); $w.Write([byte]0)
    $w.Write([uint16]1); $w.Write([uint16]32)
    $w.Write([uint32]$pngs[$i].Length); $w.Write([uint32]$offset)
    $offset += $pngs[$i].Length
  }
  foreach ($png in $pngs) { $w.Write([byte[]]$png) }
  $w.Close()
}

# ----------------------------------------------------------------------------- Gỡ
if ($Uninstall) {
  Stop-Tango
  foreach ($link in $shortcuts) { Remove-Item $link -Force -ErrorAction SilentlyContinue }
  if (Test-Path $install) { Remove-Item $install -Recurse -Force }
  Write-Host "Đã gỡ ứng dụng Tango. Dữ liệu học vẫn còn nguyên trong $data" -ForegroundColor Green
  return
}

# ----------------------------------------------------------------------------- 1. Công cụ
$jdkBin = if ($env:JAVA_HOME) { Join-Path $env:JAVA_HOME 'bin' } else { Split-Path -Parent (Get-Command java).Source }
$jpackage = Join-Path $jdkBin 'jpackage.exe'
$jdeps = Join-Path $jdkBin 'jdeps.exe'
$jarTool = Join-Path $jdkBin 'jar.exe'
if (-not (Test-Path $jpackage)) { throw "Không thấy jpackage trong $jdkBin. Cần cài JDK 21 (bản JDK, không phải JRE) và đặt JAVA_HOME." }
if (-not (Get-Command mvn -ErrorAction SilentlyContinue)) { throw 'Không thấy lệnh mvn. Cần cài Maven và thêm vào PATH.' }

# ----------------------------------------------------------------------------- 2. Build file jar
Write-Step 'Build ứng dụng (mvn package)'
Push-Location $root
try {
  & mvn -q -DskipTests package
  if ($LASTEXITCODE) { throw 'mvn package bị lỗi (xem thông báo ở trên).' }
} finally {
  Pop-Location
}
$appJar = Get-ChildItem (Join-Path $root 'target') -Filter 'tango-*.jar' | Sort-Object LastWriteTime -Descending | Select-Object -First 1
if (-not $appJar) { throw 'Không thấy file target\tango-*.jar sau khi build.' }
$version = if ($appJar.BaseName -match '(\d+(\.\d+){0,3})') { $Matches[1] } else { '1.0.0' }

$work = Join-Path $root 'target\desktop'
if (Test-Path $work) { Remove-Item $work -Recurse -Force }
$inputDir = Join-Path $work 'input'
New-Item -ItemType Directory $inputDir | Out-Null
Copy-Item $appJar.FullName (Join-Path $inputDir 'tango.jar')

# ----------------------------------------------------------------------------- 3. Java rút gọn
# Chỉ đóng kèm các module Java ứng dụng dùng (jdeps), thêm vài module chỉ cần lúc chạy:
# jdk.crypto.ec (HTTPS khi tải thứ tự nét), jdk.localedata, jdk.charsets, jdk.zipfs, jdk.management.
Write-Step 'Tính các module Java cần đóng kèm (jdeps)'
$exploded = Join-Path $work 'exploded'
New-Item -ItemType Directory $exploded | Out-Null
Push-Location $exploded
try { & $jarTool xf $appJar.FullName BOOT-INF } finally { Pop-Location }
$found = & $jdeps --ignore-missing-deps --multi-release 21 --print-module-deps `
  --class-path "$exploded\BOOT-INF\lib\*" "$exploded\BOOT-INF\classes" | Where-Object { $_ -match '^[\w.]+(,[\w.]+)*$' } | Select-Object -Last 1
if ($LASTEXITCODE -or -not $found) { throw 'jdeps không tính được danh sách module.' }
$modules = (@($found -split ',') + @('jdk.crypto.ec', 'jdk.localedata', 'jdk.charsets', 'jdk.zipfs', 'jdk.management') |
  Sort-Object -Unique) -join ','
Write-Host "    $modules"

# ----------------------------------------------------------------------------- 4. Đóng gói Tango.exe
$icon = Join-Path $PSScriptRoot 'tango.ico'
if (-not (Test-Path $icon)) {
  Write-Step 'Tạo biểu tượng tango.ico'
  New-TangoIcon $icon
}
Write-Step 'Đóng gói Tango.exe (jpackage)'
$image = Join-Path $work 'image'
$dataArg = $data -replace '\\', '/'
& $jpackage --type app-image --name Tango --app-version $version --vendor Tango `
  --icon $icon --input $inputDir --main-jar tango.jar --dest $image `
  --add-modules $modules `
  --jlink-options '--strip-native-commands --strip-debug --no-man-pages --no-header-files --compress=zip-6 --include-locales=en,vi,ja' `
  --java-options '-Dtango.desktop=true' `
  --java-options "'-Dtango.data=$dataArg'" `
  --java-options '-Xmx512m' `
  --java-options '-XX:+UseSerialGC'
if ($LASTEXITCODE) { throw 'jpackage bị lỗi (xem thông báo ở trên).' }

# ----------------------------------------------------------------------------- 5. Cài đặt
Write-Step "Cài vào $install"
Stop-Tango
Backup-Data
if (Test-Path $install) { Remove-Item $install -Recurse -Force }
New-Item -ItemType Directory -Force (Split-Path -Parent $install) | Out-Null
Copy-Item (Join-Path $image 'Tango') $install -Recurse

Write-Step 'Tạo lối tắt "Tango" trên màn hình nền và trong menu Start'
# Tạo bằng IShellLinkW (Unicode). WScript.Shell đổi chữ sang bảng mã cũ nên mất dấu tiếng Việt,
# và hỏng lối tắt nếu đường dẫn có dấu (VD tên người dùng Windows có dấu).
Add-Type -TypeDefinition @'
using System;
using System.Runtime.InteropServices;
using System.Runtime.InteropServices.ComTypes;
using System.Text;

public static class TangoShortcut {
    [ComImport, Guid("00021401-0000-0000-C000-000000000046")]
    private class ShellLink { }

    [ComImport, InterfaceType(ComInterfaceType.InterfaceIsIUnknown), Guid("000214F9-0000-0000-C000-000000000046")]
    private interface IShellLinkW {
        void GetPath([Out, MarshalAs(UnmanagedType.LPWStr)] StringBuilder file, int max, IntPtr findData, uint flags);
        void GetIDList(out IntPtr pidl);
        void SetIDList(IntPtr pidl);
        void GetDescription([Out, MarshalAs(UnmanagedType.LPWStr)] StringBuilder name, int max);
        void SetDescription([MarshalAs(UnmanagedType.LPWStr)] string name);
        void GetWorkingDirectory([Out, MarshalAs(UnmanagedType.LPWStr)] StringBuilder dir, int max);
        void SetWorkingDirectory([MarshalAs(UnmanagedType.LPWStr)] string dir);
        void GetArguments([Out, MarshalAs(UnmanagedType.LPWStr)] StringBuilder args, int max);
        void SetArguments([MarshalAs(UnmanagedType.LPWStr)] string args);
        void GetHotkey(out short hotkey);
        void SetHotkey(short hotkey);
        void GetShowCmd(out int showCmd);
        void SetShowCmd(int showCmd);
        void GetIconLocation([Out, MarshalAs(UnmanagedType.LPWStr)] StringBuilder path, int max, out int index);
        void SetIconLocation([MarshalAs(UnmanagedType.LPWStr)] string path, int index);
        void SetRelativePath([MarshalAs(UnmanagedType.LPWStr)] string path, uint reserved);
        void Resolve(IntPtr hwnd, uint flags);
        void SetPath([MarshalAs(UnmanagedType.LPWStr)] string file);
    }

    public static void Create(string lnk, string target, string workDir, string description) {
        IShellLinkW link = (IShellLinkW) new ShellLink();
        link.SetPath(target);
        link.SetWorkingDirectory(workDir);
        link.SetIconLocation(target, 0);
        link.SetDescription(description);
        ((IPersistFile) link).Save(lnk, true);
    }
}
'@
foreach ($path in $shortcuts) {
  [TangoShortcut]::Create($path, $exe, $install, 'Tango 単語 – học tiếng Anh và tiếng Nhật')
}

$size = [math]::Round(((Get-ChildItem $install -Recurse -File | Measure-Object Length -Sum).Sum / 1MB))
Write-Host ''
Write-Host "Xong! Ứng dụng nặng khoảng $size MB, dữ liệu học vẫn ở $data" -ForegroundColor Green
Write-Host 'Bấm đúp biểu tượng "Tango" trên màn hình nền để mở. Cửa sổ Tango mở từ trước (nếu có) thì đóng đi mở lại, hoặc bấm F5.' -ForegroundColor Green
