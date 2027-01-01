# 🚀 FRONTEND DESIGN SPECIFICATION & SYSTEM ARCHITECTURE

> **Tham chiếu giao diện:** Robinhood Web Platform  
> **Mục đích:** Hướng dẫn Reverse-Engineering giao diện, bố cục, hệ thống Design Tokens và Components cho nền tảng Trading/Fintech cao cấp.  
> **Stack khuyến nghị:** React / Next.js + Tailwind CSS + TypeScript  
> **Theme màu điều chỉnh:** Binance Theme (Obsidian Dark `#0B0E11`, Binance Gold `#F0B90B`, Binance Green `#0ECB81`, Binance Red `#F6465D`)

---

## 1. HỆ THỐNG MÀU SẮC (COLOR SYSTEM & SEMANTICS)

Hệ thống màu kết hợp triết lý **High-Contrast Fintech Minimalist của Robinhood** với **Bảng màu đặc trưng của Binance (Binance Dark & Gold Pro Terminal)**.

### 1.1. Core Brand & Palette Tokens (Binance Adapted)

| Token Name | Hex Code | RGB / HSL | Công dụng / Ứng dụng |
| --- | --- | --- | --- |
| `color-brand-yellow` | `#F0B90B` | `rgb(240, 185, 11)` | Màu thương hiệu Binance chính, Nút bấm Primary, VIP / Accent |
| `color-brand-yellow-hover` | `#FCD535` | `rgb(252, 213, 53)` | Trạng thái Hover của Nút bấm Primary / Highlight |
| `color-brand-black` | `#000000` | `rgb(0, 0, 0)` | Text trên nền Yellow Primary, Dark elements |
| `color-brand-dark-bg` | `#0B0E11` | `rgb(11, 14, 17)` | Surface/Background Dark Mode (Binance Deep Obsidian) |
| `color-brand-card-bg` | `#181A20` | `rgb(24, 26, 32)` | Card Surface Dark Mode (Binance Slate Card) |

### 1.2. Semantic & Financial Status Colors (Binance Standard)

| State Token | Hex Code | Công dụng |
| --- | --- | --- |
| `color-semantic-up` | `#0ECB81` | Thị trường Tăng (Bullish), Lợi nhuận (PnL positive), Nút Buy / Long |
| `color-semantic-down` | `#F6465D` | Thị trường Giảm (Bearish), Thua lỗ (PnL negative), Nút Sell / Short |
| `color-semantic-warning` | `#F0B90B` | Cảnh báo rủi ro tài chính, Thông báo chưa xác thực |
| `color-semantic-error` | `#F6465D` | Lỗi Form validation, Lỗi hệ thống |

### 1.3. Neutral Surfaces & Typography Colors

```
┌─────────────────────────────────────────────────────────────────────────┐
│                           SURFACE & TEXT MATRIX                         │
├──────────────────┬──────────────────────┬───────────────────────────────┤
│ TOKEN            │ LIGHT MODE           │ DARK MODE (BINANCE OBSIDIAN)  │
├──────────────────┼──────────────────────┼───────────────────────────────┤
│ Primary Surface  │ #FFFFFF (Pure White) │ #0B0E11 (Deep Obsidian)       │
│ Secondary Surface│ #F5F8FA (Soft Light) │ #1E2329 (Slate Dark)          │
│ Card Surface     │ #FFFFFF              │ #181A20 (Binance Card)        │
│ Text Primary     │ #181A20 (Deep Navy)  │ #EAECEF (Crisp Off-White)     │
│ Text Secondary   │ #576874 (Slate Grey) │ #848E9C (Cool Grey)           │
│ Text Muted       │ #8C99A6 (Muted Blue) │ #5E6673 (Binance Muted)       │
│ Border / Divider │ #E3E8EC (Thin Slate) │ #2B313A / rgba(255,255,255,0.08)│
└──────────────────┴──────────────────────┴───────────────────────────────┘
```

---

