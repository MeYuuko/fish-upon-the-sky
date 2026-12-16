# Hướng dẫn bật đồng bộ 2 chiều Google Sheets cho Group Travel Expense Tracker

Tính năng **Tracker** trong **Trip Vault → Expense sheet** sử dụng Supabase Edge Function (`supabase/functions/sheet-expenses`) để đọc và ghi trực tiếp vào 2 tab `Sao kê` và `Thanh toán` của file Google Sheets mà không làm hỏng các công thức chia tiền có sẵn.

---

## Bước 1 — Tạo Google Cloud Service Account

1. Mở [Google Cloud Console](https://console.cloud.google.com/) → chọn hoặc tạo một project.
2. Vào **APIs & Services → Library**, tìm **Google Sheets API** và bấm **Enable**.
3. Vào **IAM & Admin → Service Accounts → Create Service Account** (ví dụ đặt tên `fish-sheets-sync`).
4. Mở Service Account vừa tạo → tab **Keys → Add Key → Create new key → JSON** để tải file `.json` về máy.
5. Ghi lại trường `client_email` trong file JSON (dạng `fish-sheets-sync@your-project.iam.gserviceaccount.com`).

---

## Bước 2 — Share file Google Sheet cho Service Account

1. Mở file Google Sheet chuyến đi (ví dụ **Vĩnh Hy hoy**).
2. Bấm **Share (Chia sẻ)** → dán `client_email` của Service Account → chọn quyền **Editor (Người chỉnh sửa)** → **Send**.

---

## Bước 3 — Lưu Secret & Deploy Edge Function trên Supabase

Chạy 2 lệnh sau tại thư mục gốc dự án (thay bằng nội dung file JSON key bạn vừa tải):

```powershell
$saJson = Get-Content -Raw "path\to\service-account.json"
supabase secrets set GOOGLE_SERVICE_ACCOUNT_JSON="$saJson"
supabase functions deploy sheet-expenses
```

*(Hoặc bạn có thể vào **Supabase Dashboard → Edge Functions → Secrets** để dán trực tiếp biến `GOOGLE_SERVICE_ACCOUNT_JSON`, sau đó deploy function `sheet-expenses`.)*

---

## Kiểm tra hoạt động

1. Mở app **FISH** → vào **Vault** → mở chuyến đi → chọn tab **Expense sheet**.
2. Dán link Google Sheet (ví dụ `https://docs.google.com/spreadsheets/d/1tnBXi_NwVjaZSpUTTzkRLcJ6bJMk9vfTiZGuwZLVzr0/edit`) và bấm **Save & view sheet**.
3. Chế độ **Tracker** sẽ tự động tải dữ liệu từ `Sao kê` & `Thanh toán`, hỗ trợ **Quick Add Expense**, **Delete**, lọc theo người trả, và đánh dấu **Đã thanh toán xong (`Rồi` / `Chưa`)**.
