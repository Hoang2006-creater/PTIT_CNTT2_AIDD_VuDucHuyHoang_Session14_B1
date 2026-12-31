# Tài liệu bàn giao: Giặt Là Cô Ba

Người bàn giao: Vũ Đức Huy Hoàng (PTIT CNTT2)  
Ngày: 31/12/2026

## App làm gì

Ứng dụng web nội bộ cho **Tiệm Giặt Là Cô Ba**, giúp nhân viên quầy:
- Tạo phiếu giặt mới (tên khách, số điện thoại 10 số bắt đầu bằng `0`, dịch vụ Giặt / Giặt sấy / Giặt ủi, số kg từ `> 0` đến `<= 100`, tuỳ chọn **Giặt gấp**).
- Tự động tính giá tạm tính trên màn hình và lưu tổng tiền chính xác vào cơ sở dữ liệu:
  - Giặt: `15.000 đ/kg`, Giặt sấy: `20.000 đ/kg`, Giặt ủi: `30.000 đ/kg`.
  - Giảm `10%` cho đơn **từ 5 kg trở lên** (`weight >= 5`).
  - **Giặt gấp**: cộng thêm `30%` **sau khi** đã trừ giảm giá, hẹn trả **trong ngày** (phiếu thường hẹn trả sau 2 ngày).
- Tìm kiếm phiếu theo tên khách hoặc số điện thoại, lọc theo trạng thái.
- Chuyển trạng thái phiếu theo vòng đời xử lý và hiển thị nhãn **GẤP** để thợ ưu tiên.
- Xem báo cáo nhanh số phiếu đã trả và doanh thu trong ngày hiện tại.

## Cách chạy và kiểm

Yêu cầu: **Node.js >= 22.13.0** (sử dụng `node:sqlite` tích hợp sẵn).

```bash
npm install
npm run build
npm start
```

Mở trình duyệt tại `http://localhost:4310`.

Biến môi trường hỗ trợ:
- `PORT`: cổng chạy server (mặc định `4310`).
- `DB_PATH`: đường dẫn tệp cơ sở dữ liệu SQLite (mặc định `./shop.db`).

Chạy bộ kiểm thử tự động:
```bash
npm test
```

Chế độ phát triển giao diện (chạy song song với `npm start`):
```bash
npm run dev
```
(Vite chạy ở cổng `4311` và proxy `/api` sang `http://localhost:4310`.)

## Sơ đồ

### Kiến trúc giao diện, máy chủ và cơ sở dữ liệu

```mermaid
flowchart LR
    UI["Giao diện React (src/App.jsx)\nBuild ra dist/ bởi Vite"]
    Pricing["Logic tính giá dùng chung\n(src/pricing.js)"]
    Server["Máy chủ HTTP Node.js\n(server.js - cổng 4310)"]
    DB[("SQLite Database\n(shop.db / DB_PATH)")]

    UI -- "GET/POST /api/orders\nPOST /api/orders/:id/status\nGET /api/report" --> Server
    UI -. "import calculateOrderTotal" .-> Pricing
    Server -. "import calculateOrderTotal" .-> Pricing
    Server -- "node:sqlite (DatabaseSync)" --> DB
    Server -- "Phục vụ tệp tĩnh dist/*" --> UI
```

### Vòng đời của một phiếu giặt

```mermaid
stateDiagram-v2
    [*] --> received : POST /api/orders (Mới nhận)
    received --> washing : Chuyển Đang giặt
    received --> cancelled : Huỷ phiếu
    washing --> ready : Chuyển Chờ trả
    ready --> delivered : Chuyển Đã trả (ghi delivered_date)
    delivered --> [*]
    cancelled --> [*]
```

Ba điều agent giải thích mà tôi đã tự đối chiếu:

| Điều agent nói | Tôi kiểm bằng cách | Đúng hay sai |
|---|---|---|
| Server chạy mặc định ở cổng `4310` và phục vụ giao diện build sẵn từ `dist/` | Chạy `npm run build` rồi `npm start`, mở `http://localhost:4310` thấy màn hình "Giặt Là Cô Ba" hoạt động; kiểm tra `server.js:8` (`PORT \|\| 4310`) và `server.js:124` (`join(root, 'dist', file)`) | Đúng |
| Dữ liệu lưu trong tệp SQLite `shop.db`, lần đầu chạy tự tạo 4 phiếu mẫu trong đó có phiếu #4 của Chị Hạnh (5 kg Giặt sấy, 100.000 đ) | Chạy server trên thư mục sạch thấy tạo tệp `shop.db`, trên web hiện đủ 4 phiếu mẫu từ `#1 Anh Dũng` đến `#4 Chị Hạnh` (ảnh `docs/evidence/01-initial-app.png`) | Đúng |
| Phiếu có 5 trạng thái (`received`, `washing`, `ready`, `delivered`, `cancelled`), chỉ cho huỷ khi đang ở `received` | Đối chiếu nút bấm trên giao diện (`#4 Chị Hạnh` có nút `Chuyển: Đang giặt` và `Huỷ`; `#3 Bác Tâm` đang giặt chỉ có nút `Chuyển: Chờ trả`) và đọc `server.js:95-97` | Đúng |
| Lỗi lệch tiền 5 kg do backend dùng `weight > 5` còn frontend dùng `w >= 5` | Tự nhập thử đơn 5 kg Giặt sấy trên web: màn hình tạm tính báo `90.000 đ` (`docs/evidence/02-bug7-preview-90000.png`), bấm lưu ra `100.000 đ` (`docs/evidence/03-bug7-saved-100000.png`) | Đúng |

## README cũ sai ở đâu

Đối chiếu `README.md` cũ (commit `450ca41`) với mã nguồn thực tế trước khi sửa:

1. **Sai lệnh khởi chạy**: `README.md:7` ghi `npm run server`, thực tế `package.json:6` chỉ có script `start` (`npm start` chạy `node server.js`), không tồn tại script `server`.
2. **Thiếu bước build giao diện**: `README.md` không hướng dẫn chạy `npm run build`. Nếu chạy `npm start` ngay thì truy cập web sẽ nhận lỗi 404 `"Chưa có giao diện. Chạy npm run build trước."` (`server.js:126-127`).
3. **Sai cổng truy cập**: `README.md:9` ghi `http://localhost:3000`, thực tế `server.js:8` chạy ở cổng `4310` (`http://localhost:4310`).
4. **Sai điều kiện giảm giá**: `README.md:14` ghi `"Giam 10% cho don tu 10 kg"`, thực tế `src/App.jsx:28` giảm 10% từ **5 kg** (`w >= 5`), khớp bảng giá dán tại quầy (còn `server.js:54` cũ bị lỗi `weight > 5`).
5. **Thiếu trạng thái phiếu**: `README.md:15` chỉ liệt kê 3 trạng thái (`dang nhan -> dang giat -> da tra`), thực tế `server.js:95-97` và `src/App.jsx:4` có **5 trạng thái**: `Mới nhận (received) -> Đang giặt (washing) -> Chờ trả (ready) -> Đã trả (delivered)` và `Đã huỷ (cancelled)`.
6. **Chức năng xuất CSV đã bị gỡ**: `README.md:16` vẫn ghi `"Xuat file CSV doanh thu cuoi thang"`, thực tế endpoint `/api/export` đã bị comment bỏ ở `server.js:110-112` (commit `e4b4927` "bo csv"); app hiện chỉ có báo cáo doanh thu theo ngày (`GET /api/report`).
7. **Sai nơi lưu dữ liệu**: `README.md:20` ghi lưu trong `data.json`, thực tế `server.js:9` dùng SQLite lưu tại tệp `shop.db` (hoặc theo biến môi trường `DB_PATH`).

## Phiếu lỗi #7

- **Cách tái hiện**:
  1. Khởi chạy ứng dụng tại `http://localhost:4310`.
  2. Nhập tên khách, số điện thoại hợp lệ (`0901999888`), chọn dịch vụ **Giặt sấy**, nhập số kg = `5`.
  3. Quan sát dòng tạm tính hiện **90.000 đ** (`docs/evidence/02-bug7-preview-90000.png`).
  4. Bấm **Lưu phiếu**: hệ thống báo `"Đã lưu phiếu #5, thành tiền 100.000 đ"` và thẻ phiếu ghi **100.000 đ** (`docs/evidence/03-bug7-saved-100000.png`).