## 2. HỆ THỐNG PHÔNG CHỮ (TYPOGRAPHY SYSTEM)

Hệ thống Typography ưu tiên phông **Sans-serif hình học (Geometric)** với tỷ lệ khoảng cách chữ (Letter-spacing) chặt chẽ cho tiêu đề và thuộc tính **Tabular Nums** bắt buộc đối với con số tài chính.

* **Primary Font Family:** `"Inter", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif`
* **Numeric Style:** `font-variant-numeric: tabular-nums;` *(Đảm bảo các con số có độ rộng bằng nhau, không bị lệch hàng khi số thay đổi realtime).*

### 2.1. Complete Typography Scale Table

| Level / Token | Font Size (px) | Font Size (rem) | Line Height | Font Weight | Letter Spacing | Target Elements |
| --- | --- | --- | --- | --- | --- | --- |
| **Display Hero** | `64px` – `72px` | `4.0rem` – `4.5rem` | `1.1` | 700 (Bold) | `-0.03em` | H1 Hero Landing Page |
| **Heading 1** | `48px` – `56px` | `3.0rem` – `3.5rem` | `1.15` | 700 (Bold) | `-0.025em` | H1 Section Titles / Portfolio Header |
| **Heading 2** | `36px` – `40px` | `2.25rem` – `2.5rem` | `1.2` | 700 (Bold) | `-0.02em` | H2 Sub-section Titles |
| **Heading 3** | `24px` – `28px` | `1.5rem` – `1.75rem` | `1.25` | 600 (SemiBold) | `-0.01em` | H3 Card / Widget Titles |
| **Subhead / Large** | `20px` | `1.25rem` | `1.35` | 600 (SemiBold) | `0` | Lead Text, Card Subtitles |
| **Body Regular** | `16px` | `1.0rem` | `1.5` | 400 (Regular) | `0` | Đoạn văn bản chính |
| **Body Small** | `14px` | `0.875rem` | `1.5` | 400 / 500 | `0` | Helper text, Secondary info |
| **Button / Label** | `14px` – `15px` | `0.875` – `0.9375rem` | `1.2` | 700 (Bold) | `0.01em` | Action Labels, Nav Links |
| **Caption / Legal** | `11px` – `12px` | `0.6875` – `0.75rem` | `1.4` | 400 (Regular) | `0` | Disclaimer, Pháp lý |

---

## 3. BỐ CỤC & HỆ THỐNG KHOẢNG CÁCH (LAYOUT & SPATIAL SYSTEM)

### 3.1. Container Widths & Breakpoints

```
  Mobile (<640px)          Tablet (768px - 1024px)              Desktop (>=1280px)
┌─────────────────┐      ┌─────────────────────────┐      ┌─────────────────────────────────┐
│ Pad: 16px       │      │ Pad: 32px               │      │ Pad: 64px / 80px                │
│ Grid: 4 Cột     │  ->  │ Grid: 8 Cột             │  ->  │ Grid: 12 Cột                    │
│ Full-width CTAs │      │ 2 Cột Cards             │      │ Container Max-Width: 1440px     │
└─────────────────┘      └─────────────────────────┘      └─────────────────────────────────┘
```

| Breakpoint Key | Viewport Range | Tailwind Token | Max Container Width | Container Horizontal Padding | Columns |
| --- | --- | --- | --- | --- | --- |
| **`sm` (Mobile)** | `640px – 767px` | `sm:` (min 640px) | `100%` | `16px` (`p-4`) | 4 |
| **`md` (Tablet)** | `768px – 1023px` | `md:` (min 768px) | `768px` | `24px` (`p-6`) | 8 |
| **`lg` (Small Laptop)** | `1024px – 1279px` | `lg:` (min 1024px) | `1024px` | `32px` (`p-8`) | 12 |
| **`xl` (Desktop)** | `1280px – 1535px` | `xl:` (min 1280px) | `1280px` | `48px` (`px-12`) | 12 |
| **`2xl` (Wide Desktop)** | `>= 1536px` | `2xl:` (min 1536px) | `1600px` | `64px` (`px-16`) | 12 |

