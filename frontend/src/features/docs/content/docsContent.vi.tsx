// ============================================================================
// VIETNAMESE DOCUMENTATION CONTENT BUNDLE (Pure Vietnamese)
// ============================================================================
import type React from "react";
import {
  Copy,
  Check,
  ShieldCheck,
  Sparkles,
  Bot,
  AlertTriangle,
  Power,
} from "lucide-react";
import type { DocsBundle, DocSectionProps, NavCategory, TocItem, DocUiStrings } from "../types";


export const UI_STRINGS_VI: DocUiStrings = {
  breadcrumbRoot: "Tài liệu",
  breadcrumbSub: "Hệ thống và kiến trúc",
  searchPlaceholder: "Tìm kiếm tài liệu...",
  ctrlK: "Ctrl+K",
  tocHeader: "Mục lục bài viết",
  copyPage: "Sao chép trang",
  copiedPageToast: "Đã sao chép liên kết tài liệu",
  copiedCodeToast: "Đã sao chép vào bộ nhớ tạm",
  toChart: "Đến Biểu đồ",
};

export const DOC_CATEGORIES_VI: NavCategory[] = [
  {
    id: "getting-started",
    title: "Hướng dẫn bắt đầu",
    items: [
      { id: "quickstart", label: "Khởi động nhanh" },
      { id: "system-architecture", label: "Tổng quan hệ thống" },
      { id: "trading-lifecycle", label: "Chu trình vận hành chuẩn" },
    ],
  },
  {
    id: "technical-charts",
    title: "Sổ tay biểu đồ kỹ thuật",
    items: [
      { id: "chart-candlestick", label: "Cấu trúc nến và dữ liệu giá" },
      { id: "chart-indicators", label: "Chỉ báo KAMA và chặn lỗ cấu trúc" },
      { id: "chart-signals", label: "Ký hiệu tín hiệu mua bán và chốt lời" },
      { id: "chart-exit-tiers", label: "Đường mốc chốt lời và hòa vốn" },
      { id: "chart-controls", label: "Thanh công cụ và trạng thái hệ thống" },
    ],
  },
  {
    id: "radar-screener",
    title: "Danh sách theo dõi và radar tín hiệu",
    items: [
      { id: "screener-filters", label: "Bộ lọc phân loại thị trường" },
      { id: "screener-scoring", label: "Thang điểm chất lượng cơ hội" },
      { id: "screener-confluence", label: "Đồng thuận đa khung và chỉ số Kaufman" },
    ],
  },
  {
    id: "positions-tracker",
    title: "Quản lý vị thế và bảng điều khiển",
    items: [
      { id: "tracker-account", label: "Chỉ số tài khoản và dừng khẩn cấp" },
      { id: "quant-market-gauge", label: "Đồng hồ xung lực thị trường & Chốt lời thích ứng" },
      { id: "tracker-order-placement", label: "Đặt lệnh một chạm kèm bảo vệ vốn" },
      { id: "tracker-active-positions", label: "Bảng quản lý vị thế đang mở" },
      { id: "tracker-bot-automation", label: "Vận hành bot tự động và tăng trưởng vốn" },
    ],
  },
  {
    id: "strategy-lab",
    title: "Phòng nghiên cứu chiến lược và nhật ký trí tuệ nhân tạo",
    items: [
      { id: "strategy-catalog", label: "Danh mục chiến lược định lượng" },
      { id: "strategy-live-reasoning", label: "Luận điểm phân tích thời gian thực" },
      { id: "strategy-reflections", label: "Nhật ký tự phản tư sau giao dịch" },
    ],
  },
  {
    id: "square-studio",
    title: "Studio xuất bản Binance Square & Auto-Pilot",
    items: [
      { id: "square-overview", label: "Tổng quan Studio 2 chế độ (Tín hiệu & Tin tức)" },
      { id: "square-autopilot-vs-manual", label: "Cơ chế Manual Review vs Auto-Pilot tự động" },
      { id: "square-safety-guardrails", label: "Hàng rào an toàn & Quy tắc chống trùng lặp" },
    ],
  },
  {
    id: "system-settings",
    title: "Cài đặt và quản trị hệ thống",
    items: [
      { id: "settings-binance-api", label: "Kết nối sàn giao dịch thử nghiệm và thực tế" },
      { id: "settings-llm-ai", label: "Cấu hình mô hình trí tuệ nhân tạo" },
      { id: "settings-risk-bot", label: "Tham số quản trị rủi ro và bot tự động" },
      { id: "settings-profile-theme", label: "Cá nhân hóa hồ sơ và giao diện" },
    ],
  },
  {
    id: "quant-encyclopedia",
    title: "Bách khoa toàn thư thuật toán & cơ chế định lượng",
    items: [
      { id: "quant-master-overview", label: "Tổng quan kiến trúc định lượng 4 tầng" },
      { id: "quant-meta-labeling", label: "Bộ lọc phán quyết Meta-Labeling & Regime" },
      { id: "quant-triple-barrier", label: "Cơ chế quản trị 3 rào chắn Triple Barrier" },
      { id: "quant-adaptive-kama-zscore", label: "Giải thuật Kaufman ER & Bollinger Z-Score" },
      { id: "quant-telemetry-ai-lab", label: "Mã gen định lượng và phản tư AI Strategy Lab" },
    ],
  },
];

export const TABLE_OF_CONTENTS_VI: Record<string, TocItem[]> = {
  "quant-master-overview": [
    { id: "qmo-intro", label: "1. Mục đích và Kiến trúc 4 tầng" },
    { id: "qmo-workflow", label: "2. Quy trình xử lý 6 bước của hệ thống" },
    { id: "qmo-rationale", label: "3. Lý do lựa chọn thiết kế Quant đa nhân tố" },
  ],
  "quant-meta-labeling": [
    { id: "qml-purpose", label: "1. Mục đích và Nguồn gốc học thuật" },
    { id: "qml-rules", label: "2. Bốn vùng trạng thái và Quy tắc phán quyết" },
    { id: "qml-example", label: "3. Ví dụ thực tế: Triệt tiêu lệnh bắt dao rơi" },
  ],
  "quant-triple-barrier": [
    { id: "qtb-purpose", label: "1. Vấn đề ngâm vốn và Nguồn gốc giải thuật" },
    { id: "qtb-barriers", label: "2. Cấu trúc 3 Rào chắn (TP, SL, Rào thời gian)" },
    { id: "qtb-example", label: "3. Ví dụ thực tế: Vòng quay vốn thần tốc" },
  ],
  "quant-adaptive-kama-zscore": [
    { id: "qak-kaufman", label: "1. Kaufman ER và Khả năng tự thích ứng" },
    { id: "qak-zscore", label: "2. Bollinger Z-Score và Bắt đáy Mean-Reversion" },
    { id: "qak-synergy", label: "3. Phối hợp nhịp nhàng giữa hai giải thuật" },
  ],
  "quant-telemetry-ai-lab": [
    { id: "qtl-dna", label: "1. Bộ Mã Gen Định Lượng (Quant DNA Snapshot)" },
    { id: "qtl-terminal", label: "2. Cấu trúc dòng Log Terminal chuẩn định lượng" },
    { id: "qtl-ai-flow", label: "3. Quy trình AI đọc dữ liệu và Tự động tối ưu" },
  ],
  quickstart: [
    { id: "qs-intro", label: "1. Giới thiệu tổng quan" },
    { id: "qs-api-setup", label: "2. Cấu hình khóa kết nối API" },
    { id: "qs-demo-testnet", label: "3. Kiểm thử với môi trường thử nghiệm" },
    { id: "qs-code-sample", label: "4. Mẫu mã nguồn đặt lệnh đầu tiên" },
  ],
  "system-architecture": [
    { id: "sa-overview", label: "1. Kiến trúc phân hệ thiết bị đầu cuối" },
    { id: "sa-components", label: "2. Năm màn hình chức năng cốt lõi" },
    { id: "sa-security", label: "3. Cơ chế bảo mật lưu trữ cục bộ" },
  ],
  "trading-lifecycle": [
    { id: "tl-steps", label: "1. Quy trình giao dịch năm bước" },
    { id: "tl-confluence-rule", label: "2. Nguyên tắc đồng thuận bắt buộc" },
    { id: "tl-capital-protection", label: "3. Tự động hóa bảo vệ vốn" },
  ],
  "chart-candlestick": [
    { id: "cc-candlestick", label: "1. Biểu đồ nến Nhật và màu sắc" },
    { id: "cc-tooltip", label: "2. Hộp thông tin giá khi rê chuột" },
    { id: "cc-volume", label: "3. Cột khối lượng giao dịch bên dưới" },
  ],
  "chart-indicators": [
    { id: "ci-kama", label: "1. Đường trung bình động thích ứng KAMA" },
    { id: "ci-trailing", label: "2. Đường chặn lỗ cấu trúc động" },
    { id: "ci-synergy", label: "3. Phối hợp KAMA và chặn lỗ cấu trúc" },
  ],
  "chart-signals": [
    { id: "cs-buy-triangle", label: "1. Tam giác xanh hướng lên kèm điểm số" },
    { id: "cs-sell-triangle", label: "2. Tam giác đỏ hướng xuống" },
    { id: "cs-take-profit-diamond", label: "3. Hình thoi kim cương vàng" },
  ],
  "chart-exit-tiers": [
    { id: "ce-tp1", label: "1. Đường nét đứt xanh lá chốt lời 1.5R" },
    { id: "ce-be", label: "2. Đường nét đứt vàng cam hòa vốn" },
    { id: "ce-engine", label: "3. Cơ chế thoát lệnh bốn tầng tự động" },
  ],
  "chart-controls": [
    { id: "ct-power-button", label: "1. Nút bật tắt hệ thống" },
    { id: "ct-timeframes", label: "2. Bộ chọn khung thời gian" },
    { id: "ct-hud-metrics", label: "3. Thanh thông tin xu hướng và điểm số" },
    { id: "ct-history-pan", label: "4. Thanh trượt phóng to và tải thêm lịch sử" },
  ],
  "screener-filters": [
    { id: "sf-modes", label: "1. Các chế độ lọc thị trường" },
    { id: "sf-search-watchlist", label: "2. Tìm kiếm và quản lý danh sách yêu thích" },
    { id: "sf-realtime-scan", label: "3. Tần suất quét tín hiệu thời gian thực" },
  ],
  "screener-scoring": [
    { id: "ss-weights", label: "1. Bảng trọng số chấm điểm 0 đến 100" },
    { id: "ss-tiers", label: "2. Ba phân loại chất lượng cơ hội" },
    { id: "ss-exit-tier-column", label: "3. Cột tầng thoát lệnh của từng mã" },
  ],
  "screener-confluence": [
    { id: "sc-multi-tf", label: "1. Nguyên tắc đồng thuận khung 5 phút và 1 giờ" },
    { id: "sc-kaufman-er", label: "2. Chỉ số hiệu quả Kaufman và nhận diện vùng giá" },
    { id: "sc-filter-noise", label: "3. Cơ chế loại bỏ bẫy giá đi ngang" },
  ],
  "quant-market-gauge": [
    { id: "qg-intro", label: "1. Giới thiệu Đồng Hồ Định Lượng Xung Lực (Veltrix Quant Gauge)" },
    { id: "qg-pillars", label: "2. Bốn trụ cột định lượng tính toán điểm số (0 - 100)" },
    { id: "qg-zones", label: "3. Bốn vùng trạng thái thị trường và ý nghĩa các chỉ số" },
    { id: "qg-dynamic-tp", label: "4. Cơ chế tác động lên Hệ số Chốt Lời Thích Ứng (Dynamic TP Multiplier)" },
    { id: "qg-logic-impact", label: "5. Tác động toàn diện lên Logic vào lệnh & Quản trị rủi ro của Bot" },
  ],
  "tracker-account": [
    { id: "ta-metrics", label: "1. Bốn chỉ số tài khoản quan trọng" },
    { id: "ta-kill-switch", label: "2. Nút dừng khẩn cấp toàn hệ thống" },
    { id: "ta-sync-status", label: "3. Đồng bộ dữ liệu tài khoản với sàn" },
  ],
  "tracker-order-placement": [
    { id: "to-bracket", label: "1. Cấu trúc lệnh một chạm kèm dừng lỗ chốt lời" },
    { id: "to-inputs", label: "2. Chọn đòn bẩy và nhập mức ký quỹ" },
    { id: "to-auto-calc", label: "3. Tự động tính toán điểm vào và thoát lệnh" },
  ],
  "tracker-active-positions": [
    { id: "tp-table-cols", label: "1. Các cột thông số trong bảng vị thế mở" },
    { id: "tp-close-position", label: "2. Nút đóng vị thế tức thì theo giá thị trường" },
    { id: "tp-risk-ratio", label: "3. Kiểm soát tỷ lệ ký quỹ và giá thanh lý" },
  ],
  "tracker-bot-automation": [
    { id: "tb-switch", label: "1. Công tắc kích hoạt bot tự động" },
    { id: "tb-rules", label: "2. Điều kiện mở vị thế và giới hạn an toàn" },
    { id: "tb-logs-equity", label: "3. Nhật ký hoạt động bot và biểu đồ tăng trưởng vốn" },
  ],
  "strategy-catalog": [
    { id: "st-core-strats", label: "1. Danh mục 6 chiến lược định lượng cốt lõi" },
    { id: "st-kama-pullback", label: "2. STRAT-001: KAMA Adaptive Trend Pullback" },
    { id: "st-liquidity-sweep", label: "3. STRAT-002: Institutional Liquidity Sweep" },
    { id: "st-mean-reversion", label: "4. STRAT-004: Z-Score Statistical Mean Reversion" },
    { id: "st-triple-barrier", label: "5. STRAT-006: Triple Barrier Dynamic Sizing & Circuit Breaker" },
  ],
  "strategy-live-reasoning": [
    { id: "sr-ai-engine", label: "1. Cơ chế lập luận thời gian thực của AI Scanner" },
    { id: "sr-market-regime", label: "2. Bốn tầng đo lường định lượng & Phân loại Regime" },
    { id: "sr-signals-stream", label: "3. Dòng suy luận trực tiếp theo từng cặp tiền" },
    { id: "sr-decision-logic", label: "4. Logic ra quyết định mở lệnh vs từ chối" },
  ],
  "strategy-reflections": [
    { id: "sf-terminal-log", label: "1. Terminal Nhật ký lệnh đã chốt (Single-Line Log)" },
    { id: "sf-barrier-types", label: "2. Phân loại rào chắn thoát lệnh (Barrier Hit Types)" },
    { id: "sf-mcp-engine", label: "3. Động cơ Phân tích Hậu kiểm AI & Giao thức MCP" },
    { id: "sf-five-steps", label: "4. Quy trình 5 bước khám nghiệm định lượng tự động" },
    { id: "sf-safety-storage", label: "5. Lưu trữ tệp Markdown & Nguyên tắc an toàn Advisory" },
  ],
  "settings-binance-api": [
    { id: "sb-dual-env", label: "1. Hai môi trường thử nghiệm và thực tế độc lập" },
    { id: "sb-keys-input", label: "2. Nhập và kiểm tra kết nối API Key" },
    { id: "sb-no-withdraw", label: "3. Nguyên tắc an toàn không cấp quyền rút tiền" },
  ],
  "settings-llm-ai": [
    { id: "sl-providers", label: "1. Bốn nhà cung cấp mô hình trí tuệ nhân tạo" },
    { id: "sl-model-presets", label: "2. Danh sách mô hình gợi ý theo từng mục đích" },
    { id: "sl-params", label: "3. Tùy chỉnh nhiệt độ, thời gian chờ và độ sâu suy luận" },
  ],
  "settings-risk-bot": [
    { id: "srb-capital-trade", label: "1. Cấu hình số vốn ký quỹ trên mỗi lệnh" },
    { id: "srb-max-positions", label: "2. Giới hạn số vị thế mở đồng thời" },
    { id: "srb-min-score", label: "3. Ngưỡng điểm chất lượng tối thiểu cho bot" },
  ],
  "settings-profile-theme": [
    { id: "sp-name-sound", label: "1. Tên định danh và âm thanh cảnh báo tín hiệu" },
    { id: "sp-dark-light", label: "2. Chuyển đổi chế độ giao diện sáng tối" },
    { id: "sp-storage-sync", label: "3. Cơ chế lưu trữ cấu hình an toàn trên trình duyệt" },
  ],
  "square-overview": [
    { id: "so-dual-mode", label: "1. Kiến trúc Studio kép: Tín hiệu kỹ thuật & Tin tức chuyên sâu" },
    { id: "so-signals-mode", label: "2. Chế độ Tín hiệu giao dịch (Trading Signals Studio)" },
    { id: "so-news-mode", label: "3. Chế độ Tin tức nghiên cứu thể chế (In-Depth News Studio)" },
  ],
  "square-autopilot-vs-manual": [
    { id: "sam-manual-review", label: "1. Chế độ Manual Review: Toàn quyền kiểm soát và duyệt bài" },
    { id: "sam-autopilot-worker", label: "2. Chế độ Auto-Pilot: Xuất bản tự động theo 3 phiên giao dịch" },
    { id: "sam-comparison", label: "3. Bảng so sánh chi tiết giữa Manual và Auto-Pilot" },
  ],
  "square-safety-guardrails": [
    { id: "ssg-no-draft-publish", label: "1. Nguyên tắc bản nháp: Auto-Pilot có đăng bài tôi đang viết hoặc đã đăng?" },
    { id: "ssg-no-duplicate", label: "2. Khóa chống trùng lặp mã coin trong 4 tiếng (No-Duplicate Hours)" },
    { id: "ssg-cooldown-quota", label: "3. Rào chắn thời gian chờ (Cooldown) và Hạn mức ngày (Daily Quota)" },
    { id: "ssg-news-safety", label: "4. Nguyên tắc bảo vệ tin tức: Tại sao In-Depth News luôn là Manual?" },
  ],
};

export const QuantMasterOverviewSectionVi: React.FC<DocSectionProps> = () => {
  return (
            <article className="space-y-6">
              <div className="space-y-1.5 border-b border-border/60 pb-4">
                <div className="flex items-center gap-2 text-xs tabular-nums text-muted-foreground">
                  <span>Bách khoa toàn thư thuật toán & cơ chế định lượng</span>
                  <span>/</span>
                  <span className="text-foreground">Tổng quan kiến trúc định lượng 4 tầng</span>
                </div>
                <h1 className="text-2xl font-bold tracking-tight text-foreground">
                  Tổng Quan Kiến Trúc Định Lượng 4 Tầng (End-to-End Quant Engine)
                </h1>
                <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
                  Cẩm nang toàn diện giải thích mục đích, nguyên lý hoạt động, chu trình xử lý và lý do xây dựng hệ thống giao dịch tự động hóa chuẩn quỹ định lượng (Quant Hedge Funds).
                </p>
              </div>

              <div id="qmo-intro" className="space-y-3">
                <h2 className="text-base font-bold text-foreground">1. Mục đích và Kiến trúc 4 tầng</h2>
                <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
                  Hệ thống <strong>Veltrix Trading Quant Engine</strong> được xây dựng nhằm mục đích loại bỏ hoàn toàn các yếu tố cảm tính (FOMO, hoảng loạn, gồng lỗ, chốt non) của con người. Thay vì chỉ dựa vào một vài chỉ báo kỹ thuật rời rạc dễ bị nhiễu, hệ thống kết nối chặt chẽ <strong>4 tầng định lượng liên hoàn</strong>:
                </p>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                  <div className="p-3.5 rounded-xl border border-border/60 bg-card/60 space-y-1.5">
                    <span className="text-xs font-bold text-primary tabular-nums">TẦNG 1: QUÉT & LỌC TÍN HIỆU (SCANNING & FILTER)</span>
                    <p className="text-xs text-muted-foreground leading-relaxed">
                      Quét TOP 100 cặp coin Futures Binance mỗi 7 giây, tính toán điểm Setup kết hợp bộ lọc phán quyết <strong>Meta-Labeling Regime Filter</strong> để loại bỏ 100% lệnh ngược xu hướng thị trường.
                    </p>
                  </div>

                  <div className="p-3.5 rounded-xl border border-border/60 bg-card/60 space-y-1.5">
                    <span className="text-xs font-bold text-emerald-500 tabular-nums">TẦNG 2: THỰC THI & QUẢN TRỊ VỐN (DYNAMIC SIZING)</span>
                    <p className="text-xs text-muted-foreground leading-relaxed">
                      Tự động tính toán khối lượng vị thế (Margin/Notional), cài đặt đòn bẩy và kiểm soát tối đa 5 vị thế mở cùng lúc để không bao giờ vượt quá tỷ lệ ký quỹ an toàn.
                    </p>
                  </div>

                  <div className="p-3.5 rounded-xl border border-border/60 bg-card/60 space-y-1.5">
                    <span className="text-xs font-bold text-amber-500 tabular-nums">TẦNG 3: BẢO VỆ ĐA LỚP (TRIPLE BARRIER METHOD)</span>
                    <p className="text-xs text-muted-foreground leading-relaxed">
                      Bảo vệ lệnh bằng 3 rào chắn: Chốt lời thích ứng (Upper TP), Cắt lỗ bảo toàn vốn (Lower SL) và Rào chắn thời gian 45 phút (Vertical Time Barrier) đóng lệnh sideway để giải phóng slot.
                    </p>
                  </div>

                  <div className="p-3.5 rounded-xl border border-border/60 bg-card/60 space-y-1.5">
                    <span className="text-xs font-bold text-purple-500 tabular-nums">TẦNG 4: PHẢN TƯ & TỐI ƯU AI (AI STRATEGY LAB)</span>
                    <p className="text-xs text-muted-foreground leading-relaxed">
                      Lưu trữ trọn vẹn bộ mã gen định lượng (Quant DNA Snapshot) vào nhật ký Strategy Lab để các mô hình trí tuệ nhân tạo (AI/LLM) tự động phân tích và đưa ra giải pháp nâng cao tỷ lệ thắng.
                    </p>
                  </div>
                </div>
              </div>

              <div id="qmo-workflow" className="space-y-3">
                <h2 className="text-base font-bold text-foreground">2. Quy trình xử lý 6 bước của hệ thống</h2>
                <div className="p-4 rounded-xl border border-border/60 bg-card/60 space-y-2 text-xs text-muted-foreground tabular-nums leading-relaxed">
                  <div><strong>[BƯỚC 1 - DỮ LIỆU]:</strong> Nhận luồng giá nến 5m & 1H từ Binance API + Binance User Data Stream WebSocket.</div>
                  <div><strong>[BƯỚC 2 - ĐỒNG HỒ]:</strong> Tính toán điểm xung lực thị trường Real-time (Quant Fear & Greed 0 - 100).</div>
                  <div><strong>[BƯỚC 3 - BỘ LỌC]:</strong> Đánh giá Setup Score và duyệt qua bộ lọc Meta-Labeling (Khóa Long khi Sợ hãi, Khóa Short khi Hưng phấn).</div>
                  <div><strong>[BƯỚC 4 - VÀO LỆNH]:</strong> Khớp lệnh tức thì trên Binance và chụp ảnh Bộ Mã Gen Định Lượng (Quant Telemetry).</div>
                  <div><strong>[BƯỚC 5 - GIÁM SÁT 3S]:</strong> Giám sát 3 rào chắn (TP cắn lãi +22%, SL bảo vệ -14%, Timeout 45m nhả vốn).</div>
                  <div><strong>[BƯỚC 6 - PHẢN TƯ]:</strong> Đóng lệnh, ghi nhận PnL lũy kế, lưu nhật ký Terminal 1 dòng phục vụ tối ưu hóa AI.</div>
                </div>
              </div>

              <div id="qmo-rationale" className="space-y-3">
                <h2 className="text-base font-bold text-foreground">3. Lý do lựa chọn thiết kế Quant đa nhân tố</h2>
                <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
                  Trong thị trường tiền mã hóa biến động cực kỳ khốc liệt, các chỉ báo đơn lẻ như RSI hay MACD thường xuyên phát tín hiệu giả (quá bán nhưng giá vẫn tiếp tục giảm sâu). Bằng việc tổng hợp <strong>Độ tinh khiết sóng nến (Kaufman ER)</strong>, <strong>Độ rộng thị trường (Market Breadth)</strong> và <strong>Dòng tiền mua chủ động (Taker Buy Flow)</strong>, hệ thống đạt được xác suất chiến thắng cao và khả năng bảo toàn vốn tối thượng.
                </p>
              </div>
            </article>
  );
};

