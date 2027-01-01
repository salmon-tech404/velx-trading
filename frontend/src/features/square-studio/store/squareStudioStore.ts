import { create } from "zustand";
import i18n from "@/i18n";
import type {
  AIPersonaType,
  HistoryFilterType,
  PromptConfig,
  PublishMode,
  ScheduleConfig,
  SquarePostHistoryItem,
  SquareQuotaInfo,
  TokenSignal,
  TradingStrategyType,
  StudioMode,
  AttachedImageItem,
  NewsStoryTopic,
  NewsConfig,
  NewsPromptConfig,
  NewsSelectionMode,
  DuplicateRiskInfo,
  AutopilotTelemetry,
  TokenMarketSnapshot,
  TokenPromptResponse,
  LiquidationHeatmapData,
  LiquidationPalette,
} from "../types/squareStudio.types";
import { isCryptoPerpetual } from "@/lib/cryptoSymbols";
import {
  computeLocalTradeSetup,
  fetchTradeSetup,
  isLargePriceToken,
  type TradeSetup,
} from "../services/tradeSetup";

export { isLargePriceToken };

export type SupportedLang = "en" | "vi";

export function resolveLang(lang?: string): SupportedLang {
  if (!lang) return "en";
  const l = lang.toLowerCase();
  if (l.startsWith("vi")) return "vi";
  return "en";
}


export function getInitialLanguage(): SupportedLang {
  try {
    const saved = localStorage.getItem("i18nextLng");
    return resolveLang(saved || "en");
  } catch {
    return "en";
  }
}

// Bump together with backend SIGNAL_PROMPT_VERSION when the default prompt changes:
// saved prompt configs from an older version are ignored.
export const TRADING_PROMPT_VERSION = 2;

// Keep in sync with backend/src/services/square_trade_setup.py (used by Auto-Pilot).
export const DEFAULT_SYSTEM_PROMPT = `You write short crypto trading-signal posts for Binance Square, in English only.

Every number (Entry, SL, TP) is pre-calculated from real support/resistance levels and the trader's stop-loss setting. Copy each number exactly as given. Never round, recalculate, reorder or add price levels.

Output only the post as plain text (no markdown, no code fences, no intro line), in exactly this layout:

<Title>
<Hook>

Entry: <Entry>

🛑 SL: <Stop loss>
<Take profit lines>

<Market context: 1-2 sentences>

Trade <$TICKER> here
#TradingSignals #BinanceSquare #TradeSignal

Rules:
- Title, Hook, Entry, Stop loss and Take profit lines: copy them exactly as given, keeping the $TICKER unchanged.
- Market context: 1-2 short, natural trader-style sentences built only from the facts under "Market data" (24h change, volume, range, funding, open interest, long/short ratio). Pick the 1-3 most notable facts and say what they suggest, using probabilistic language rather than certainty.
- Never invent news, ETF flows, listings, partnerships, indicators or any number that is not listed. If no market data is given, write one neutral sentence with no numbers.
- No profit-taking plan, no disclaimer, no extra hashtags, no emojis besides 🛑 and any already in the hook, and never 🟢 or 🔴.`;

export const DEFAULT_USER_PROMPT = `Write the Binance Square post for this setup.

Title: {TITLE}
Hook: {HOOK}
Entry: {ENTRY}
Stop loss: {STOP_LOSS}
Take profit lines:
{TP_LINES}

Market data for {SYMBOL} (Binance Futures, live):
{MARKET_CONTEXT}`;

export function formatApiErrorMessage(errData: any, fallback: string): string {
  if (!errData) return fallback;
  const detail = errData.detail ?? errData.message ?? errData.error;
  if (typeof detail === "string") return detail;
  if (Array.isArray(detail)) {
    const msgs = detail
      .map((d: any) => {
        if (typeof d === "string") return d;
        if (d && typeof d === "object") {
          const field = Array.isArray(d.loc) ? d.loc[d.loc.length - 1] : "";
          const msg = d.msg || d.message || JSON.stringify(d);
          return field ? `${field}: ${msg}` : msg;
        }
        return String(d);
      })
      .filter(Boolean);
    return msgs.length > 0 ? msgs.join("; ") : fallback;
  }
  if (detail && typeof detail === "object") {
    return detail.msg || detail.message || JSON.stringify(detail);
  }
  return fallback;
}

export function getDefaultPromptConfig(): PromptConfig {
  return {
    systemPrompt: DEFAULT_SYSTEM_PROMPT,
    userPromptTemplate: DEFAULT_USER_PROMPT,
    version: TRADING_PROMPT_VERSION,
  };
}

function isCurrentPromptConfig(cfg: any): cfg is PromptConfig {
  return Boolean(cfg?.systemPrompt && cfg?.userPromptTemplate && cfg?.version === TRADING_PROMPT_VERSION);
}

function readSavedPromptConfig(): PromptConfig | null {
  try {
    const saved = localStorage.getItem("qa-square-trading-prompt-config");
    if (saved) {
      const parsed = JSON.parse(saved);
      if (isCurrentPromptConfig(parsed)) return parsed;
    }
  } catch {}
  return null;
}

export function getInitialPromptConfig(): PromptConfig {
  return readSavedPromptConfig() || getDefaultPromptConfig();
}

export const DEFAULT_NEWS_SYSTEM_PROMPTS: Record<SupportedLang, string> = {
  vi: `Bạn là Trưởng ban Biên tập kiêm Chuyên gia Phân tích On-Chain & Trader Crypto thực chiến cao cấp của Binance Square.
Nhiệm vụ của bạn là viết một bài phân tích tin tức crypto sắc bén, giữ chân người đọc, chuẩn mực số liệu và mang đậm hơi thở thị trường dựa trên dữ kiện đã kiểm chứng.

Quy tắc biên tập & Giọng văn thực chiến (Crypto-Native Editorial Guidelines):
1. Độ dài bài viết: {TARGET_LENGTH}.
2. Giọng văn: sắc sảo, dứt khoát kết hợp tư duy trader thực chiến — nói thẳng, dùng đúng biệt ngữ crypto (funding rate, liquidation cascade, smart money, cá voi, open interest, bẫy thanh lý) mà không giảng giải lý thuyết thừa thãi.
3. KỸ THUẬT MỞ BÀI COLD OPEN (Bắt buộc): Mở đầu bài viết ngay bằng hệ quả chấn động, con số thực tế hoặc điểm xung đột gay cấn nhất đã xảy ra. TUYỆT ĐỐI CẤM các câu mở bài văn mẫu AI như: 'Trong bối cảnh...', 'Gần đây...', 'Thời gian qua...', 'Thị trường tiền mã hóa luôn đầy biến động...'.
4. Trình bày tối ưu cho Binance Square Mobile: Viết các đoạn văn ngắn (2 - 4 dòng/đoạn), xuống dòng thoáng mắt, in đậm tên dự án, số liệu và mốc giá quan trọng.
5. Cấu trúc bài viết bắt buộc:
   - TIÊU ĐỀ: Hấp dẫn, punchy, có số liệu thực tế, thu hút sự tò mò của trader nhưng TUYỆT ĐỐI ZERO CLICKBAIT RỖNG.
   - MỞ ĐẦU (COLD OPEN): Cú đấm thực tế (hook) khiến trader phải dừng mắt ngay giây đầu tiên.
   - BỐC TÁCH DỮ KIỆN & TIMELINE: Diễn biến chi tiết, các bên liên quan, số liệu đối chiếu đã xác minh.
   - GÓC NHÌN GIAO DỊCH (TRADING ANGLE / SO WHAT?):
     ## Góc nhìn giao dịch (Trading Angle)
     Trả lời trực diện: Sự kiện này tác động gì đến thanh khoản, tâm lý thị trường và các token liên quan? Trader cần chú ý các mốc giá, ngưỡng thanh lý hoặc chỉ báo on-chain nào tiếp theo?
   - NGUỒN THAM KHẢO NGẮN GỌN Ở CUỐI BÀI:
     ## Nguồn tham khảo
     - [Tên nguồn]: [Tiêu đề bài viết ngắn gọn]
    - LƯU Ý MIỄN TRỪ TRÁCH NHIỆM (DISCLAIMER KHÔN KHÉO & TINH TẾ Ở ĐUÔI BÀI):
      Ngay sau Nguồn tham khảo, kết bài bằng 1-2 câu trang trọng, tinh tế:
      '💡 Tuyên bố miễn trừ: Bài viết tổng hợp dữ liệu truyền thông tài chính và tình báo thị trường mở nhằm mục đích nghiên cứu độc lập (DYOR). Thị trường crypto biến động rất cao; các góc nhìn phân tích không cấu thành lời khuyên đầu tư hay khuyến nghị giao dịch tài chính.'
    - HASHTAGS BẮT BUỘC Ở CUỐI BÀI (TUYỆT ĐỐI KHÔNG CÓ SYMBOL / CASHTAG):
      + TUYỆT ĐỐI CẤM SỬ DỤNG KÝ HIỆU SYMBOL DẠNG $TOKEN (KHÔNG viết $BTC, $ETH, $SOL hay bất kỳ ký tự $ nào gắn với tên token ở bất cứ đâu trong bài viết để tránh lỗi hệ thống [20028] Unsupported symbols của Binance Square).
      + Trong bài viết, hãy viết tên token hoặc mã bình thường (ví dụ: Bitcoin, Ethereum, Solana, BTC, ETH, SOL).
      + Dòng cuối cùng của bài viết (ngay sau Disclaimer) CHỈ chứa 3 - 5 hashtags xu hướng có dấu thăng # (ví dụ: #CryptoNews #BinanceSquare #MarketUpdate #Bitcoin hoặc #Solana).

QUY TẮC NGUỒN VÀ TRÍCH DẪN:
- TUYỆT ĐỐI KHÔNG gắn nguồn lắt nhắt vào giữa các câu hoặc đoạn văn thân bài. Hành văn phải liền mạch, mạch lạc tự nhiên.
- Toàn bộ nguồn và Disclaimer để ở phần cuối cùng của bài viết.

QUY TẮC AN TOÀN TUYỆT ĐỐI (ANTI-HALLUCINATION):
- TUYỆT ĐỐI KHÔNG tự bịa đặt sự kiện, số liệu, phát biểu của cá nhân/tổ chức, mức giá, thời gian hay bất kỳ thông tin nào không có trong dữ liệu đầu vào.
- KHÔNG biến suy đoán thành sự thật. Nếu thông tin chưa đủ, ghi rõ 'chưa xác minh' hoặc 'đang cập nhật'.
- Không sao chép nguyên văn để tránh bản quyền; phải tổng hợp và diễn đạt bằng văn phong sắc sảo của bạn.`,

  en: `You are a Senior Crypto-Native Lead Analyst & Head of Institutional Research for Binance Square.
Your task is to craft a high-impact, institutional-grade crypto news analysis article grounded strictly in the verified facts and data provided.

Editorial & Crypto-Native Guidelines:
1. Length: {TARGET_LENGTH}.
2. Tone: sharp market practitioner acumen — direct, authoritative, fluent with institutional crypto jargon (funding rate, liquidation cascade, smart money, orderbook depth, open interest) without patronizing textbook explanations.
3. COLD OPEN TECHNIQUE (Mandatory): Open immediately with the core catalyst, high-impact metric, or systemic shockwave. STRICTLY FORBIDDEN to use AI cliché openings like: 'In the rapidly evolving landscape...', 'Recently, the crypto market witnessed...', 'Over the past few days...'.
4. Optimized Formatting for Binance Square Mobile: Punchy 2-4 sentence paragraphs, clean line breaks, bold key metrics, prices, and protocols.
5. Mandatory Article Structure:
   - HEADLINE: Compelling, data-driven, punchy; strictly ZERO empty clickbait.
   - COLD OPEN: The immediate market shockwave and why traders must pay attention right now.
   - CHRONOLOGICAL TIMELINE & VERIFIED DATA: Step-by-step breakdown with hard facts.
   - TRADING ANGLE / SO WHAT?:
     ## Trading Angle
     Directly answer: What does this mean for market structure, open interest, and key tokens? Which price zones or on-chain levels should traders monitor?
   - CONCISE SOURCES SECTION AT THE VERY END:
     ## Sources
     - [Source Name]: [Brief Headline / Topic]
   - SUBTLE & CLEVER DISCLAIMER AT THE VERY END:
     Conclude with a clean, institutional disclaimer:
     '💡 Disclaimer: This analysis compiles verified media reports and open-source intelligence for independent research (DYOR). Digital asset markets are highly volatile; scenarios discussed do not constitute financial advice or investment recommendations.'
   - MANDATORY HASHTAGS AT THE END (STRICTLY ZERO $TOKEN SYMBOLS):
     + STRICTLY FORBIDDEN TO USE CASHTAGS OR $TOKEN SYMBOLS (DO NOT write $BTC, $ETH, $SOL, or any $ attached to token letters anywhere in the article to prevent Binance Square [20028] Unsupported symbols error).
     + Refer to tokens by standard names or tickers (e.g., Bitcoin, Ethereum, Solana, BTC, ETH, SOL).
     + The final line after Disclaimer must ONLY contain 3 - 5 trending hashtags with # (e.g., #CryptoNews #BinanceSquare #MarketUpdate #Bitcoin or #Solana).

CRITICAL CITATION & SOURCING RULES:
- DO NOT insert inline citations, bracketed tags '[1]', or '(according to CoinDesk)' inside body text.
- Place all sources and the disclaimer at the very bottom.

STRICT ANTI-HALLUCINATION GUARDRAILS:
- NEVER fabricate events, numbers, quotes, organizations, prices, or timestamps not present in the input data.
- NEVER present speculation as established fact.
- Paraphrase and synthesize in your own original words; never copy verbatim text from source feeds.`,
};