---

## 4. CHI TIẾT LINH KIỆN (COMPONENT SPECIFICATIONS)

### 4.1. Buttons & Action Elements

Tất cả các Nút bấm chính có thiết kế dạng **Pill (Bo tròn tuyệt đối: `border-radius: 9999px`)**.

```
                  ┌────────────────────────────────────────┐
                  │              PRIMARY BUTTON            │
                  │   Height: 48px | Radius: 9999px        │
                  │   BG: #F0B90B | Text: #000000 (Bold)   │
                  └────────────────────────────────────────┘
```

#### Bảng thông số kỹ thuật Button Variant

| Variant | Height | Horizontal Padding | Border Radius | Background Color | Text Color / Weight | Border |
| --- | --- | --- | --- | --- | --- | --- |
| **Primary (Large)** | `52px` | `32px` | `9999px` (Pill) | `#F0B90B` | `#000000` (Bold 700) | None |
| **Primary (Medium)** | `44px` | `24px` | `9999px` (Pill) | `#F0B90B` | `#000000` (Bold 700) | None |
| **Buy / Long (Pill)** | `48px` | `24px` | `9999px` (Pill) | `#0ECB81` | `#FFFFFF` (Bold 700) | None |
| **Sell / Short (Pill)** | `48px` | `24px` | `9999px` (Pill) | `#F6465D` | `#FFFFFF` (Bold 700) | None |
| **Secondary Dark** | `44px` | `24px` | `9999px` (Pill) | `#1E2329` | `#EAECEF` (Bold 700) | `1px solid #2B313A` |
| **Outline** | `44px` | `24px` | `9999px` (Pill) | `transparent` | `#EAECEF` (SemiBold) | `1px solid #2B313A` |
| **Subtle / Ghost** | `40px` | `16px` | `9999px` (Pill) | `#181A20` | `#848E9C` (Medium) | None |

#### Trạng thái tương tác (States):
* **Hover:** `transform: translateY(-1px)`, độ sáng tăng nhẹ `filter: brightness(1.06)`.
* **Active (Click):** `transform: scale(0.97)`, phản hồi nén nút mượt mà.
* **Focus-Visible:** Ring viền ngoài `2px solid #F0B90B` với `offset: 2px`.
* **Disabled:** `opacity: 0.5`, `cursor: not-allowed`, loại bỏ hiệu ứng hover.

### 4.2. Header & Navigation Bar
* **Height:** `72px` (Desktop), `60px` (Mobile).
* **Position:** `sticky top-0 z-50`.
* **Background Effect:** `background: rgba(11, 14, 17, 0.85); backdrop-filter: blur(16px);`.
* **Bottom Border:** `1px solid #2B313A`.
* **Navigation Links:** Dạng pill button nhẹ, khi active đổi nền sang `#1E2329` viền vàng hoặc chữ vàng `#F0B90B`.

### 4.3. Cards & Container Elements
* **Border Radius Tokens:**
  * `radius-sm`: `8px` (Inputs, Badges, Tooltips)
  * `radius-md`: `16px` (Cards vừa, Modals, Dropdowns)
  * `radius-lg`: `24px` (Khối Feature Cards lớn, Order Widget)
  * `radius-pill`: `9999px` (Buttons, Chips, Tabs, Tags)
* **Card Border:** `1px solid #2B313A` (Dark) hoặc `1px solid #E3E8EC` (Light).
* **Card Background:** `#181A20` (Dark) hoặc `#FFFFFF` (Light).

### 4.4. Form Controls (Trading Inputs & Inputs)
* **Input Height:** `48px` – `52px`.
* **Input Radius:** `12px` hoặc `9999px` (Pill).
* **Border Style:** `1px solid #2B313A`.
* **Focus State:** Viền chuyển thành `1px solid #F0B90B` ngay lập tức.