export const QuantMetaLabelingSectionVi: React.FC<DocSectionProps> = () => {
  return (
            <article className="space-y-6">
              <div className="space-y-1.5 border-b border-border/60 pb-4">
                <div className="flex items-center gap-2 text-xs tabular-nums text-muted-foreground">
                  <span>Bách khoa toàn thư thuật toán & cơ chế định lượng</span>
                  <span>/</span>
                  <span className="text-foreground">Bộ lọc phán quyết Meta-Labeling & Regime</span>
                </div>
                <h1 className="text-2xl font-bold tracking-tight text-foreground">
                  Bộ Lọc Phán Quyết Meta-Labeling & Phân Loại Bối Cảnh Thị Trường
                </h1>
                <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
                  Giải thuật lọc 2 tầng tiên tiến từ Marcos López de Prado giúp loại bỏ hoàn toàn các lệnh vào sai thời điểm và chống bắt dao rơi.
                </p>
              </div>

              <div id="qml-purpose" className="space-y-3">
                <h2 className="text-base font-bold text-foreground">1. Mục đích và Nguồn gốc học thuật</h2>
                <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
                  Trong cuốn <em>Advances in Financial Machine Learning (Chương 3)</em>, Giáo sư Marcos López de Prado chỉ ra rằng: một mô hình dự đoán hướng đi (Primary Model) sẽ rất dễ thất bại nếu không có một <strong>Bộ lọc thứ cấp (Meta-Labeling Filter)</strong> phán quyết xem <em>"bối cảnh hiện tại có phù hợp để vào lệnh hay không"</em>.
                </p>
              </div>

              <div id="qml-rules" className="space-y-3">
                <h2 className="text-base font-bold text-foreground">2. Bốn vùng trạng thái và Quy tắc phán quyết</h2>
                
                <div className="overflow-x-auto rounded-xl border border-border/60">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-muted/80 text-muted-foreground tabular-nums">
                      <tr>
                        <th className="py-2.5 px-3 font-semibold">Điểm số</th>
                        <th className="py-2.5 px-3 font-semibold">Vùng trạng thái</th>
                        <th className="py-2.5 px-3 font-semibold">Quy tắc Meta-Labeling phán quyết</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border/40 tabular-nums text-muted-foreground">
                      <tr className="hover:bg-muted/30">
                        <td className="py-2.5 px-3 font-bold text-rose-500">0 - 25</td>
                        <td className="py-2.5 px-3 font-semibold text-foreground">Sợ Hãi / Bán Tháo (Extreme Fear)</td>
                        <td className="py-2.5 px-3 text-rose-400 font-bold">KHÓA 100% LỆNH LONG. Chỉ cho phép SHORT Breakdown.</td>
                      </tr>
                      <tr className="hover:bg-muted/30">
                        <td className="py-2.5 px-3 font-bold text-amber-500">26 - 49</td>
                        <td className="py-2.5 px-3 font-semibold text-foreground">Đi Ngang / Ảm Đạm (Choppy / Neutral)</td>
                        <td className="py-2.5 px-3 text-amber-400">Chế độ Scalping ăn non (+20% ROI), dời SL hòa vốn sớm (+10% ROI).</td>
                      </tr>
                      <tr className="hover:bg-muted/30">
                        <td className="py-2.5 px-3 font-bold text-lime-500">50 - 74</td>
                        <td className="py-2.5 px-3 font-semibold text-foreground">Xu Hướng Tăng (Bullish Trend)</td>
                        <td className="py-2.5 px-3 text-lime-400">Cho phép LONG/SHORT bình thường với mức TP chuẩn 1:2 R:R.</td>
                      </tr>
                      <tr className="hover:bg-muted/30">
                        <td className="py-2.5 px-3 font-bold text-emerald-400">75 - 100</td>
                        <td className="py-2.5 px-3 font-semibold text-foreground">Siêu Hưng Phấn (Super Bullish Mania)</td>
                        <td className="py-2.5 px-3 text-emerald-400 font-bold">KHÓA 100% LỆNH SHORT. Mở rộng TP lên 3.0x và bật Trailing Stop!</td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              </div>

              <div id="qml-example" className="space-y-3">
                <h2 className="text-base font-bold text-foreground">3. Ví dụ thực tế: Triệt tiêu lệnh bắt dao rơi</h2>
                <div className="p-4 rounded-xl border border-border/60 bg-card/60 space-y-2 text-xs text-muted-foreground leading-relaxed">
                  <p>
                    <strong>Tình huống trước đây:</strong> Đồng coin <code>TRUMPUSDT</code> xuất hiện tín hiệu quá bán RSI = 28 trên nến 5m. Thuật toán kỹ thuật báo MUA. Tuy nhiên, lúc này toàn bộ thị trường đang sập mạnh, điểm Đồng Hồ chỉ đạt <code>16/100 (Extreme Fear)</code> và Lực mua Taker Buy chỉ có <code>15%</code>. Bot vào lệnh LONG $
ightarrow$ Dính đà bán tháo toàn thị trường và bị cắt lỗ -19%.
                  </p>
                  <p className="text-emerald-500 font-semibold">
                    <strong>Sau khi áp dụng Meta-Labeling:</strong> Khi điểm Đồng Hồ là 16 (&lt; 25), dù tín hiệu kỹ thuật của <code>TRUMPUSDT</code> có đẹp đến đâu, bộ lọc Meta-Labeling lập tức phán quyết: <em>"TỪ CHỐI MỞ LỆNH LONG"</em>. Tài khoản được bảo toàn vốn 100%!
                  </p>
                </div>
              </div>
            </article>
  );
};

export const QuantTripleBarrierSectionVi: React.FC<DocSectionProps> = () => {
  return (
            <article className="space-y-6">
              <div className="space-y-1.5 border-b border-border/60 pb-4">
                <div className="flex items-center gap-2 text-xs tabular-nums text-muted-foreground">
                  <span>Bách khoa toàn thư thuật toán & cơ chế định lượng</span>
                  <span>/</span>
                  <span className="text-foreground">Cơ chế quản trị 3 rào chắn Triple Barrier</span>
                </div>
                <h1 className="text-2xl font-bold tracking-tight text-foreground">
                  Cơ Chế Quản Trị Vị Thế 3 Rào Chắn (Triple Barrier Method)
                </h1>
                <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
                  Giải thuật kinh điển của Marcos López de Prado giúp chốt lời dứt khoát, cắt lỗ an toàn và giải phóng dòng vốn tức thì sau 45 phút.
                </p>
              </div>

              <div id="qtb-purpose" className="space-y-3">
                <h2 className="text-base font-bold text-foreground">1. Vấn đề ngâm vốn và Nguồn gốc giải thuật</h2>
                <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
                  Một trong những sai lầm lớn nhất của các nhà giao dịch là <strong>để lệnh mở quá lâu (ngâm vốn nhiều giờ)</strong> khi giá đi ngang không có biến động. Khi 4-5 vị thế bị kẹt, hệ thống hết slot và bỏ lỡ hàng loạt cơ hội sóng thần trên các đồng coin khác.
                </p>
              </div>

              <div id="qtb-barriers" className="space-y-3">
                <h2 className="text-base font-bold text-foreground">2. Cấu trúc 3 Rào chắn (TP, SL, Rào thời gian)</h2>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div className="p-3.5 rounded-xl border border-emerald-500/30 bg-emerald-500/5 space-y-1.5">
                    <span className="text-xs font-bold text-emerald-500 tabular-nums">1. RÀO CHẮN TRÊN (UPPER TP BARRIER)</span>
                    <p className="text-xs text-muted-foreground leading-relaxed">
                      Kích hoạt khi lệnh đạt từ <strong>+22% đến +35% ROI</strong> (hoặc chạm giá TP). Bot lập tức đóng vị thế và đút túi lợi nhuận ngay, không chờ đợi giá đảo chiều.
                    </p>
                  </div>

                  <div className="p-3.5 rounded-xl border border-rose-500/30 bg-rose-500/5 space-y-1.5">
                    <span className="text-xs font-bold text-rose-500 tabular-nums">2. RÀO CHẮN DƯỚI (LOWER SL BARRIER)</span>
                    <p className="text-xs text-muted-foreground leading-relaxed">
                      Kích hoạt khi lệnh vi phạm ngưỡng cắt lỗ cấu trúc (hoặc chạm -20% ROI). Cắt bỏ vị thế ngay để giới hạn mức lỗ tối đa trong tầm kiểm soát.
                    </p>
                  </div>

                  <div className="p-3.5 rounded-xl border border-amber-500/30 bg-amber-500/5 space-y-1.5">
                    <span className="text-xs font-bold text-amber-500 tabular-nums">3. RÀO THỜI GIAN (VERTICAL TIME BARRIER)</span>
                    <p className="text-xs text-muted-foreground leading-relaxed">
                      Kích hoạt khi lệnh đã mở quá <strong>45 phút</strong> mà giá không chạm TP hay SL (đang lình xình $\pm 3\%$). Tự động đóng lệnh Timeout để thu hồi vốn và nhả slot!
                    </p>
                  </div>
                </div>
              </div>

              <div id="qtb-example" className="space-y-3">
                <h2 className="text-base font-bold text-foreground">3. Ví dụ thực tế: Vòng quay vốn thần tốc</h2>
                <div className="p-4 rounded-xl border border-border/60 bg-card/60 space-y-2 text-xs text-muted-foreground leading-relaxed">
                  <p>
                    • <strong>Lệnh thắng đậm:</strong> <code>PROMUSDT Short</code> đạt +34.16% ROI $
ightarrow$ Lập tức chạm Rào chắn Trên (Upper Barrier) và được chốt lời tự động mang về +$34.14 USDT.
                  </p>
                  <p>
                    • <strong>Lệnh đi ngang:</strong> <code>BTRUSDT</code> mở suốt 45 phút mà chỉ lời 0.00% $
ightarrow$ Chạm Rào chắn Thời gian (Vertical Barrier) và tự động đóng, nhả 1 slot trống cho bot quét trúng mã <code>XMRUSDT</code> đang bay mạnh!
                  </p>
                </div>
              </div>
            </article>
  );
};

export const QuantAdaptiveKamaZscoreSectionVi: React.FC<DocSectionProps> = () => {
  return (
            <article className="space-y-6">
              <div className="space-y-1.5 border-b border-border/60 pb-4">
                <div className="flex items-center gap-2 text-xs tabular-nums text-muted-foreground">
                  <span>Bách khoa toàn thư thuật toán & cơ chế định lượng</span>
                  <span>/</span>
                  <span className="text-foreground">Giải thuật Kaufman ER & Bollinger Z-Score</span>
                </div>
                <h1 className="text-2xl font-bold tracking-tight text-foreground">
                  Giải Thuật Kaufman Efficiency Ratio & Bollinger Z-Score
                </h1>
                <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
                  Bộ đôi giải thuật toán học từ Perry Kaufman và Tiến sĩ Ernest Chan giúp phân định chính xác giữa sóng xu hướng dứt khoát và sóng rung lắc sideway.
                </p>
              </div>

              <div id="qak-kaufman" className="space-y-3">
                <h2 className="text-base font-bold text-foreground">1. Kaufman ER và Khả năng tự thích ứng</h2>
                <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
                  <strong>Kaufman Efficiency Ratio (ER)</strong> đo lường tỷ lệ giữa khoảng cách thực tế mà giá đi được so với tổng dao động của từng cây nến:
                </p>
                <div className="p-3 rounded-xl border border-border/60 bg-muted/30 tabular-nums text-xs text-center text-foreground font-bold">
                  ER = |Giá hiện tại - Giá N nến trước| / Tổng (|Giá nến i - Giá nến i-1|)
                </div>
                <ul className="list-disc list-inside text-xs text-muted-foreground space-y-1 pl-2">
                  <li><strong>ER &gt; 0.60 (Sóng Tinh Khiết):</strong> Giá tăng/giảm dứt khoát, nến thân dài, ít râu $
ightarrow$ Phù hợp chiến thuật Bắt sóng lớn (Trend Following).</li>
                  <li><strong>ER &lt; 0.25 (Sóng Nhiễu Loạn):</strong> Giá giật cục, nến rút râu liên tục $
ightarrow$ Tự động chuyển sang Scalping ăn non hoặc đứng ngoài.</li>
                </ul>
              </div>

              <div id="qak-zscore" className="space-y-3">
                <h2 className="text-base font-bold text-foreground">2. Bollinger Z-Score và Bắt đáy Mean-Reversion</h2>
                <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
                  Theo Tiến sĩ Ernest Chan (*Algorithmic Trading*), <strong>Z-Score</strong> đo lường độ lệch chuẩn thống kê của giá so với đường trung bình động SMA 20 phiên:
                </p>
                <div className="p-3 rounded-xl border border-border/60 bg-muted/30 tabular-nums text-xs text-center text-foreground font-bold">
                  Z-Score = (Giá hiện tại - SMA(20)) / Độ lệch chuẩn σ(20)
                </div>
                <p className="text-xs text-muted-foreground leading-relaxed">
                  Khi <strong>Z-Score &le; -2.2</strong> (Giá rơi lệch 2.2 lần độ lệch chuẩn ra ngoài dải Bollinger Band dưới) kết hợp RSI &lt; 30, xác suất giá nảy ngược lại vùng trung bình (Mean-Reversion Bounce) lên tới <strong>trên 78%</strong>!
                </p>
              </div>

              <div id="qak-synergy" className="space-y-3">
                <h2 className="text-base font-bold text-foreground">3. Phối hợp nhịp nhàng giữa hai giải thuật</h2>
                <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
                  Bot kết hợp hai chỉ số này trong thời gian thực: Khi thị trường có <code>ER thấp</code> nhưng xuất hiện <code>Z-Score cực trị (&le; -2.2)</code>, bot lập tức kích hoạt chiến thuật <strong>Bollinger Mean Reversion Scalping</strong> để ăn trọn cú nảy giá nhanh trong 1 đến 3 cây nến 5m!
                </p>
              </div>
            </article>
  );
};

export const QuantTelemetryAiLabSectionVi: React.FC<DocSectionProps> = () => {
  return (
            <article className="space-y-6">
              <div className="space-y-1.5 border-b border-border/60 pb-4">
                <div className="flex items-center gap-2 text-xs tabular-nums text-muted-foreground">
                  <span>Bách khoa toàn thư thuật toán & cơ chế định lượng</span>
                  <span>/</span>
                  <span className="text-foreground">Mã gen định lượng và phản tư AI Strategy Lab</span>
                </div>
                <h1 className="text-2xl font-bold tracking-tight text-foreground">
                  Bộ Mã Gen Định Lượng (Quant Telemetry) & AI Strategy Lab
                </h1>
                <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
                  Cơ chế lưu trữ đầy đủ 100% bối cảnh vào/ra lệnh chuẩn dữ liệu Machine Learning, giúp trí tuệ nhân tạo phát hiện quy luật và tự động tối ưu hóa hệ số giao dịch.
                </p>
              </div>

              <div id="qtl-dna" className="space-y-3">
                <h2 className="text-base font-bold text-foreground">1. Bộ Mã Gen Định Lượng (Quant DNA Snapshot)</h2>
                <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
                  Để AI có thể phân tích chính xác nguyên nhân thắng/thua của một lệnh, hệ thống tự động chụp lại một bức ảnh định lượng (Quant Snapshot) tại đúng tích tắc mở lệnh, bao gồm:
                </p>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 tabular-nums text-xs">
                  <div className="p-2.5 rounded-lg border bg-card/60 text-center">
                    <span className="text-2xs text-muted-foreground font-sans block">Điểm Đồng Hồ</span>
                    <strong className="text-primary">16 / 100đ</strong>
                  </div>
                  <div className="p-2.5 rounded-lg border bg-card/60 text-center">
                    <span className="text-2xs text-muted-foreground font-sans block">Kaufman ER</span>
                    <strong className="text-foreground">0.09 (Chop)</strong>
                  </div>
                  <div className="p-2.5 rounded-lg border bg-card/60 text-center">
                    <span className="text-2xs text-muted-foreground font-sans block">Độ rộng Top 50</span>
                    <strong className="text-foreground">20% Uptrend</strong>
                  </div>
                  <div className="p-2.5 rounded-lg border bg-card/60 text-center">
                    <span className="text-2xs text-muted-foreground font-sans block">Lực Taker Buy</span>
                    <strong className="text-foreground">15% Gom mua</strong>
                  </div>
                </div>
              </div>

              <div id="qtl-terminal" className="space-y-3">
                <h2 className="text-base font-bold text-foreground">2. Cấu trúc dòng Log Terminal chuẩn định lượng</h2>
                <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
                  Trong trang <strong>Strategy Lab</strong>, mỗi lệnh đã chốt được nén gọn trên <strong>1 dòng duy nhất (Single-Line Log)</strong> chứa trọn vẹn các thông số:
                </p>
                <div className="p-3 rounded-xl border border-border/80 bg-[#090d13] text-[#7ee787] tabular-nums text-xs overflow-x-auto">
                  [2026-08-31 12:34:41] #1 BTRUSDT | SHORT 20x | In: $0.14987 -&gt; Out: $0.14845 | PnL: +$18.88 (+18.88% ROI) | Dur: 46m | Barrier: [UPPER_TP] SCALPING_TARGET_HIT | Regime: EXTREME_FEAR (16đ) | Breadth: 20% | TakerBuy: 15% | ER: 0.09 | RSI: 42 | ZScore: -2.1 | SL: $0.1510 | TP1: $0.1480
                </div>
              </div>

              <div id="qtl-ai-flow" className="space-y-3">
                <h2 className="text-base font-bold text-foreground">3. Quy trình AI đọc dữ liệu và Tự động tối ưu</h2>
                <div className="p-4 rounded-xl border border-border/60 bg-card/60 space-y-2 text-xs text-muted-foreground leading-relaxed">
                  <p>
                    <strong>Bước 1:</strong> Bạn bấm nút <strong>"Sao chép Lệnh Đã Chốt gửi AI"</strong> trên giao diện Strategy Lab.
                  </p>
                  <p>
                    <strong>Bước 2:</strong> Dán (Ctrl+V) toàn bộ nội dung gửi cho Antigravity AI trong khung chat.
                  </p>
                  <p>
                    <strong>Bước 3:</strong> AI sẽ đối chiếu toàn bộ các lệnh thắng/lỗ với bối cảnh thị trường (Regime, ER, Taker Buy) để tìm ra điểm nghẽn và tự động đề xuất cập nhật mã nguồn (điều chỉnh khoảng cách TP, siết ngưỡng lọc) giúp hệ thống ngày càng thông minh hơn!
                  </p>
                </div>
              </div>
            </article>
  );
};

