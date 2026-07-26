[English](#english) | [Tiếng Việt](#tiếng-việt)

---

<a name="english"></a>
## English
Download audio files effortlessly on Telegram WebA. This extension allows you to save media even from restricted groups that block forwarding.

### How It Works
- **manifest.json**: Configures permissions and maps scripts to [web.telegram.org/a/](https://web.telegram.org/a/)
- **injected.js**: Hooks `HTMLMediaElement` to capture the actual audio source URLs
- **content.js**: Manages DOM, injects the UI, and bridges communication
- **background.js**: Handles the file download process via `chrome.downloads` API

### Installation
1. Download or clone this repository[cite: 2, 3].
2. Go to `chrome://extensions/` in your browser[cite: 4].
3. Enable **Developer mode** and click **Load unpacked** to select the folder

### Usage Notes
Specifically for Telegram WebA. If the "Save" button doesn't appear, play the audio message once to initialize the media player

---

<a name="tiếng-việt"></a>
## Tiếng Việt
Tải file âm thanh dễ dàng trên Telegram WebA. Extension này cho phép bạn lưu các file media ngay cả trong các nhóm bị chặn chuyển tiếp (forward).

### Cách hoạt động
- **manifest.json**: Cấu hình quyền và kết nối script với [web.telegram.org/a/](https://web.telegram.org/a/)
- **injected.js**: Can thiệp vào `HTMLMediaElement` để lấy URL gốc của file âm thanh
- **content.js**: Quản lý DOM, chèn giao diện nút bấm và làm cầu nối dữ liệu
- **background.js**: Thực hiện tải file xuống qua API `chrome.downloads`

### Cài đặt
1. Tải hoặc clone repository này về máy
2. Truy cập `chrome://extensions/` trên trình duyệt
3. Bật **Developer mode**, nhấn **Load unpacked** và chọn thư mục chứa dự án

### 💡 Lưu ý
Chỉ dành cho Telegram WebA. Nếu không thấy nút "Save", hãy phát (play) đoạn âm thanh một lần để trình phát được khởi tạo
