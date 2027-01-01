# 🚀 VIBE QUANT TRADING BOT — NHẬT KÝ NÂNG CẤP & TỐI ƯU HÓA HỆ THỐNG

Tài liệu ghi chép toàn bộ các sự cố kỹ thuật (Issue), phân tích nguyên nhân và các cập nhật giải pháp (Update) theo thời gian thực để phục vụ đối soát và tổng kết hiệu năng bot.

---

## Date: 2026-09-03 (Phiên Thực Chiến 22 Lệnh)

### Issue:
1. **Lỗi Cản Tàu Xu Hướng Tăng Vĩ Mô (Shorting in Bullish Expansion):**
   - Khi thị trường ở trạng thái BULLISH (53đ - 57đ), bot vẫn quét và mở lệnh SHORT (ADA, 牛来, BTR, EGLD) gây thiệt hại -.46 USDT do cản đà tăng chung của thị trường.
2. **Lỗi Bắt Dao Rơi Trong Thị Trường Yếu (Catching Falling Knives on Low RSI):**
   - Trong thị trường CHOPPY (29đ - 40đ), bot mở lệnh LONG khi  \le 30$ trên MAGMA (quét SL sau 2m, -.07) và LA (quét SL sau 8m, -.79) do giá đang xả mạnh không có hỗ trợ hoặc phân kỳ.
3. **Bẫy Râu Nến Giật Ảo Trên Các Cặp Altcoin Low-Cap (HEMI & MAGMA):**
   - 2 cặp coin này chiếm tới 5 lệnh dính Stop Loss do râu nến 1-2m giật 1% - 1.5% quét qua mức SL 1.0% của bot.

### Update:
1. **Khóa Chiều Lệnh Theo Macro Regime (quantEngine.ts):**
   - Khi Regime Score $\ge 50$ (BULLISH / SUPER_BULLISH): **CẤM TUYỆT ĐỐI mở lệnh SHORT** (trừ trường hợp cực trị  \ge 78$,  \ge 0.50$ và  \ge 1.50$).
2. **Kích Hoạt Bộ Lọc Chống Bắt Dao Rơi Anti-Falling-Knife (quantEngine.ts):**
   - Khi Regime Score $< 50$ (CHOPPY / WEAK): **CẤM mở LONG khi  < 36$ hoặc 	ext{-Score} < -0.50$ hoặc xu hướng đang là Downtrend**.
3. **Tích Hợp Bộ Lọc Biến Động ATR & Thích Ứng Stop Loss (quantEngine.ts):**
   - Tự động nới khoảng cách Stop Loss tối thiểu lên .2\%$ - .6\%$ cho các coin có biến động lớn (\% \ge 2.0\%$) để chống bị quét râu nến ảo 1 phút.
   - Cấm giao dịch các cặp coin có biến động bão giá cực đoan (\% > 4.5\%$).

---

## Date: 2026-08-31 (Đợt 2 - Phiên Tối: 19:50 -> 21:59)

### Issue:
1. **Bẫy Bán Tháo Đáy (Chasing Shorts in Oversold Dump Zone):**
   - Trong EXTREME_FEAR (19đ - 24đ), bot mở 15 lệnh SHORT khi RSI rớt về vùng 30s và Z-Score âm sâu, dính SL 11/15 lệnh (-.08).
2. **Rủi Ro Dồn Tỷ Trọng Cùng Hướng:**
   - Mở 10-15 vị thế SHORT cùng lúc khiến toàn bộ danh mục dính Short Squeeze đồng loạt.

### Update:
1. **Ma Trận Điểm Vào Lệnh Pullback (inance.ts):** CHỈ cộng điểm Short khi  \in [48, 62]$, phạt -40 điểm nếu  < 40$.
2. **Bộ Lọc Z-Score Pullback (quantEngine.ts):** Cấm Sell khi  < -0.50$ hoặc  < 46$.
3. **Bộ Chặn Rủi Ro Danh Mục (Tracker.tsx):** Tối đa không quá 3 vị thế cùng một chiều.

---

## Date: 2026-08-31 (Đợt 1 - Phiên Sáng & Chiều: 08:55 -> 14:33)

### Issue:
1. **Bẫy Vào Lệnh Vùng Nhiễu Trắng (Low Kaufman ER Trap):** Lệnh HEMI mở khi  = 0.03$.
2. **Bẫy Mua Đỉnh / Bán Đáy Cực Trị:** Lệnh PEPE mở Long khi  = +2.55, RSI = 69$.
3. **Giam Vốn Kéo Dài:** Các lệnh thua ngâm 160-197 phút.

### Update:
1. **Tích hợp Bộ Lọc Kaufman ER (< 0.25):** Triệt tiêu tín hiệu vào lệnh trong vùng nhiễu.
2. **Kích hoạt Dynamic Time-Decay Stop:** Tự động cắt sớm nếu sau 60 phút lệnh âm $\le -4.0\%$ ROI.
3. **Siết Chặt Quy Chuẩn Cho Regime CHOPPY:** Yêu cầu  \ge 0.30$ và setup score $\ge 75$ điểm.
