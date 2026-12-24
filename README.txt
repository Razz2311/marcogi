CRYSS CLASSIC • FPS góc dưới bên trái • Windows x64

Đóng Cryss. Giải nén ZIP vào thư mục dự án để install.py nằm cạnh build.bat.
Tại PowerShell trong thư mục dự án, chạy lần lượt
python .\install.py
pnpm.cmd --dir src/UI start

Mở Genshin ở chế độ cửa sổ hoặc không viền và chuyển sang game.
Không cần bấm RUN. Alt+Tab sang ứng dụng khác sẽ ẩn chỉ số.
Để cập nhật bản EXE, đóng Cryss và chạy .\build.bat sau khi cài.
EXE cũ không tự cập nhật. Mỗi máy cần PresentMon ở đường dẫn bên dưới.

Bản vá sử dụng PresentMon Console 2.3.1 x64 của Intel qua ETW.
https://github.com/GameTechDev/PresentMon/releases/tag/v2.3.1
Tệp install.py tải công cụ vào %LOCALAPPDATA%\CryssFPS\PresentMon-2.3.1-x64.exe
Không cần cài dịch vụ. Chỉ số là tốc độ gọi Present của game.
Dấu — nghĩa là đang chờ dữ liệu. Nếu báo lỗi đo, xem electron-debug.log
trong thư mục dữ liệu Electron của ứng dụng. Chế độ toàn màn hình độc quyền
có thể che cửa sổ FPS. Cấu hình FPS của combo không thay đổi.

Gỡ phần hiển thị bằng cách đóng Cryss và chạy
git apply -R .\cryss-fps.patch
Nếu đã build, cần build lại sau khi gỡ.
