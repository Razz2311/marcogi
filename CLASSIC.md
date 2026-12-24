# Giao diện Classic trên Windows

Mở PowerShell ở thư mục chứa build.bat. Cần Python 3, Node.js và pnpm.

```powershell
python -m pip install pynput pyinstaller
pnpm --dir src/UI install
pnpm --dir src/UI start
```

Trong Combo chính, chọn một combo, bấm ô phím và nhấn F6. Bấm SAVE để lưu trên máy hoặc RUN để lưu và bật các combo đã gán. Nhấn Esc trong lúc gán để xóa phím. Phím tắt của mỗi combo phải khác nhau. F12, hai nút chuột chính, Shift, W, A, D, Q, E và 1 được dành riêng. Có thể dùng nút giữa hoặc nút hông chuột.

Ở trang tạo combo, kéo hoặc bấm từng khối, đặt tên, gán phím rồi lưu. Có thể sửa và xóa trên trang quản lý. Dữ liệu nằm trong localStorage của Electron. Bản này không đọc lại config.json từ bản trước.

Sau khi bật, giữ phím đã gán khi cửa sổ Genshin đang ở trước. Nhả phím hoặc chuyển khỏi game để ngắt chuỗi. F12, STOP, chuyển trang hoặc thoát ứng dụng sẽ kết thúc phiên. Mỗi lần chỉ chạy một chuỗi. Không có bộ mở khóa, launcher hoặc tự cập nhật. Không cần mở cổng 5000.

Đóng ứng dụng rồi chạy `.\build.bat` để đóng gói. Giữ nguyên cả thư mục build/app/win-unpacked khi di chuyển Cryss.exe.

Kiểm thử mô phỏng từ thư mục dự án bằng `python tests/mock_windows.py` và `node tests/mock_ui.cjs`. Hai bài kiểm tra này không gửi phím thật. Hãy kiểm tra quy định của game trước khi sử dụng.
