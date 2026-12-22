# Lingo — Trung tâm ngoại ngữ

Bản chạy thử trên Windows với Django REST Framework, ReactJS và MySQL Community Server 8.4 cài trên máy. Tên trung tâm, thông tin liên hệ, hồ sơ, học phí và lịch học đều là dữ liệu minh họa.

## Cấu trúc dự án

```text
TTNN/
├── ttnn-be/
│   ├── center/          # Nghiệp vụ, REST API, migrations, kiểm thử
│   ├── core/            # Cấu hình Django và URL
│   ├── main.py          # python main.py
│   ├── manage.py
│   └── requirements.txt
├── ttnn-fe/
│   ├── src/
│   │   ├── components/  # Thành phần giao diện
│   │   ├── pages/       # Cổng nội bộ
│   │   ├── lib/         # API và định dạng dữ liệu
│   │   ├── styles/
│   │   ├── App.jsx
│   │   └── main.jsx
│   ├── tests/
│   └── package.json
├── scripts/             # Khởi tạo MySQL local
├── .env.example
└── start.ps1
```

Sau khi clone trên Windows, chạy `start.ps1` từ thư mục gốc để thiết lập lần đầu. Script tạo `.env` tự động khi khởi tạo MySQL riêng. Nếu dùng MySQL đã cấu hình sẵn, sao chép `.env.example` thành `.env`, điền các giá trị còn trống và chạy `python manage.py migrate` trong backend sau khi cài thư viện.

## Khởi động

Để chạy riêng backend khi MySQL đã bật và cổng 8000 đang trống, mở PowerShell tại thư mục dự án và chạy

```powershell
cd ttnn-be
python main.py
```

Lệnh tự dùng môi trường .venv của dự án. Kiểm tra tại http://127.0.0.1:8000/api/catalog/ và nhấn Ctrl+C để dừng. Nếu đã chạy start.ps1 thì backend đã được khởi động cùng frontend.

Mở PowerShell ở thư mục dự án và chạy

```powershell
powershell -ExecutionPolicy Bypass -File .\start.ps1
```

Truy cập [Lingo](http://127.0.0.1:5173). React chuyển tiếp /api/ đến Django tại 127.0.0.1:8000. Các tiến trình chạy nền. Script bỏ qua cổng đã có tiến trình lắng nghe, nên hãy dành riêng 5173, 8000 và 3307 cho dự án. Sau khi sửa Python, khởi động lại tiến trình Django vì script chạy với --noreload.

Đã thử trên Python 3.14, Node.js 26 và MySQL 8.4. Đường dẫn mysqld được đặt ở đầu scripts/mysql-local.ps1. Script dùng thư mục mysql-data riêng trong dự án, cổng 3307 và tài khoản ttnn. Lần đầu script tạo .env với khóa bí mật, DB_PASSWORD và DEMO_PASSWORD ngẫu nhiên. Giữ kín .env, mysql-data (gồm root.local) và ttnn-be/mail. Không xóa thư mục dữ liệu khi nâng cấp.

## Tài khoản mẫu

Học viên có thể [tự đăng ký](http://127.0.0.1:5173/register) bằng họ tên, email, tên đăng nhập và mật khẩu. Đăng ký thành công sẽ mở cổng học viên. Tài khoản mới chưa có lớp cho đến khi được ghi danh. Bản local chưa xác minh quyền sở hữu email.

Dùng giá trị DEMO_PASSWORD trong .env cho bốn tên đăng nhập dưới đây. python manage.py seed_demo chỉ tạo mẫu khi bảng tài khoản trống. Đổi biến môi trường sau đó không thay mật khẩu đã lưu.

| Tên đăng nhập | Vai trò |
|---|---|
| admin | Quản trị |
| staff | Tư vấn |
| teacher | Giáo viên |
| student | Học viên |

Mời người dùng bằng cách thêm tài khoản. Liên kết đặt mật khẩu và quên mật khẩu được ghi trong ttnn-be/mail. Để gửi thật cần cấu hình EMAIL_BACKEND, EMAIL_HOST, EMAIL_HOST_USER, EMAIL_HOST_PASSWORD, EMAIL_PORT, FROM_EMAIL và SITE_URL.

## Thử nghiệp vụ

1. Chọn một khóa học, gửi yêu cầu tư vấn. Đăng nhập staff, mở Yêu cầu tư vấn, ghi lịch sử liên hệ, tạo hồ sơ hoặc chọn học viên có sẵn khi ghi danh. Tên đăng nhập và email tài khoản phải duy nhất. Dùng lớp đang mở và đúng học phí niêm yết.
2. Đăng nhập teacher, mở Điểm danh và chọn buổi cùng ghi danh tương ứng. Nhập điểm tại Kết quả. Dùng admin để công bố và khóa buổi. Chuyên cần chỉ tính những bản ghi đã có điểm danh trong buổi khóa sổ chưa bị hủy.
3. Dùng admin tạo phiếu thu theo ghi danh. Khi cần giảm số đã thu, tạo phiếu điều chỉnh với mã mới và lý do. Phiếu gốc được giữ lại. Mã phiếu là khóa chống ghi nhận trùng.
4. Đăng nhập student để xem lịch, chuyên cần, thông báo, điểm đã công bố và công nợ. Tài khoản mẫu đã ghi danh vào lớp tiếng Anh.
5. Trong Tổng quan, khoảng ngày áp dụng cho tư vấn và thu ròng. Công nợ và sĩ số là số liệu hiện tại. Xuất CSV trong từng bảng bằng tài khoản admin.

## Kiểm thử

```powershell
.\.venv\Scripts\python ttnn-be\manage.py test center --keepdb
Set-Location ttnn-fe
npm.cmd run build
npm run test:smoke
```

Kiểm thử Python dùng test_ttnn. Kiểm thử trình duyệt cần Edge, website đang chạy và tài khoản mẫu. Bài thử tạo rồi xóa một ngôn ngữ tạm, có lưu nhật ký.

## Giới hạn bản local

- Phân quyền cố định theo bốn vai trò. Chưa có trình cấu hình quyền chi tiết. Lịch sử giao dịch dùng thao tác khóa, hủy hoặc điều chỉnh thay cho xóa.
- Hồ sơ và ghi danh được lưu riêng. Nếu lớp đầy, hồ sơ đã tạo được giữ lại. Chuyển lớp sau khi có điểm hoặc chuyên cần cần kết thúc ghi danh cũ rồi tạo mới.
- Dashboard tải dữ liệu theo vai trò và phân trang phía React. Giao dịch ghi dùng khóa chung. Chưa kiểm thử tải, tối ưu tập dữ liệu lớn hay nghiệm thu toàn bộ PRD.
- Chưa tích hợp thanh toán trực tuyến, bài kiểm tra đầu vào và nhắc lịch ngoài hệ thống. Trước triển khai thật cần thay dữ liệu mẫu, tách bí mật, cấu hình HTTPS, máy chủ production, SMTP, sao lưu và kiểm thử khôi phục.