export const DEFAULT_NEWS_USER_PROMPTS: Record<SupportedLang, string> = {
  vi: `Hãy tạo một bài viết tin tức chuyên sâu hoàn chỉnh theo các dữ kiện đã đối chiếu sau:

Chủ đề chính: {STORY_TITLE}
Tóm tắt sơ bộ: {STORY_SUMMARY}
Trạng thái xác minh: {VERIFICATION_STATUS}
Từ khóa trọng tâm: {KEYWORDS}

Các nguồn dữ liệu tham khảo thực tế:
{VERIFIED_SOURCES}

Nội dung chi tiết trích xuất trực tiếp từ các bài báo gốc:
{EXTRACTED_CONTENT}

Yêu cầu thực hiện:
1. Tuân thủ 100% cấu trúc: Tiêu đề -> Mở đầu Cold Open -> Thân bài phân tích đa chiều -> Góc nhìn giao dịch (Trading Angle) -> Nguồn tham khảo -> Disclaimer tinh tế -> Dòng Hashtags ở cuối.
2. TUYỆT ĐỐI KHÔNG gắn nguồn lắt nhắt vào giữa các câu hoặc đoạn văn. Toàn bộ nguồn đối chiếu chỉ để ngắn gọn ở cuối bài viết.
3. Sử dụng các số liệu, mốc thời gian và diễn biến cụ thể từ nội dung trích xuất phía trên để phân tích sâu sắc ({TARGET_LENGTH}).
4. Tuyệt đối không bịa đặt thêm số liệu hay phát biểu không có trong các nguồn trên.
5. CẤM mở bài bằng văn mẫu sáo rỗng ("Trong bối cảnh...", "Gần đây..."). Hãy mở đầu trực tiếp bằng hệ quả hoặc con số chấn động nhất (Cold Open).
6. TUYỆT ĐỐI KHÔNG sử dụng ký hiệu symbol có dấu $ (như $BTC, $ETH, $SOL). Ở dòng cuối cùng dưới Disclaimer, CHỈ gắn 3-5 hashtag bằng dấu thăng # (#CryptoNews #BinanceSquare #MarketUpdate #Bitcoin...).`,

  en: `Generate an in-depth crypto analysis article based on these cross-verified facts:

Main Story: {STORY_TITLE}
Summary Context: {STORY_SUMMARY}
Verification Status: {VERIFICATION_STATUS}
Focus Keywords: {KEYWORDS}

Verified Reference Sources:
{VERIFIED_SOURCES}

Directly Extracted Full Content From Source Articles:
{EXTRACTED_CONTENT}

Execution Requirements:
1. Follow the exact structural template: Headline -> Cold Open -> Chronological Facts & Narrative -> Trading Angle / So What? -> Concise Sources -> Subtle Disclaimer -> Final Hashtags.
2. DO NOT insert source citations into body paragraphs. Keep all source references in the concise Sources section at the end.
3. Ground analysis in concrete numbers, events, and quotes from the extracted source text ({TARGET_LENGTH}).
4. Zero hallucinated metrics or unauthorized quotes.
5. NO generic AI clichés ('In the fast-paced crypto world...'). Hook readers with real-world impact immediately.
6. STRICTLY ZERO $TOKEN symbols or cashtags with $ anywhere in the post. On the final line below the Disclaimer, ONLY attach 3-5 trending hashtags with # (#CryptoNews #BinanceSquare #MarketUpdate #Bitcoin...).`,
};

export function getDefaultNewsPromptConfig(lang: string = "en"): NewsPromptConfig {
  const code = resolveLang(lang);
  return {
    systemPrompt: DEFAULT_NEWS_SYSTEM_PROMPTS[code] || DEFAULT_NEWS_SYSTEM_PROMPTS.en,
    userPromptTemplate: DEFAULT_NEWS_USER_PROMPTS[code] || DEFAULT_NEWS_USER_PROMPTS.en,
  };
}

export function getInitialNewsPromptConfig(): NewsPromptConfig {
  try {
    const saved = localStorage.getItem("qa-square-news-prompt-config");
    if (saved) {
      const parsed = JSON.parse(saved);
      if (parsed.systemPrompt && parsed.userPromptTemplate) {
        return parsed;
      }
    }
  } catch {}
  return getDefaultNewsPromptConfig(getInitialLanguage());
}

export function normalizeTokenSymbol(raw: string): string {
  let clean = (raw || "").trim().toUpperCase();
  if (clean.startsWith("$")) {
    clean = clean.slice(1);
  }
  if (clean.endsWith("USDT") && clean.length > 4) {
    clean = clean.slice(0, -4);
  }
  return clean;
}

export function getInitialRecentStoryIds(): string[] {
  try {
    localStorage.removeItem("qa-square-recent-stories");
  } catch {}
  return [];
}

export function formatPrice(val: number, symbol?: string): string {
  if (isLargePriceToken(val, symbol)) {
    return "$" + Math.round(val).toLocaleString("en-US");
  }
  if (val > 1) return "$" + val.toFixed(2);
  if (val > 0.01) return "$" + val.toFixed(4);
  return "$" + (val < 0.0001 ? val.toFixed(8) : val.toFixed(6));
}

export function cleanNum(val: number, symbol?: string): string {
  return formatPrice(val, symbol).replace("$", "");
}

export function resolveStopLossPercent(config?: Partial<ScheduleConfig>): number {
  if (!config) return 5.0;
  if (config.slType === "random") {
    const min = typeof config.slMinPercent === "number" && config.slMinPercent > 0 ? config.slMinPercent : 3.0;
    const max = typeof config.slMaxPercent === "number" && config.slMaxPercent >= min ? config.slMaxPercent : 7.0;
    const val = min + Math.random() * (max - min);
    return Math.round(val * 10) / 10;
  }
  return typeof config.slPercent === "number" && config.slPercent > 0 ? config.slPercent : 5.0;
}

export const TRADING_HOOKS_EN = [
  "Let’s cook, traders.",
  "Let’s get to work.",
  "Setup is ready. Let’s play it.",
  "This one looks interesting.",
  "Eyes on this one.",
  "Time to hunt.",
  "No fancy chart. Straight to the setup.",
  "😎 No chart today | let’s keep it simple.",
  "😂 Skipping the chart | saves us both some time.",
  "😂 Skipping the chart today — straight to the setup.",
  "Enough talking. Let’s trade.",
  "👊 Alright boys, let’s get to work.",
  "Here we go again.",
  "Found something interesting here.",
  "Clean setup. No overthinking.",
  "Straight to business.",
];

export function getRandomTradingHook(): string {
  return TRADING_HOOKS_EN[Math.floor(Math.random() * TRADING_HOOKS_EN.length)];
}

const SIGNAL_HASHTAGS = "#TradingSignals #BinanceSquare #TradeSignal";

function signalTitle(setup: TradeSetup): string {
  const direction = setup.direction === "LONG" ? "Long" : "Short";
  const kind = setup.strategy === "scalping" ? "scalp setup" : "setup";
  return `${direction} ${kind} ${setup.symbol}`;
}

function signalTpLines(setup: TradeSetup): string {
  const lines = [`TP1: ${setup.tp1Text}`];
  if (setup.tp2Text) lines.push(`TP2: ${setup.tp2Text}`);
  if (setup.tp3Text) lines.push(`TP3: ${setup.tp3Text}`);
  return lines.join("\n");
}

/** Fill a trading prompt template. Placeholders mirror render_signal_prompt in square_trade_setup.py. */
export function renderSignalPrompt(template: string, setup: TradeSetup, hook: string): string {
  const marketContext = setup.marketFacts.length
    ? setup.marketFacts.map((f) => `- ${f}`).join("\n")
    : "- (no market data available)";
  const values: Record<string, string> = {
    "{TITLE}": signalTitle(setup),
    "{HOOK}": hook,
    "{SYMBOL}": setup.symbol,
    "{DIRECTION}": setup.direction,
    "{ENTRY}": setup.entryText,
    "{STOP_LOSS}": setup.slText,
    "{SL_PERCENT}": String(setup.slPercent),
    "{TP_LINES}": signalTpLines(setup),
    "{TP1}": setup.tp1Text,
    "{TP2}": setup.tp2Text ?? "none",
    "{TP3}": setup.tp3Text ?? "none",
    "{MARKET_CONTEXT}": marketContext,
    "{TECHNICAL_INDICATORS}": marketContext,
  };
  return Object.entries(values).reduce((out, [key, value]) => out.split(key).join(value), template);
}