export const QuickstartSectionVi: React.FC<DocSectionProps> = ({
  codeLang,
  setCodeLang,
  osTab,
  setOsTab,
  copiedCodeId,
  handleCopy,
  onNavigateSection,
}) => {
  return (
    <article className="space-y-6">
      <div className="space-y-1.5 border-b border-border/60 pb-4">
        <div className="flex items-center gap-2 text-xs tabular-nums text-muted-foreground">
          <span>Hướng dẫn bắt đầu</span>
          <span>/</span>
          <span className="text-foreground">Khởi động nhanh</span>
        </div>
        <h1 className="text-2xl font-bold tracking-tight text-foreground">
          Hướng dẫn bắt đầu nhanh
        </h1>
        <p className="text-xs sm:text-sm text-muted-foreground">
          Thiết lập hệ thống, kết nối sàn giao dịch thử nghiệm và thực thi chu trình phân tích định lượng đầu tiên.
        </p>
      </div>

      <div className="p-4 rounded-xl border border-border/60 bg-card/60 flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-primary" />
            <span className="text-xs font-semibold text-foreground">Môi trường thử nghiệm an toàn</span>
          </div>
          <p className="text-xs text-muted-foreground">
            Hệ thống tích hợp sẵn chế độ thử nghiệm với số dư ảo để kiểm tra tính năng đặt lệnh và bot tự động mà không ảnh hưởng vốn thật.
          </p>
        </div>
        <button
          type="button"
          onClick={() => onNavigateSection?.("settings-binance-api")}
          className="px-3.5 py-1.5 text-xs font-medium rounded-lg bg-foreground text-background hover:opacity-90 transition cursor-pointer shrink-0"
        >
          Xem cài đặt kết nối
        </button>
      </div>

      <div id="qs-intro" className="space-y-3">
        <h2 className="text-base font-bold text-foreground">1. Giới thiệu tổng quan</h2>
        <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
          Alpha Terminal là hệ thống giao dịch định lượng thế hệ mới tích hợp thuật toán phân tích đa khung thời gian 5 phút và 1 giờ, tự động tính toán điểm vào lệnh tối ưu, thiết lập cơ cấu dừng lỗ chốt lời bốn tầng và hỗ trợ bot tự động vận hành liên tục.
        </p>
      </div>

      <div id="qs-api-setup" className="space-y-3">
        <h2 className="text-base font-bold text-foreground">2. Cấu hình khóa kết nối API</h2>
        <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
          Để lấy khóa kết nối thử nghiệm miễn phí từ sàn: đăng nhập vào sàn giao dịch, chọn mục giao dịch thử nghiệm, tạo khóa kết nối mới và sao chép khóa định danh cùng khóa bí mật vào màn hình Cài đặt.
        </p>

        <div className="space-y-2">
          <div className="flex items-center gap-1 border-b border-border/60 pb-1">
            <button
              type="button"
              onClick={() => setOsTab("unix")}
              className={`px-2.5 py-1 rounded-md text-xs transition cursor-pointer ${
                osTab === "unix" ? "bg-muted text-foreground font-semibold" : "text-muted-foreground"
              }`}
            >
              Hệ điều hành macOS hoặc Linux
            </button>
            <button
              type="button"
              onClick={() => setOsTab("windows")}
              className={`px-2.5 py-1 rounded-md text-xs transition cursor-pointer ${
                osTab === "windows" ? "bg-muted text-foreground font-semibold" : "text-muted-foreground"
              }`}
            >
              Hệ điều hành Windows
            </button>
          </div>

          <div className="relative rounded-xl border border-border/60 bg-muted/40 p-3 tabular-nums text-xs overflow-x-auto">
            <button
              type="button"
              onClick={() =>
                handleCopy(
                  osTab === "unix"
                    ? 'export BINANCE_API_KEY="khoa_api_cua_ban"\nexport BINANCE_API_SECRET="khoa_bi_mat_cua_ban"'
                    : '$env:BINANCE_API_KEY="khoa_api_cua_ban"\n$env:BINANCE_API_SECRET="khoa_bi_mat_cua_ban"',
                  "env-copy"
                )
              }
              className="absolute top-2.5 right-2.5 p-1 rounded text-muted-foreground hover:text-foreground hover:bg-muted transition cursor-pointer"
              title="Sao chép"
            >
              {copiedCodeId === "env-copy" ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
            </button>
            <pre className="text-foreground leading-relaxed">
              {osTab === "unix" ? (
                <>
                  <span className="text-muted-foreground">1</span>  export BINANCE_API_KEY=<span className="text-emerald-500">"khoa_api_cua_ban"</span>
                  {"\n"}
                  <span className="text-muted-foreground">2</span>  export BINANCE_API_SECRET=<span className="text-emerald-500">"khoa_bi_mat_cua_ban"</span>
                </>
              ) : (
                <>
                  <span className="text-muted-foreground">1</span>  $env:BINANCE_API_KEY = <span className="text-emerald-500">"khoa_api_cua_ban"</span>
                  {"\n"}
                  <span className="text-muted-foreground">2</span>  $env:BINANCE_API_SECRET = <span className="text-emerald-500">"khoa_bi_mat_cua_ban"</span>
                </>
              )}
            </pre>
          </div>
        </div>
      </div>

      <div id="qs-demo-testnet" className="space-y-3">
        <h2 className="text-base font-bold text-foreground">3. Kiểm thử với môi trường thử nghiệm</h2>
        <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
          Hệ thống tích hợp chế độ thử nghiệm nội bộ hoặc sàn giao dịch thử nghiệm Binance Futures Testnet, giúp bạn đặt lệnh mua bán kiểm tra mà không lo rủi ro ảnh hưởng tới tài sản thật.
        </p>
      </div>

      <div id="qs-code-sample" className="space-y-3">
        <h2 className="text-base font-bold text-foreground">4. Mẫu mã nguồn đặt lệnh đầu tiên</h2>
        <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
          Mẫu lệnh gửi yêu cầu đặt lệnh thị trường kèm cấu trúc bảo vệ dừng lỗ chốt lời trực tiếp:
        </p>

        <div className="space-y-2">
          <div className="flex items-center gap-1 border-b border-border/60 pb-1">
            <button
              type="button"
              onClick={() => setCodeLang("typescript")}
              className={`px-2.5 py-1 rounded-md text-xs transition cursor-pointer ${
                codeLang === "typescript" ? "bg-muted text-foreground font-semibold" : "text-muted-foreground"
              }`}
            >
              TypeScript
            </button>
            <button
              type="button"
              onClick={() => setCodeLang("python")}
              className={`px-2.5 py-1 rounded-md text-xs transition cursor-pointer ${
                codeLang === "python" ? "bg-muted text-foreground font-semibold" : "text-muted-foreground"
              }`}
            >
              Python
            </button>
            <button
              type="button"
              onClick={() => setCodeLang("curl")}
              className={`px-2.5 py-1 rounded-md text-xs transition cursor-pointer ${
                codeLang === "curl" ? "bg-muted text-foreground font-semibold" : "text-muted-foreground"
              }`}
            >
              cURL
            </button>
          </div>

          <div className="relative rounded-xl border border-border/60 bg-muted/40 p-3 tabular-nums text-xs overflow-x-auto">
            <button
              type="button"
              onClick={() =>
                handleCopy(
                  codeLang === "typescript"
                    ? `import { BinanceClient } from "@binance/connector-typescript";\n\nconst client = new BinanceClient({ apiKey, apiSecret });\nconst order = await client.newOrder("BTCUSDT", "BUY", "MARKET", {\n  quantity: 0.05,\n});`
                    : codeLang === "python"
                    ? `import requests\n\nphan_hoi = requests.post(\n    "https://fapi.binance.com/fapi/v1/order",\n    json={"symbol": "BTCUSDT", "side": "BUY", "quantity": 0.05},\n    headers={"X-MBX-APIKEY": api_key}\n)`
                    : `curl -X POST "https://fapi.binance.com/fapi/v1/order" \\\n  -H "X-MBX-APIKEY: $BINANCE_API_KEY" \\\n  -d "symbol=BTCUSDT&side=BUY&type=MARKET&quantity=0.05"`,
                  "code-sample-copy"
                )
              }
              className="absolute top-2.5 right-2.5 p-1 rounded text-muted-foreground hover:text-foreground hover:bg-muted transition cursor-pointer"
              title="Sao chép"
            >
              {copiedCodeId === "code-sample-copy" ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
            </button>
            <pre className="text-foreground leading-relaxed">
              {codeLang === "typescript" && (
                <>
                  <span className="text-muted-foreground">1</span>  <span className="text-purple-400">import</span> {"{ BinanceClient }"}{" "}
                  <span className="text-purple-400">from</span> <span className="text-emerald-500">"@binance/connector-typescript"</span>;{"\n"}
                  <span className="text-muted-foreground">2</span>  {"\n"}
                  <span className="text-muted-foreground">3</span>  <span className="text-blue-400">const</span> client ={" "}
                  <span className="text-purple-400">new</span> <span className="text-amber-400">BinanceClient</span>({"{"} apiKey, apiSecret {"}"});{"\n"}
                  <span className="text-muted-foreground">4</span>  <span className="text-blue-400">const</span> order ={" "}
                  <span className="text-purple-400">await</span> client.<span className="text-amber-400">newOrder</span>(
                  <span className="text-emerald-500">"BTCUSDT"</span>, <span className="text-emerald-500">"BUY"</span>, <span className="text-emerald-500">"MARKET"</span>, {"{"}
                  {"\n"}
                  <span className="text-muted-foreground">5</span>    quantity: <span className="text-cyan-400">0.05</span>,{"\n"}
                  <span className="text-muted-foreground">6</span>  {"}"});
                </>
              )}
              {codeLang === "python" && (
                <>
                  <span className="text-muted-foreground">1</span>  <span className="text-purple-400">import</span> requests{"\n"}
                  <span className="text-muted-foreground">2</span>  {"\n"}
                  <span className="text-muted-foreground">3</span>  res = requests.<span className="text-amber-400">post</span>({" \n"}
                  <span className="text-muted-foreground">4</span>      <span className="text-emerald-500">"https://fapi.binance.com/fapi/v1/order"</span>,{"\n"}
                  <span className="text-muted-foreground">5</span>      json={"{"}<span className="text-emerald-500">"symbol"</span>: <span className="text-emerald-500">"BTCUSDT"</span>, <span className="text-emerald-500">"side"</span>: <span className="text-emerald-500">"BUY"</span>, <span className="text-emerald-500">"quantity"</span>: <span className="text-cyan-400">0.05</span>{"}"},{"\n"}
                  <span className="text-muted-foreground">6</span>      headers={"{"}<span className="text-emerald-500">"X-MBX-APIKEY"</span>: api_key{"}"}{"\n"}
                  <span className="text-muted-foreground">7</span>  )
                </>
              )}
              {codeLang === "curl" && (
                <>
                  <span className="text-muted-foreground">1</span>  curl -X POST <span className="text-emerald-500">"https://fapi.binance.com/fapi/v1/order"</span> \{"\n"}
                  <span className="text-muted-foreground">2</span>    -H <span className="text-cyan-400">"X-MBX-APIKEY: $BINANCE_API_KEY"</span> \{"\n"}
                  <span className="text-muted-foreground">3</span>    -d <span className="text-emerald-500">"symbol=BTCUSDT&side=BUY&type=MARKET&quantity=0.05"</span>
                </>
              )}
            </pre>
          </div>
        </div>
      </div>
    </article>
  );
};

export const SystemArchitectureSectionVi: React.FC<DocSectionProps> = () => {
  return (
            <article className="space-y-6">
              <div className="space-y-1.5 border-b border-border/60 pb-4">
                <div className="flex items-center gap-2 text-xs tabular-nums text-muted-foreground">
                  <span>Hướng dẫn bắt đầu</span>
                  <span>/</span>
                  <span className="text-foreground">Tổng quan hệ thống</span>
                </div>
                <h1 className="text-2xl font-bold tracking-tight text-foreground">
                  Tổng quan hệ thống
                </h1>
                <p className="text-xs sm:text-sm text-muted-foreground">
                  Cấu trúc các phân hệ chức năng và nguyên tắc vận hành an toàn của Alpha Terminal.
                </p>
              </div>

              <div id="sa-overview" className="space-y-3">
                <h2 className="text-base font-bold text-foreground">1. Kiến trúc phân hệ thiết bị đầu cuối</h2>
                <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
                  Alpha Terminal được thiết kế dạng mô-đun hóa, phân tách rõ ràng giữa lớp giao diện trực quan, lớp thuật toán tính toán định lượng phía máy khách, lớp lưu trữ cấu hình trình duyệt và lớp kết nối dữ liệu thời gian thực qua giao thức mạng trực tiếp.
                </p>
              </div>

              <div id="sa-components" className="space-y-3">
                <h2 className="text-base font-bold text-foreground">2. Năm màn hình chức năng cốt lõi</h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="p-4 rounded-xl border border-border/60 bg-card/60 space-y-1.5">
                    <span className="text-xs font-semibold text-foreground block">Biểu đồ</span>
                    <p className="text-xs text-muted-foreground">
                      Không gian phân tích kỹ thuật với nến trực tiếp, chỉ báo thích ứng KAMA, đường chặn lỗ cấu trúc và các điểm tín hiệu mua bán định lượng.
                    </p>
                  </div>
                  <div className="p-4 rounded-xl border border-border/60 bg-card/60 space-y-1.5">
                    <span className="text-xs font-semibold text-foreground block">Danh sách theo dõi</span>
                    <p className="text-xs text-muted-foreground">
                      Hệ thống radar quét liên tục toàn thị trường, xếp hạng điểm chất lượng cơ hội và phân loại trạng thái xu hướng.
                    </p>
                  </div>
                  <div className="p-4 rounded-xl border border-border/60 bg-card/60 space-y-1.5">
                    <span className="text-xs font-semibold text-foreground block">Vị thế</span>
                    <p className="text-xs text-muted-foreground">
                      Bảng điều khiển lệnh mở, cơ chế đặt lệnh một chạm, công tắc bot tự động và nút dừng khẩn cấp toàn hệ thống.
                    </p>
                  </div>
                  <div className="p-4 rounded-xl border border-border/60 bg-card/60 space-y-1.5">
                    <span className="text-xs font-semibold text-foreground block">Phòng nghiên cứu chiến lược</span>
                    <p className="text-xs text-muted-foreground">
                      Thống kê hiệu suất thuật toán, hiển thị dòng suy luận trực tiếp của trí tuệ nhân tạo và nhật ký tự phản tư sau từng giao dịch.
                    </p>
                  </div>
                </div>
              </div>

              <div id="sa-security" className="space-y-3">
                <h2 className="text-base font-bold text-foreground">3. Cơ chế bảo mật lưu trữ cục bộ</h2>
                <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
                  Toàn bộ thông tin khóa kết nối API được lưu trữ mã hóa trực tiếp trong bộ nhớ cục bộ của trình duyệt người dùng. Hệ thống không lưu trữ khóa trên bất kỳ máy chủ trung gian nào và khuyến nghị chỉ cấp quyền đọc dữ liệu cùng quyền giao dịch hợp đồng tương lai, tuyệt đối không cấp quyền rút tiền.
                </p>
              </div>
            </article>
  );
};

export const TradingLifecycleSectionVi: React.FC<DocSectionProps> = () => {
  return (
            <article className="space-y-6">
              <div className="space-y-1.5 border-b border-border/60 pb-4">
                <div className="flex items-center gap-2 text-xs tabular-nums text-muted-foreground">
                  <span>Hướng dẫn bắt đầu</span>
                  <span>/</span>
                  <span className="text-foreground">Chu trình vận hành chuẩn</span>
                </div>
                <h1 className="text-2xl font-bold tracking-tight text-foreground">
                  Chu trình vận hành chuẩn
                </h1>
                <p className="text-xs sm:text-sm text-muted-foreground">
                  Các bước thực hiện một chu kỳ giao dịch định lượng hoàn chỉnh từ quét tín hiệu đến phản tư sau lệnh.
                </p>
              </div>

              <div id="tl-steps" className="space-y-3">
                <h2 className="text-base font-bold text-foreground">1. Quy trình giao dịch năm bước</h2>
                <div className="space-y-2">
                  <div className="p-3 rounded-lg border border-border/60 bg-muted/20 text-xs">
                    <span className="font-semibold text-foreground">Bước 1: Quét cơ hội tại Danh sách theo dõi</span>
                    <p className="text-muted-foreground mt-0.5">Sử dụng bộ lọc điểm cao để tìm các mã có điểm chất lượng từ 80 điểm trở lên và đang có xu hướng đồng thuận.</p>
                  </div>
                  <div className="p-3 rounded-lg border border-border/60 bg-muted/20 text-xs">
                    <span className="font-semibold text-foreground">Bước 2: Kiểm chứng trên Biểu đồ</span>
                    <p className="text-muted-foreground mt-0.5">Quan sát vị trí giá so với đường KAMA, xác nhận tín hiệu tam giác xanh và kiểm tra khoảng cách đường chặn lỗ cấu trúc.</p>
                  </div>
                  <div className="p-3 rounded-lg border border-border/60 bg-muted/20 text-xs">
                    <span className="font-semibold text-foreground">Bước 3: Thực thi lệnh tại mục Vị thế</span>
                    <p className="text-muted-foreground mt-0.5">Chọn mức đòn bẩy và nhập số tiền ký quỹ, hệ thống sẽ tự động tính toán điểm dừng lỗ và các mốc chốt lời tương ứng.</p>
                  </div>
                  <div className="p-3 rounded-lg border border-border/60 bg-muted/20 text-xs">
                    <span className="font-semibold text-foreground">Bước 4: Quản trị vị thế theo bốn tầng thoát lệnh</span>
                    <p className="text-muted-foreground mt-0.5">Hệ thống tự động thực hiện chốt lời một phần tại mức 1.5R, dời dừng lỗ về hòa vốn và kéo trailing stop để tối ưu lợi nhuận.</p>
                  </div>
                  <div className="p-3 rounded-lg border border-border/60 bg-muted/20 text-xs">
                    <span className="font-semibold text-foreground">Bước 5: Đọc đúc kết tại Phòng nghiên cứu chiến lược</span>
                    <p className="text-muted-foreground mt-0.5">Sau khi đóng vị thế, kiểm tra phần tự phản tư của trí tuệ nhân tạo để ghi nhận bài học kinh nghiệm và đánh giá mức độ tuân thủ kỷ luật.</p>
                  </div>
                </div>
              </div>

              <div id="tl-confluence-rule" className="space-y-3">
                <h2 className="text-base font-bold text-foreground">2. Nguyên tắc đồng thuận bắt buộc</h2>
                <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
                  Hệ thống chỉ kích hoạt tín hiệu vào lệnh khi có sự đồng thuận giữa khung thời gian lớn 1 giờ và khung thời gian vào lệnh 5 phút. Khi khung lớn đang giảm, các tín hiệu mua ngắn hạn sẽ tự động bị đánh giá ở mức lọc bỏ để bảo vệ tài khoản khỏi các bẫy giá hồi phục tạm thời.
                </p>
              </div>

              <div id="tl-capital-protection" className="space-y-3">
                <h2 className="text-base font-bold text-foreground">3. Tự động hóa bảo vệ vốn</h2>
                <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
                  Mỗi lệnh gửi lên sàn luôn đi kèm giá cắt lỗ dựa trên biến động thực tế của thị trường. Nhờ vậy, ngay cả trong trường hợp mất kết nối mạng hoặc thiết bị tắt đột ngột, tài khoản của bạn vẫn được bảo vệ 24/7 trên máy chủ của sàn giao dịch.
                </p>
              </div>
            </article>
  );
};

export const ChartCandlestickSectionVi: React.FC<DocSectionProps> = () => {
  return (
            <article className="space-y-6">
              <div className="space-y-1.5 border-b border-border/60 pb-4">
                <div className="flex items-center gap-2 text-xs tabular-nums text-muted-foreground">
                  <span>Sổ tay biểu đồ kỹ thuật</span>
                  <span>/</span>
                  <span className="text-foreground">Cấu trúc nến và dữ liệu giá</span>
                </div>
                <h1 className="text-2xl font-bold tracking-tight text-foreground">
                  Cấu trúc nến và dữ liệu giá
                </h1>
                <p className="text-xs sm:text-sm text-muted-foreground">
                  Giải nghĩa toàn bộ các thành phần hiển thị nến, hộp thông tin chi tiết và khối lượng giao dịch.
                </p>
              </div>

              <div id="cc-candlestick" className="space-y-3">
                <h2 className="text-base font-bold text-foreground">1. Biểu đồ nến Nhật và màu sắc</h2>
                <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
                  Biểu đồ sử dụng mô hình nến chuẩn để thể hiện hành vi giá trong từng khoảng thời gian:
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="p-3.5 rounded-xl border border-emerald-500/30 bg-emerald-500/5 space-y-1">
                    <span className="text-xs font-semibold text-emerald-500">Nến xanh lá cây (Nến tăng)</span>
                    <p className="text-xs text-muted-foreground">
                      Xuất hiện khi giá đóng cửa cao hơn giá mở cửa, thể hiện ưu thế của phe mua trong phiên giao dịch đó.
                    </p>
                  </div>
                  <div className="p-3.5 rounded-xl border border-rose-500/30 bg-rose-500/5 space-y-1">
                    <span className="text-xs font-semibold text-rose-500">Nến đỏ (Nến giảm)</span>
                    <p className="text-xs text-muted-foreground">
                      Xuất hiện khi giá đóng cửa thấp hơn giá mở cửa, thể hiện ưu thế của phe bán trong phiên giao dịch đó.
                    </p>
                  </div>
                </div>
              </div>

              <div id="cc-tooltip" className="space-y-3">
                <h2 className="text-base font-bold text-foreground">2. Hộp thông tin giá khi rê chuột</h2>
                <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
                  Khi rê chuột qua bất kỳ vị trí nào trên biểu đồ, hộp thông tin sẽ hiển thị các chỉ số chi tiết của cây nến tại mốc thời gian đó:
                </p>

                <div className="overflow-x-auto rounded-xl border border-border/60">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-muted/80 text-muted-foreground tabular-nums">
                      <tr>
                        <th className="py-2.5 px-3.5 font-semibold">Tên mục</th>
                        <th className="py-2.5 px-3.5 font-semibold">Ý nghĩa chi tiết</th>
                        <th className="py-2.5 px-3.5 font-semibold">Mục đích sử dụng</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border/40 tabular-nums text-muted-foreground">
                      <tr>
                        <td className="py-2.5 px-3.5 text-foreground">open</td>
                        <td className="py-2.5 px-3.5">Giá mở cửa của phiên nến</td>
                        <td className="py-2.5 px-3.5">Xác định điểm khởi đầu chu kỳ</td>
                      </tr>
                      <tr>
                        <td className="py-2.5 px-3.5 text-foreground">close</td>
                        <td className="py-2.5 px-3.5">Giá đóng cửa của phiên nến</td>
                        <td className="py-2.5 px-3.5">Xác định mức giá thanh toán cuối phiên</td>
                      </tr>
                      <tr>
                        <td className="py-2.5 px-3.5 text-foreground">highest</td>
                        <td className="py-2.5 px-3.5">Mức giá cao nhất đạt được trong phiên</td>
                        <td className="py-2.5 px-3.5">Nhận diện đỉnh ngắn hạn và vùng cản</td>
                      </tr>
                      <tr>
                        <td className="py-2.5 px-3.5 text-foreground">lowest</td>
                        <td className="py-2.5 px-3.5">Mức giá thấp nhất chạm tới trong phiên</td>
                        <td className="py-2.5 px-3.5">Nhận diện đáy ngắn hạn và hỗ trợ</td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              </div>

              <div id="cc-volume" className="space-y-3">
                <h2 className="text-base font-bold text-foreground">3. Cột khối lượng giao dịch bên dưới</h2>
                <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
                  Phần biểu đồ phụ phía dưới hiển thị khối lượng khớp lệnh thực tế của từng cây nến. Cột màu xanh đại diện cho khối lượng trong phiên tăng giá, cột màu đỏ đại diện cho khối lượng trong phiên giảm giá. Khi cột khối lượng tăng vọt gấp nhiều lần mức trung bình, đó là dấu hiệu của dòng tiền lớn tham gia thị trường.
                </p>
              </div>
            </article>
  );
};

export const ChartIndicatorsSectionVi: React.FC<DocSectionProps> = () => {
  return (
            <article className="space-y-6">
              <div className="space-y-1.5 border-b border-border/60 pb-4">
                <div className="flex items-center gap-2 text-xs tabular-nums text-muted-foreground">
                  <span>Sổ tay biểu đồ kỹ thuật</span>
                  <span>/</span>
                  <span className="text-foreground">Chỉ báo KAMA và chặn lỗ cấu trúc</span>
                </div>
                <h1 className="text-2xl font-bold tracking-tight text-foreground">
                  Chỉ báo KAMA và chặn lỗ cấu trúc
                </h1>
                <p className="text-xs sm:text-sm text-muted-foreground">
                  Tìm hiểu nguyên lý vận hành của đường trung bình động thích ứng và đường chặn lỗ động bám theo cấu trúc đỉnh đáy.
                </p>
              </div>

              <div id="ci-kama" className="space-y-3">
                <h2 className="text-base font-bold text-foreground">1. Đường trung bình động thích ứng KAMA</h2>
                <div className="p-4 rounded-xl border border-sky-500/30 bg-sky-500/5 space-y-2">
                  <div className="flex items-center gap-2">
                    <div className="w-3 h-1 bg-sky-500 rounded-full" />
                    <span className="text-xs font-semibold text-sky-500">Đường KAMA Adaptive (Đường xanh dương lượn sóng)</span>
                  </div>
                  <p className="text-xs text-muted-foreground leading-relaxed">
                    Đây là chỉ báo trung bình động thích ứng do Perry Kaufman phát minh. Điểm đặc biệt của KAMA là khả năng tự điều chỉnh tốc độ theo độ biến động của thị trường: khi thị trường đi ngang có nhiều nhiễu giá, đường KAMA sẽ tự động đi ngang phẳng để tránh tạo tín hiệu giả; khi thị trường bứt phá hình thành xu hướng mạnh mẽ, đường KAMA sẽ dốc nhanh theo giá để người dùng không bỏ lỡ điểm bám xu hướng.
                  </p>
                </div>
              </div>

              <div id="ci-trailing" className="space-y-3">
                <h2 className="text-base font-bold text-foreground">2. Đường chặn lỗ cấu trúc động</h2>
                <div className="p-4 rounded-xl border border-orange-500/30 bg-orange-500/5 space-y-2">
                  <div className="flex items-center gap-2">
                    <div className="w-3 h-0.5 border-t-2 border-dashed border-orange-500" />
                    <span className="text-xs font-semibold text-orange-500">Đường Structure Trailing Stop (Đường cam nét đứt giật cấp)</span>
                  </div>
                  <p className="text-xs text-muted-foreground leading-relaxed">
                    Đường chặn lỗ này được thuật toán tính toán tự động dựa trên các đáy hoặc đỉnh cấu trúc gần nhất kết hợp biên độ dao động thực tế. Khi giá di chuyển theo hướng có lợi và tạo các đỉnh đáy mới cao hơn, đường chặn lỗ sẽ tự động nhảy giật cấp nâng lên mốc bảo vệ mới nhằm khóa chặt phần lợi nhuận đã đạt được.
                  </p>
                </div>
              </div>

              <div id="ci-synergy" className="space-y-3">
                <h2 className="text-base font-bold text-foreground">3. Phối hợp KAMA và chặn lỗ cấu trúc</h2>
                <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
                  Khi giá nằm trên đường KAMA xanh dương và đường chặn lỗ cam nằm ngay dưới hỗ trợ cấu trúc, đó là trạng thái xu hướng tăng lành mạnh. Nếu nến giá quay đầu phá vỡ xuống dưới đường chặn lỗ cam, thuật toán sẽ tự động phát tín hiệu thoát vị thế để tránh việc mất mát lợi nhuận.
                </p>
              </div>
            </article>
  );
};

export const ChartSignalsSectionVi: React.FC<DocSectionProps> = () => {
  return (
            <article className="space-y-6">
              <div className="space-y-1.5 border-b border-border/60 pb-4">
                <div className="flex items-center gap-2 text-xs tabular-nums text-muted-foreground">
                  <span>Sổ tay biểu đồ kỹ thuật</span>
                  <span>/</span>
                  <span className="text-foreground">Ký hiệu tín hiệu mua bán và chốt lời</span>
                </div>
                <h1 className="text-2xl font-bold tracking-tight text-foreground">
                  Ký hiệu tín hiệu mua bán và chốt lời
                </h1>
                <p className="text-xs sm:text-sm text-muted-foreground">
                  Bảng tra cứu đầy đủ các ký hiệu hình học và chỉ số xuất hiện trực tiếp trên thân nến biểu đồ.
                </p>
              </div>

              <div id="cs-buy-triangle" className="space-y-3">
                <h2 className="text-base font-bold text-foreground">1. Tam giác xanh hướng lên kèm điểm số</h2>
                <div className="p-4 rounded-xl border border-emerald-500/30 bg-emerald-500/5 space-y-2">
                  <div className="flex items-center gap-2">
                    <span className="text-emerald-500 font-bold text-base">▲ 80đ</span>
                    <span className="text-xs font-semibold text-emerald-500">Tín hiệu mở vị thế mua</span>
                  </div>
                  <p className="text-xs text-muted-foreground leading-relaxed">
                    Hình tam giác màu xanh lá cây chỉ lên phía trên biểu thị một tín hiệu vào lệnh mua đã được thuật toán xác nhận. Con số đi kèm (ví dụ 80đ hoặc 65đ) chính là điểm chất lượng cơ hội từ 0 đến 100 điểm của cây nến đó. Điểm càng cao chứng tỏ cơ hội có xác suất thành công càng lớn.
                  </p>
                </div>
              </div>

              <div id="cs-sell-triangle" className="space-y-3">
                <h2 className="text-base font-bold text-foreground">2. Tam giác đỏ hướng xuống</h2>
                <div className="p-4 rounded-xl border border-rose-500/30 bg-rose-500/5 space-y-2">
                  <div className="flex items-center gap-2">
                    <span className="text-rose-500 font-bold text-base">▼</span>
                    <span className="text-xs font-semibold text-rose-500">Tín hiệu bán hoặc thoát lệnh</span>
                  </div>
                  <p className="text-xs text-muted-foreground leading-relaxed">
                    Hình tam giác màu đỏ chỉ xuống dưới cảnh báo xu hướng tăng đã bị phá vỡ hoặc có tín hiệu mở vị thế bán trong một xu hướng giảm rõ rệt. Người dùng nên cân nhắc đóng các vị thế mua đang nắm giữ khi thấy biểu tượng này.
                  </p>
                </div>
              </div>

              <div id="cs-take-profit-diamond" className="space-y-3">
                <h2 className="text-base font-bold text-foreground">3. Hình thoi kim cương vàng</h2>
                <div className="p-4 rounded-xl border border-amber-500/30 bg-amber-500/5 space-y-2">
                  <div className="flex items-center gap-2">
                    <span className="text-amber-500 font-bold text-base">◆</span>
                    <span className="text-xs font-semibold text-amber-500">Tín hiệu chốt lời từng phần</span>
                  </div>
                  <p className="text-xs text-muted-foreground leading-relaxed">
                    Biểu tượng hình thoi màu vàng cam xuất hiện tại các điểm giá đạt mục tiêu lợi nhuận ngắn hạn hoặc chạm vùng cản động. Đây là thời điểm thích hợp để thực hiện chốt 50% khối lượng lệnh nhằm bảo vệ thành quả.
                  </p>
                </div>
              </div>
            </article>
  );
};

export const ChartExitTiersSectionVi: React.FC<DocSectionProps> = () => {
  return (
            <article className="space-y-6">
              <div className="space-y-1.5 border-b border-border/60 pb-4">
                <div className="flex items-center gap-2 text-xs tabular-nums text-muted-foreground">
                  <span>Sổ tay biểu đồ kỹ thuật</span>
                  <span>/</span>
                  <span className="text-foreground">Đường mốc chốt lời và hòa vốn</span>
                </div>
                <h1 className="text-2xl font-bold tracking-tight text-foreground">
                  Đường mốc chốt lời và hòa vốn
                </h1>
                <p className="text-xs sm:text-sm text-muted-foreground">
                  Quy chuẩn các đường kẻ ngang hỗ trợ quản trị rủi ro và cơ cấu thoát lệnh tự động bốn tầng.
                </p>
              </div>

              <div id="ce-tp1" className="space-y-3">
                <h2 className="text-base font-bold text-foreground">1. Đường nét đứt xanh lá chốt lời 1.5R</h2>
                <div className="p-4 rounded-xl border border-emerald-500/30 bg-emerald-500/5 space-y-1.5">
                  <div className="flex items-center gap-2">
                    <div className="w-4 h-0.5 border-t-2 border-dashed border-emerald-500" />
                    <span className="text-xs font-semibold text-emerald-500">TP 50% (+1.5R)</span>
                  </div>
                  <p className="text-xs text-muted-foreground leading-relaxed">
                    Đường ngang màu xanh lá cây nét đứt hiển thị mốc giá mà tại đó lợi nhuận đạt gấp 1.5 lần mức rủi ro ban đầu (1.5R). Khi giá chạm mốc này, thuật toán khuyến nghị hoặc tự động chốt một nửa vị thế để thu hồi vốn và tạo tâm lý an tâm cho nhà giao dịch.
                  </p>
                </div>
              </div>

              <div id="ce-be" className="space-y-3">
                <h2 className="text-base font-bold text-foreground">2. Đường nét đứt vàng cam hòa vốn</h2>
                <div className="p-4 rounded-xl border border-amber-500/30 bg-amber-500/5 space-y-1.5">
                  <div className="flex items-center gap-2">
                    <div className="w-4 h-0.5 border-t-2 border-dashed border-amber-500" />
                    <span className="text-xs font-semibold text-amber-500">Hòa vốn (B.E)</span>
                  </div>
                  <p className="text-xs text-muted-foreground leading-relaxed">
                    Đường ngang màu vàng cam nét đứt biểu thị mức giá hòa vốn (bao gồm cả ước tính phí giao dịch). Sau khi mốc chốt lời tầng một được kích hoạt, điểm dừng lỗ của phần vị thế còn lại sẽ tự động được kéo về đường này để đảm bảo rằng lệnh giao dịch không thể bị lỗ trong bất kỳ tình huống nào.
                  </p>
                </div>
              </div>

              <div id="ce-engine" className="space-y-3">
                <h2 className="text-base font-bold text-foreground">3. Cơ chế thoát lệnh bốn tầng tự động</h2>
                <div className="space-y-2">
                  <div className="p-3 rounded-lg border border-border/60 bg-muted/20 text-xs">
                    <span className="font-semibold text-foreground">Tầng 1: Chốt 50% tại mốc 1.5R</span>
                    <p className="text-muted-foreground mt-0.5">Thu về lợi nhuận tiền mặt ngay khi đạt tỷ lệ kỳ vọng cơ bản.</p>
                  </div>
                  <div className="p-3 rounded-lg border border-border/60 bg-muted/20 text-xs">
                    <span className="font-semibold text-foreground">Tầng 2: Dời dừng lỗ về hòa vốn</span>
                    <p className="text-muted-foreground mt-0.5">Xóa bỏ hoàn toàn nguy cơ thua lỗ cho 50% khối lượng còn lại.</p>
                  </div>
                  <div className="p-3 rounded-lg border border-border/60 bg-muted/20 text-xs">
                    <span className="font-semibold text-foreground">Tầng 3: Chốt tiếp 30% tại mốc 2.6R</span>
                    <p className="text-muted-foreground mt-0.5">Hiện thực hóa phần lớn lợi nhuận khi thị trường kéo dài sóng tăng.</p>
                  </div>
                  <div className="p-3 rounded-lg border border-border/60 bg-muted/20 text-xs">
                    <span className="font-semibold text-foreground">Tầng 4: Duy trì 20% gồng lãi theo cấu trúc</span>
                    <p className="text-muted-foreground mt-0.5">Để phần vị thế cuối cùng tự do tăng trưởng bám theo đường chặn lỗ cấu trúc đến khi xu hướng đảo chiều hoàn toàn.</p>
                  </div>
                </div>
              </div>
            </article>
  );
};

export const ChartControlsSectionVi: React.FC<DocSectionProps> = () => {
  return (
            <article className="space-y-6">
              <div className="space-y-1.5 border-b border-border/60 pb-4">
                <div className="flex items-center gap-2 text-xs tabular-nums text-muted-foreground">
                  <span>Sổ tay biểu đồ kỹ thuật</span>
                  <span>/</span>
                  <span className="text-foreground">Thanh công cụ và trạng thái hệ thống</span>
                </div>
                <h1 className="text-2xl font-bold tracking-tight text-foreground">
                  Thanh công cụ và trạng thái hệ thống
                </h1>
                <p className="text-xs sm:text-sm text-muted-foreground">
                  Hướng dẫn chi tiết các nút điều khiển, bộ chuyển đổi khung thời gian, thanh trạng thái và tính năng tải lịch sử nến.
                </p>
              </div>

              <div id="ct-power-button" className="space-y-3">
                <h2 className="text-base font-bold text-foreground">1. Nút bật tắt hệ thống</h2>
                <div className="p-4 rounded-xl border border-border/60 bg-card/60 space-y-2">
                  <div className="flex items-center gap-2">
                    <Power className="w-4 h-4 text-emerald-500" />
                    <span className="text-xs font-semibold text-foreground">Công tắc nguồn hệ thống</span>
                  </div>
                  <p className="text-xs text-muted-foreground leading-relaxed">
                    Nút bấm này cho phép người dùng ngắt hoặc tái kích hoạt toàn bộ luồng kết nối API và truyền dữ liệu trực tiếp với sàn. Khi chuyển sang trạng thái tắt, hệ thống sẽ ngừng gửi các yêu cầu nền để tiết kiệm tài nguyên mạng và bảo đảm an toàn khi bạn không muốn thực hiện giao dịch.
                  </p>
                </div>
              </div>

              <div id="ct-timeframes" className="space-y-3">
                <h2 className="text-base font-bold text-foreground">2. Bộ chọn khung thời gian</h2>
                <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
                  Hệ thống hỗ trợ 6 khung thời gian tiêu chuẩn gồm 1 phút, 5 phút, 15 phút, 1 giờ, 4 giờ và 1 ngày. Khung thời gian mặc định cho việc tìm điểm vào lệnh định lượng là 5 phút kết hợp tham chiếu xu hướng khung 1 giờ.
                </p>
              </div>

              <div id="ct-hud-metrics" className="space-y-3">
                <h2 className="text-base font-bold text-foreground">3. Thanh thông tin xu hướng và điểm số</h2>
                <div className="p-4 rounded-xl border border-border/60 bg-card/60 space-y-3">
                  <div className="space-y-1">
                    <span className="text-xs font-semibold text-foreground">Chỉ báo xu hướng khung 1 giờ</span>
                    <p className="text-xs text-muted-foreground">Hiển thị thẻ màu xanh lá với mũi tên hướng lên khi khung lớn tăng giá, màu đỏ khi giảm giá và màu xám khi thị trường đi ngang.</p>
                  </div>
                  <div className="space-y-1">
                    <span className="text-xs font-semibold text-foreground">Huy hiệu điểm Setup</span>
                    <p className="text-xs text-muted-foreground">Hiển thị tổng điểm chất lượng cơ hội hiện tại trên thang 100 điểm cùng đánh giá phân loại (Mạnh, Trung bình hoặc Đã lọc bỏ).</p>
                  </div>
                  <div className="space-y-1">
                    <span className="text-xs font-semibold text-foreground">Kế hoạch rủi ro thời gian thực</span>
                    <p className="text-xs text-muted-foreground">Tự động tính toán mức giá cắt lỗ, giá chốt lời 50%, tỷ lệ rủi ro trên lợi nhuận và số tiền ký quỹ cần thiết cho vị thế dự kiến.</p>
                  </div>
                </div>
              </div>

              <div id="ct-history-pan" className="space-y-3">
                <h2 className="text-base font-bold text-foreground">4. Thanh trượt phóng to và tải thêm lịch sử</h2>
                <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
                  Ở góc trên bên trái biểu đồ có nút tải thêm lịch sử nến. Khi bạn cuộn hoặc kéo biểu đồ về phía bên trái, hệ thống sẽ tự động tải các cụm 1000 cây nến quá khứ tiếp theo mà không làm gián đoạn vị trí quan sát của bạn. Thanh trượt phía dưới cùng cho phép bạn thu phóng khoảng thời gian xem từ vài giờ tới nhiều tháng dữ liệu.
                </p>
              </div>
            </article>
  );
};

export const ScreenerFiltersSectionVi: React.FC<DocSectionProps> = () => {
  return (
            <article className="space-y-6">
              <div className="space-y-1.5 border-b border-border/60 pb-4">
                <div className="flex items-center gap-2 text-xs tabular-nums text-muted-foreground">
                  <span>Danh sách theo dõi và radar tín hiệu</span>
                  <span>/</span>
                  <span className="text-foreground">Bộ lọc phân loại thị trường</span>
                </div>
                <h1 className="text-2xl font-bold tracking-tight text-foreground">
                  Bộ lọc phân loại thị trường
                </h1>
                <p className="text-xs sm:text-sm text-muted-foreground">
                  Hướng dẫn sử dụng radar tín hiệu để phát hiện sớm các cơ hội giao dịch có chất lượng cao nhất.
                </p>
              </div>

              <div id="sf-modes" className="space-y-3">
                <h2 className="text-base font-bold text-foreground">1. Các chế độ lọc thị trường</h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="p-3.5 rounded-xl border border-border/60 bg-card/60 space-y-1">
                    <span className="text-xs font-semibold text-foreground">Điểm cao</span>
                    <p className="text-xs text-muted-foreground">Ưu tiên hiển thị các đồng tiền có điểm Setup từ 65 điểm trở lên.</p>
                  </div>
                  <div className="p-3.5 rounded-xl border border-border/60 bg-card/60 space-y-1">
                    <span className="text-xs font-semibold text-foreground">Tín hiệu mua</span>
                    <p className="text-xs text-muted-foreground">Lọc riêng các mã đang xuất hiện tín hiệu mua ở khung thời gian hiện tại.</p>
                  </div>
                  <div className="p-3.5 rounded-xl border border-border/60 bg-card/60 space-y-1">
                    <span className="text-xs font-semibold text-foreground">Tín hiệu chốt lời</span>
                    <p className="text-xs text-muted-foreground">Hiển thị các mã đã chạm vùng chốt lời từng phần hoặc chạm cản động.</p>
                  </div>
                  <div className="p-3.5 rounded-xl border border-border/60 bg-card/60 space-y-1">
                    <span className="text-xs font-semibold text-foreground">Tăng mạnh nhất và Khối lượng</span>
                    <p className="text-xs text-muted-foreground">Sắp xếp danh sách theo phần trăm tăng giá trong 24 giờ hoặc tổng giá trị giao dịch cao nhất.</p>
                  </div>
                </div>
              </div>

              <div id="sf-search-watchlist" className="space-y-3">
                <h2 className="text-base font-bold text-foreground">2. Tìm kiếm và quản lý danh sách yêu thích</h2>
                <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
                  Người dùng có thể nhập trực tiếp tên mã vào ô tìm kiếm hoặc bấm biểu tượng ngôi sao để đưa các mã trọng tâm vào danh sách theo dõi riêng biệt. Danh sách này được lưu tự động trên trình duyệt.
                </p>
              </div>

              <div id="sf-realtime-scan" className="space-y-3">
                <h2 className="text-base font-bold text-foreground">3. Tần suất quét tín hiệu thời gian thực</h2>
                <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
                  Radar tự động quét lại dữ liệu nến đa khung thời gian sau mỗi chu kỳ 10 đến 12 giây cho các mã hàng đầu, đảm bảo bạn luôn nhận được thông tin về tín hiệu mới nhất mà không cần bấm tải lại trang.
                </p>
              </div>
            </article>
  );
};

export const ScreenerScoringSectionVi: React.FC<DocSectionProps> = () => {
  return (
            <article className="space-y-6">
              <div className="space-y-1.5 border-b border-border/60 pb-4">
                <div className="flex items-center gap-2 text-xs tabular-nums text-muted-foreground">
                  <span>Danh sách theo dõi và radar tín hiệu</span>
                  <span>/</span>
                  <span className="text-foreground">Thang điểm chất lượng cơ hội</span>
                </div>
                <h1 className="text-2xl font-bold tracking-tight text-foreground">
                  Thang điểm chất lượng cơ hội
                </h1>
                <p className="text-xs sm:text-sm text-muted-foreground">
                  Công thức lượng hóa chất lượng một cơ hội giao dịch dựa trên các trụ cột toán học độc lập.
                </p>
              </div>

              <div id="ss-weights" className="space-y-3">
                <h2 className="text-base font-bold text-foreground">1. Bảng trọng số chấm điểm 0 đến 100</h2>
                
                <div className="overflow-x-auto rounded-xl border border-border/60">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-muted/80 text-muted-foreground tabular-nums">
                      <tr>
                        <th className="py-2.5 px-3.5 font-semibold">Thành phần đánh giá</th>
                        <th className="py-2.5 px-3.5 font-semibold">Điểm tối đa</th>
                        <th className="py-2.5 px-3.5 font-semibold">Tiêu chuẩn đạt điểm</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border/40 tabular-nums text-muted-foreground">
                      <tr>
                        <td className="py-2.5 px-3.5 text-foreground">Đồng thuận khung 1 giờ</td>
                        <td className="py-2.5 px-3.5 text-emerald-500 font-bold">35 điểm</td>
                        <td className="py-2.5 px-3.5">Đường trung bình khung lớn xác nhận xu hướng tăng rõ ràng</td>
                      </tr>
                      <tr>
                        <td className="py-2.5 px-3.5 text-foreground">Vị trí giá so với KAMA</td>
                        <td className="py-2.5 px-3.5 text-emerald-500 font-bold">25 điểm</td>
                        <td className="py-2.5 px-3.5">Giá hoàn tất sóng hồi về chạm hỗ trợ KAMA thích ứng</td>
                      </tr>
                      <tr>
                        <td className="py-2.5 px-3.5 text-foreground">Động lượng RSI và phân kỳ</td>
                        <td className="py-2.5 px-3.5 text-emerald-500 font-bold">20 điểm</td>
                        <td className="py-2.5 px-3.5">Chỉ số động lượng thoát khỏi vùng quá bán và quay đầu tăng</td>
                      </tr>
                      <tr>
                        <td className="py-2.5 px-3.5 text-foreground">Hiệu quả Kaufman và dòng tiền</td>
                        <td className="py-2.5 px-3.5 text-emerald-500 font-bold">20 điểm</td>
                        <td className="py-2.5 px-3.5">Chỉ số Kaufman ER đạt trên 0.35 kèm khối lượng mua tăng</td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              </div>

              <div id="ss-tiers" className="space-y-3">
                <h2 className="text-base font-bold text-foreground">2. Ba phân loại chất lượng cơ hội</h2>
                <div className="space-y-2">
                  <div className="p-3 rounded-lg border border-emerald-500/30 bg-emerald-500/5 text-xs">
                    <span className="font-semibold text-emerald-500">Mạnh (80 đến 100 điểm)</span>
                    <p className="text-muted-foreground mt-0.5">Hội tụ đầy đủ mọi điều kiện tối ưu, phù hợp để bot tự động hoặc người dùng mở vị thế.</p>
                  </div>
                  <div className="p-3 rounded-lg border border-amber-500/30 bg-amber-500/5 text-xs">
                    <span className="font-semibold text-amber-500">Theo dõi (65 đến 79 điểm)</span>
                    <p className="text-muted-foreground mt-0.5">Cơ hội tiềm năng đang hình thành cấu trúc, nên quan sát thêm nến xác nhận.</p>
                  </div>
                  <div className="p-3 rounded-lg border border-border/60 bg-muted/20 text-xs">
                    <span className="font-semibold text-muted-foreground">Bỏ qua (Dưới 65 điểm)</span>
                    <p className="text-muted-foreground mt-0.5">Thị trường nhiễu hoặc đi ngang không rõ xu hướng, thuật toán khuyến nghị đứng ngoài.</p>
                  </div>
                </div>
              </div>

              <div id="ss-exit-tier-column" className="space-y-3">
                <h2 className="text-base font-bold text-foreground">3. Cột tầng thoát lệnh của từng mã</h2>
                <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
                  Trong bảng danh sách theo dõi, mỗi mã còn hiển thị trạng thái tầng thoát lệnh từ 0 đến 4. Chỉ số này giúp bạn biết nhanh mã đó đang ở giai đoạn mở mới (Tầng 0), đã chốt lời một phần (Tầng 1), đã dời dừng lỗ hòa vốn (Tầng 2) hay đang trong giai đoạn gồng lãi bám theo cấu trúc (Tầng 3 và 4).
                </p>
              </div>
            </article>
  );
};

export const ScreenerConfluenceSectionVi: React.FC<DocSectionProps> = () => {
  return (
            <article className="space-y-6">
              <div className="space-y-1.5 border-b border-border/60 pb-4">
                <div className="flex items-center gap-2 text-xs tabular-nums text-muted-foreground">
                  <span>Danh sách theo dõi và radar tín hiệu</span>
                  <span>/</span>
                  <span className="text-foreground">Đồng thuận đa khung và chỉ số Kaufman</span>
                </div>
                <h1 className="text-2xl font-bold tracking-tight text-foreground">
                  Đồng thuận đa khung và chỉ số Kaufman
                </h1>
                <p className="text-xs sm:text-sm text-muted-foreground">
                  Nguyên lý lọc nhiễu sóng ngắn và đo lường độ tinh khiết của xu hướng giá bằng toán học.
                </p>
              </div>

              <div id="sc-multi-tf" className="space-y-3">
                <h2 className="text-base font-bold text-foreground">1. Nguyên tắc đồng thuận khung 5 phút và 1 giờ</h2>
                <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
                  Thuật toán sử dụng khung thời gian 1 giờ để định hình xu hướng chủ đạo và khung thời gian 5 phút để xác định thời điểm vào lệnh chính xác. Giao dịch thuận theo xu hướng lớn giúp tăng đáng kể tỷ lệ thành công của các lệnh mua bán.
                </p>
              </div>

              <div id="sc-kaufman-er" className="space-y-3">
                <h2 className="text-base font-bold text-foreground">2. Chỉ số hiệu quả Kaufman và nhận diện vùng giá</h2>
                <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
                  Chỉ số hiệu quả Kaufman (Efficiency Ratio - ER) đo lường tỷ số giữa mức thay đổi giá thuần túy so với tổng quãng đường di chuyển của giá trong chu kỳ. Giá trị ER dao động từ 0 đến 1:
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="p-3.5 rounded-xl border border-border/60 bg-card/60 space-y-1">
                    <span className="text-xs font-semibold text-emerald-500">ER từ 0.60 trở lên</span>
                    <p className="text-xs text-muted-foreground">Thị trường có xu hướng rất mạnh và rõ ràng, độ nhiễu cực thấp.</p>
                  </div>
                  <div className="p-3.5 rounded-xl border border-border/60 bg-card/60 space-y-1">
                    <span className="text-xs font-semibold text-amber-500">ER dưới 0.35</span>
                    <p className="text-xs text-muted-foreground">Thị trường đi ngang tích lũy hoặc có nhiều dao động giằng co không định hướng.</p>
                  </div>
                </div>
              </div>

              <div id="sc-filter-noise" className="space-y-3">
                <h2 className="text-base font-bold text-foreground">3. Cơ chế loại bỏ bẫy giá đi ngang</h2>
                <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
                  Nhờ kết hợp chỉ số Kaufman ER vào công thức chấm điểm, hệ thống sẽ tự động hạ điểm các đợt tăng giá giả trong vùng đi ngang, ngăn chặn tình trạng mua đuổi đỉnh ngắn hạn.
                </p>
              </div>
            </article>
  );
};

export const QuantMarketGaugeSectionVi: React.FC<DocSectionProps> = () => {
  return (
            <article className="space-y-6">
              <div className="space-y-1.5 border-b border-border/60 pb-4">
                <div className="flex items-center gap-2 text-xs tabular-nums text-muted-foreground">
                  <span>Quản lý vị thế và bảng điều khiển</span>
                  <span>/</span>
                  <span className="text-foreground">Đồng hồ xung lực thị trường & Chốt lời thích ứng</span>
                </div>
                <h1 className="text-2xl font-bold tracking-tight text-foreground">
                  Đồng Hồ Định Lượng Xung Lực Thị Trường & Chốt Lời Thích Ứng
                </h1>
                <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
                  Cẩm nang chi tiết về cấu trúc toán học của Đồng hồ Định lượng (Veltrix Quant Market Gauge), cơ chế phân tích dữ liệu dòng tiền Real-time từ Binance và cách đồng hồ điều khiển khoảng cách chốt lời (Dynamic Take Profit) của hệ thống.
                </p>
              </div>

              {/* 1. Giới thiệu tổng quan */}
              <div id="qg-intro" className="space-y-3">
                <h2 className="text-base font-bold text-foreground">1. Giới thiệu Đồng Hồ Định Lượng Xung Lực (Veltrix Quant Gauge)</h2>
                <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
                  Khác với chỉ số <em>Fear & Greed (Sợ hãi & Tham lam)</em> truyền thống trên thị trường vốn có độ trễ lớn (chỉ cập nhật 1 lần/ngày dựa vào mạng xã hội và khảo sát), <strong>Đồng Hồ Định Lượng Veltrix Quant</strong> được thiết kế theo chuẩn các quỹ đầu tư thuật toán (Quantitative Hedge Funds). Đồng hồ tính toán tức thì theo thời gian thực (chu kỳ quét 15 giây) dựa trực tiếp trên dữ liệu khớp lệnh và cấu trúc nến của <strong>TOP 50 cặp coin Futures lớn nhất Binance</strong>.
                </p>

                {/* Visual Image Embed */}
                <div className="p-4 rounded-2xl border border-border/80 bg-card/60 space-y-2 text-center">
                  <img
                    src="/index-trading.jpg"
                    alt="Veltrix Quant Fear & Greed Index Speedometer"
                    className="w-full max-w-sm sm:max-w-md mx-auto rounded-xl border border-border/70 shadow-lg object-contain"
                  />
                  <p className="text-xs text-muted-foreground tabular-nums">
                    Hình ảnh: Mô hình Đồng hồ Tốc độ Bán nguyệt (Speedometer Gauge) biểu diễn xung lực thị trường từ 0 đến 100 điểm.
                  </p>
                </div>
              </div>

              {/* 2. Bốn trụ cột định lượng */}
              <div id="qg-pillars" className="space-y-3">
                <h2 className="text-base font-bold text-foreground">2. Bốn trụ cột định lượng tính toán điểm số (0 - 100)</h2>
                <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
                  Điểm số tổng hợp của Đồng hồ được xây dựng dựa trên công thức hàm trọng số đa biến:
                </p>

                <div className="p-3.5 rounded-xl border border-primary/30 bg-primary/5 tabular-nums text-xs text-primary font-bold text-center">
                  Quant Score (0 - 100) = (0.35 × Kaufman ER) + (0.25 × Độ rộng Top 50) + (0.20 × Lực Taker Buy) + (0.20 × Hợp lưu 5m/1H)
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                  <div className="p-3.5 rounded-xl border border-border/60 bg-card/60 space-y-1.5">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-foreground">1. Kaufman Efficiency Ratio (ER)</span>
                      <span className="text-xs px-2 py-0.5 rounded bg-primary/10 text-primary tabular-nums font-bold">Trọng số 35%</span>
                    </div>
                    <p className="text-xs text-muted-foreground leading-relaxed">
                      Đo lường <strong>độ mượt và dứt khoát</strong> của bước giá (từ 0.0 đến 1.0) theo lý thuyết của Perry Kaufman. Điểm số ER cao chứng minh giá đi một mạch theo xu hướng, không bị nhiễu loạn hay rút râu bất thường.
                    </p>
                  </div>

                  <div className="p-3.5 rounded-xl border border-border/60 bg-card/60 space-y-1.5">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-foreground">2. Market Breadth (Độ rộng Top 50)</span>
                      <span className="text-xs px-2 py-0.5 rounded bg-emerald-500/10 text-emerald-500 tabular-nums font-bold">Trọng số 25%</span>
                    </div>
                    <p className="text-xs text-muted-foreground leading-relaxed">
                      Tỷ lệ % số đồng coin trong rổ TOP 50 có thanh khoản lớn nhất Binance đang tăng giá. Nếu trên 70% thị trường đồng loạt tăng, xác nhận dòng tiền đang lan tỏa trên diện rộng (Risk-On Market).
                    </p>
                  </div>

                  <div className="p-3.5 rounded-xl border border-border/60 bg-card/60 space-y-1.5">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-foreground">3. Lực Taker Buy (Order Flow)</span>
                      <span className="text-xs px-2 py-0.5 rounded bg-amber-500/10 text-amber-500 tabular-nums font-bold">Trọng số 20%</span>
                    </div>
                    <p className="text-xs text-muted-foreground leading-relaxed">
                      Tỷ lệ khối lượng lệnh <strong>Market Buy (Khớp lệnh chủ động)</strong> so với Market Sell. Phản ánh trực tiếp áp lực gom hàng quyết liệt của phe Mua (Smart Money) so với phe Bán xả.
                    </p>
                  </div>

                  <div className="p-3.5 rounded-xl border border-border/60 bg-card/60 space-y-1.5">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-foreground">4. Hợp lưu đa khung (5m + 1H)</span>
                      <span className="text-xs px-2 py-0.5 rounded bg-purple-500/10 text-purple-500 tabular-nums font-bold">Trọng số 20%</span>
                    </div>
                    <p className="text-xs text-muted-foreground leading-relaxed">
                      Sự đồng pha giữa sóng lướt 5 phút và xu hướng chủ đạo trên khung 1 giờ của các đồng coin dẫn dắt (BTC, ETH, SOL).
                    </p>
                  </div>
                </div>
              </div>

              {/* 3. Bốn vùng trạng thái thị trường */}
              <div id="qg-zones" className="space-y-3">
                <h2 className="text-base font-bold text-foreground">3. Bốn vùng trạng thái thị trường và ý nghĩa các chỉ số</h2>
                
                <div className="overflow-x-auto rounded-xl border border-border/60">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-muted/80 text-muted-foreground tabular-nums">
                      <tr>
                        <th className="py-2.5 px-3 font-semibold">Điểm số</th>
                        <th className="py-2.5 px-3 font-semibold">Trạng thái thị trường</th>
                        <th className="py-2.5 px-3 font-semibold">Đặc điểm nhận diện</th>
                        <th className="py-2.5 px-3 font-semibold">Chiến lược tối ưu</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border/40 tabular-nums text-muted-foreground">
                      <tr className="hover:bg-muted/30">
                        <td className="py-2.5 px-3 font-bold text-rose-500">0 - 25</td>
                        <td className="py-2.5 px-3 font-semibold text-foreground">Sợ Hãi / Bán Tháo (Extreme Fear)</td>
                        <td className="py-2.5 px-3">Hầu hết coin giảm mạnh, Taker Buy &lt; 25%, áp lực xả áp đảo.</td>
                        <td className="py-2.5 px-3 text-rose-400">Ưu tiên SHORT Breakdown hoặc đứng ngoài bảo toàn vốn.</td>
                      </tr>
                      <tr className="hover:bg-muted/30">
                        <td className="py-2.5 px-3 font-bold text-amber-500">26 - 49</td>
                        <td className="py-2.5 px-3 font-semibold text-foreground">Đi Ngang / Ảm Đạm (Choppy / Neutral)</td>
                        <td className="py-2.5 px-3">Kaufman ER &lt; 0.25, giá giật hai chiều, dòng tiền phân hóa.</td>
                        <td className="py-2.5 px-3 text-amber-400">Chế độ Scalping ăn non, thu hẹp TP, dời SL hòa vốn sớm.</td>
                      </tr>
                      <tr className="hover:bg-muted/30">
                        <td className="py-2.5 px-3 font-bold text-lime-500">50 - 74</td>
                        <td className="py-2.5 px-3 font-semibold text-foreground">Xu Hướng Tăng (Bullish Trend)</td>
                        <td className="py-2.5 px-3">&gt; 60% coin xanh, ER &gt; 0.50, nến đẩy đều đặn và có volume.</td>
                        <td className="py-2.5 px-3 text-lime-400">Vào lệnh LONG theo xu hướng, chốt lời chuẩn 1:2 R:R.</td>
                      </tr>
                      <tr className="hover:bg-muted/30">
                        <td className="py-2.5 px-3 font-bold text-emerald-400">75 - 100</td>
                        <td className="py-2.5 px-3 font-semibold text-foreground">Siêu Hưng Phấn (Super Bullish Mania)</td>
                        <td className="py-2.5 px-3">&gt; 80% coin bùng nổ, Taker Buy &gt; 65%, dòng tiền FOMO cực mạnh.</td>
                        <td className="py-2.5 px-3 text-emerald-400">Mở rộng TP tối đa (3.0x), kích hoạt Trailing Stop gồng trọn sóng!</td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              </div>

              {/* 4. Cơ chế tác động lên Hệ số Chốt Lời Thích Ứng */}
              <div id="qg-dynamic-tp" className="space-y-3">
                <h2 className="text-base font-bold text-foreground">4. Cơ chế tác động lên Hệ số Chốt Lời Thích Ứng (Dynamic TP Multiplier)</h2>
                <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
                  <strong>Hệ số Take Profit thích ứng</strong> (hiển thị dưới chân kim đồng hồ: <code>1.0x</code>, <code>1.8x</code>, <code>3.0x</code>) là hệ số nhân tự động điều chỉnh độ xa của điểm chốt lời trong thuật toán:
                </p>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div className="p-3.5 rounded-xl border border-amber-500/30 bg-amber-500/5 space-y-1">
                    <span className="text-xs font-bold text-amber-500">Hệ số 1.0x (TP Ngắn An Toàn)</span>
                    <p className="text-xs text-muted-foreground">
                      Áp dụng khi thị trường ảm đạm hoặc sợ hãi. Khoảng cách chốt lời được thu hẹp về <strong>1.0% - 1.4% giá (~+20% - +28% ROI)</strong> để chốt tiền nhanh, chống bị quét ngược.
                    </p>
                  </div>

                  <div className="p-3.5 rounded-xl border border-lime-500/30 bg-lime-500/5 space-y-1">
                    <span className="text-xs font-bold text-lime-500">Hệ số 1.8x (TP Xu Hướng Chuẩn)</span>
                    <p className="text-xs text-muted-foreground">
                      Áp dụng khi thị trường có xu hướng tăng vững chắc. Khoảng cách chốt lời đặt ở <strong>1.5% - 2.2% giá (~+30% - +44% ROI)</strong> chuẩn tỷ lệ R:R 1:2.
                    </p>
                  </div>

                  <div className="p-3.5 rounded-xl border border-emerald-500/30 bg-emerald-500/5 space-y-1">
                    <span className="text-xs font-bold text-emerald-400">Hệ số 3.0x (Gồng Lãi Sóng Lớn)</span>
                    <p className="text-xs text-muted-foreground">
                      Áp dụng khi thị trường bùng nổ hưng phấn. Mở rộng khoảng cách chốt lời lên <strong>2.5% - 4.0% giá (~+50% - +80% ROI)</strong> kết hợp dời chặn lỗ hòa vốn để gồng lãi tối đa.
                    </p>
                  </div>
                </div>
              </div>

              {/* 5. Tác động toàn diện lên Logic vào lệnh của Bot */}
              <div id="qg-logic-impact" className="space-y-3">
                <h2 className="text-base font-bold text-foreground">5. Tác động toàn diện lên Logic vào lệnh & Quản trị rủi ro của Bot</h2>
                <div className="p-4 rounded-xl border border-border/60 bg-card/60 space-y-2.5 text-xs text-muted-foreground leading-relaxed">
                  <div className="flex items-start gap-2">
                    <span className="font-bold text-primary tabular-nums">• 1. Tự động chuyển đổi chế độ Scalping vs Trend Swing:</span>
                    <span>Khi đồng hồ rơi xuống vùng Choppy (&lt; 50 điểm), Bot tự động kích hoạt chế độ Scalping phòng thủ, siết chặt Stop Loss và đóng vị thế nhanh.</span>
                  </div>
                  <div className="flex items-start gap-2">
                    <span className="font-bold text-primary tabular-nums">• 2. Lọc bỏ tín hiệu giả (False Breakout Filter):</span>
                    <span>Một token dù có điểm kỹ thuật cao nhưng nếu đồng hồ toàn thị trường đang ở mức Extreme Fear, Bot sẽ tăng ngưỡng kích hoạt điểm vào lệnh lên cao hơn để tránh bẫy thanh khoản (Bull Trap).</span>
                  </div>
                  <div className="flex items-start gap-2">
                    <span className="font-bold text-primary tabular-nums">• 3. Đồng bộ giao diện 1 chạm (1-Click Execution):</span>
                    <span>Trên Thẻ Đặt Lệnh Mới, các mức gợi ý Take Profit (TP1, TP2, TP3) luôn tự động co giãn theo điểm số thời gian thực của chiếc đồng hồ này.</span>
                  </div>
                </div>
              </div>
            </article>
  );
};

export const TrackerAccountSectionVi: React.FC<DocSectionProps> = () => {
  return (
            <article className="space-y-6">
              <div className="space-y-1.5 border-b border-border/60 pb-4">
                <div className="flex items-center gap-2 text-xs tabular-nums text-muted-foreground">
                  <span>Quản lý vị thế và bảng điều khiển</span>
                  <span>/</span>
                  <span className="text-foreground">Chỉ số tài khoản và dừng khẩn cấp</span>
                </div>
                <h1 className="text-2xl font-bold tracking-tight text-foreground">
                  Chỉ số tài khoản và dừng khẩn cấp
                </h1>
                <p className="text-xs sm:text-sm text-muted-foreground">
                  Quản lý số dư, theo dõi lãi lỗ chưa chốt và thao tác bảo vệ tài khoản trong các tình huống biến động mạnh.
                </p>
              </div>

              <div id="ta-metrics" className="space-y-3">
                <h2 className="text-base font-bold text-foreground">1. Bốn chỉ số tài khoản quan trọng</h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="p-3.5 rounded-xl border border-border/60 bg-card/60 space-y-1">
                    <span className="text-xs font-semibold text-foreground">Số dư ví (Wallet Balance)</span>
                    <p className="text-xs text-muted-foreground">Tổng số vốn thực tế có trong tài khoản hợp đồng tương lai của bạn.</p>
                  </div>
                  <div className="p-3.5 rounded-xl border border-border/60 bg-card/60 space-y-1">
                    <span className="text-xs font-semibold text-foreground">Số dư khả dụng (Available Margin)</span>
                    <p className="text-xs text-muted-foreground">Số tiền nhàn rỗi có thể sử dụng để mở các vị thế mới.</p>
                  </div>
                  <div className="p-3.5 rounded-xl border border-border/60 bg-card/60 space-y-1">
                    <span className="text-xs font-semibold text-foreground">Lãi lỗ chưa thực hiện (PnL)</span>
                    <p className="text-xs text-muted-foreground">Tổng mức lãi hoặc lỗ tạm tính của toàn bộ các lệnh đang mở theo giá thị trường.</p>
                  </div>
                  <div className="p-3.5 rounded-xl border border-border/60 bg-card/60 space-y-1">
                    <span className="text-xs font-semibold text-foreground">Tỷ lệ thắng (Win Rate)</span>
                    <p className="text-xs text-muted-foreground">Phần trăm các lệnh đóng có kết quả sinh lời trên tổng số giao dịch đã thực hiện.</p>
                  </div>
                </div>
              </div>

              <div id="ta-kill-switch" className="space-y-3">
                <h2 className="text-base font-bold text-foreground">2. Nút dừng khẩn cấp toàn hệ thống</h2>
                <div className="p-4 rounded-xl border border-rose-500/30 bg-rose-500/5 text-xs space-y-2">
                  <div className="flex items-center gap-2 font-semibold text-rose-500">
                    <AlertTriangle className="w-4 h-4" />
                    <span>Nút dừng khẩn cấp (Kill Switch)</span>
                  </div>
                  <p className="text-muted-foreground leading-relaxed">
                    Khi thị trường xảy ra sự kiện thiên nga đen hoặc tin tức biến động bất thường ngoài tầm kiểm soát, người dùng có thể bấm nút Dừng khẩn cấp. Hệ thống sẽ ngay lập tức gửi lệnh thanh lý toàn bộ các vị thế đang mở theo giá thị trường và hủy toàn bộ các lệnh chờ trên sàn trong vòng chưa đầy một giây.
                  </p>
                </div>
              </div>

              <div id="ta-sync-status" className="space-y-3">
                <h2 className="text-base font-bold text-foreground">3. Đồng bộ dữ liệu tài khoản với sàn</h2>
                <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
                  Hệ thống tự động đồng bộ số dư và trạng thái vị thế với sàn sau mỗi 5 giây khi công tắc nguồn đang bật, đảm bảo số liệu trên màn hình luôn khớp chính xác với số dư thực tế.
                </p>
              </div>
            </article>
  );
};

export const TrackerOrderPlacementSectionVi: React.FC<DocSectionProps> = () => {
  return (
            <article className="space-y-6">
              <div className="space-y-1.5 border-b border-border/60 pb-4">
                <div className="flex items-center gap-2 text-xs tabular-nums text-muted-foreground">
                  <span>Quản lý vị thế và bảng điều khiển</span>
                  <span>/</span>
                  <span className="text-foreground">Đặt lệnh một chạm kèm bảo vệ vốn</span>
                </div>
                <h1 className="text-2xl font-bold tracking-tight text-foreground">
                  Đặt lệnh một chạm kèm bảo vệ vốn
                </h1>
                <p className="text-xs sm:text-sm text-muted-foreground">
                  Cơ chế thiết lập lệnh hợp đồng tương lai thông minh với các mốc thoát lệnh được tính toán trước.
                </p>
              </div>

              <div id="to-bracket" className="space-y-3">
                <h2 className="text-base font-bold text-foreground">1. Cấu trúc lệnh một chạm kèm dừng lỗ chốt lời</h2>
                <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
                  Thay vì phải đặt lệnh thị trường rồi mới đặt lệnh dừng lỗ thủ công, hệ thống hỗ trợ cấu trúc lệnh trọn gói: một cú bấm chuột sẽ gửi đồng thời lệnh vào vị thế, lệnh cắt lỗ bảo vệ và các mốc chốt lời mục tiêu lên sàn giao dịch.
                </p>
              </div>

              <div id="to-inputs" className="space-y-3">
                <h2 className="text-base font-bold text-foreground">2. Chọn đòn bẩy và nhập mức ký quỹ</h2>
                <div className="p-4 rounded-xl border border-border/60 bg-card/60 space-y-2 text-xs">
                  <div className="flex items-center justify-between border-b border-border/40 pb-2">
                    <span className="text-foreground font-semibold">Mức đòn bẩy (Leverage)</span>
                    <span className="tabular-nums text-muted-foreground">Từ 1x đến 50x (Khuyến nghị 5x đến 15x)</span>
                  </div>
                  <div className="flex items-center justify-between pt-1">
                    <span className="text-foreground font-semibold">Tiền ký quỹ (Margin)</span>
                    <span className="tabular-nums text-muted-foreground">Số tiền USDT cụ thể phân bổ cho lệnh này</span>
                  </div>
                </div>
              </div>

              <div id="to-auto-calc" className="space-y-3">
                <h2 className="text-base font-bold text-foreground">3. Tự động tính toán điểm vào và thoát lệnh</h2>
                <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
                  Dựa trên giá hiện tại và biên độ dao động thực tế của nến, hệ thống sẽ tự động đề xuất mốc dừng lỗ tối ưu tại đáy cấu trúc gần nhất và tính toán mốc chốt lời 1.5R tương ứng, giúp bạn loại bỏ hoàn toàn cảm tính khi giao dịch.
                </p>
              </div>
            </article>
  );
};

export const TrackerActivePositionsSectionVi: React.FC<DocSectionProps> = () => {
  return (
            <article className="space-y-6">
              <div className="space-y-1.5 border-b border-border/60 pb-4">
                <div className="flex items-center gap-2 text-xs tabular-nums text-muted-foreground">
                  <span>Quản lý vị thế và bảng điều khiển</span>
                  <span>/</span>
                  <span className="text-foreground">Bảng quản lý vị thế đang mở</span>
                </div>
                <h1 className="text-2xl font-bold tracking-tight text-foreground">
                  Bảng quản lý vị thế đang mở
                </h1>
                <p className="text-xs sm:text-sm text-muted-foreground">
                  Ý nghĩa chi tiết các cột thông số trong bảng vị thế và cách kiểm soát giá thanh lý.
                </p>
              </div>

              <div id="tp-table-cols" className="space-y-3">
                <h2 className="text-base font-bold text-foreground">1. Các cột thông số trong bảng vị thế mở</h2>
                
                <div className="overflow-x-auto rounded-xl border border-border/60">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-muted/80 text-muted-foreground tabular-nums">
                      <tr>
                        <th className="py-2.5 px-3.5 font-semibold">Tên cột</th>
                        <th className="py-2.5 px-3.5 font-semibold">Ý nghĩa</th>
                        <th className="py-2.5 px-3.5 font-semibold">Ghi chú an toàn</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border/40 tabular-nums text-muted-foreground">
                      <tr>
                        <td className="py-2.5 px-3.5 text-foreground">Mã và Chiều</td>
                        <td className="py-2.5 px-3.5">Tên cặp tiền và hướng Mua (Long) hoặc Bán (Short)</td>
                        <td className="py-2.5 px-3.5">Màu xanh cho Long, màu đỏ cho Short</td>
                      </tr>
                      <tr>
                        <td className="py-2.5 px-3.5 text-foreground">Khối lượng</td>
                        <td className="py-2.5 px-3.5">Số lượng hợp đồng đang nắm giữ</td>
                        <td className="py-2.5 px-3.5">Đã nhân theo hệ số đòn bẩy</td>
                      </tr>
                      <tr>
                        <td className="py-2.5 px-3.5 text-foreground">Giá vào lệnh (Entry)</td>
                        <td className="py-2.5 px-3.5">Mức giá khớp trung bình của vị thế</td>
                        <td className="py-2.5 px-3.5">Cơ sở tính toán lãi lỗ</td>
                      </tr>
                      <tr>
                        <td className="py-2.5 px-3.5 text-foreground">Giá đánh dấu (Mark)</td>
                        <td className="py-2.5 px-3.5">Giá tham chiếu công bằng của sàn</td>
                        <td className="py-2.5 px-3.5">Dùng để kích hoạt lệnh dừng lỗ</td>
                      </tr>
                      <tr>
                        <td className="py-2.5 px-3.5 text-foreground">Giá thanh lý (Liq)</td>
                        <td className="py-2.5 px-3.5">Mốc giá mà tài khoản sẽ bị đóng bắt buộc</td>
                        <td className="py-2.5 px-3.5 text-rose-500">Luôn giữ khoảng cách an toàn</td>
                      </tr>
                      <tr>
                        <td className="py-2.5 px-3.5 text-foreground">Lãi lỗ và Tỷ suất (ROE)</td>
                        <td className="py-2.5 px-3.5">Lợi nhuận theo USD và phần trăm trên tiền ký quỹ</td>
                        <td className="py-2.5 px-3.5">Cập nhật trực tiếp theo thời gian thực</td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              </div>

              <div id="tp-close-position" className="space-y-3">
                <h2 className="text-base font-bold text-foreground">2. Nút đóng vị thế tức thì theo giá thị trường</h2>
                <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
                  Ở cuối mỗi dòng vị thế có nút đóng lệnh nhanh. Khi bấm nút này, hệ thống sẽ gửi lệnh đối ứng ngay lập tức để tất toán toàn bộ khối lượng của vị thế theo giá thị trường hiện tại.
                </p>
              </div>

              <div id="tp-risk-ratio" className="space-y-3">
                <h2 className="text-base font-bold text-foreground">3. Kiểm soát tỷ lệ ký quỹ và giá thanh lý</h2>
                <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
                  Nhờ việc luôn cài đặt mốc dừng lỗ theo cấu trúc nến, vị thế của bạn sẽ luôn được cắt lỗ chủ động trước khi giá có thể tiếp cận tới mức giá thanh lý, đảm bảo an toàn tuyệt đối cho số dư tài khoản.
                </p>
              </div>
            </article>
  );
};

export const TrackerBotAutomationSectionVi: React.FC<DocSectionProps> = () => {
  return (
            <article className="space-y-6">
              <div className="space-y-1.5 border-b border-border/60 pb-4">
                <div className="flex items-center gap-2 text-xs tabular-nums text-muted-foreground">
                  <span>Quản lý vị thế và bảng điều khiển</span>
                  <span>/</span>
                  <span className="text-foreground">Vận hành bot tự động và tăng trưởng vốn</span>
                </div>
                <h1 className="text-2xl font-bold tracking-tight text-foreground">
                  Vận hành bot tự động và tăng trưởng vốn
                </h1>
                <p className="text-xs sm:text-sm text-muted-foreground">
                  Thiết lập bot tự động quét và vào lệnh 24/7 theo kỷ luật định lượng nghiêm ngặt.
                </p>
              </div>

              <div id="tb-switch" className="space-y-3">
                <h2 className="text-base font-bold text-foreground">1. Công tắc kích hoạt bot tự động</h2>
                <div className="p-4 rounded-xl border border-border/60 bg-card/60 space-y-2">
                  <div className="flex items-center gap-2">
                    <Bot className="w-4 h-4 text-emerald-500" />
                    <span className="text-xs font-semibold text-foreground">Chế độ tự động hóa hoàn toàn</span>
                  </div>
                  <p className="text-xs text-muted-foreground leading-relaxed">
                    Khi bật công tắc bot tự động tại góc trên bảng điều khiển, bot sẽ chạy ngầm liên tục để quét các cặp tiền hàng đầu. Bot chỉ thực hiện mở lệnh khi tất cả các tiêu chí khắt khe được thỏa mãn đồng thời.
                  </p>
                </div>
              </div>

              <div id="tb-rules" className="space-y-3">
                <h2 className="text-base font-bold text-foreground">2. Điều kiện mở vị thế và giới hạn an toàn</h2>
                <div className="space-y-2">
                  <div className="p-3 rounded-lg border border-border/60 bg-muted/20 text-xs">
                    <span className="font-semibold text-foreground">Điều kiện 1: Điểm Setup đạt chuẩn</span>
                    <p className="text-muted-foreground mt-0.5">Điểm chất lượng của mã phải lớn hơn hoặc bằng ngưỡng cài đặt (mặc định từ 80 điểm trở lên).</p>
                  </div>
                  <div className="p-3 rounded-lg border border-border/60 bg-muted/20 text-xs">
                    <span className="font-semibold text-foreground">Điều kiện 2: Giới hạn số vị thế mở</span>
                    <p className="text-muted-foreground mt-0.5">Tổng số vị thế đang mở chưa vượt quá số lượng tối đa cho phép (mặc định tối đa 3 vị thế).</p>
                  </div>
                  <div className="p-3 rounded-lg border border-border/60 bg-muted/20 text-xs">
                    <span className="font-semibold text-foreground">Điều kiện 3: Không mở trùng lặp</span>
                    <p className="text-muted-foreground mt-0.5">Không mở thêm vị thế mới cho một mã đang có lệnh mở hoặc đang có lệnh chờ xử lý.</p>
                  </div>
                </div>
              </div>

              <div id="tb-logs-equity" className="space-y-3">
                <h2 className="text-base font-bold text-foreground">3. Nhật ký hoạt động bot và biểu đồ tăng trưởng vốn</h2>
                <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
                  Mọi hành động quét mã, kiểm tra điều kiện, tính toán điểm số và gửi lệnh đều được ghi nhận trực quan trong thẻ Nhật ký hoạt động của bot. Thẻ Biểu đồ tăng trưởng vốn phản ánh đường cong tài sản theo thời gian thực để bạn đánh giá hiệu quả chiến lược.
                </p>
              </div>
            </article>
  );
};

export const StrategyCatalogSectionVi: React.FC<DocSectionProps> = () => {
  return (
            <article className="space-y-6">
              <div className="space-y-1.5 border-b border-border/60 pb-4">
                <div className="flex items-center gap-2 text-xs tabular-nums text-muted-foreground">
                  <span>Phòng nghiên cứu chiến lược và nhật ký trí tuệ nhân tạo</span>
                  <span>/</span>
                  <span className="text-foreground">Danh mục chiến lược định lượng</span>
                </div>
                <h1 className="text-2xl font-bold tracking-tight text-foreground">
                  Danh mục chiến lược định lượng (Quant Strategy Catalog)
                </h1>
                <p className="text-xs sm:text-sm text-muted-foreground">
                  Kho tri thức 6 chiến lược định lượng cốt lõi kèm công thức toán học, điều kiện kích hoạt và quy tắc quản trị rủi ro.
                </p>
              </div>

              <div id="st-core-strats" className="space-y-3">
                <h2 className="text-base font-bold text-foreground">1. Danh mục 6 chiến lược định lượng cốt lõi</h2>
                <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
                  Hệ thống phòng nghiên cứu Strategy Lab không dựa vào các chỉ báo kỹ thuật rời rạc mà tích hợp đa nhân tố toán học: Đo lường độ tinh khiết sóng (Kaufman Efficiency Ratio), Độ lệch chuẩn Bollinger Z-Score, Dòng tiền chủ động (Taker Flow) và Cấu trúc nến đa khung thời gian (5m kết hợp 1h).
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                  <div className="p-3.5 rounded-xl border border-border/60 bg-card/60 space-y-1">
                    <span className="font-bold text-primary tabular-nums">STRAT-001 • KAMA Adaptive Pullback</span>
                    <p className="text-muted-foreground">Hồi quy thuận xu hướng khi thị trường có xung lực mạnh (ER ≥ 0.60).</p>
                  </div>
                  <div className="p-3.5 rounded-xl border border-border/60 bg-card/60 space-y-1">
                    <span className="font-bold text-emerald-500 tabular-nums">STRAT-002 • Institutional Liquidity Sweep</span>
                    <p className="text-muted-foreground">Bắt đảo chiều bẫy thanh khoản quét đỉnh/đáy của Market Makers.</p>
                  </div>
                  <div className="p-3.5 rounded-xl border border-border/60 bg-card/60 space-y-1">
                    <span className="font-bold text-amber-500 tabular-nums">STRAT-003 • Multi-Timeframe Alignment</span>
                    <p className="text-muted-foreground">Đồng thuận xu hướng 5m/15m/1h để vào lệnh thuận sóng lớn.</p>
                  </div>
                  <div className="p-3.5 rounded-xl border border-border/60 bg-card/60 space-y-1">
                    <span className="font-bold text-cyan-500 tabular-nums">STRAT-004 • Z-Score Mean Reversion</span>
                    <p className="text-muted-foreground">Hồi quy thống kê dải Bollinger khi thị trường đi ngang (ER &lt; 0.35).</p>
                  </div>
                  <div className="p-3.5 rounded-xl border border-border/60 bg-card/60 space-y-1">
                    <span className="font-bold text-indigo-500 tabular-nums">STRAT-005 • Volatility Squeeze Breakout</span>
                    <p className="text-muted-foreground">Bắt nhịp bùng nổ biến động sau chu kỳ nén dải Bandwidth hẹp.</p>
                  </div>
                  <div className="p-3.5 rounded-xl border border-border/60 bg-card/60 space-y-1">
                    <span className="font-bold text-rose-500 tabular-nums">STRAT-006 • Triple Barrier & Circuit Breaker</span>
                    <p className="text-muted-foreground">Quản trị 3 rào chắn (TP/SL/Time) và ngắt mạch tự động chống chuỗi lỗ.</p>
                  </div>
                </div>
              </div>

              <div id="st-kama-pullback" className="space-y-3">
                <h2 className="text-base font-bold text-foreground">2. STRAT-001: KAMA Adaptive Trend Pullback</h2>
                <div className="p-4 rounded-xl border border-primary/30 bg-primary/5 space-y-2 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-primary text-sm tabular-nums">Kaufman Efficiency Ratio (ER ≥ 0.60)</span>
                    <span className="px-2 py-0.5 rounded-full bg-primary/20 text-primary tabular-nums font-semibold text-2xs">Xu Hướng Mạnh</span>
                  </div>
                  <p className="text-muted-foreground leading-relaxed">
                    Áp dụng khi thị trường đang có sóng tăng hoặc sóng giảm dứt khoát. Hệ thống không mua đuổi đỉnh mà chờ đợi nhịp điều chỉnh nhẹ (Pullback) về kiểm tra đường trung bình thích ứng KAMA.
                  </p>
                  <div className="p-2.5 rounded-lg bg-background/80 border border-border/60 tabular-nums text-xs space-y-1 text-muted-foreground">
                    <div>• <b>Công thức ER:</b> ER = |Giá hiện tại - Giá N nến trước| / Tổng độ biến động tuyệt đối từng nến</div>
                    <div>• <b>Điểm vào lệnh:</b> Giá chạm dải KAMA và nến rút chân phản ứng theo chiều xu hướng</div>
                    <div>• <b>Cắt lỗ (SL):</b> Đặt dưới đáy nến cấu trúc gần nhất theo hệ số 1.5x ATR</div>
                    <div>• <b>Chốt lời (TP):</b> Thích ứng linh hoạt theo hệ số TP Multiplier (từ 1.8x đến 2.5x)</div>
                  </div>
                </div>
              </div>

              <div id="st-liquidity-sweep" className="space-y-3">
                <h2 className="text-base font-bold text-foreground">3. STRAT-002: Institutional Liquidity Sweep & Reversal</h2>
                <div className="p-4 rounded-xl border border-emerald-500/30 bg-emerald-500/5 space-y-2 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-emerald-500 text-sm tabular-nums">Bẫy Thanh Khoản Quét Đỉnh/Đáy (Stop-Hunt)</span>
                    <span className="px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-500 tabular-nums font-semibold text-2xs">Đảo Chiều Dòng Tiền</span>
                  </div>
                  <p className="text-muted-foreground leading-relaxed">
                    Khai thác hành vi của các tổ chức tạo lập thị trường (Market Makers) khi họ cố tình đẩy giá chọc thủng đỉnh hoặc đáy cũ 20 nến gần nhất để kích hoạt hàng loạt lệnh cắt lỗ của nhà giao dịch nhỏ lẻ, sau đó nhanh chóng hấp thụ thanh khoản và kéo giá đảo chiều.
                  </p>
                  <div className="p-2.5 rounded-lg bg-background/80 border border-border/60 tabular-nums text-xs space-y-1 text-muted-foreground">
                    <div>• <b>Dấu hiệu nhận diện:</b> Nến có râu quét dài (Wick &gt; 50% thân nến) xuyên qua đỉnh/đáy cũ</div>
                    <div>• <b>Xác nhận khối lượng:</b> Volume Taker Buy/Sell tăng đột biến gấp 1.5x so với trung bình</div>
                    <div>• <b>Điểm vào lệnh:</b> Vào lệnh ngược hướng ngay khi nến xác nhận đóng cửa quay lại bên trong vùng cản</div>
                  </div>
                </div>
              </div>

              <div id="st-mean-reversion" className="space-y-3">
                <h2 className="text-base font-bold text-foreground">4. STRAT-004: Z-Score Statistical Mean Reversion</h2>
                <div className="p-4 rounded-xl border border-cyan-500/30 bg-cyan-500/5 space-y-2 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-cyan-500 text-sm tabular-nums">Hồi Quy Thống Kê Dải Bollinger & Phân Kỳ RSI</span>
                    <span className="px-2 py-0.5 rounded-full bg-cyan-500/20 text-cyan-500 tabular-nums font-semibold text-2xs">Thị Trường Đi Ngang (ER &lt; 0.35)</span>
                  </div>
                  <p className="text-muted-foreground leading-relaxed">
                    Khi thị trường rơi vào trạng thái đi ngang tích lũy không có xu hướng rõ ràng (Kaufman ER dưới 0.35), giá có xu hướng dao động tuần hoàn quanh trục trung bình giá trị thực.
                  </p>
                  <div className="p-2.5 rounded-lg bg-background/80 border border-border/60 tabular-nums text-xs space-y-1 text-muted-foreground">
                    <div>• <b>Độ lệch chuẩn:</b> Tính toán Z-Score = (Giá hiện tại - SMA20) / Standard Deviation</div>
                    <div>• <b>Điều kiện kích hoạt:</b> |Z-Score| &ge; 2.0 (Giá lệch quá 2 độ lệch chuẩn) kèm phân kỳ động lượng RSI</div>
                    <div>• <b>Mục tiêu chốt lời:</b> Đường trục giữa SMA(20) của dải Bollinger Bands</div>
                  </div>
                </div>
              </div>

              <div id="st-triple-barrier" className="space-y-3">
                <h2 className="text-base font-bold text-foreground">5. STRAT-006: Triple Barrier Dynamic Sizing & Circuit Breaker</h2>
                <div className="p-4 rounded-xl border border-rose-500/30 bg-rose-500/5 space-y-2 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-rose-500 text-sm tabular-nums">Bộ 3 Rào Chắn López de Prado & Ngắt Mạch Tự Động</span>
                    <span className="px-2 py-0.5 rounded-full bg-rose-500/20 text-rose-500 tabular-nums font-semibold text-2xs">Quản Trị Rủi Ro Cấp Quỹ</span>
                  </div>
                  <p className="text-muted-foreground leading-relaxed">
                    Mọi lệnh giao dịch trong hệ thống đều được bọc trong 3 rào chắn bất khả xâm phạm:
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-1 tabular-nums text-xs">
                    <div className="p-2.5 rounded-lg bg-background/80 border border-border/60 space-y-1">
                      <b className="text-emerald-500">1. Upper TP Barrier</b>
                      <p className="text-muted-foreground text-2xs">Chốt lời động đa tầng (TP1, TP2, TP3) thích ứng theo xung lực thị trường.</p>
                    </div>
                    <div className="p-2.5 rounded-lg bg-background/80 border border-border/60 space-y-1">
                      <b className="text-rose-500">2. Lower SL Barrier</b>
                      <p className="text-muted-foreground text-2xs">Cắt lỗ cấu trúc nghiêm ngặt theo biên độ nến ATR, không gồng lỗ vô căn cứ.</p>
                    </div>
                    <div className="p-2.5 rounded-lg bg-background/80 border border-border/60 space-y-1">
                      <b className="text-amber-500">3. Vertical Time Barrier</b>
                      <p className="text-muted-foreground text-2xs">Rào chắn thời gian tối đa (45-60m). Hết giờ tự động đóng để thu hồi vốn xoay vòng.</p>
                    </div>
                  </div>
                  <p className="text-muted-foreground leading-relaxed pt-1">
                    <b>Cơ chế Circuit Breaker:</b> Nếu hệ thống ghi nhận chuỗi 3 lệnh cắt lỗ liên tiếp, cơ chế ngắt mạch sẽ tự động kích hoạt tạm dừng bot 30 phút để bảo vệ tài khoản khỏi những pha biến động xấu bất ngờ của thị trường.
                  </p>
                </div>
              </div>
            </article>
  );
};

export const StrategyLiveReasoningSectionVi: React.FC<DocSectionProps> = () => {
  return (
            <article className="space-y-6">
              <div className="space-y-1.5 border-b border-border/60 pb-4">
                <div className="flex items-center gap-2 text-xs tabular-nums text-muted-foreground">
                  <span>Phòng nghiên cứu chiến lược và nhật ký trí tuệ nhân tạo</span>
                  <span>/</span>
                  <span className="text-foreground">Luận điểm phân tích thời gian thực</span>
                </div>
                <h1 className="text-2xl font-bold tracking-tight text-foreground">
                  Luận điểm phân tích thời gian thực (Live Reasoning Feed)
                </h1>
                <p className="text-xs sm:text-sm text-muted-foreground">
                  Theo dõi trực tiếp dòng suy luận định lượng, đo lường đa nhân tố và quyết định của AI từng giây.
                </p>
              </div>

              <div id="sr-ai-engine" className="space-y-3">
                <h2 className="text-base font-bold text-foreground">1. Cơ chế lập luận thời gian thực của AI Scanner</h2>
                <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
                  Cứ mỗi 10 giây, động cơ Quant Engine sẽ tự động quét qua danh sách TOP 100 cặp coin có khối lượng giao dịch lớn nhất trên Binance Futures (Quote Volume &gt; $500,000). Hệ thống lấy dữ liệu nến 5 phút kết hợp nến 1 giờ để đưa ra đánh giá toàn diện.
                </p>
                <div className="p-3.5 rounded-xl border border-border/60 bg-card/60 space-y-1.5 text-xs tabular-nums">
                  <div className="text-primary font-bold">Vòng lặp Scanner tự động (10s Cycle):</div>
                  <div className="text-muted-foreground leading-relaxed">
                    1. Fetch Real-time Klines (5m Primary + 1h Higher Timeframe) →<br />
                    2. Evaluate Multi-Strategy Rules (KAMA, Liquidity Sweep, Mean Reversion) →<br />
                    3. Compute Telemetry Vector (Regime, Kaufman ER, Breadth, Taker Buy, Setup Score) →<br />
                    4. Dispatch Live Reasoning Event to Strategy Lab Store →<br />
                    5. Filter Decision: Check Min Setup Score &amp; Portfolio Correlation Guard.
                  </div>
                </div>
              </div>

              <div id="sr-market-regime" className="space-y-3">
                <h2 className="text-base font-bold text-foreground">2. Bốn tầng đo lường định lượng &amp; Phân loại Regime</h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                  <div className="p-3.5 rounded-xl border border-border/60 bg-muted/20 space-y-1">
                    <span className="font-bold text-foreground tabular-nums">Tầng 1: Trạng Thái Thị Trường (Market Regime)</span>
                    <p className="text-muted-foreground">Phân định rõ 4 vùng: Bullish Trend (Sóng tăng), Bearish Trend (Sóng giảm), Liquidity Sweep (Bẫy thanh khoản) và Choppy Sideway (Đi ngang tích lũy).</p>
                  </div>
                  <div className="p-3.5 rounded-xl border border-border/60 bg-muted/20 space-y-1">
                    <span className="font-bold text-foreground tabular-nums">Tầng 2: Chỉ Số Hiệu Quả Kaufman ER (0.0 - 1.0)</span>
                    <p className="text-muted-foreground">Thước đo độ tinh khiết của sóng: Gần 1.0 là xu hướng thẳng dứt khoát; Gần 0.0 là nhiễu loạn rung lắc không nên giao dịch theo trend.</p>
                  </div>
                  <div className="p-3.5 rounded-xl border border-border/60 bg-muted/20 space-y-1">
                    <span className="font-bold text-foreground tabular-nums">Tầng 3: Độ Rộng Thị Trường &amp; Lực Taker Buy</span>
                    <p className="text-muted-foreground">Market Breadth % phản ánh tỷ lệ % số coin trong Top 50 đang tăng giá, cùng với Taker Buy Flow đo áp lực mua chủ động so với bán tháo.</p>
                  </div>
                  <div className="p-3.5 rounded-xl border border-border/60 bg-muted/20 space-y-1">
                    <span className="font-bold text-foreground tabular-nums">Tầng 4: Thang Điểm Chất Lượng (Setup Score 0-100)</span>
                    <p className="text-muted-foreground">Điểm số tổng hợp đánh giá độ tin cậy của cơ hội vào lệnh, so sánh trực tiếp với ngưỡng Min Score trong Cài đặt của bạn.</p>
                  </div>
                </div>
              </div>

              <div id="sr-signals-stream" className="space-y-3">
                <h2 className="text-base font-bold text-foreground">3. Dòng suy luận trực tiếp theo từng cặp tiền</h2>
                <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
                  Tại giao diện Luận điểm phân tích trong Strategy Lab, từng mã coin được hiển thị kèm thời gian thực, huy hiệu trạng thái, điểm số và lời giải thích định lượng rõ ràng:
                </p>
                <div className="p-3.5 rounded-xl border border-border/60 bg-card/60 tabular-nums text-xs space-y-2">
                  <div className="flex items-center justify-between pb-1 border-b border-border/40">
                    <span className="font-bold text-foreground">[UNIUSDT] LONG • Score: 85/100 • Confidence: 0.85</span>
                    <span className="text-emerald-500 font-semibold">Tín hiệu MUA (LONG)</span>
                  </div>
                  <p className="text-muted-foreground text-xs">
                    Lý do: Xu hướng 1h Bullish đồng thuận | Kaufman ER 0.72 xác nhận sóng mượt | Giá chạm hỗ trợ KAMA(10) bật tăng kèm nến Bullish Pinbar | Lực Taker Buy áp đảo 68%.
                  </p>
                </div>
              </div>

              <div id="sr-decision-logic" className="space-y-3">
                <h2 className="text-base font-bold text-foreground">4. Logic ra quyết định mở lệnh vs từ chối</h2>
                <div className="space-y-2 text-xs">
                  <div className="p-3 rounded-lg border border-emerald-500/30 bg-emerald-500/5">
                    <b className="text-emerald-500 tabular-nums">Điều kiện MỞ LỆNH:</b>
                    <p className="text-muted-foreground mt-0.5">Setup Score &ge; Min Score đã cài đặt (ví dụ &ge; 50đ) VÀ Tín hiệu BUY hoặc SELL đồng thuận VÀ Tổng số vị thế mở chưa chạm trần maxOpenPositions.</p>
                  </div>
                  <div className="p-3 rounded-lg border border-amber-500/30 bg-amber-500/5">
                    <b className="text-amber-500 tabular-nums">Bộ lọc Chống Bẫy Thanh Lý (Portfolio Correlation Guard):</b>
                    <p className="text-muted-foreground mt-0.5">Hệ thống giới hạn tối đa không quá 60% số vị thế mở cùng một chiều (LONG hoặc SHORT) để tránh rủi ro dính bẫy quét toàn thị trường khi Bitcoin biến động giật cục.</p>
                  </div>
                </div>
              </div>
            </article>
  );
};

export const StrategyReflectionsSectionVi: React.FC<DocSectionProps> = () => {
  return (
            <article className="space-y-6">
              <div className="space-y-1.5 border-b border-border/60 pb-4">
                <div className="flex items-center gap-2 text-xs tabular-nums text-muted-foreground">
                  <span>Phòng nghiên cứu chiến lược và nhật ký trí tuệ nhân tạo</span>
                  <span>/</span>
                  <span className="text-foreground">Nhật ký tự phản tư sau giao dịch</span>
                </div>
                <h1 className="text-2xl font-bold tracking-tight text-foreground">
                  Nhật ký tự phản tư sau giao dịch &amp; Động cơ AI MCP
                </h1>
                <p className="text-xs sm:text-sm text-muted-foreground">
                  Toàn bộ cấu trúc Terminal Single-Line Log, quy trình 5 bước khám nghiệm hậu kiểm qua MCP và lưu trữ báo cáo Markdown.
                </p>
              </div>

              <div id="sf-terminal-log" className="space-y-3">
                <h2 className="text-base font-bold text-foreground">1. Terminal Nhật ký lệnh đã chốt (Single-Line Log)</h2>
                <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
                  Màn hình Terminal trong Strategy Lab áp dụng thiết kế dòng lệnh siêu nén (Single-Line Log) chuẩn Unix. Mỗi giao dịch đã đóng được ghi lại trọn vẹn trên đúng một dòng duy nhất, tối ưu hóa không gian hiển thị và cho phép xuất nhanh cho mô hình trí tuệ nhân tạo phân tích mà không tốn token dư thừa.
                </p>

                {/* Terminal Sample Preview Card */}
                <div className="p-3.5 rounded-xl border border-border/70 bg-slate-950 text-slate-100 tabular-nums text-xs space-y-2 overflow-x-auto shadow-md">
                  <div className="flex items-center justify-between text-muted-foreground border-b border-slate-800 pb-1 text-2xs">
                    <span>veltrix-trading@quant-engine: ~/strategy-lab/closed-trades.log</span>
                    <span>CLOSED: 8 • WIN-RATE: 63% (5W/3L) • NET PNL: +$48.65 USDT</span>
                  </div>
                  <div className="space-y-1 leading-relaxed">
                    <div className="text-emerald-400">[1] 2026-09-04 16:10:59 BNBUSDT LONG 30x WIN In: $718.24 Out: $719.86 (46m) +$10.15 USDT (+6.77%) TIMEOUT_VERTICAL_BARRIER</div>
                    <div className="text-emerald-400">[2] 2026-09-04 16:06:31 UNIUSDT LONG 30x WIN In: $6.311 Out: $6.3906 (18m) +$56.82 USDT (+37.88%) TAKE_PROFIT_HIT</div>
                    <div className="text-rose-400">[3] 2026-09-04 16:03:59 AKEUSDT LONG 30x LOSS In: $0.01377 Out: $0.01369 (8m) -$23.20 USDT (-15.47%) STOP_LOSS_HIT</div>
                    <div className="text-rose-400">[4] 2026-09-04 15:49:39 ZECUSDT SHORT 30x LOSS In: $967.27 Out: $974.05 (29m) -$31.54 USDT (-21.03%) STOP_LOSS_HIT</div>
                  </div>
                </div>

                <div className="p-3 rounded-xl border border-border/60 bg-muted/20 text-xs space-y-1">
                  <b>Giải mã các trường trên một dòng log:</b>
                  <p className="text-muted-foreground">
                    <code>[ID]</code> Thứ tự lệnh • <code>TIMESTAMP</code> Giờ đóng lệnh • <code>SYMBOL &amp; SIDE</code> Mã coin, hướng Long/Short và đòn bẩy • <code>IN / OUT</code> Giá vào và giá thoát kèm thời gian nắm giữ (Duration) • <code>PNL / ROI</code> Lợi nhuận USD và tỷ suất sinh lời % • <code>BARRIER_HIT</code> Rào chắn kích hoạt đóng lệnh.
                  </p>
                </div>
              </div>

              <div id="sf-barrier-types" className="space-y-3">
                <h2 className="text-base font-bold text-foreground">2. Phân loại rào chắn thoát lệnh (Barrier Hit Types)</h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                  <div className="p-3.5 rounded-xl border border-emerald-500/30 bg-emerald-500/5 space-y-1">
                    <span className="font-bold text-emerald-500 tabular-nums">TAKE_PROFIT_HIT / SCALPING_TARGET_HIT</span>
                    <p className="text-muted-foreground">Giá đã chạm rào trên Upper TP hoặc mục tiêu lướt sóng, bảo đảm chốt lời theo kế hoạch.</p>
                  </div>
                  <div className="p-3.5 rounded-xl border border-rose-500/30 bg-rose-500/5 space-y-1">
                    <span className="font-bold text-rose-500 tabular-nums">STOP_LOSS_HIT</span>
                    <p className="text-muted-foreground">Giá chạm rào dưới Lower SL, tự động cắt lỗ kỷ luật để bảo toàn phần lớn vốn ký quỹ.</p>
                  </div>
                  <div className="p-3.5 rounded-xl border border-amber-500/30 bg-amber-500/5 space-y-1">
                    <span className="font-bold text-amber-500 tabular-nums">TIMEOUT_VERTICAL_BARRIER</span>
                    <p className="text-muted-foreground">Hết thời gian nắm giữ tối đa (Rào chắn dọc). Đóng vị thế theo giá thị trường để thu hồi vốn mở cơ hội mới.</p>
                  </div>
                  <div className="p-3.5 rounded-xl border border-purple-500/30 bg-purple-500/5 space-y-1">
                    <span className="font-bold text-purple-500 tabular-nums">CIRCUIT_BREAKER_SL</span>
                    <p className="text-muted-foreground">Cơ chế ngắt mạch tự động kích hoạt bảo vệ khi chạm ngưỡng chuỗi lỗ liên tiếp cho phép.</p>
                  </div>
                </div>
              </div>

              <div id="sf-mcp-engine" className="space-y-3">
                <h2 className="text-base font-bold text-foreground">3. Động cơ Phân tích Hậu kiểm AI &amp; Giao thức MCP</h2>
                <div className="p-4 rounded-xl border border-primary/30 bg-primary/5 space-y-2 text-xs">
                  <div className="flex items-center gap-2 font-bold text-primary text-sm">
                    <Sparkles className="w-4 h-4 animate-pulse" />
                    <span>Post-Mortem Trade Attribution qua Model Context Protocol (MCP)</span>
                  </div>
                  <p className="text-muted-foreground leading-relaxed">
                    Khác với các công cụ thống kê truyền thống chỉ đếm số lệnh thắng/thua, động cơ Strategy Lab AI đóng vai trò như một chuyên gia giám định độc lập: Mổ xẻ từng lệnh thua để tìm ra nguyên nhân gốc rễ (Root Cause), kiểm tra độ lệch tham số và đưa ra khuyến nghị cải tiến cụ thể.
                  </p>
                  <div className="p-3 rounded-lg bg-background/80 border border-border/60 space-y-1 tabular-nums text-xs">
                    <div className="text-foreground font-bold">• Nguyên tắc An toàn ADVISORY-ONLY:</div>
                    <div className="text-muted-foreground">AI chỉ đưa ra khuyến nghị tham khảo trong báo cáo. Tuyệt đối KHÔNG tự ý sửa mã nguồn, KHÔNG tự thay đổi cấu hình bot và KHÔNG tự ý đặt lệnh giao dịch.</div>
                    <div className="text-foreground font-bold pt-1">• Cơ chế Bảo mật Dữ liệu scrub_secrets:</div>
                    <div className="text-muted-foreground">Mọi thông tin nhạy cảm như Binance API Key, Secret Key hay Private Token đều tự động được lọc sạch trước khi gửi dữ liệu phân tích.</div>
                  </div>
                </div>
              </div>

              <div id="sf-five-steps" className="space-y-3">
                <h2 className="text-base font-bold text-foreground">4. Quy trình 5 bước khám nghiệm định lượng tự động</h2>
                <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
                  Khi bạn bấm nút <b>"Phân Tích AI (MCP)"</b> và chọn phạm vi phân tích (Tất cả, Chỉ lệnh lỗ, hoặc Lệnh chọn lọc), hệ thống sẽ kích hoạt quy trình 5 bước tự động:
                </p>
                <div className="space-y-2 text-xs tabular-nums">
                  <div className="p-3 rounded-lg border border-border/60 bg-muted/20 flex items-start gap-2.5">
                    <span className="w-5 h-5 rounded-full bg-primary/20 text-primary flex items-center justify-center font-bold text-xs shrink-0 mt-0.5">1</span>
                    <div>
                      <b className="text-foreground">Đóng băng Snapshot Dữ Liệu Gốc:</b>
                      <p className="text-muted-foreground text-xs font-sans mt-0.5">Tạo tệp dữ liệu bất biến <code>snapshot_&lt;run_id&gt;.json</code> lưu trong thư mục <code>backend/data/issues/snapshots/</code> để phục vụ kiểm toán.</p>
                    </div>
                  </div>
                  <div className="p-3 rounded-lg border border-border/60 bg-muted/20 flex items-start gap-2.5">
                    <span className="w-5 h-5 rounded-full bg-primary/20 text-primary flex items-center justify-center font-bold text-xs shrink-0 mt-0.5">2</span>
                    <div>
                      <b className="text-foreground">Nạp Tri Thức Chiến Lược (Knowledge Base):</b>
                      <p className="text-muted-foreground text-xs font-sans mt-0.5">Đọc toàn bộ quy tắc SL/TP, ngưỡng Kaufman ER, Z-score và logic thoát lệnh từ kho tri thức <code>backend/data/knowledge_base/</code>.</p>
                    </div>
                  </div>
                  <div className="p-3 rounded-lg border border-border/60 bg-muted/20 flex items-start gap-2.5">
                    <span className="w-5 h-5 rounded-full bg-primary/20 text-primary flex items-center justify-center font-bold text-xs shrink-0 mt-0.5">3</span>
                    <div>
                      <b className="text-foreground">AI Chẩn Đoán Nguyên Nhân Gốc Rễ (Loss Root Cause Attribution):</b>
                      <p className="text-muted-foreground text-xs font-sans mt-0.5">Phân định rõ giữa lỗi cá biệt do rung lắc thị trường (<code>SINGLE_TRADE_NOISE</code>) và lỗ hổng thuật toán mang tính hệ thống (<code>SYSTEMIC</code>).</p>
                    </div>
                  </div>
                  <div className="p-3 rounded-lg border border-border/60 bg-muted/20 flex items-start gap-2.5">
                    <span className="w-5 h-5 rounded-full bg-primary/20 text-primary flex items-center justify-center font-bold text-xs shrink-0 mt-0.5">4</span>
                    <div>
                      <b className="text-foreground">Kiểm Định Cấu Trúc Dữ Liệu Nghiêm Ngặt (Pydantic Schema):</b>
                      <p className="text-muted-foreground text-xs font-sans mt-0.5">Thẩm định tính toàn vẹn của bằng chứng định lượng (Quantitative Proofs) và đề xuất tham số (Parameter Adjustments).</p>
                    </div>
                  </div>
                  <div className="p-3 rounded-lg border border-border/60 bg-muted/20 flex items-start gap-2.5">
                    <span className="w-5 h-5 rounded-full bg-primary/20 text-primary flex items-center justify-center font-bold text-xs shrink-0 mt-0.5">5</span>
                    <div>
                      <b className="text-foreground">Biên Dịch &amp; Xuất Báo Cáo Markdown 10 Phần Tiêu Chuẩn:</b>
                      <p className="text-muted-foreground text-xs font-sans mt-0.5">Kết xuất tệp <code>issue_YYYYMMDD_HHMMSS_&lt;run_id&gt;.md</code> hiển thị trực tiếp trên giao diện và sẵn sàng cho việc tải về.</p>
                    </div>
                  </div>
                </div>
              </div>

              <div id="sf-safety-storage" className="space-y-3">
                <h2 className="text-base font-bold text-foreground">5. Lưu trữ tệp Markdown &amp; Nguyên tắc an toàn Advisory</h2>
                <div className="p-4 rounded-xl border border-border/60 bg-card/60 space-y-2 text-xs">
                  <div className="font-bold text-foreground">Vị trí lưu trữ tệp vật lý trên máy tính của bạn:</div>
                  <div className="p-2.5 rounded-lg bg-muted/40 tabular-nums text-xs text-primary">
                    backend/data/issues/
                  </div>
                  <p className="text-muted-foreground leading-relaxed">
                    Trong thư mục này chứa các tệp báo cáo <code>issue_*.md</code>, thư mục <code>snapshots/</code> lưu vết dữ liệu gốc và tệp sổ cái <code>runs_ledger.jsonl</code>. Bạn có thể bấm nút <b>"Lịch Sử Báo Cáo"</b> trên thanh công cụ Strategy Lab để xem lại toàn bộ các báo cáo trong quá khứ hoặc sao chép/tải về bất kỳ lúc nào.
                  </p>
                </div>
              </div>
            </article>
  );
};

export const SettingsBinanceApiSectionVi: React.FC<DocSectionProps> = () => {
  return (
            <article className="space-y-6">
              <div className="space-y-1.5 border-b border-border/60 pb-4">
                <div className="flex items-center gap-2 text-xs tabular-nums text-muted-foreground">
                  <span>Cài đặt và quản trị hệ thống</span>
                  <span>/</span>
                  <span className="text-foreground">Kết nối sàn giao dịch thử nghiệm và thực tế</span>
                </div>
                <h1 className="text-2xl font-bold tracking-tight text-foreground">
                  Kết nối sàn giao dịch thử nghiệm và thực tế
                </h1>
                <p className="text-xs sm:text-sm text-muted-foreground">
                  Cấu hình khóa kết nối API độc lập cho môi trường thử nghiệm và môi trường thực tế tiền thật.
                </p>
              </div>

              <div id="sb-dual-env" className="space-y-3">
                <h2 className="text-base font-bold text-foreground">1. Hai môi trường thử nghiệm và thực tế độc lập</h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="p-3.5 rounded-xl border border-border/60 bg-card/60 space-y-1">
                    <span className="text-xs font-semibold text-foreground">Môi trường thử nghiệm (Testnet)</span>
                    <p className="text-xs text-muted-foreground">Dành riêng cho việc học tập, thử nghiệm tính năng và kiểm tra bot mà không lo rủi ro mất tiền.</p>
                  </div>
                  <div className="p-3.5 rounded-xl border border-border/60 bg-card/60 space-y-1">
                    <span className="text-xs font-semibold text-foreground">Môi trường thực tế (Mainnet)</span>
                    <p className="text-xs text-muted-foreground">Kết nối trực tiếp với ví thực tế trên sàn để thực hiện các giao dịch thật.</p>
                  </div>
                </div>
              </div>

              <div id="sb-keys-input" className="space-y-3">
                <h2 className="text-base font-bold text-foreground">2. Nhập và kiểm tra kết nối API Key</h2>
                <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
                  Tại màn hình Cài đặt, bạn dán khóa API Key và Secret Key vào ô tương ứng, sau đó bấm nút Kiểm tra kết nối. Hệ thống sẽ gửi một truy vấn kiểm tra quyền hạn lên máy chủ của sàn và hiển thị thông báo trạng thái kết nối thành công.
                </p>
              </div>

              <div id="sb-no-withdraw" className="space-y-3">
                <h2 className="text-base font-bold text-foreground">3. Nguyên tắc an toàn không cấp quyền rút tiền</h2>
                <div className="p-4 rounded-xl border border-emerald-500/30 bg-emerald-500/5 text-xs space-y-2">
                  <div className="flex items-center gap-2 font-semibold text-emerald-500">
                    <ShieldCheck className="w-4 h-4" />
                    <span>Bảo vệ tài sản tuyệt đối</span>
                  </div>
                  <p className="text-muted-foreground leading-relaxed">
                    Khi tạo khóa API trên sàn, bạn chỉ cần tích chọn quyền Đọc dữ liệu và quyền Giao dịch hợp đồng tương lai. Tuyệt đối không tích chọn quyền Rút tiền hoặc quyền Chuyển khoản nội bộ.
                  </p>
                </div>
              </div>
            </article>
  );
};

export const SettingsLlmAiSectionVi: React.FC<DocSectionProps> = () => {
  return (
            <article className="space-y-6">
              <div className="space-y-1.5 border-b border-border/60 pb-4">
                <div className="flex items-center gap-2 text-xs tabular-nums text-muted-foreground">
                  <span>Cài đặt và quản trị hệ thống</span>
                  <span>/</span>
                  <span className="text-foreground">Cấu hình mô hình trí tuệ nhân tạo</span>
                </div>
                <h1 className="text-2xl font-bold tracking-tight text-foreground">
                  Cấu hình mô hình trí tuệ nhân tạo
                </h1>
                <p className="text-xs sm:text-sm text-muted-foreground">
                  Tùy chỉnh nhà cung cấp mô hình ngôn ngữ lớn để phục vụ việc phân tích và tự phản tư.
                </p>
              </div>

              <div id="sl-providers" className="space-y-3">
                <h2 className="text-base font-bold text-foreground">1. Bốn nhà cung cấp mô hình trí tuệ nhân tạo</h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="p-3.5 rounded-xl border border-border/60 bg-card/60 space-y-1">
                    <span className="text-xs font-semibold text-foreground">Google Gemini</span>
                    <p className="text-xs text-muted-foreground">Tốc độ xử lý siêu nhanh, tối ưu cho phân tích luồng dữ liệu liên tục.</p>
                  </div>
                  <div className="p-3.5 rounded-xl border border-border/60 bg-card/60 space-y-1">
                    <span className="text-xs font-semibold text-foreground">OpenAI</span>
                    <p className="text-xs text-muted-foreground">Các dòng mô hình hàng đầu với khả năng lập luận đa chiều chuẩn xác.</p>
                  </div>
                  <div className="p-3.5 rounded-xl border border-border/60 bg-card/60 space-y-1">
                    <span className="text-xs font-semibold text-foreground">DeepSeek AI</span>
                    <p className="text-xs text-muted-foreground">Mô hình lập luận chuyên sâu về toán học và suy luận định lượng chi phí tối ưu.</p>
                  </div>
                  <div className="p-3.5 rounded-xl border border-border/60 bg-card/60 space-y-1">
                    <span className="text-xs font-semibold text-foreground">Anthropic Claude</span>
                    <p className="text-xs text-muted-foreground">Chất lượng văn phong phân tích sắc bén, logic và tự nhiên.</p>
                  </div>
                </div>
              </div>

              <div id="sl-model-presets" className="space-y-3">
                <h2 className="text-base font-bold text-foreground">2. Danh sách mô hình gợi ý theo từng mục đích</h2>
                <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
                  Hệ thống cung cấp sẵn các mẫu cấu hình gợi ý sẵn có giúp người dùng chỉ cần một cú nhấp chuột là có thể chọn đúng dòng mô hình phù hợp nhất với nhu cầu của mình.
                </p>
              </div>

              <div id="sl-params" className="space-y-3">
                <h2 className="text-base font-bold text-foreground">3. Tùy chỉnh nhiệt độ, thời gian chờ và độ sâu suy luận</h2>
                <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
                  Người dùng có thể điều chỉnh tham số nhiệt độ (Temperature, khuyến nghị 0.2 để có kết quả phân tích ổn định và chính xác), thời gian chờ tối đa (Timeout) và mức độ suy luận (Low, Medium, High).
                </p>
              </div>
            </article>
  );
};

export const SettingsRiskBotSectionVi: React.FC<DocSectionProps> = () => {
  return (
            <article className="space-y-6">
              <div className="space-y-1.5 border-b border-border/60 pb-4">
                <div className="flex items-center gap-2 text-xs tabular-nums text-muted-foreground">
                  <span>Cài đặt và quản trị hệ thống</span>
                  <span>/</span>
                  <span className="text-foreground">Tham số quản trị rủi ro và bot tự động</span>
                </div>
                <h1 className="text-2xl font-bold tracking-tight text-foreground">
                  Tham số quản trị rủi ro và bot tự động
                </h1>
                <p className="text-xs sm:text-sm text-muted-foreground">
                  Cài đặt các hạn mức ký quỹ, số vị thế tối đa và ngưỡng điểm chất lượng để kiểm soát rủi ro.
                </p>
              </div>

              <div id="srb-capital-trade" className="space-y-3">
                <h2 className="text-base font-bold text-foreground">1. Cấu hình số vốn ký quỹ trên mỗi lệnh</h2>
                <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
                  Thiết lập số tiền USDT tối đa mà bot được phép sử dụng để ký quỹ cho mỗi lần mở vị thế (ví dụ: 50 USD mỗi lệnh). Việc cố định mức vốn này giúp bạn kiểm soát rủi ro độc lập cho từng giao dịch.
                </p>
              </div>

              <div id="srb-max-positions" className="space-y-3">
                <h2 className="text-base font-bold text-foreground">2. Giới hạn số vị thế mở đồng thời</h2>
                <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
                  Quy định số lượng tối đa các cặp tiền có thể mở lệnh cùng một lúc (ví dụ: tối đa 3 vị thế). Khi đã đạt tới giới hạn này, bot sẽ tự động tạm dừng mở thêm lệnh mới cho đến khi có ít nhất một vị thế cũ được tất toán.
                </p>
              </div>

              <div id="srb-min-score" className="space-y-3">
                <h2 className="text-base font-bold text-foreground">3. Ngưỡng điểm chất lượng tối thiểu cho bot</h2>
                <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
                  Cài đặt mức điểm Setup sàn lọc (mặc định 80 điểm). Chỉ những cơ hội có số điểm bằng hoặc vượt qua ngưỡng này mới được bot kích hoạt lệnh tự động.
                </p>
              </div>
            </article>
  );
};

export const SettingsProfileThemeSectionVi: React.FC<DocSectionProps> = () => {
  return (
            <article className="space-y-6">
              <div className="space-y-1.5 border-b border-border/60 pb-4">
                <div className="flex items-center gap-2 text-xs tabular-nums text-muted-foreground">
                  <span>Cài đặt và quản trị hệ thống</span>
                  <span>/</span>
                  <span className="text-foreground">Cá nhân hóa hồ sơ và giao diện</span>
                </div>
                <h1 className="text-2xl font-bold tracking-tight text-foreground">
                  Cá nhân hóa hồ sơ và giao diện
                </h1>
                <p className="text-xs sm:text-sm text-muted-foreground">
                  Tùy chỉnh tên định danh, âm thanh thông báo và chế độ hiển thị sáng tối.
                </p>
              </div>

              <div id="sp-name-sound" className="space-y-3">
                <h2 className="text-base font-bold text-foreground">1. Tên định danh và âm thanh cảnh báo tín hiệu</h2>
                <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
                  Bạn có thể đặt tên định danh cho phiên làm việc của mình và bật tính năng âm thanh thông báo để nhận được chuông cảnh báo tức thì mỗi khi có tín hiệu mua bán mới xuất hiện.
                </p>
              </div>

              <div id="sp-dark-light" className="space-y-3">
                <h2 className="text-base font-bold text-foreground">2. Chuyển đổi chế độ giao diện sáng tối</h2>
                <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
                  Hệ thống hỗ trợ cả hai chế độ giao diện tối giản hiện đại: chế độ tối giúp giảm mỏi mắt khi quan sát biểu đồ lâu trong đêm và chế độ sáng tạo cảm giác tinh tế, sắc nét vào ban ngày.
                </p>
              </div>

              <div id="sp-storage-sync" className="space-y-3">
                <h2 className="text-base font-bold text-foreground">3. Cơ chế lưu trữ cấu hình an toàn trên trình duyệt</h2>
                <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
                  Mọi tùy chọn cài đặt cá nhân đều được lưu trữ trực tiếp trên thiết bị của bạn thông qua bộ nhớ trình duyệt, đảm bảo giữ nguyên trạng thái làm việc mỗi khi bạn mở lại terminal.
                </p>
              </div>
            </article>
  );
};

export const SquareOverviewSectionVi: React.FC<DocSectionProps> = () => {
  return (
    <article className="space-y-6">
      <div className="space-y-1.5 border-b border-border/60 pb-4">
        <div className="flex items-center gap-2 text-xs tabular-nums text-muted-foreground">
          <span>Studio xuất bản Binance Square & Auto-Pilot</span>
          <span>/</span>
          <span className="text-foreground">Tổng quan Studio 2 chế độ</span>
        </div>
        <h1 className="text-2xl font-bold tracking-tight text-foreground">
          Tổng Quan Binance Square Studio (Dual-Mode Engine)
        </h1>
        <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
          Nền tảng sáng tạo nội dung crypto chuẩn mực số liệu, hỗ trợ xuất bản trực tiếp lên Binance Square OpenAPI hoặc sao chép định dạng giàu hình ảnh (Rich-Text HTML).
        </p>
      </div>

      <div id="so-dual-mode" className="space-y-3">
        <h2 className="text-base font-bold text-foreground">1. Kiến trúc Studio kép: Tín hiệu kỹ thuật & Tin tức chuyên sâu</h2>
        <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
          Nhằm đáp ứng hai nhu cầu nội dung cốt lõi của cộng đồng nhà giao dịch và sáng tạo nội dung (KOLs), Studio được tách biệt thành <strong>hai không gian làm việc độc lập</strong>:
        </p>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
          <div className="p-4 rounded-xl border border-blue-500/30 bg-blue-500/5 space-y-2">
            <span className="text-xs font-bold text-blue-500 flex items-center gap-1.5">
              <Sparkles className="w-4 h-4" />
              CHẾ ĐỘ 1: TÍN HIỆU GIAO DỊCH (TRADING SIGNALS)
            </span>
            <p className="text-xs text-muted-foreground leading-relaxed">
              Tập trung vào các thiết lập lệnh phái sinh Futures ngắn gọn, súc tích. Dữ liệu giá, Entry, 3 mốc Chốt lời (TP1/TP2/TP3), Cắt lỗ (SL) và các chỉ số kỹ thuật (RSI, MACD, Bollinger Bands) được trích xuất thời gian thực 100% từ Binance Live Klines. Hỗ trợ cả <strong>Manual Review</strong> và <strong>Auto-Pilot tự động</strong>.
            </p>
          </div>

          <div className="p-4 rounded-xl border border-emerald-500/30 bg-emerald-500/5 space-y-2">
            <span className="text-xs font-bold text-emerald-500 flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4" />
              CHẾ ĐỘ 2: TIN TỨC CHUYÊN SÂU (IN-DEPTH NEWS)
            </span>
            <p className="text-xs text-muted-foreground leading-relaxed">
              Tập trung vào các bài báo cáo nghiên cứu thể chế dài khoảng <strong>2,500 từ</strong>. Tự động thu thập từ 6 đầu báo tài chính quốc tế (CoinDesk, Cointelegraph, The Block, Decrypt, DefiLlama, Binance Official), cào nội dung gốc để loại bỏ ảo giác (anti-hallucination) và trích dẫn nguồn minh bạch. Chế độ này luôn luôn là <strong>100% Manual Review</strong>.
            </p>
          </div>
        </div>
      </div>

      <div id="so-signals-mode" className="space-y-3">
        <h2 className="text-base font-bold text-foreground">2. Chế độ Tín hiệu giao dịch (Trading Signals Studio)</h2>
        <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
          Trading Signals Studio sở hữu công nghệ quét radar tự động TOP 100 cặp coin Futures hot nhất. Mỗi thiết lập lệnh bao gồm:
        </p>
        <ul className="list-disc pl-5 space-y-1.5 text-xs sm:text-sm text-muted-foreground leading-relaxed">
          <li><strong>Điểm số Setup định lượng (0 - 100 điểm)</strong>: Đánh giá theo sự đồng thuận của xu hướng đa khung thời gian và động lượng RSI/MACD.</li>
          <li><strong>Khoảng Entry thực tế</strong>: Khoảng giá vào lệnh an toàn, tự động làm tròn số nguyên đối với các coin lớn ($BTC, $ETH, $BNB).</li>
          <li><strong>Cấu trúc chốt lời 3 nấc</strong>: TP1 (chốt 50%, dời SL hòa vốn) ➔ TP2 (chốt 30%) ➔ TP3 (chốt 20% còn lại theo sóng).</li>
          <li><strong>Cắt lỗ linh hoạt</strong>: Hỗ trợ cấu hình Cắt lỗ cố định (Fixed % ví dụ 5%) hoặc ngẫu nhiên (Random % từ 3% - 7%) nhằm tránh bị săn thanh lý tại các vùng giá rập khuôn.</li>
        </ul>
      </div>

      <div id="so-news-mode" className="space-y-3">
        <h2 className="text-base font-bold text-foreground">3. Chế độ Tin tức nghiên cứu thể chế (In-Depth News Studio)</h2>
        <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
          Được thiết kế theo tiêu chuẩn báo cáo nghiên cứu của các quỹ đầu tư lớn:
        </p>
        <ul className="list-disc pl-5 space-y-1.5 text-xs sm:text-sm text-muted-foreground leading-relaxed">
          <li><strong>Gom cụm đa nguồn (Event Clustering)</strong>: Tự động gom các bài báo độc lập viết về cùng một chủ đề thành một cụm sự kiện có đối chiếu chéo.</li>
          <li><strong>Huy hiệu kiểm chứng (Verification Badges)</strong>: Gán nhãn minh bạch như <em>Đã đối chiếu (&gt;= 2 nguồn độc lập)</em>, <em>Nguồn chính thức (Official Binance)</em>, hoặc cảnh báo <em>Mâu thuẫn thông tin</em> nếu có sự sai lệch số liệu giữa các báo.</li>
          <li><strong>Đa dạng hóa đề tài (Round-Robin Interleaving)</strong>: Luân phiên đề tài qua 8 nhóm ngành (Bitcoin vĩ mô, AI Agents, Phái sinh, DeFi RWA, Layer 2, Bảo mật...) giúp kênh Square không bao giờ bị đơn điệu hay lặp lại cùng một chủ đề trong ngày.</li>
        </ul>
      </div>
    </article>
  );
};

export const SquareAutopilotVsManualSectionVi: React.FC<DocSectionProps> = () => {
  return (
    <article className="space-y-6">
      <div className="space-y-1.5 border-b border-border/60 pb-4">
        <div className="flex items-center gap-2 text-xs tabular-nums text-muted-foreground">
          <span>Studio xuất bản Binance Square & Auto-Pilot</span>
          <span>/</span>
          <span className="text-foreground">Manual Review vs Auto-Pilot</span>
        </div>
        <h1 className="text-2xl font-bold tracking-tight text-foreground">
          Cơ Chế Vận Hành: Manual Review vs Auto-Pilot Tự Động
        </h1>
        <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
          Phân biệt rõ ràng mục đích sử dụng, chu trình xử lý và quyền can thiệp giữa hai chế độ vận hành.
        </p>
      </div>

      <div id="sam-manual-review" className="space-y-3">
        <h2 className="text-base font-bold text-foreground">1. Chế độ Manual Review: Toàn quyền kiểm soát và duyệt bài</h2>
        <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
          Ở chế độ Manual Review (chế độ mặc định), bạn giữ vai trò là <strong>Tổng biên tập tối cao (Human-in-the-Loop)</strong>:
        </p>
        <ul className="list-disc pl-5 space-y-1.5 text-xs sm:text-sm text-muted-foreground leading-relaxed">
          <li><strong>Soạn thảo & Tinh chỉnh tự do</strong>: Khi bấm tạo bài với AI, nội dung sẽ xuất hiện trong khung soạn thảo. Bạn có thể tự do gõ sửa, bổ sung góc nhìn cá nhân hoặc chỉnh sửa lại câu chữ.</li>
          <li><strong>Sao chép 1 chạm thông minh</strong>: Nút <em>Copy Text</em> tự động chuyển đổi định dạng bài viết sang Rich-Text HTML hoặc văn bản thuần, giúp bạn dán trực tiếp lên Binance Square Web/App với đầy đủ định dạng in đậm, danh sách và tiêu đề sắc nét.</li>
          <li><strong>Xuất bản thủ công theo ý muốn</strong>: Chỉ khi bạn nhấn nút <em>Đăng bài ngay</em>, bài viết mới được gửi tới Binance Square OpenAPI. Nếu bạn không bấm, hệ thống tuyệt đối không tự ý đăng bài.</li>
        </ul>
      </div>

      <div id="sam-autopilot-worker" className="space-y-3">
        <h2 className="text-base font-bold text-foreground">2. Chế độ Auto-Pilot: Xuất bản tự động theo 3 phiên giao dịch</h2>
        <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
          Chế độ Auto-Pilot được thiết kế cho các nhà giao dịch muốn duy trì sự hiện diện liên tục, chuyên nghiệp trên Binance Square 24/7 mà không tốn thời gian thao tác thủ công:
        </p>
        <ul className="list-disc pl-5 space-y-1.5 text-xs sm:text-sm text-muted-foreground leading-relaxed">
          <li><strong>Tiến trình ngầm độc lập (Background Daemon Worker)</strong>: Hoạt động liên tục mỗi 60 giây ở Backend server, độc lập với trình duyệt web của bạn (dù bạn đóng máy tính hay tắt tab, Auto-Pilot vẫn chạy).</li>
          <li><strong>Phân bổ theo 3 phiên thanh khoản thế giới (Giờ Việt Nam UTC+7)</strong>:
            <ul className="list-circle pl-5 pt-1 space-y-1 text-xs">
              <li><strong>Phiên Châu Á (Asia)</strong>: 07:30 – 11:30 VN (Bắt đầu ngày mới và mở cửa thị trường Châu Á).</li>
              <li><strong>Phiên Châu Âu (Europe)</strong>: 14:30 – 16:30 VN (Thị trường London / Frankfurt vào sóng).</li>
              <li><strong>Phiên Mỹ (US)</strong>: 19:30 – 22:30 VN (Phiên giao dịch sôi động nhất toàn cầu).</li>
            </ul>
          </li>
          <li><strong>Tự động quét và chọn lọc</strong>: Tự quét điểm số setup (chỉ chọn mã đạt Score &gt;= 80), tự tính SL/TP, tạo bài viết qua AI và trực tiếp xuất bản lên Square qua API Key.</li>
        </ul>
      </div>

      <div id="sam-comparison" className="space-y-3">
        <h2 className="text-base font-bold text-foreground">3. Bảng so sánh chi tiết giữa Manual và Auto-Pilot</h2>
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left border-collapse border border-border/60 rounded-lg overflow-hidden">
            <thead className="bg-card/80 text-foreground font-semibold border-b border-border/60">
              <tr>
                <th className="p-2.5 border-r border-border/60">Tiêu chí</th>
                <th className="p-2.5 border-r border-border/60">Manual Review (Thủ công)</th>
                <th className="p-2.5">Auto-Pilot (Tự động)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/40 text-muted-foreground">
              <tr>
                <td className="p-2.5 font-medium text-foreground border-r border-border/60">Áp dụng cho</td>
                <td className="p-2.5 border-r border-border/60">Cả Tín hiệu giao dịch và Tin tức chuyên sâu</td>
                <td className="p-2.5 text-primary font-medium">CHỈ áp dụng cho Tín hiệu giao dịch (Signals)</td>
              </tr>
              <tr>
                <td className="p-2.5 font-medium text-foreground border-r border-border/60">Nội dung bài viết</td>
                <td className="p-2.5 border-r border-border/60">Người dùng tự do chỉnh sửa, thêm bớt theo ý muốn</td>
                <td className="p-2.5">Do AI tự động tổng hợp từ dữ liệu định lượng live</td>
              </tr>
              <tr>
                <td className="p-2.5 font-medium text-foreground border-r border-border/60">Thời điểm đăng</td>
                <td className="p-2.5 border-r border-border/60">Khi người dùng trực tiếp nhấn nút "Đăng bài ngay"</td>
                <td className="p-2.5">Tự động trong khung giờ phiên (Asia, Europe, US)</td>
              </tr>
              <tr>
                <td className="p-2.5 font-medium text-foreground border-r border-border/60">Can thiệp bản nháp</td>
                <td className="p-2.5 border-r border-border/60">Bản nháp lưu cục bộ trên trình duyệt người dùng</td>
                <td className="p-2.5">KHÔNG chạm vào bản nháp của người dùng</td>
              </tr>
              <tr>
                <td className="p-2.5 font-medium text-foreground border-r border-border/60">Kiểm soát rủi ro</td>
                <td className="p-2.5 border-r border-border/60">Con người trực tiếp duyệt trước khi đăng</td>
                <td className="p-2.5">Bảo vệ tự động bằng Quota ngày, Cooldown, Khóa mã coin</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </article>
  );
};

export const SquareSafetyGuardrailsSectionVi: React.FC<DocSectionProps> = () => {
  return (
    <article className="space-y-6">
      <div className="space-y-1.5 border-b border-border/60 pb-4">
        <div className="flex items-center gap-2 text-xs tabular-nums text-muted-foreground">
          <span>Studio xuất bản Binance Square & Auto-Pilot</span>
          <span>/</span>
          <span className="text-foreground">Hàng rào an toàn & Quy tắc chống trùng</span>
        </div>
        <h1 className="text-2xl font-bold tracking-tight text-foreground">
          Hàng Rào An Toàn & Các Quy Tắc Chống Trùng Lặp Cốt Lõi
        </h1>
        <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
          Giải đáp chi tiết các thắc mắc về tương tác giữa bài viết thủ công và chế độ tự động, đảm bảo tài khoản của bạn luôn an toàn và uy tín.
        </p>
      </div>

      <div id="ssg-no-draft-publish" className="space-y-3">
        <h2 className="text-base font-bold text-foreground">1. Nguyên tắc bản nháp: Auto-Pilot có đăng bài tôi đang viết hoặc đã đăng?</h2>
        <div className="p-4 rounded-xl border border-emerald-500/30 bg-emerald-500/5 space-y-2">
          <p className="text-xs sm:text-sm font-semibold text-emerald-600 dark:text-emerald-400">
            Câu trả lời dứt khoát: KHÔNG. Auto-Pilot tuyệt đối không đăng bài bạn đang viết dở, cũng như không đăng lại bài bạn đã đăng thủ công.
          </p>
          <div className="space-y-1.5 text-xs text-muted-foreground leading-relaxed pt-1">
            <p>
              • <strong>Bản nháp đang viết (Draft)</strong>: Tiến trình Auto-Pilot chạy ngầm tại Backend và <em>không có quyền truy cập vào bộ nhớ trình duyệt</em> của bạn. Nội dung bạn đang soạn thảo dở nằm hoàn toàn cục bộ trên máy của bạn và không bao giờ bị Auto-Pilot tự ý lấy để đăng.
            </p>
            <p>
              • <strong>Bài bạn đã bấm đăng thủ công</strong>: Khi bạn đã xuất bản một bài viết thủ công, Auto-Pilot sẽ <em>không bao giờ lấy lại bài đó để đăng lần hai</em>. Mỗi chu kỳ chạy của Auto-Pilot đều lấy giá live và chỉ số live tại đúng giây đó để sinh ra một setup hoàn toàn mới.
            </p>
          </div>
        </div>
      </div>

      <div id="ssg-no-duplicate" className="space-y-3">
        <h2 className="text-base font-bold text-foreground">2. Khóa chống trùng lặp mã coin trong 4 tiếng (No-Duplicate Hours)</h2>
        <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
          Để kênh Binance Square của bạn có nội dung phong phú và không làm phiền người theo dõi bằng việc đăng lặp đi lặp lại cùng một mã coin:
        </p>
        <ul className="list-disc pl-5 space-y-1.5 text-xs sm:text-sm text-muted-foreground leading-relaxed">
          <li>Hệ thống duy trì cơ chế <strong>Khóa thời gian thực 4 giờ</strong> (tham số <code>no_duplicate_hours = 4</code>).</li>
          <li>Khi một bài viết về bất kỳ token nào (ví dụ <code>$BTC</code>) được đăng lên — <em>dù là do bạn tự tay đăng thủ công hay do Auto-Pilot đăng</em> — thì mã token đó sẽ lập tức bị đưa vào danh sách khóa.</li>
          <li>Trong vòng 4 tiếng tiếp theo, Auto-Pilot <strong>tuyệt đối không chọn lại mã token đó</strong>. Thay vào đó, nó sẽ quét và ưu tiên các mã tiềm năng khác như <code>$ETH</code>, <code>$SOL</code>, <code>$AVAX</code>, <code>$NEAR</code>...</li>
        </ul>
      </div>

      <div id="ssg-cooldown-quota" className="space-y-3">
        <h2 className="text-base font-bold text-foreground">3. Rào chắn thời gian chờ (Cooldown) và Hạn mức ngày (Daily Quota)</h2>
        <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
          Cả hai chế độ Manual và Auto-Pilot đều chịu sự quản lý của hệ thống hạn ngạch tập trung tại Backend:
        </p>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
          <div className="p-3.5 rounded-xl border border-border/60 bg-card/60 space-y-1.5">
            <span className="text-xs font-bold text-amber-500 tabular-nums">THỜI GIAN CHỜ DÃN CÁCH (COOLDOWN)</span>
            <p className="text-xs text-muted-foreground leading-relaxed">
              Sau khi có bất kỳ bài viết nào được đăng (bằng tay hoặc tự động), bộ đếm Cooldown (mặc định 30 - 60 phút) sẽ kích hoạt đếm ngược. Trong thời gian này, Auto-Pilot nhận diện và tự động tạm dừng (Skip) để đảm bảo khoảng cách an toàn giữa các bài đăng, phòng tránh nguy cơ bị Binance cảnh báo spam.
            </p>
          </div>

          <div className="p-3.5 rounded-xl border border-border/60 bg-card/60 space-y-1.5">
            <span className="text-xs font-bold text-primary tabular-nums">HẠN MỨC CHIA SẺ CHUNG (DAILY QUOTA)</span>
            <p className="text-xs text-muted-foreground leading-relaxed">
              Bạn có thể cài đặt giới hạn ví dụ 5 bài/ngày. Nếu trong ngày bạn đã tự đăng 2 bài, hệ thống ghi nhận và Auto-Pilot sẽ chỉ còn tối đa 3 lượt đăng tự động. Khi tổng số bài đạt mức 5/5, Auto-Pilot sẽ tự động khóa cho đến 00:00 ngày hôm sau.
            </p>
          </div>
        </div>
      </div>

      <div id="ssg-news-safety" className="space-y-3">
        <h2 className="text-base font-bold text-foreground">4. Nguyên tắc bảo vệ tin tức: Tại sao In-Depth News luôn là Manual?</h2>
        <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
          Các bài phân tích tin tức chuyên sâu (2,500 từ) có tầm ảnh hưởng lớn đến nhận định thị trường và danh tiếng của tác giả. Do đó, hệ thống tuân thủ nghiêm ngặt nguyên tắc:
        </p>
        <div className="p-3.5 rounded-xl border border-border/60 bg-card/60 space-y-1.5">
          <p className="text-xs text-muted-foreground leading-relaxed">
            <strong>Nguyên tắc Institutional Human-in-the-Loop</strong>: Toàn bộ mục Tin tức In-Depth News được thiết kế để phục vụ việc nghiên cứu, đọc đối chiếu nguồn báo chí gốc và chỉnh sửa thủ công. Chế độ Auto-Pilot <strong>bị cô lập hoàn toàn khỏi chuyên mục Tin tức</strong> và không bao giờ tự ý xuất bản bất kỳ bài phân tích tin tức nào.
          </p>
        </div>
      </div>
    </article>
  );
};

export const docsBundleVi: DocsBundle = {
  categories: DOC_CATEGORIES_VI,
  tableOfContents: TABLE_OF_CONTENTS_VI,
  uiStrings: UI_STRINGS_VI,
  sections: {
    "quant-master-overview": QuantMasterOverviewSectionVi,
    "quant-meta-labeling": QuantMetaLabelingSectionVi,
    "quant-triple-barrier": QuantTripleBarrierSectionVi,
    "quant-adaptive-kama-zscore": QuantAdaptiveKamaZscoreSectionVi,
    "quant-telemetry-ai-lab": QuantTelemetryAiLabSectionVi,
    "quickstart": QuickstartSectionVi,
    "system-architecture": SystemArchitectureSectionVi,
    "trading-lifecycle": TradingLifecycleSectionVi,
    "chart-candlestick": ChartCandlestickSectionVi,
    "chart-indicators": ChartIndicatorsSectionVi,
    "chart-signals": ChartSignalsSectionVi,
    "chart-exit-tiers": ChartExitTiersSectionVi,
    "chart-controls": ChartControlsSectionVi,
    "screener-filters": ScreenerFiltersSectionVi,
    "screener-scoring": ScreenerScoringSectionVi,
    "screener-confluence": ScreenerConfluenceSectionVi,
    "quant-market-gauge": QuantMarketGaugeSectionVi,
    "tracker-account": TrackerAccountSectionVi,
    "tracker-order-placement": TrackerOrderPlacementSectionVi,
    "tracker-active-positions": TrackerActivePositionsSectionVi,
    "tracker-bot-automation": TrackerBotAutomationSectionVi,
    "strategy-catalog": StrategyCatalogSectionVi,
    "strategy-live-reasoning": StrategyLiveReasoningSectionVi,
    "strategy-reflections": StrategyReflectionsSectionVi,
    "square-overview": SquareOverviewSectionVi,
    "square-autopilot-vs-manual": SquareAutopilotVsManualSectionVi,
    "square-safety-guardrails": SquareSafetyGuardrailsSectionVi,
    "settings-binance-api": SettingsBinanceApiSectionVi,
    "settings-llm-ai": SettingsLlmAiSectionVi,
    "settings-risk-bot": SettingsRiskBotSectionVi,
    "settings-profile-theme": SettingsProfileThemeSectionVi,
  },
};
