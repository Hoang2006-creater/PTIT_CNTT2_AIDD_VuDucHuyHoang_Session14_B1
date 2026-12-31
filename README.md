# Quản lý Tiệm Giặt Là Cô Ba

Ứng dụng web nội bộ ghi phiếu giặt, tính tiền tự động, theo dõi trạng thái đơn và xem doanh thu ngày cho **Tiệm Giặt Là Cô Ba**.

## Yêu cầu

- **Node.js >= 22.13.0** (dùng `node:sqlite` tích hợp sẵn).

## Cài đặt và chạy

```bash
npm install
npm run build
npm start
```

Mở trình duyệt tại: `http://localhost:4310`

### Biến môi trường

- `PORT`: cổng HTTP của máy chủ (mặc định `4310`).
- `DB_PATH`: đường dẫn tệp SQLite lưu dữ liệu (mặc định `./shop.db`).

### Kiểm thử & phát triển

```bash
# Chạy toàn bộ test tự động (node --test)
npm test

# Chạy Vite dev server (cổng 4311, proxy /api sang cổng 4310)
npm run dev
```

## Chức năng & quy tắc tính giá

- **Tạo phiếu giặt**: tên khách, số điện thoại (10 chữ số, bắt đầu bằng `0`), dịch vụ, số kg (`> 0` và `<= 100`), tuỳ chọn **Giặt gấp**.
- **Bảng giá**:
  - Giặt (`wash`): `15.000 đ/kg`
  - Giặt sấy (`wash_dry`): `20.000 đ/kg`
  - Giặt ủi (`wash_iron`): `30.000 đ/kg`
- **Giảm giá**: giảm **10%** cho đơn từ **5 kg trở lên** (`weight >= 5`).
- **Giặt gấp (`express`)**: cộng thêm **30%** sau khi đã trừ giảm giá (nếu có), hẹn trả **trong ngày** và hiện nhãn **GẤP** trên danh sách phiếu. Phiếu thường hẹn trả sau **2 ngày**.
- **Vòng đời trạng thái**:
  `Mới nhận (received)` -> `Đang giặt (washing)` -> `Chờ trả (ready)` -> `Đã trả (delivered)`
  *(Từ `Mới nhận` có thể chuyển sang `Đã huỷ (cancelled)`.)*
- **Tìm kiếm & báo cáo**: lọc theo tên/số điện thoại, lọc theo trạng thái và xem tổng số phiếu đã trả + doanh thu trong ngày.

## API chính

- `GET /api/orders?q=&status=` — danh sách phiếu giặt.
- `POST /api/orders` — tạo phiếu mới (`customer`, `phone`, `service`, `weight`, `express?: boolean`).
- `POST /api/orders/:id/status` — chuyển trạng thái phiếu (`status`).
- `GET /api/report?date=YYYY-MM-DD` — báo cáo số phiếu đã trả và doanh thu theo ngày (mặc định hôm nay).

## Dữ liệu

Dữ liệu được lưu trong tệp SQLite `shop.db` (hoặc theo biến `DB_PATH`). Khi khởi chạy trên cơ sở dữ liệu cũ chưa có cột `express`, hệ thống tự động thêm cột này với giá trị mặc định `0` mà không làm mất hay đổi giá các phiếu cũ.

## Tài liệu bàn giao

Xem chi tiết kiến trúc, sơ đồ Mermaid, lịch sử sửa lỗi, hướng dẫn vận hành và nợ kỹ thuật tại [docs/handover.md](docs/handover.md).