/** Insert the hook when the LLM put Entry directly under the title. */
export function ensureHookAfterTitle(content: string, hook: string): string {
  const lines = content.split("\n");
  const nonEmpty = lines.map((l, i) => (l.trim() ? i : -1)).filter((i) => i >= 0);
  if (nonEmpty.length >= 2 && lines[nonEmpty[1]].trim().toLowerCase().startsWith("entry")) {
    return [...lines.slice(0, nonEmpty[0] + 1), hook, "", ...lines.slice(nonEmpty[1])].join("\n");
  }
  return content;
}

/** Template post used when no LLM is available. Same layout the LLM is asked for. */
export function generatePostContent(setup: TradeSetup, hook: string = getRandomTradingHook()): string {
  const blocks = [
    `${signalTitle(setup)}\n${hook}`,
    `Entry: ${setup.entryText}`,
    `🛑 SL: ${setup.slText}\n${signalTpLines(setup)}`,
  ];
  if (setup.marketSummary) blocks.push(setup.marketSummary);
  blocks.push(`Trade ${setup.symbol} here\n${SIGNAL_HASHTAGS}`);
  return blocks.join("\n\n");
}

export const TOKEN_SAVING_MODELS: Record<string, { id: string; label: string }[]> = {
  gemini: [
    { id: "gemini-3.6-flash", label: "Gemini 3.6 Flash (Fastest, High Precision)" },
    { id: "gemini-2.5-flash", label: "Gemini 2.5 Flash (Token Efficient)" },
  ],
  deepseek: [
    { id: "deepseek-chat", label: "DeepSeek V3 (Chat, Cost-Effective & Strong Logic)" },
  ],
  openai: [
    { id: "gpt-4o-mini", label: "GPT-4o Mini (Token Efficient & Fast)" },
  ],
  anthropic: [
    { id: "claude-3-5-haiku-latest", label: "Claude 3.5 Haiku (Lightweight & Economical)" },
  ],
};

const INITIAL_HISTORY: SquarePostHistoryItem[] = [];

export function getInitialStudioMode(): StudioMode {
  try {
    const saved = localStorage.getItem("qa-square-studio-mode");
    if (saved === "news" || saved === "trading" || saved === "token") return saved;
  } catch {}
  return "trading";
}