- **Nguyên nhân (lời của tôi)**:
  Hàm tính giá bị viết lặp ở hai nơi (`src/App.jsx` và `server.js`) và lệch nhau đúng ở dấu so sánh mốc giảm giá 5 kg: giao diện dùng `w >= 5` nên đơn đúng 5 kg được giảm 10% (còn 90.000 đ), còn máy chủ dùng `weight > 5` nên đơn đúng 5 kg không được giảm (tính đủ 100.000 đ). Lỗi này ảnh hưởng cả 3 dịch vụ (Giặt, Giặt sấy, Giặt ủi) khi số cân bằng đúng `5`.
- **Đã sửa gì**:
  - Commit `c793051`: Đổi `if (weight > 5)` thành `if (weight >= 5)` trong `server.js`, bổ sung bộ test `test/orders.test.js` và script `"test": "node --test"` trong `package.json`.
  - Bằng chứng sau sửa: `docs/evidence/04-bug7-fixed-90000.png` (tạo đơn 5 kg Giặt sấy lưu đúng `90.000 đ`).
- **Test đỏ trước, xanh sau (dán kết quả)**:

Kết quả **trước khi sửa (đỏ)**:
```text
not ok 1 - applies 10% discount for exactly 5 kg wash_dry (90,000 VND)
  Expected values to be strictly equal:
  100000 !== 90000
not ok 2 - applies 10% discount for exactly 5 kg wash (67,500 VND) and wash_iron (135,000 VND)
  Expected values to be strictly equal:
  75000 !== 67500
ok 3 - does not apply discount below 5 kg (4.9 kg wash_dry = 98,000 VND)
# tests 3 | # pass 1 | # fail 2
```

Kết quả **sau khi sửa (xanh)**:
```text
ok 1 - applies 10% discount for exactly 5 kg wash_dry (90,000 VND)
ok 2 - applies 10% discount for exactly 5 kg wash (67,500 VND) and wash_iron (135,000 VND)
ok 3 - does not apply discount below 5 kg (4.9 kg wash_dry = 98,000 VND)
# tests 3 | # pass 3 | # fail 0
```

- **Phiếu đã lưu sai trước đó: xử lý thế nào, ai quyết**:
  Phiếu `#4` của Chị Hạnh (`wash_dry`, `5 kg`, `100.000 đ`) đã được lưu trong `shop.db` trước khi sửa lỗi. Không tự ý chạy câu lệnh sửa ngầm dữ liệu lịch sử để tránh lệch sổ sách. Việc hoàn/giảm trừ `10.000 đ` cho Chị Hạnh (và kiểm tra xem có phiếu `5 kg` nào khác đã thu sai hay không) do **cô Ba (chủ tiệm)** quyết định.

## Yêu cầu đổi: giặt gấp

- **Đã đổi gì**:
  - Commit `55b8ce1`:
    - Tách logic tính giá dùng chung vào `src/pricing.js` (`calculateOrderTotal(service, weight, express)`): áp dụng giảm 10% khi `weight >= 5`, sau đó nếu `express` thì nhân `1.3` (`+30%`) và làm tròn (`Math.round`). Cả `server.js` và `src/App.jsx` cùng import module này nên tạm tính luôn khớp 100% số lưu vào phiếu.
    - Cập nhật `server.js`: thêm cột `express INTEGER NOT NULL DEFAULT 0`, `POST /api/orders` nhận thêm `express` (`true`/`false`, bỏ trống là `false`), trả về trường `express` kiểu boolean trong JSON; phiếu gấp hẹn trả trong ngày (`pickupDate === receivedDate`), phiếu thường giữ nguyên sau 2 ngày.
    - Cập nhật giao diện (`src/App.jsx`, `src/style.css`): thêm ô đánh dấu **Giặt gấp (+30%)** khi tạo phiếu và hiển thị nhãn đỏ **GẤP** trên thẻ phiếu giặt gấp.
    - Thêm kiểm thử `test/express.test.js` (kiểm tra 3 kg gấp = 78.000 đ, 5 kg gấp = 117.000 đ, hẹn trả trong ngày, mặc định `express: false`, và kiểm tra migration DB cũ).
  - Commit `320cc3c` (sau review độc lập): dùng chung một biến `receivedDate = day(0)` để tránh lệch ngày qua mốc nửa đêm, thêm kiểm tra `Number.isFinite` và `Object.hasOwn` trong `src/pricing.js`, và đợi tiến trình con thoát hoàn toàn trước khi xoá thư mục tạm trong `test/orders.test.js`.
  - Bằng chứng giao diện: `docs/evidence/05-express-preview-117000.png` và `docs/evidence/06-express-saved-badge.png`.
