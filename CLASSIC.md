# Giao diện Classic trên Windows

Mở PowerShell ở thư mục chứa build.bat. Cần Python 3, Node.js và pnpm.

```powershell
python -m pip install pynput pyinstaller
pnpm --dir src/UI install
pnpm --dir src/UI start
```

Trong Combo chính, chọn một combo có sẵn hoặc tự tạo. Chọn Đổi phím và nhấn phím muốn dùng. Phím chung, FPS và lựa chọn combo được lưu tự động. Esc hủy đổi phím. Bấm RUN một lần, sau đó có thể đổi combo hoặc phím mà không cần bấm RUN lại. Ứng dụng kết thúc phiên cũ trước khi khởi động phiên mới. Chỉ combo đang chọn được chạy.

Lần đầu, phím cũ của combo đã chọn được ưu tiên. Nếu chưa gán, ứng dụng lấy phím cũ hợp lệ đầu tiên hoặc F6. F12, hai nút chuột chính, Shift, W, A, D, Q, E và 1 được dành riêng. Có thể dùng nút giữa hoặc nút hông chuột.

Ở trang tạo combo, kéo hoặc bấm từng khối, đặt tên rồi lưu. Có thể sửa và xóa trên trang quản lý. Quay lại Combo chính để chọn combo vừa tạo.

Sau khi bật, giữ phím đã gán khi cửa sổ Genshin đang ở trước. Nhả phím hoặc chuyển khỏi game để ngắt chuỗi. F12, STOP, chuyển trang hoặc thoát ứng dụng sẽ kết thúc phiên. Mỗi lần chỉ chạy một chuỗi. Không có bộ mở khóa, launcher hoặc tự cập nhật. Không cần mở cổng 5000.

Đóng ứng dụng rồi chạy `.\build.bat` để đóng gói. Giữ nguyên cả thư mục build/app/win-unpacked khi di chuyển Cryss.exe.

Kiểm thử mô phỏng từ thư mục dự án bằng `python tests/mock_windows.py` và `node tests/mock_ui.cjs`. Hai bài kiểm tra này không gửi phím thật. Hãy kiểm tra quy định của game trước khi sử dụng.