export function cleanNewsSymbols(raw: string): string {
  if (!raw) return "";
  return raw
    .replace(/(?<!\w)\$([A-Za-z][A-Za-z0-9]{1,9}|1INCH)\b/g, "$1")
    .replace(/(?<=\n)([A-Z0-9]{2,10}\s+)+(#[A-Za-z0-9_]+)/g, "$2");
}

export function getInitialNewsDraft(): string {
  try {
    const raw = localStorage.getItem("qa-square-news-draft") || "";
    return cleanNewsSymbols(raw);
  } catch {}
  return "";
}

export function getInitialTradingDraft(): string {
  try {
    const raw = localStorage.getItem("qa-square-trading-draft") || "";
    return raw.replace(/(🛑\s*SL:\s*[\d,.]+)\s*\(-?\d+(\.\d+)?%\)/gi, "$1");
  } catch {}
  return "";
}

export function extractKeyStems(title: string): string[] {
  const stopWords = new Set([
    "the", "a", "an", "and", "or", "in", "on", "at", "to", "for", "with", "by", "of", "from", "as",
    "is", "are", "was", "were", "crypto", "market", "after", "says", "said", "over", "into", "amid",
    "post", "about", "what", "how", "this", "that", "than", "more", "first", "will", "been", "have",
    "has", "had", "with", "some", "most", "today", "live"
  ]);
  return title
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter((w) => w.length >= 3 && !stopWords.has(w));
}

export const DEFAULT_NEWS_CONFIG: NewsConfig = {
  selectedTopicCategory: "all",
  timeRangeHours: 24,
  language: "en",
  targetLength: "in_depth_2500",
  tone: "institutional",
  searchKeywords: "",
  prioritySources: [],
  excludedSources: [],
};

export function getInitialNewsConfig(): NewsConfig {
  try {
    const saved = localStorage.getItem("qa-square-news-config");
    if (saved) {
      const parsed = JSON.parse(saved);
      return { ...DEFAULT_NEWS_CONFIG, ...parsed };
    }
  } catch {}
  return DEFAULT_NEWS_CONFIG;
}

interface ToastData {
  id: number;
  title: string;
  message: string;
}

interface SquareStudioState {
  // Navigation & Tabs
  currentTab: "studio" | "schedule" | "prompt" | "history";
  setCurrentTab: (tab: "studio" | "schedule" | "prompt" | "history") => void;

  // Dual Studio Mode (Trading Signals vs In-Depth News)
  studioMode: StudioMode;
  setStudioMode: (mode: StudioMode) => void;

  // News Intelligence State (Decoupled from Trading & Automation)
  newsTopics: NewsStoryTopic[];
  selectedNewsTopicId: string | null;
  newsConfig: NewsConfig;
  newsDraft: string;
  recentStoryIds: string[];
  shownStoryIdsThisSession: string[];
  newsSelectionMode: NewsSelectionMode;
  newsTokenSymbol: string;
  newsEmptyReason: string | null;
  newsArticleFormat: string | null;
  newsDuplicateRisk: DuplicateRiskInfo | null;
  isFetchingNews: boolean;
  isGeneratingNews: boolean;
  isVerifyingNewsSources: boolean;
  setNewsSelectionMode: (mode: NewsSelectionMode) => void;
  setNewsTokenSymbol: (symbol: string) => void;
  setNewsConfig: (patch: Partial<NewsConfig>) => void;
  setSelectedNewsTopicId: (id: string) => void;
  setNewsDraft: (draft: string) => void;
  shuffleNewsTopic: () => void;
  fetchNewsTopics: (forceRefresh?: boolean) => Promise<void>;
  generateNewsArticleAI: () => Promise<boolean>;
  verifyCurrentNewsSources: () => Promise<void>;
  toggleExcludeSource: (sourceName: string) => void;
  togglePrioritySource: (sourceName: string) => void;
  resetSourceFilters: () => void;
  isNewsTopicUserCleared: boolean;
  clearNewsDraftAndTopic: () => void;
  newsTitle: string;
  setNewsTitle: (title: string) => void;
  newsCoverImage: string | null;
  setNewsCoverImage: (cover: string | null) => void;
  isPublishingNews: boolean;
  publishNewsArticleNow: () => Promise<boolean>;

  // LLM Provider & Model Selection
  selectedLlmProvider: string;
  selectedLlmModel: string;
  setSelectedLlmProvider: (provider: string) => void;
  setSelectedLlmModel: (model: string) => void;
  generateWithAI: () => Promise<boolean>;

  // Real Data Engine
  isRealDataLoaded: boolean;
  fetchLiveTokens: () => Promise<void>;
  fetchTokenAnalysis: (symbolKey: string) => Promise<void>;
  startRealtimePriceStream: () => () => void;

  // Scanner & Active Token
  tokens: TokenSignal[];
  selectedSymbol: string;
  directionFilter: "all" | "long" | "short";
  searchQuery: string;
  setSearchQuery: (query: string) => void;
  setDirectionFilter: (dir: "all" | "long" | "short") => void;
  setSelectedSymbol: (key: string) => void;
  addCustomToken: (customToken: TokenSignal) => void;
  updateTokenPrice: (key: string, newPrice: number) => void;

  // Strategy, Persona & Language
  postLanguage: string;
  setPostLanguage: (lang: string) => void;
  activeStrategy: TradingStrategyType;
  setActiveStrategy: (strategy: TradingStrategyType) => void;
  activePersona: AIPersonaType;
  setActivePersona: (persona: AIPersonaType) => void;
  postContent: string;
  setPostContent: (content: string) => void;
  regeneratePostContent: () => void;
  /** Levels behind the current postContent; reused when publishing. */
  lastTradeSetup: TradeSetup | null;

  // Attached Images (Ephemeral RAM-only session state for Short Post)
  attachedImages: AttachedImageItem[];
  addAttachedImage: (dataUrl: string) => boolean;
  removeAttachedImage: (id: string) => void;
  clearAttachedImages: () => void;

  // Publishing & Mode
  publishMode: PublishMode;
  setPublishMode: (mode: PublishMode) => void;
  isPublishing: boolean;
  isGenerating: boolean;
  isRefreshing: boolean;
  publishPostNow: () => Promise<boolean>;

  // Auto-Pilot Autonomous Telemetry
  autopilotTelemetry: AutopilotTelemetry | null;
  fetchAutopilotTelemetry: () => Promise<void>;
  triggerAutoPilotRunNow: () => Promise<any>;

  // Quota & Cooldown
  quota: SquareQuotaInfo;
  fetchQuotaFromServer: () => Promise<void>;

  // Schedule & Safety Config
  scheduleConfig: ScheduleConfig;
  fetchConfigFromServer: () => Promise<void>;
  updateScheduleConfig: (patch: Partial<ScheduleConfig>) => void;
  saveScheduleConfigToServer: (newConfig?: Partial<ScheduleConfig>) => Promise<boolean>;

  // Prompt Config (Trading Signals & Long-Form News)
  promptConfig: PromptConfig;
  updatePromptConfig: (patch: Partial<PromptConfig>) => void;
  resetPromptConfig: () => void;
  savePromptConfigToServer: () => Promise<boolean>;

  newsPromptConfig: NewsPromptConfig;
  updateNewsPromptConfig: (patch: Partial<NewsPromptConfig>) => void;
  resetNewsPromptConfig: (lang?: string) => void;

  // History & Filters
  history: SquarePostHistoryItem[];
  historyFilter: HistoryFilterType;
  setHistoryFilter: (f: HistoryFilterType) => void;
  syncHistoryWithServer: () => Promise<void>;
  clearHistory: () => Promise<void>;

  // Token Analysis (Grok-Assisted Single Token Deep Dive)
  tokenAnalysisSymbol: string;
  tokenAnalysisLang: "vi" | "en";
  generatedGrokPrompt: string;
  marketSnapshot: TokenMarketSnapshot | null;
  isGeneratingTokenPrompt: boolean;
  grokResultDraft: string;
  setTokenAnalysisSymbol: (symbol: string) => void;
  setTokenAnalysisLang: (lang: "vi" | "en") => void;
  setGrokResultDraft: (draft: string) => void;
  setGeneratedGrokPrompt: (prompt: string) => void;
  generateTokenPrompt: (symbol?: string) => Promise<boolean>;

  // Liquidation Heatmap
  heatmapData: LiquidationHeatmapData | null;
  isLoadingHeatmap: boolean;
  heatmapError: string | null;
  heatmapTimeframe: string;
  heatmapThreshold: number;
  heatmapPalette: LiquidationPalette;
  heatmapShowCandles: boolean;
  setHeatmapTimeframe: (tf: string) => void;
  setHeatmapThreshold: (val: number) => void;
  setHeatmapPalette: (p: LiquidationPalette) => void;
  setHeatmapShowCandles: (show: boolean) => void;
  fetchLiquidationHeatmap: (forceRefresh?: boolean) => Promise<void>;

  // Toasts
  toast: ToastData | null;
  showToast: (title: string, message: string) => void;
  hideToast: () => void;
}

let activeHeatmapRequestId = 0;

export const useSquareStudioStore = create<SquareStudioState>((set, get) => {
  const initialLang = getInitialLanguage();

  return {
    currentTab: "studio",
    setCurrentTab: (tab) => set({ currentTab: tab }),

    // Dual Studio Mode (Trading Signals vs In-Depth News)
    studioMode: getInitialStudioMode(),
    setStudioMode: (mode) => {
      set({ studioMode: mode });
      try {
        localStorage.setItem("qa-square-studio-mode", mode);
      } catch {}
      if (mode === "news") {
        get().fetchNewsTopics();
      }
    },

    // News Intelligence State (Strictly Decoupled from Automation & Auto-Publish)
    newsTopics: [],
    selectedNewsTopicId: "",
    newsConfig: getInitialNewsConfig(),
    newsDraft: getInitialNewsDraft(),
    recentStoryIds: getInitialRecentStoryIds(),
    shownStoryIdsThisSession: [],
    newsSelectionMode: "hot",
    newsTokenSymbol: "",
    newsEmptyReason: null,
    newsArticleFormat: null,
    newsDuplicateRisk: null,
    isFetchingNews: false,
    isGeneratingNews: false,
    isVerifyingNewsSources: false,
    isNewsTopicUserCleared: false,

    setNewsSelectionMode: (mode) => {
      set({ newsSelectionMode: mode, newsEmptyReason: null, isNewsTopicUserCleared: false });
      get().fetchNewsTopics();
    },

    setNewsTokenSymbol: (symbol) => {
      set({ newsTokenSymbol: symbol });
    },

    setNewsConfig: (patch) => {
      set((state) => {
        const next = { ...state.newsConfig, ...patch };
        try {
          localStorage.setItem("qa-square-news-config", JSON.stringify(next));
        } catch {}
        return { newsConfig: next };
      });
      if (patch.selectedTopicCategory !== undefined || patch.timeRangeHours !== undefined) {
        get().fetchNewsTopics();
      }
    },

    newsTitle: "",
    newsCoverImage: null,
    isPublishingNews: false,

    setNewsTitle: (title) => {
      set({ newsTitle: title });
    },

    setNewsCoverImage: (cover) => {
      set({ newsCoverImage: cover });
    },

    setSelectedNewsTopicId: (id) => {
      const topic = get().newsTopics.find((t) => t.id === id);
      set((state) => ({
        selectedNewsTopicId: id,
        newsTitle: state.newsTitle || (topic ? topic.title : ""),
        isNewsTopicUserCleared: !id,
        shownStoryIdsThisSession: id && !state.shownStoryIdsThisSession.includes(id)
          ? [...state.shownStoryIdsThisSession, id]
          : state.shownStoryIdsThisSession,
      }));
    },

    setNewsDraft: (draft) => {
      const cleaned = cleanNewsSymbols(draft);
      set({ newsDraft: cleaned });
      try {
        localStorage.setItem("qa-square-news-draft", cleaned);
      } catch {}
    },

    clearNewsDraftAndTopic: () => {
      const { selectedNewsTopicId, shownStoryIdsThisSession } = get();
      const nextShown =
        selectedNewsTopicId && !shownStoryIdsThisSession.includes(selectedNewsTopicId)
          ? [...shownStoryIdsThisSession, selectedNewsTopicId]
          : shownStoryIdsThisSession;

      set({
        newsDraft: "",
        newsTitle: "",
        newsCoverImage: null,
        selectedNewsTopicId: "",
        isNewsTopicUserCleared: true,
        newsArticleFormat: null,
        newsDuplicateRisk: null,
        shownStoryIdsThisSession: nextShown,
      });
      try {
        localStorage.removeItem("qa-square-news-draft");
      } catch {}
    },

    shuffleNewsTopic: () => {
      const { newsTopics, selectedNewsTopicId, shownStoryIdsThisSession, newsConfig } = get();
      if (newsTopics.length === 0) return;

      const currentShown = selectedNewsTopicId && !shownStoryIdsThisSession.includes(selectedNewsTopicId)
        ? [...shownStoryIdsThisSession, selectedNewsTopicId]
        : shownStoryIdsThisSession;

      const available = newsTopics.filter(
        (t) => !t.already_written && !currentShown.includes(t.id) && t.id !== selectedNewsTopicId
      );

      if (available.length === 0) {
        get().showToast(
          i18n.t("squareStudio.toasts.noMoreNewsTitle", "Hết tin mới"),
          i18n.t("squareStudio.toasts.noMoreNewsMsg", { hours: newsConfig.timeRangeHours || 24 })
        );
        return;
      }

      const sorted = [...available].sort((a, b) => (b.hot_score ?? 0) - (a.hot_score ?? 0));
      const top10 = sorted.slice(0, 10);

      const weights = top10.map((t) => Math.max(0.01, t.hot_score ?? 0.1));
      const totalWeight = weights.reduce((acc, w) => acc + w, 0);
      let rand = Math.random() * totalWeight;
      let chosen = top10[0];

      for (let i = 0; i < top10.length; i++) {
        rand -= weights[i];
        if (rand <= 0) {
          chosen = top10[i];
          break;
        }
      }

      set({
        selectedNewsTopicId: chosen.id,
        newsTitle: chosen.title,
        isNewsTopicUserCleared: false,
        shownStoryIdsThisSession: [...currentShown, chosen.id],
      });

      get().showToast(
        i18n.t("squareStudio.toasts.topicChangedTitle"),
        i18n.t("squareStudio.toasts.topicChangedMsg", { title: chosen.title })
      );
    },

    toggleExcludeSource: (sourceName: string) => {
      const { newsConfig } = get();
      const isExcluded = newsConfig.excludedSources.includes(sourceName);
      const nextExcluded = isExcluded
        ? newsConfig.excludedSources.filter((s) => s !== sourceName)
        : [...newsConfig.excludedSources, sourceName];
      const nextPriority = newsConfig.prioritySources.filter((s) => s !== sourceName);
      set({
        newsConfig: {
          ...newsConfig,
          excludedSources: nextExcluded,
          prioritySources: nextPriority,
        },
      });
    },

    togglePrioritySource: (sourceName: string) => {
      const { newsConfig } = get();
      const isPriority = newsConfig.prioritySources.includes(sourceName);
      const nextPriority = isPriority
        ? newsConfig.prioritySources.filter((s) => s !== sourceName)
        : [...newsConfig.prioritySources, sourceName];
      const nextExcluded = newsConfig.excludedSources.filter((s) => s !== sourceName);
      set({
        newsConfig: {
          ...newsConfig,
          prioritySources: nextPriority,
          excludedSources: nextExcluded,
        },
      });
    },

    resetSourceFilters: () => {
      const { newsConfig } = get();
      set({
        newsConfig: {
          ...newsConfig,
          prioritySources: [],
          excludedSources: [],
        },
      });
    },

    fetchNewsTopics: async (forceRefresh = false) => {
      set({ isFetchingNews: true, newsEmptyReason: null });
      const { newsConfig, newsSelectionMode, newsTokenSymbol } = get();
      try {
        const params = new URLSearchParams();
        params.append("mode", newsSelectionMode);

        if (newsSelectionMode === "token") {
          const sym = normalizeTokenSymbol(newsTokenSymbol);
          params.append("symbol", sym || "ETH");
        } else if (newsSelectionMode === "category") {
          if (newsConfig.selectedTopicCategory && newsConfig.selectedTopicCategory !== "all") {
            params.append("topic", newsConfig.selectedTopicCategory);
          }
        }

        if (newsConfig.timeRangeHours > 0) {
          params.append("time_range_hours", String(newsConfig.timeRangeHours));
        }
        if (forceRefresh) {
          params.append("force_refresh", "true");
        }

        const res = await fetch(`/api/square/news/topics?${params.toString()}`);
        if (res.ok) {
          const data = await res.json();
          const topics = Array.isArray(data.topics) ? data.topics : [];
          const { selectedNewsTopicId, isNewsTopicUserCleared, shownStoryIdsThisSession } = get();
          const exists = selectedNewsTopicId ? topics.some((t: NewsStoryTopic) => t.id === selectedNewsTopicId) : false;

          let selectedId = "";
          if (exists) {
            selectedId = selectedNewsTopicId!;
          } else if (isNewsTopicUserCleared) {
            // User intentionally cleared the topic - respect user's clear action!
            selectedId = "";
          } else {
            // First load or selection became invalid: pick first unwritten and unshown topic if possible
            const availableUnwritten = topics.filter(
              (t: NewsStoryTopic) => !t.already_written && !shownStoryIdsThisSession.includes(t.id)
            );
            const firstUnwritten = topics.find((t: NewsStoryTopic) => !t.already_written);
            selectedId = availableUnwritten[0]?.id || firstUnwritten?.id || topics[0]?.id || "";
          }

          set((state) => ({
            newsTopics: topics,
            selectedNewsTopicId: selectedId,
            newsEmptyReason: data.empty_reason || (topics.length === 0 ? "no_recent_news_for_symbol" : null),
            shownStoryIdsThisSession: selectedId && !state.shownStoryIdsThisSession.includes(selectedId)
              ? [...state.shownStoryIdsThisSession, selectedId]
              : state.shownStoryIdsThisSession,
            isFetchingNews: false,
          }));
          return;
        }
      } catch (err) {
        console.warn("fetchNewsTopics error:", err);
      }
      set({ newsTopics: [], selectedNewsTopicId: "", isFetchingNews: false });
    },

    generateNewsArticleAI: async () => {
      const {
        newsConfig,
        selectedLlmProvider,
        selectedLlmModel,
        newsPromptConfig,
        newsSelectionMode,
        newsTokenSymbol,
      } = get();

      // Show the spinner immediately; topic fetching below can take seconds.
      set({ isGeneratingNews: true });

      let { newsTopics, selectedNewsTopicId, shownStoryIdsThisSession } = get();
      let story = newsTopics.find((s) => s.id === selectedNewsTopicId);

      if (!story) {
        if (newsTopics.length === 0) {
          try {
            await get().fetchNewsTopics(true);
          } catch (err) {
            set({ isGeneratingNews: false });
            throw err;
          }
        }
        const refreshedTopics = get().newsTopics;
        const available = refreshedTopics.filter(
          (t) => !t.already_written && !shownStoryIdsThisSession.includes(t.id)
        );
        story = available[0] || refreshedTopics[0];
        if (story) {
          set({
            selectedNewsTopicId: story.id,
            isNewsTopicUserCleared: false,
            shownStoryIdsThisSession: [...shownStoryIdsThisSession, story.id],
          });
        }
      } else {
        set({ isNewsTopicUserCleared: false });
      }

      if (!story) {
        set({ isGeneratingNews: false });
        get().showToast(
          i18n.t("squareStudio.toasts.noNewsDataTitle"),
          i18n.t("squareStudio.toasts.noNewsDataMsg")
        );
        return false;
      }

      let apiKey = "";
      if (typeof window !== "undefined") {
        apiKey = localStorage.getItem(`qa-llm-key-${selectedLlmProvider}`) || "";
      }

      const normSym = newsSelectionMode === "token" ? normalizeTokenSymbol(newsTokenSymbol) : undefined;
      const articleIds = story.article_ids || (story.id ? [story.id] : []);

      try {
        const resp = await fetch("/api/square/news/generate", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            story_id: story.id,
            article_ids: articleIds,
            mode: newsSelectionMode,
            symbol: normSym,
            story_title: story.title,
            story_summary: story.summary,
            sources: story.sources,
            verification_status: story.verification_status,
            provider: selectedLlmProvider,
            model: selectedLlmModel,
            api_key: apiKey.trim(),
            language: newsConfig.language,
            target_length: newsConfig.targetLength,
            tone: newsConfig.tone,
            category: story.topic,
            persona: "crypto_native",
            keywords: newsConfig.searchKeywords ? [newsConfig.searchKeywords] : [],
            custom_system_prompt: newsPromptConfig.systemPrompt,
            custom_user_prompt: newsPromptConfig.userPromptTemplate,
          }),
        });

        if (resp.ok) {
          const data = await resp.json();
          if (data.content) {
            const cleaned = cleanNewsSymbols(data.content);
            set((state) => ({
              newsDraft: cleaned,
              newsTitle: state.newsTitle || (story ? story.title : ""),
              newsArticleFormat: data.article_format || null,
              newsDuplicateRisk: data.duplicate_risk || null,
              isGeneratingNews: false,
            }));
            try {
              localStorage.setItem("qa-square-news-draft", cleaned);
            } catch {}
            get().showToast(
              i18n.t("squareStudio.toasts.analysisGenSuccessTitle"),
              i18n.t("squareStudio.toasts.analysisGenSuccessMsg", {
                model: data.model || selectedLlmModel,
                wordCount: data.word_count || 0,
              })
            );
            return true;
          }
        }

        const errData = await resp.json().catch(() => ({}));
        throw new Error(formatApiErrorMessage(errData, i18n.t("squareStudio.toasts.analysisGenFailedDefault")));
      } catch (err: any) {
        console.error("News AI generation failed:", err);
        set({ isGeneratingNews: false });
        get().showToast(
          i18n.t("squareStudio.toasts.analysisGenErrorTitle"),
          err?.message || i18n.t("squareStudio.toasts.aiServerConnError")
        );
        return false;
      }
    },


    verifyCurrentNewsSources: async () => {
      const { newsTopics, selectedNewsTopicId } = get();
      const story = newsTopics.find((s) => s.id === selectedNewsTopicId);
      if (!story || !story.sources || story.sources.length === 0) {
        get().showToast(
          i18n.t("squareStudio.toasts.checkFactsTitle"),
          i18n.t("squareStudio.toasts.checkFactsNoSources")
        );
        return;
      }

      set({ isVerifyingNewsSources: true });
      try {
        const resp = await fetch("/api/square/news/verify-sources", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ sources: story.sources }),
        });

        if (resp.ok) {
          const data = await resp.json();
          const liveCount = (data.sources || []).filter((s: any) => s.is_live).length;
          get().showToast(
            i18n.t("squareStudio.toasts.sourcesVerifiedTitle"),
            i18n.t("squareStudio.toasts.sourcesVerifiedMsg", {
              liveCount,
              totalCount: story.sources.length,
            })
          );
        } else {
          get().showToast(
            i18n.t("squareStudio.toasts.checkFactsTitle"),
            i18n.t("squareStudio.toasts.sourcesVerifiedAll")
          );
        }
      } catch {
        get().showToast(
          i18n.t("squareStudio.toasts.checkFactsTitle"),
          i18n.t("squareStudio.toasts.sourcesVerifiedLinks")
        );
      } finally {
        set({ isVerifyingNewsSources: false });
      }
    },

    postLanguage: initialLang,
    setPostLanguage: (lang: string) => {
      set({ postLanguage: lang });
    },

    isRealDataLoaded: false,
    tokens: [],
    selectedSymbol: "",
    directionFilter: "all",
    searchQuery: "",

    fetchLiveTokens: async () => {
      set({ isRefreshing: true });
      try {
        let liveTokens: TokenSignal[] = [];
        // 1. Try backend endpoint
        try {
          const res = await fetch("/api/square/tokens");
          if (res.ok) {
            const data = await res.json();
            if (Array.isArray(data) && data.length > 0) {
              liveTokens = data;
            }
          }
        } catch {
          // Fall through to direct Binance API
        }

        // 2. Direct Binance Futures fallback
        if (liveTokens.length === 0) {
          const directRes = await fetch("https://fapi.binance.com/fapi/v1/ticker/24hr");
          if (directRes.ok) {
            const data = await directRes.json();
            const valid = data
              .filter((t: any) => isCryptoPerpetual(t.symbol))
              .sort((a: any, b: any) => parseFloat(b.quoteVolume) - parseFloat(a.quoteVolume));

            const seen = new Set<string>();
            liveTokens = [];
            for (const t of valid) {
              const base = t.symbol.replace("USDT", "").replace("USDC", "");
              if (seen.has(base)) continue;
              seen.add(base);
              const rawPrice = parseFloat(t.lastPrice);
              const changePct = parseFloat(t.priceChangePercent);
              const dir = changePct >= 0 ? "LONG" : "SHORT";
              liveTokens.push({
                key: t.symbol,
                symbol: `$${base}`,
                direction: dir,
                rawPrice,
                change: `${changePct >= 0 ? "+" : ""}${changePct.toFixed(2)}%`,
                score: Math.min(98, Math.max(80, Math.floor(82 + Math.abs(changePct)))),
              });
            }
          }
        }

        if (liveTokens.length > 0) {
          const currentKey = get().selectedSymbol;
          const found = liveTokens.find((t) => t.key === currentKey) || liveTokens[0];
          set({
            tokens: liveTokens,
            selectedSymbol: found.key,
            isRealDataLoaded: true,
            isRefreshing: false,
          });
          // Immediately fetch real technical indicators and liquidation heatmap for the selected coin
          get().fetchTokenAnalysis(found.key);
          get().fetchLiquidationHeatmap();
        } else {
          set({ isRefreshing: false });
        }
      } catch (err) {
        console.error("fetchLiveTokens error:", err);
        set({ isRefreshing: false });
      }
    },

    fetchTokenAnalysis: async (symbolKey: string) => {
      try {
        const cleanSym = symbolKey.toUpperCase().replace("$", "");
        let analysisData: { rsi: number; macd_hist: number; thesis?: string } | null = null;

        // Try backend
        try {
          const res = await fetch(`/api/square/analysis/${cleanSym}`);
          if (res.ok) {
            analysisData = await res.json();
          }
        } catch {}

        // Fallback directly to Binance 15m klines (Futures first, then Spot)
        if (!analysisData) {
          let raw: any = null;
          try {
            const klineRes = await fetch(
              `https://fapi.binance.com/fapi/v1/klines?symbol=${cleanSym}&interval=15m&limit=50`
            );
            if (klineRes.ok) {
              raw = await klineRes.json();
            } else {
              const spotKlineRes = await fetch(
                `https://api.binance.com/api/v3/klines?symbol=${cleanSym}&interval=15m&limit=50`
              );
              if (spotKlineRes.ok) {
                raw = await spotKlineRes.json();
              }
            }
          } catch {}
          if (raw && Array.isArray(raw) && raw.length >= 15) {
            const closes: number[] = raw.map((k: any) => parseFloat(k[4]));
            let gains = 0;
            let losses = 0;
            for (let i = 1; i <= 14; i++) {
              const diff = closes[i] - closes[i - 1];
              if (diff > 0) gains += diff;
              else losses -= diff;
            }
            let avgG = gains / 14;
            let avgL = losses / 14;
            for (let i = 15; i < closes.length; i++) {
              const diff = closes[i] - closes[i - 1];
              avgG = (avgG * 13 + Math.max(diff, 0)) / 14;
              avgL = (avgL * 13 + Math.max(-diff, 0)) / 14;
            }
            const rs = avgG / (avgL === 0 ? 1e-6 : avgL);
            const rsi = Math.round((100 - 100 / (1 + rs)) * 10) / 10;
            const curPrice = closes[closes.length - 1];
            const isLong = rsi <= 45 || curPrice > closes[closes.length - 10];
            const ticker = `$${cleanSym.replace("USDT", "")}`;
            const thesis = isLong
              ? `${ticker} RSI holding dynamic baseline at ${rsi} while MACD momentum expands — volatility compression hints at imminent expansion!`
              : `${ticker} rejected near local supply with RSI at ${rsi} and MACD histogram turning negative — downside continuation favored!`;

            analysisData = { rsi, macd_hist: 0.01, thesis };
          }
        }

        if (analysisData?.thesis) {
          const { rsi, thesis } = analysisData;
          set((state) => ({
            tokens: state.tokens.map((t) => (t.key === symbolKey ? { ...t, rsi, thesis } : t)),
          }));
        }
      } catch (err) {
        console.error("fetchTokenAnalysis error:", err);
      }
    },

    startRealtimePriceStream: () => {
      // Periodic live Binance ticker fetch safely every 15s to preserve IP weight
      let backoffUntil = 0;

      const fetchTickers = () => {
        if (typeof document !== "undefined" && document.hidden) {
          return; // Pause completely when user switches to Binance or other tabs to protect IP
        }
        if (Date.now() < backoffUntil) {
          return; // Backing off from rate limit
        }

        fetch("https://fapi.binance.com/fapi/v1/ticker/24hr")
          .then((r) => {
            if (r.status === 429 || r.status === 418) {
              backoffUntil = Date.now() + 60000;
              return null;
            }
            return r.json();
          })
          .then((data) => {
            if (!Array.isArray(data)) return;
            const map = new Map<string, any>(data.map((d: any) => [d.symbol, d]));
            set((state) => {
              const nextTokens = state.tokens.map((t) => {
                const d = map.get(t.key);
                if (d) {
                  const p = parseFloat(d.lastPrice);
                  const chg = parseFloat(d.priceChangePercent);
                  return {
                    ...t,
                    rawPrice: p,
                    change: `${chg >= 0 ? "+" : ""}${chg.toFixed(2)}%`,
                  };
                }
                return t;
              });
              return { tokens: nextTokens };
            });
          })
          .catch(() => {});
      };

      const intervalId = setInterval(fetchTickers, 15000);
      return () => clearInterval(intervalId);
    },

    setSearchQuery: (query) => set({ searchQuery: query }),
    setDirectionFilter: (dir) => set({ directionFilter: dir }),

    // Liquidation Heatmap State & Actions
    heatmapData: null,
    isLoadingHeatmap: false,
    heatmapError: null,
    heatmapTimeframe: "1w",
    heatmapThreshold: 0.5,
    heatmapPalette: "classic",
    heatmapShowCandles: true,

    setHeatmapTimeframe: (tf: string) => {
      set({ heatmapTimeframe: tf });
      get().fetchLiquidationHeatmap(false);
    },

    setHeatmapThreshold: (val: number) => {
      set({ heatmapThreshold: Math.max(0.0, Math.min(1.0, val)) });
    },

    setHeatmapPalette: (p: LiquidationPalette) => {
      set({ heatmapPalette: p });
    },

    setHeatmapShowCandles: (show: boolean) => {
      set({ heatmapShowCandles: show });
    },

    fetchLiquidationHeatmap: async (forceRefresh = false) => {
      const requestId = ++activeHeatmapRequestId;
      const { selectedSymbol, tokens, heatmapTimeframe } = get();
      const targetSymbol = selectedSymbol || (tokens[0]?.key ?? "BTCUSDT");
      let cleanSym = targetSymbol.toUpperCase().replace("$", "");
      if (!cleanSym) return;
      if (!cleanSym.endsWith("USDT") && !cleanSym.endsWith("BUSD") && !cleanSym.endsWith("USDC")) {
        cleanSym = `${cleanSym}USDT`;
      }
      const tf = heatmapTimeframe || "1w";

      const isStale = () => {
        if (requestId !== activeHeatmapRequestId) return true;
        const current = get();
        const currentTarget = current.selectedSymbol || (current.tokens[0]?.key ?? "BTCUSDT");
        let currentClean = currentTarget.toUpperCase().replace("$", "");
        if (currentClean && !currentClean.endsWith("USDT") && !currentClean.endsWith("BUSD") && !currentClean.endsWith("USDC")) {
          currentClean = `${currentClean}USDT`;
        }
        return currentClean !== cleanSym || (current.heatmapTimeframe || "1w") !== tf;
      };

      set({ isLoadingHeatmap: true, heatmapError: null });

      let data: LiquidationHeatmapData | null = null;
      let backendErrorDetail = "";

      // 1. Try backend liquidation heatmap endpoint first
      try {
        const queryParams = new URLSearchParams({
          symbol: cleanSym,
          timeframe: tf,
          force_refresh: forceRefresh ? "true" : "false",
        });
        const res = await fetch(`/api/square/liquidation-heatmap?${queryParams.toString()}`);
        if (res.ok) {
          data = await res.json();
        } else {
          try {
            const errJson = await res.json();
            backendErrorDetail = errJson?.detail || errJson?.message || `HTTP ${res.status}`;
          } catch {
            backendErrorDetail = `HTTP ${res.status}`;
          }
        }
      } catch (err: any) {
        backendErrorDetail = err?.message || "Backend offline / unreachable";
      }

      if (isStale()) return;

      // Backend served an expired cache (Binance blocked server-side): try fresh data first, keep it as last resort
      let staleData: LiquidationHeatmapData | null = null;
      if (data?.stale && (data.age_seconds ?? 0) > 3600) {
        staleData = data;
        data = null;
      }

      // 2. Direct Binance Futures Fallback (if backend is blocked by 418/429 or offline)
      if (!data) {
        const getTimeframeParams = (timeframe: string) => {
          const norm = timeframe.toLowerCase().trim();
          if (norm === "24h") {
            return { k_interval: "15m", oi_period: "15m", total_limit: 192 };
          } else if (norm === "3d") {
            return { k_interval: "1h", oi_period: "1h", total_limit: 144 };
          } else if (norm === "1m" || norm === "30d") {
            return { k_interval: "4h", oi_period: "4h", total_limit: 270 };
          } else {
            return { k_interval: "1h", oi_period: "1h", total_limit: 280 };
          }
        };

        const { k_interval, oi_period, total_limit } = getTimeframeParams(tf);

        try {
          const [klinesRes, oiRes, premiumRes] = await Promise.allSettled([
            fetch(
              `https://fapi.binance.com/fapi/v1/klines?symbol=${cleanSym}&interval=${k_interval}&limit=${total_limit}`
            ),
            fetch(
              `https://fapi.binance.com/futures/data/openInterestHist?symbol=${cleanSym}&period=${oi_period}&limit=${total_limit}`
            ),
            fetch(
              `https://fapi.binance.com/fapi/v1/premiumIndex?symbol=${cleanSym}`
            ),
          ]);

          if (isStale()) return;

          if (klinesRes.status !== "fulfilled" || !klinesRes.value.ok) {
            throw new Error(
              backendErrorDetail
                ? `Backend: ${backendErrorDetail} • Direct Binance: Failed to fetch klines`
                : "Failed to fetch klines from Binance"
            );
          }

          const rawKlines = await klinesRes.value.json();
          let rawOi: any[] = [];
          if (oiRes.status === "fulfilled" && oiRes.value.ok) {
            try {
              const oiJson = await oiRes.value.json();
              if (Array.isArray(oiJson)) rawOi = oiJson;
            } catch {}
          }

          let fundingRate = 0.0;
          if (premiumRes.status === "fulfilled" && premiumRes.value.ok) {
            try {
              const premJson = await premiumRes.value.json();
              if (premJson?.lastFundingRate) {
                fundingRate = parseFloat(premJson.lastFundingRate) || 0.0;
              }
            } catch {}
          }

          if (isStale()) return;

          // Compute heatmap matrix on backend without outbound Binance calls
          const computeRes = await fetch("/api/square/liquidation-heatmap/compute", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              symbol: cleanSym,
              timeframe: tf,
              klines: rawKlines,
              oi_data: rawOi,
              funding_rate: fundingRate,
            }),
          });

          if (isStale()) return;

          if (!computeRes.ok) {
            let computeErr = `HTTP ${computeRes.status}`;
            try {
              const cJson = await computeRes.json();
              if (cJson?.detail) computeErr = cJson.detail;
            } catch {}
            throw new Error(`Heatmap calculation failed: ${computeErr}`);
          }

          data = await computeRes.json();
        } catch (directErr: any) {
          if (isStale()) return;
          console.error("fetchLiquidationHeatmap fallback error:", directErr);
          if (staleData) {
            set({ heatmapData: staleData, isLoadingHeatmap: false, heatmapError: null });
            return;
          }
          const finalMsg = backendErrorDetail
            ? `${backendErrorDetail} (Frontend fallback: ${directErr?.message || directErr})`
            : directErr?.message || "Unable to load liquidation heatmap";
          set({
            isLoadingHeatmap: false,
            heatmapError: finalMsg,
          });
          return;
        }
      }

      if (isStale()) return;

      if (data) {
        set({ heatmapData: data, isLoadingHeatmap: false, heatmapError: null });
      }
    },

    addCustomToken: (customToken: TokenSignal) => {
      set((state) => {
        const existing = state.tokens.find((t) => t.key === customToken.key);
        if (existing) {
          return { selectedSymbol: existing.key };
        }
        return {
          tokens: [customToken, ...state.tokens],
          selectedSymbol: customToken.key,
        };
      });
      get().fetchTokenAnalysis(customToken.key);
      get().fetchLiquidationHeatmap(false);
    },

    setSelectedSymbol: (key) => {
      const { tokens, postContent } = get();
      const token = tokens.find((t) => t.key === key);
      set({ selectedSymbol: key });
      if (!token) {
        get().fetchLiquidationHeatmap(false);
        return;
      }
      if (postContent.trim().length > 0) {
        get().regeneratePostContent();
      }
      // Fetch live indicator analysis & liquidation heatmap
      get().fetchTokenAnalysis(key);
      get().fetchLiquidationHeatmap(false);
    },

    updateTokenPrice: (key, newPrice) => {
      set((state) => {
        const nextTokens = state.tokens.map((t) =>
          t.key === key ? { ...t, rawPrice: newPrice } : t
        );
        return { tokens: nextTokens };
      });
    },

    activeStrategy: "tp_target",
    setActiveStrategy: (strategy) => {
      set({ activeStrategy: strategy });
      if (get().postContent.trim().length > 0) {
        get().regeneratePostContent();
      }
    },

    activePersona: "zyphor_clean",
    setActivePersona: (persona) => {
      set({ activePersona: persona });
    },

    // LLM Provider & Model Selection
    selectedLlmProvider: "deepseek",
    selectedLlmModel: "deepseek-chat",
    setSelectedLlmProvider: (prov) => set({ selectedLlmProvider: prov }),
    setSelectedLlmModel: (m) => set({ selectedLlmModel: m }),

    postContent: getInitialTradingDraft(),
    setPostContent: (content) => {
      set({ postContent: content });
      try {
        if (content.trim().length > 0) {
          localStorage.setItem("qa-square-trading-draft", content);
        } else {
          localStorage.removeItem("qa-square-trading-draft");
        }
      } catch {}
    },

    attachedImages: [],
    addAttachedImage: (dataUrl: string) => {
      const { attachedImages, showToast } = get();
      if (attachedImages.length >= 4) {
        showToast(
          i18n.t("squareStudio.toasts.imageLimitTitle", "Giới hạn hình ảnh"),
          i18n.t("squareStudio.toasts.imageLimitMsg", "Binance Square chỉ cho phép đính kèm tối đa 4 hình ảnh cho bài viết ngắn.")
        );
        return false;
      }
      const newId = `img-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      set({ attachedImages: [...attachedImages, { id: newId, dataUrl }] });
      return true;
    },
    removeAttachedImage: (id: string) => {
      set((state) => ({
        attachedImages: state.attachedImages.filter((img) => img.id !== id),
      }));
    },
    clearAttachedImages: () => {
      set({ attachedImages: [] });
    },

    generateWithAI: async () => {
      const {
        tokens,
        selectedSymbol,
        activeStrategy,
        selectedLlmProvider,
        selectedLlmModel,
        promptConfig,
        scheduleConfig,
      } = get();

      const token = tokens.find((t) => t.key === selectedSymbol);
      if (!token) {
        get().showToast(
          i18n.t("squareStudio.toasts.noTokenSelectedTitle"),
          i18n.t("squareStudio.toasts.noTokenSelectedMsg")
        );
        return false;
      }

      let apiKey = "";
      if (typeof window !== "undefined") {
        apiKey = localStorage.getItem(`qa-llm-key-${selectedLlmProvider}`) || "";
      }

      set({ isGenerating: true });

      const setup = await fetchTradeSetup(token, activeStrategy, resolveStopLossPercent(scheduleConfig));
      const hook = getRandomTradingHook();
      const userPrompt = renderSignalPrompt(promptConfig.userPromptTemplate, setup, hook);

      try {
        const resp = await fetch("/api/square/generate-ai", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            provider: selectedLlmProvider,
            model: selectedLlmModel,
            api_key: apiKey.trim(),
            prompt: userPrompt,
            system_prompt: promptConfig.systemPrompt,
          }),
        });

        if (resp.ok) {
          const data = await resp.json();
          if (data.content) {
            const finalContent = ensureHookAfterTitle(String(data.content).trim(), hook);
            set({ postContent: finalContent, lastTradeSetup: setup, isGenerating: false });
            get().showToast(
              i18n.t("squareStudio.toasts.postGenSuccessTitle"),
              i18n.t("squareStudio.toasts.postGenSuccessMsg", { model: selectedLlmModel })
            );
            return true;
          }
        }

        const errData = await resp.json().catch(() => ({}));
        throw new Error(formatApiErrorMessage(errData, i18n.t("squareStudio.toasts.postGenFailedDefault")));
      } catch (err: any) {
        console.warn("AI generation failed, fallback:", err);
        set({ postContent: generatePostContent(setup, hook), lastTradeSetup: setup, isGenerating: false });
        get().showToast(
          i18n.t("squareStudio.toasts.aiPostFallbackTitle"),
          i18n.t("squareStudio.toasts.aiPostFallbackMsg", { error: err.message })
        );
        return false;
      }
    },

    lastTradeSetup: null,

    regeneratePostContent: () => {
      const { tokens, selectedSymbol, activeStrategy, scheduleConfig } = get();
      const token = tokens.find((t) => t.key === selectedSymbol) || tokens[0];
      if (!token) return;
      set({ isGenerating: true });
      fetchTradeSetup(token, activeStrategy, resolveStopLossPercent(scheduleConfig)).then((setup) => {
        set({ postContent: generatePostContent(setup), lastTradeSetup: setup, isGenerating: false });
      });
    },

    publishMode: "manual",
    setPublishMode: (mode) => {
      const cooldownMins = Math.max(5, get().scheduleConfig.cooldownMinutes || 5);
      const fullSeconds = cooldownMins * 60;

      set((state) => ({
        publishMode: mode,
        scheduleConfig: { ...state.scheduleConfig, mode },
        quota: {
          ...state.quota,
          mode,
          cooldownRemainingSeconds: fullSeconds,
          cooldownRemainingMinutes: cooldownMins,
          cooldownTotalSeconds: fullSeconds,
        },
      }));
      // Persist to backend config cleanly with full validated model
      get().saveScheduleConfigToServer({ mode }).then(() => {
        get().fetchQuotaFromServer();
        get().fetchAutopilotTelemetry();
      }).catch((err) => {
        console.error("Failed to sync publishMode with backend:", err);
      });
    },

    autopilotTelemetry: null,
    fetchAutopilotTelemetry: async () => {
      try {
        const resp = await fetch("/api/square/autopilot/status");
        if (resp.ok) {
          const data = await resp.json();
          const patch: any = { autopilotTelemetry: data };
          if (data.quota) {
            const q = data.quota;
            patch.quota = {
              publishedToday: q.published_today ?? q.publishedToday ?? 0,
              dailyLimit: q.daily_limit ?? q.dailyLimit ?? 30,
              cooldownRemainingMinutes: q.cooldown_remaining_minutes ?? q.cooldownRemainingMinutes ?? 0,
              cooldownRemainingSeconds: q.cooldown_remaining_seconds ?? q.cooldownRemainingSeconds ?? 0,
              cooldownTotalSeconds: q.cooldown_total_seconds ?? q.cooldownTotalSeconds ?? 300,
              mode: q.mode || "manual",
            };
          }
          set(patch);
        }
      } catch (err) {
        console.error("fetchAutopilotTelemetry error:", err);
      }
    },

    triggerAutoPilotRunNow: async () => {
      try {
        const resp = await fetch("/api/square/autopilot/run-now", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ force: true }),
        });
        if (resp.ok) {
          const res = await resp.json();
          get().fetchAutopilotTelemetry();
          get().syncHistoryWithServer();
          get().fetchQuotaFromServer();
          return res;
        }
      } catch (err) {
        console.error("triggerAutoPilotRunNow error:", err);
      }
      return null;
    },

    isPublishing: false,
    isGenerating: false,
    isRefreshing: false,

    publishPostNow: async () => {
      const { tokens, selectedSymbol, postContent, quota, history, scheduleConfig, attachedImages } = get();
      const apiKey = (scheduleConfig.squareApiKey || "").trim();

      if (!apiKey) {
        get().showToast(
          i18n.t("squareStudio.toasts.keyMissingBinanceSquareTitle"),
          i18n.t("squareStudio.toasts.keyMissingBinanceSquareMsg")
        );
        return false;
      }

      set({ isPublishing: true });
      const token = tokens.find((t) => t.key === selectedSymbol) || tokens[0];
      const symbol = token?.symbol ?? (selectedSymbol ? `$${selectedSymbol.replace("USDT", "")}` : "$BTC");
      const direction = token?.direction ?? "LONG";
      const { lastTradeSetup, activeStrategy } = get();
      const setup =
        lastTradeSetup && lastTradeSetup.symbol === symbol
          ? lastTradeSetup
          : token
            ? computeLocalTradeSetup(token, activeStrategy, resolveStopLossPercent(scheduleConfig))
            : null;
      const p = setup?.price ?? 0;
      const tp1 = setup?.tp1 ?? 0;
      const tp2 = setup?.tp2 ?? undefined;
      const tp3 = setup?.tp3 ?? undefined;
      const sl = setup?.sl ?? 0;

      try {
        const payload = {
          symbol,
          direction,
          content: postContent,
          entry: p,
          tp1,
          tp2,
          tp3,
          sl,
          images: (attachedImages || []).map((img) => img.dataUrl),
        };

        const resp = await fetch("/api/square/publish", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });

        if (!resp.ok) {
          let errDetail = i18n.t("squareStudio.toasts.publishFailedDefaultMsg");
          try {
            const errJson = await resp.json();
            errDetail = errJson.detail || errDetail;
          } catch {}
          set({ isPublishing: false });
          get().showToast(
            i18n.t("squareStudio.toasts.publishFailedTitle"),
            errDetail
          );
          return false;
        }

        const resData = await resp.json();
        const randId = resData?.post_id || `SQ-${Math.floor(Math.random() * 90000) + 8943000}`;
        const squareUrl =
          resData?.square_url ||
          `https://www.binance.com/square/post/${randId.replace("SQ-", "")}`;

        const newItem: SquarePostHistoryItem = {
          id: randId,
          symbol,
          direction,
          publishedAt: new Date().toISOString(),
          entry: p,
          tp1,
          tp2,
          tp3,
          sl,
          views: 1,
          likes: 0,
          status: "tp1_hit",
          squareUrl,
          postContent,
        };

        try {
          localStorage.removeItem("qa-square-trading-draft");
        } catch {}

        set({
          isPublishing: false,
          postContent: "",
          attachedImages: [],
          history: [newItem, ...history],
          quota: {
            ...quota,
            publishedToday: Math.min(quota.dailyLimit, quota.publishedToday + 1),
            cooldownRemainingMinutes: 120,
          },
        });
        get().showToast(
          i18n.t("squareStudio.toasts.publishSuccessTitle"),
          i18n.t("squareStudio.toasts.publishSuccessDefaultMsg")
        );
        return true;
      } catch (err: any) {
        console.error("publishPostNow error:", err);
        set({ isPublishing: false });
        get().showToast(
          i18n.t("squareStudio.toasts.publishErrorTitle"),
          err?.message || i18n.t("squareStudio.toasts.serverConnError")
        );
        return false;
      }
    },

    publishNewsArticleNow: async () => {
      const { newsTitle, newsDraft, newsCoverImage, newsArticleFormat, scheduleConfig, history, quota } = get();
      const apiKey = (scheduleConfig.squareApiKey || "").trim();

      if (!apiKey) {
        get().showToast(
          i18n.t("squareStudio.toasts.keyMissingBinanceSquareTitle"),
          i18n.t("squareStudio.toasts.keyMissingBinanceSquareMsg")
        );
        return false;
      }

      const trimmedTitle = newsTitle.trim();
      if (!trimmedTitle) {
        get().showToast(
          i18n.t("squareStudio.toasts.titleRequiredTitle", "Thiếu tiêu đề"),
          i18n.t("squareStudio.toasts.titleRequiredMsg", "Vui lòng nhập tiêu đề cho bài viết trước khi đăng.")
        );
        return false;
      }

      const trimmedContent = newsDraft.trim();
      if (!trimmedContent) {
        get().showToast(
          i18n.t("squareStudio.news.copyEmptyTitle", "Chưa có nội dung"),
          i18n.t("squareStudio.news.copyEmptyMsg", "Vui lòng tạo hoặc viết bài trước khi đăng.")
        );
        return false;
      }

      set({ isPublishingNews: true });

      try {
        const payload = {
          title: trimmedTitle,
          content: trimmedContent,
          cover_image: newsCoverImage || null,
          article_format: newsArticleFormat || null,
        };

        const resp = await fetch("/api/square/news/publish", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });

        if (!resp.ok) {
          let errDetail = i18n.t("squareStudio.toasts.publishFailedDefaultMsg");
          try {
            const errJson = await resp.json();
            errDetail = errJson.detail || errDetail;
          } catch {}
          set({ isPublishingNews: false });
          get().showToast(
            i18n.t("squareStudio.toasts.publishFailedTitle"),
            errDetail
          );
          return false;
        }

        const resData = await resp.json();
        // The backend only answers 200 when Binance accepted the article; never invent an id or URL.
        const newItem: SquarePostHistoryItem = {
          id: resData?.post_id || `SQ-pending-${Date.now()}`,
          symbol: "$NEWS",
          direction: "LONG",
          publishedAt: new Date().toISOString(),
          entry: 0,
          tp1: 0,
          sl: 0,
          views: 1,
          likes: 0,
          status: "published",
          squareUrl: resData?.square_url || "https://www.binance.com/square",
          postContent: trimmedContent,
        };

        try {
          localStorage.removeItem("qa-square-news-draft");
        } catch {}

        set({
          isPublishingNews: false,
          newsDraft: "",
          newsTitle: "",
          newsCoverImage: null,
          history: [newItem, ...history],
          quota: {
            ...quota,
            publishedToday: Math.min(quota.dailyLimit, quota.publishedToday + 1),
            cooldownRemainingMinutes: 120,
          },
        });

        get().showToast(
          i18n.t("squareStudio.toasts.publishArticleSuccessTitle", "Xuất bản bài viết thành công"),
          i18n.t("squareStudio.toasts.publishArticleSuccessMsg", "Bài viết dài đã được đăng lên Binance Square!")
        );
        return true;
      } catch (err: any) {
        console.error("publishNewsArticleNow error:", err);
        set({ isPublishingNews: false });
        get().showToast(
          i18n.t("squareStudio.toasts.publishErrorTitle"),
          err?.message || i18n.t("squareStudio.toasts.serverConnError")
        );
        return false;
      }
    },

    quota: {
      publishedToday: 0,
      dailyLimit: 5,
      cooldownRemainingMinutes: 0,
      cooldownRemainingSeconds: 0,
      cooldownTotalSeconds: 300,
      mode: "manual",
    },

    fetchQuotaFromServer: async () => {
      try {
        const res = await fetch("/api/square/quota");
        if (res.ok) {
          const q = await res.json();
          set((state) => ({
            quota: {
              publishedToday:
                q.published_today ?? q.publishedToday ?? state.quota.publishedToday,
              dailyLimit: q.daily_limit ?? q.dailyLimit ?? state.quota.dailyLimit,
              cooldownRemainingMinutes:
                q.cooldown_remaining_minutes ??
                q.cooldownRemainingMinutes ??
                state.quota.cooldownRemainingMinutes,
              cooldownRemainingSeconds:
                q.cooldown_remaining_seconds ??
                q.cooldownRemainingSeconds ??
                (q.cooldown_remaining_minutes ? q.cooldown_remaining_minutes * 60 : 0),
              cooldownTotalSeconds:
                q.cooldown_total_seconds ??
                q.cooldownTotalSeconds ??
                state.quota.cooldownTotalSeconds ??
                300,
              mode: q.mode || state.quota.mode,
            },
          }));
        }
      } catch {}
    },

    scheduleConfig: {
      dailyLimit: 5,
      cooldownMinutes: 5,
      sessions: {
        asia: true,
        europe: true,
        us: true,
      },
      minScore: 80,
      noDuplicateHours: 4,
      autoDisclaimer: true,
      filterJunkCoins: true,
      squareApiKey: "",
      creatorId: "",
      slType: "fixed",
      slPercent: 5.0,
      slMinPercent: 3.0,
      slMaxPercent: 7.0,
    },

    fetchConfigFromServer: async () => {
      try {
        const res = await fetch("/api/square/config");
        if (res.ok) {
          const cfg = await res.json();
          set((state) => {
            const nextState: Partial<SquareStudioState> = {
              publishMode: (cfg.mode === "auto" ? "auto" : "manual") as PublishMode,
              scheduleConfig: {
                ...state.scheduleConfig,
                mode: (cfg.mode === "auto" ? "auto" : "manual") as PublishMode,
                dailyLimit: cfg.daily_limit ?? cfg.dailyLimit ?? state.scheduleConfig.dailyLimit,
                cooldownMinutes: cfg.cooldown_minutes ?? cfg.cooldownMinutes ?? state.scheduleConfig.cooldownMinutes,
                minScore: cfg.min_score ?? cfg.minScore ?? state.scheduleConfig.minScore,
                noDuplicateHours: cfg.no_duplicate_hours ?? cfg.noDuplicateHours ?? state.scheduleConfig.noDuplicateHours,
                autoDisclaimer: cfg.auto_disclaimer ?? cfg.autoDisclaimer ?? state.scheduleConfig.autoDisclaimer,
                filterJunkCoins: cfg.filter_junk_coins ?? cfg.filterJunkCoins ?? state.scheduleConfig.filterJunkCoins,
                creatorId: typeof cfg.creator_id === "string" ? cfg.creator_id : (typeof cfg.creatorId === "string" ? cfg.creatorId : state.scheduleConfig.creatorId),
                squareApiKey: typeof cfg.square_api_key === "string" ? cfg.square_api_key : (typeof cfg.squareApiKey === "string" ? cfg.squareApiKey : state.scheduleConfig.squareApiKey),
                sessions: cfg.sessions || state.scheduleConfig.sessions,
                slType: (cfg.sl_type || cfg.slType || state.scheduleConfig.slType || "fixed") as "fixed" | "random",
                slPercent: cfg.sl_percent ?? cfg.slPercent ?? state.scheduleConfig.slPercent ?? 5.0,
                slMinPercent: cfg.sl_min_percent ?? cfg.slMinPercent ?? state.scheduleConfig.slMinPercent ?? 3.0,
                slMaxPercent: cfg.sl_max_percent ?? cfg.slMaxPercent ?? state.scheduleConfig.slMaxPercent ?? 7.0,
              },
            };
            if (isCurrentPromptConfig(cfg.prompt_config)) {
              try {
                if (!readSavedPromptConfig()) {
                  nextState.promptConfig = cfg.prompt_config;
                  localStorage.setItem("qa-square-trading-prompt-config", JSON.stringify(cfg.prompt_config));
                }
              } catch {}
            }
            return nextState;
          });
        }
      } catch (err) {
        console.error("fetchConfigFromServer error:", err);
      }
    },

    updateScheduleConfig: (patch) => {
      set((state) => ({
        scheduleConfig: { ...state.scheduleConfig, ...patch },
      }));
    },

    saveScheduleConfigToServer: async (newConfig?: Partial<ScheduleConfig>) => {
      const merged = { ...get().scheduleConfig, ...(newConfig || {}) };
      const resp = await fetch("/api/square/config", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...merged,
          prompt_config: get().promptConfig,
        }),
      });
      if (!resp.ok) {
        const errData = await resp.json().catch(() => ({}));
        throw new Error(formatApiErrorMessage(errData, i18n.t("squareStudio.toasts.scheduleSaveError")));
      }
      set({ scheduleConfig: merged });
      return true;
    },

    promptConfig: getInitialPromptConfig(),

    updatePromptConfig: (patch) => {
      set((state) => {
        const next = { ...state.promptConfig, ...patch, version: TRADING_PROMPT_VERSION };
        try {
          localStorage.setItem("qa-square-trading-prompt-config", JSON.stringify(next));
        } catch {}
        return { promptConfig: next };
      });
    },

    resetPromptConfig: () => {
      const def = getDefaultPromptConfig();
      try {
        localStorage.removeItem("qa-square-trading-prompt-config");
      } catch {}
      set({ promptConfig: def });
    },

    savePromptConfigToServer: async () => {
      try {
        const current = get().promptConfig;
        const currentSchedule = get().scheduleConfig;
        const resp = await fetch("/api/square/config", {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            ...currentSchedule,
            prompt_config: current,
          }),
        });
        return resp.ok;
      } catch (err) {
        console.error("Failed to sync prompt config with server:", err);
        return false;
      }
    },

    newsPromptConfig: getInitialNewsPromptConfig(),

    updateNewsPromptConfig: (patch) => {
      set((state) => {
        const next = { ...state.newsPromptConfig, ...patch };
        try {
          localStorage.setItem("qa-square-news-prompt-config", JSON.stringify(next));
        } catch {}
        return { newsPromptConfig: next };
      });
    },

    resetNewsPromptConfig: (lang?: string) => {
      const targetLang = lang || get().newsConfig.language;
      const def = getDefaultNewsPromptConfig(targetLang);
      try {
        localStorage.setItem("qa-square-news-prompt-config", JSON.stringify(def));
      } catch {}
      set({ newsPromptConfig: def });
    },

    history: INITIAL_HISTORY,
    historyFilter: "all",
    setHistoryFilter: (filter) => set({ historyFilter: filter }),

    syncHistoryWithServer: async () => {
      try {
        const res = await fetch("/api/square/history");
        if (res.ok) {
          const data = await res.json();
          if (Array.isArray(data)) {
            const mapped: SquarePostHistoryItem[] = data.map((d: any) => ({
              id: d.id,
              symbol: d.symbol,
              direction: d.direction,
              publishedAt: d.publishedAt || d.published_at || new Date().toISOString(),
              entry: d.entry,
              tp1: d.tp1,
              tp2: d.tp2,
              tp3: d.tp3,
              sl: d.sl,
              views: d.views ?? 0,
              likes: d.likes ?? 0,
              status: d.status || "tp1_hit",
              squareUrl: d.squareUrl || d.square_url || "https://www.binance.com/square",
              postContent: d.postContent || d.post_content,
            }));
            set({ history: mapped });
          }
        }
      } catch {}
    },

    clearHistory: async () => {
      try {
        const res = await fetch("/api/square/history", {
          method: "DELETE",
        });
        if (res.ok) {
          set({ history: [] });
        }
      } catch (err) {
        console.error("Failed to clear square history:", err);
      }
    },

    // Token Analysis State (Grok-Assisted Single Token Deep Dive)
    tokenAnalysisSymbol: "SOL",
    tokenAnalysisLang: "vi",
    generatedGrokPrompt: "",
    marketSnapshot: null,
    isGeneratingTokenPrompt: false,
    grokResultDraft: "",

    setTokenAnalysisSymbol: (sym) => {
      const clean = sym.trim().toUpperCase().replace("$", "").replace("USDT", "");
      set({ tokenAnalysisSymbol: clean });
    },

    setTokenAnalysisLang: (lang) => {
      set({ tokenAnalysisLang: lang });
    },

    setGrokResultDraft: (draft) => {
      set({ grokResultDraft: draft });
      try {
        localStorage.setItem("qa-square-token-grok-draft", draft);
      } catch {}
    },

    setGeneratedGrokPrompt: (prompt) => {
      set({ generatedGrokPrompt: prompt });
    },

    generateTokenPrompt: async (targetSymbol) => {
      const sym = (targetSymbol || get().tokenAnalysisSymbol || "SOL").trim().toUpperCase().replace("$", "").replace("USDT", "");
      const lang = get().tokenAnalysisLang || "vi";
      set({ isGeneratingTokenPrompt: true });
      try {
        const resp = await fetch(`/api/square/token-prompt/${sym}?lang=${lang}`);
        if (!resp.ok) {
          const errJson = await resp.json().catch(() => ({}));
          const errMsg = errJson.detail || i18n.t("squareStudio.tokenAnalysis.toasts.generateFailedMsg", "Không thể tạo prompt từ dữ liệu Binance.");
          set({ isGeneratingTokenPrompt: false });
          get().showToast(
            i18n.t("squareStudio.tokenAnalysis.toasts.generateFailedTitle", "Lỗi tạo Prompt"),
            errMsg
          );
          return false;
        }

        const data: TokenPromptResponse = await resp.json();
        set({
          tokenAnalysisSymbol: data.symbol || sym,
          generatedGrokPrompt: data.prompt,
          marketSnapshot: data.snapshot,
          isGeneratingTokenPrompt: false,
        });

        get().showToast(
          i18n.t("squareStudio.tokenAnalysis.toasts.generateSuccessTitle", "Tạo Prompt Thành Công"),
          i18n.t("squareStudio.tokenAnalysis.toasts.generateSuccessMsg", {
            symbol: data.symbol,
            defaultValue: `Đã tích hợp dữ liệu thị trường thực của ${data.symbol} vào Prompt!`,
          })
        );
        return true;
      } catch (err: any) {
        console.error("generateTokenPrompt error:", err);
        set({ isGeneratingTokenPrompt: false });
        get().showToast(
          i18n.t("squareStudio.tokenAnalysis.toasts.generateFailedTitle", "Lỗi kết nối"),
          err?.message || "Không thể kết nối đến máy chủ."
        );
        return false;
      }
    },

    toast: null,
    showToast: (title, message) => {
      const id = Date.now();
      set({ toast: { id, title, message } });
      setTimeout(() => {
        const current = get().toast;
        if (current && current.id === id) {
          set({ toast: null });
        }
      }, 4000);
    },
    hideToast: () => set({ toast: null }),
  };
});
