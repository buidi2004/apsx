# Tài khoản & Mật khẩu mặc định

Tài liệu tổng hợp toàn bộ tài khoản được seed sẵn trong hệ thống **RogAdmin**, cùng cách đăng nhập và đổi mật khẩu.

> Nguồn dữ liệu: `RogAdmin/src/RogAdmin.Infrastructure/Persistence/DbSeeder.cs`

---

## 1. Tài khoản quản trị (Admin / Editor)

Dùng để đăng nhập khu vực quản trị tại **http://localhost:5161/admin** (hoặc gọi `POST /api/auth/login` để lấy JWT).

| Tài khoản | Mật khẩu    | Vai trò | Quyền chính |
|-----------|-------------|---------|-------------|
| `admin`   | `Admin@123` | Admin   | Toàn quyền: CRUD nội dung, xóa nội dung, quản lý tài khoản |
| `editor`  | `Editor@123`| Editor  | Xem/thêm/sửa nội dung, **không được xóa**, ẩn trang Tài khoản |

Vị trí seed: `DbSeeder.SeedUsersAsync` (dòng ~44–68).

- Chỉ seed khi bảng `AdminUsers` đang **trống** (lần chạy đầu tiên).
- Mặc định **chỉ seed ở Development**. Ở Production cần bật `SeedDefaultUsers=true` cho lần chạy đầu, sau đó tắt đi.

### Đăng nhập bằng API

```bash
curl -X POST http://localhost:5161/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"username":"admin","password":"Admin@123"}'
```

- Rate limit: **10 lần/phút mỗi IP**, vượt quá trả về HTTP `429`.
- Mật khẩu được băm bằng PBKDF2 (SHA-256, 100.000 vòng).

### Xem thông tin tài khoản đang đăng nhập

```bash
GET /api/auth/me          # Authorization: Bearer <token>
```

---

## 2. Tài khoản khách hàng (demo)

Dùng cho khu vực người dùng phía website (`POST /api/public/auth/login`). Tất cả dùng chung một mật khẩu demo.

| Email                       | Mật khẩu       | Hạng (Tier) | Điểm  |
|-----------------------------|----------------|-------------|-------|
| `elite.gamer@rog.asus.com`  | `Customer@123` | Champion    | 5600  |
| `streamer.pro@gmail.com`    | `Customer@123` | Master      | 3200  |
| `newbie.gamer@outlook.com`  | `Customer@123` | Elite       | 450   |

Vị trí seed: `DbSeeder.SeedCustomersAsync` (dòng ~1283).

- Đăng nhập bằng **email + mật khẩu**.
- Chỉ seed khi bảng `Customers` đang trống.
- Khách hàng mới có thể tự đăng ký qua `POST /api/public/auth/register`.

### Đăng nhập khách hàng bằng API

```bash
curl -X POST http://localhost:5161/api/public/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"elite.gamer@rog.asus.com","password":"Customer@123"}'
```

---

## 3. Đổi mật khẩu

### Admin / Editor tự đổi mật khẩu

```bash
PUT /api/admin/account/password
Authorization: Bearer <token>
Content-Type: application/json

{ "currentPassword": "Admin@123", "newPassword": "<mật-khẩu-mới>" }
```

Hoặc vào trang admin → nút **🔑 Đổi mật khẩu**.

### Admin đặt lại mật khẩu cho tài khoản khác

```bash
PUT /api/admin/users/{id}/password
Authorization: Bearer <token>   # phải là role Admin
```

### Khách hàng đổi mật khẩu

```bash
PUT /api/public/auth/password
Authorization: Bearer <token-customer>
Content-Type: application/json

{ "oldPassword": "Customer@123", "newPassword": "<mật-khẩu-mới>" }
```

---

## 4. Lưu ý bảo mật

> ⚠️ **Đây là mật khẩu demo/seed — PHẢI đổi ngay sau khi triển khai.**

- [ ] Đổi mật khẩu `admin` và `editor` ngay sau lần đăng nhập đầu tiên.
- [ ] Production: chỉ bật `SeedDefaultUsers=true` ở lần chạy đầu, sau đó tắt để không tạo tài khoản mặc định.
- [ ] Đặt `Jwt__Key` mạnh (≥ 32 ký tự) qua biến môi trường, không commit vào repo.
- [ ] Giữ nguyên rate limit đăng nhập (10 lần/phút/IP) để chống brute-force.
- [ ] Không dùng lại các mật khẩu trên cho môi trường thật.