- **Dữ liệu cũ được giữ bằng cách nào, tôi đã thử ra sao**:
  - Trước khi chạy bản mới trên dữ liệu cũ, đã sao lưu `shop.db` thành `shop.db.backup` (bên ngoài thư mục commit).
  - Khi khởi động, `server.js` kiểm tra `PRAGMA table_info(orders)`. Nếu bảng cũ chưa có cột `express`, server tự động chạy `ALTER TABLE orders ADD COLUMN express INTEGER NOT NULL DEFAULT 0`. Mọi bản ghi cũ giữ nguyên `total`, `pickup_date`, `status` và tự động có `express = 0` (`false`).
  - Đã thử thực tế theo 2 cách:
    1. Chạy trực tiếp bản mới trên `shop.db` đang có sẵn 6 phiếu cũ: toàn bộ 6 phiếu cũ giữ nguyên giá và không bị gắn nhãn **GẤP**, tạo thêm phiếu #7 giặt gấp 5 kg = `117.000 đ` hẹn trả trong ngày thành công (`docs/evidence/06-express-saved-badge.png`).
    2. Viết test tự động trong `test/express.test.js` tạo một SQLite DB theo schema cũ (không có cột `express`) chứa phiếu Chị Hạnh `100.000 đ`, khởi chạy server mới trên DB đó và xác nhận phiếu cũ giữ nguyên `total: 100000`, `express: false`, `pickupDate: '2027-01-01'`.
- **Cách quay lại bản trước**:
  1. Dừng server đang chạy (`Ctrl+C`).
  2. Chép bản sao lưu `shop.db.backup` đè lại thành `shop.db`.
  3. Quay mã nguồn về commit trước tính năng giặt gấp: `git checkout c793051`.
  4. Build và chạy lại: `npm run build && npm start`.

## Rủi ro và nợ kỹ thuật (chưa làm)

Các điểm ghi nhận từ quá trình đọc mã nguồn gốc và báo cáo review độc lập (chưa sửa để giữ đúng phạm vi bàn giao):

1. **Migration đơn giản theo `PRAGMA table_info`**: Chưa có bảng quản lý phiên bản schema (`PRAGMA user_version`) hay cơ chế khoá nếu nhiều tiến trình server cùng khởi động đồng thời trên cùng một `shop.db`. Hiện tại chấp nhận được vì tiệm chỉ chạy 1 tiến trình cục bộ.
2. **Xử lý giá trị `express` không phải boolean**: `server.js` dùng `b.express === true`, nghĩa là nếu client ngoài gửi chuỗi `"true"` hoặc số `1` sẽ bị coi là `false` thay vì trả mã `400`.
3. **Không có xác thực người dùng / phân quyền**: Mọi endpoint `/api/*` đều mở công khai trong mạng nội bộ, ai truy cập được cũng có thể tạo hoặc huỷ phiếu.
4. **Chưa giới hạn kích thước request body & chưa phân trang**: Hàm `body(req)` trong `server.js` gom toàn bộ dữ liệu vào bộ nhớ không giới hạn; `GET /api/orders` đọc toàn bộ bảng vào RAM rồi lọc bằng vòng lặp JS (sẽ chậm khi tích luỹ hàng chục nghìn phiếu).
5. **Dùng `node:sqlite` (Experimental)**: Node.js 22.x vẫn đánh dấu `node:sqlite` là tính năng thử nghiệm (`ExperimentalWarning`), cần lưu ý khi nâng cấp phiên bản Node lớn hơn.
6. **Cổng test cố định & code test lặp**: Các tệp trong `test/` đang gán cứng cổng `4391`, `4392`, `4393` và lặp hàm `waitForServer`; nên chuyển sang cổng động `0` và tách helper dùng chung khi mở rộng thêm test.
7. **Chưa có tính năng in phiếu và sao lưu tự động**: Mục "in phiếu" ở README cũ vẫn chưa được làm; việc sao lưu `shop.db` hiện vẫn làm thủ công.
