import { useEffect, useMemo, useState, type FormEvent } from "react";
import { useSearchParams } from "react-router";
import { useTranslation } from "react-i18next";
import {
  Loader2,
  Save,
  CheckCircle2,
  Eye,
  EyeOff,
  Bot,
  ShieldCheck,
  Check,
  Zap,
  Coins,
  Trash2,
  User,
  SlidersHorizontal,
  Sliders,
  Palette,
  HelpCircle,
  Key,
  Pencil,
  X,
  ShieldAlert,
  RotateCcw,
} from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { api } from "@/lib/api";
import { useBinanceFuturesStore } from "@/lib/binanceFuturesStore";
import { testFuturesConnection } from "@/lib/futuresApi";
import { useDarkMode } from "@/hooks/useDarkMode";
import { safeGet, safeSet } from "@/lib/storage";
import { botLogger, sendTerminalLog } from "@/lib/botLogger";
import { QuantStrategySettings } from "./QuantStrategySettings";
import { fetchRawKeys, saveKeys, deleteKeyFromJson, LLM_CANONICAL_KEYS, type KeyInfo } from "@/lib/keyManager";
import { saveUserExchangeKeys } from "../services/userExchangeKeysApi";
import { useStrategyConfigStore } from "@/lib/strategyConfigStore";

type SettingsTab = "binance" | "llm" | "risk" | "strategy" | "profile" | "preferences";

interface ModelPreset {
  id: string;
  label: string;
  badgeKey?: string;
}

interface ProviderPreset {
  id: string;
  label: string;
  defaultModel: string;
  models: ModelPreset[];
  iconColor: string;
  bgActive: string;
}

const POPULAR_PROVIDERS: ProviderPreset[] = [
  {
    id: "anthropic",
    label: "Anthropic Claude",
    defaultModel: "claude-3-7-sonnet-latest",
    models: [
      { id: "claude-3-7-sonnet-latest", label: "Claude 3.7 Sonnet", badgeKey: "claude37" },
      { id: "claude-3-5-sonnet-latest", label: "Claude 3.5 Sonnet", badgeKey: "claude35" },
      { id: "claude-3-5-haiku-latest", label: "Claude 3.5 Haiku", badgeKey: "claude35haiku" },
      { id: "claude-3-opus-latest", label: "Claude 3 Opus", badgeKey: "claude3opus" },
    ],
    iconColor: "text-amber-500",
    bgActive: "border-amber-500/50 bg-amber-500/10",
  },
  {
    id: "deepseek",
    label: "DeepSeek AI",
    defaultModel: "deepseek-chat",
    models: [
      { id: "deepseek-chat", label: "DeepSeek V3 (Chat)", badgeKey: "deepseekChat" },
      { id: "deepseek-reasoner", label: "DeepSeek R1 (Reasoner)", badgeKey: "deepseekReasoner" },
    ],
    iconColor: "text-blue-500",
    bgActive: "border-blue-500/50 bg-blue-500/10",
  },
  {
    id: "openai",
    label: "OpenAI GPT",
    defaultModel: "gpt-4o",
    models: [
      { id: "gpt-4o", label: "GPT-4o", badgeKey: "gpt4o" },
      { id: "gpt-4o-mini", label: "GPT-4o Mini", badgeKey: "gpt4oMini" },
      { id: "o3-mini", label: "o3-mini", badgeKey: "o3Mini" },
      { id: "o1", label: "o1", badgeKey: "o1" },
    ],
    iconColor: "text-emerald-500",
    bgActive: "border-emerald-500/50 bg-emerald-500/10",
  },
  {
    id: "gemini",
    label: "Google Gemini",
    defaultModel: "gemini-3.6-flash",
    models: [
      { id: "gemini-3.6-flash", label: "Gemini 3.6 Flash", badgeKey: "gemini36Flash" },
      { id: "gemini-2.5-flash", label: "Gemini 2.5 Flash", badgeKey: "gemini25Flash" },
      { id: "gemini-2.0-flash", label: "Gemini 2.0 Flash", badgeKey: "gemini2Flash" },
      { id: "gemini-2.0-pro-exp-02-05", label: "Gemini 2.0 Pro", badgeKey: "gemini2Pro" },
    ],
    iconColor: "text-purple-500",
    bgActive: "border-purple-500/50 bg-purple-500/10",
  },
];

export function Settings() {
  const { t } = useTranslation();
  const [searchParams, setSearchParams] = useSearchParams();
  const tabParam = searchParams.get("tab") as SettingsTab | null;

  const [activeTab, setActiveTab] = useState<SettingsTab>(() => {
    if (tabParam && ["binance", "llm", "risk", "strategy", "profile", "preferences"].includes(tabParam)) {
      return tabParam;
    }
    return "binance";
  });

  useEffect(() => {
    if (tabParam && ["binance", "llm", "risk", "strategy", "profile", "preferences"].includes(tabParam)) {
      setActiveTab(tabParam);
    }
  }, [tabParam]);

  const handleTabChange = (tabId: SettingsTab) => {
    setActiveTab(tabId);
    setSearchParams({ tab: tabId });
  };
  const { dark, toggle } = useDarkMode();

  // EDIT LOCK STATES (READ-ONLY BY DEFAULT)
  const [isEditingBinance, setIsEditingBinance] = useState(false);
  const [isEditingLLM, setIsEditingLLM] = useState(false);
  const [isEditingRisk, setIsEditingRisk] = useState(false);
  const [isEditingProfile, setIsEditingProfile] = useState(false);

  // LLM Store states
  const [savingBotLLM, setSavingBotLLM] = useState(false);

  // Provider Keys map stored in local storage
  const [providerKeys, setProviderKeys] = useState<Record<string, string>>(() => ({
    gemini: safeGet("qa-llm-key-gemini") || "",
    openai: safeGet("qa-llm-key-openai") || "",
    anthropic: safeGet("qa-llm-key-anthropic") || "",
    deepseek: safeGet("qa-llm-key-deepseek") || "",
  }));
  const [serverKeys, setServerKeys] = useState<Record<string, KeyInfo>>({});

  // Selected Provider for Editing Key (Phase 1)
  const [editingProviderId, setEditingProviderId] = useState("anthropic");
  const [currentKeyInput, setCurrentKeyInput] = useState("");

  // Selected Provider & Model for Trading Bot (Phase 2)
  const [botProvider, setBotProvider] = useState(() => safeGet("qa-bot-llm-provider") || "anthropic");
  const [botModel, setBotModel] = useState(() => safeGet("qa-bot-llm-model") || "claude-3-7-sonnet-latest");
  const [botTemperature, setBotTemperature] = useState(0.2);
  const [botTimeout, setBotTimeout] = useState(60);
  const [botReasoningEffort, setBotReasoningEffort] = useState("medium");
  const [botStrategyMode, setBotStrategyMode] = useState<"scalping" | "trend_swing">(
    () => (safeGet("qa-bot-strategy-mode") as any) || "scalping"
  );

  // Profile preferences
  const [traderName, setTraderName] = useState(() => safeGet("qa-trader-name") || "Alpha Trader");
  const [soundEnabled, setSoundEnabled] = useState(() => safeGet("qa-sound") !== "disabled");

  // Binance Futures Store states with independent environments
  const {
    activeMode,
    testnet,
    mainnet,
    marginPerTradeUsd,
    maxOpenPositions,
    defaultLeverage,
    minSetupScore,
    cooldownSeconds,
    maxConsecutiveLosses,
    setActiveMode,
    setCredentials,
    clearCredentials,
    setAutoTradingConfig,
    syncAccountData,
  } = useBinanceFuturesStore();

  const currentModeConfig = activeMode === "testnet" ? testnet : mainnet;

  const [inputKey, setInputKey] = useState(currentModeConfig.apiKey);
  const [inputSecret, setInputSecret] = useState(currentModeConfig.apiSecret);
  const [showSecret, setShowSecret] = useState(false);
  const [testingBinance, setTestingBinance] = useState(false);
  const [testResult, setTestResult] = useState<{
    success: boolean;
    balance: number;
    available: number;
    msg?: string;
  } | null>(null);

  // Load server-side keys (Priority 1: api_keys.json, Priority 2: .env)
  useEffect(() => {
    let isMounted = true;
    async function loadServerKeys() {
      try {
        const data = await fetchRawKeys();
        if (!isMounted) return;
        setServerKeys(data);

        const geminiVal = data.GEMINI_API_KEY?.value || safeGet("qa-llm-key-gemini") || "";
        const openaiVal = data.OPENAI_API_KEY?.value || safeGet("qa-llm-key-openai") || "";
        const anthropicVal = data.ANTHROPIC_API_KEY?.value || safeGet("qa-llm-key-anthropic") || "";
        const deepseekVal = data.DEEPSEEK_API_KEY?.value || safeGet("qa-llm-key-deepseek") || "";

        setProviderKeys({
          gemini: geminiVal,
          openai: openaiVal,
          anthropic: anthropicVal,
          deepseek: deepseekVal,
        });

        const activeKey = editingProviderId === "gemini" ? geminiVal
          : editingProviderId === "openai" ? openaiVal
          : editingProviderId === "anthropic" ? anthropicVal
          : deepseekVal;
        if (activeKey) {
          setCurrentKeyInput(activeKey);
        }

        const isTestnet = activeMode === "testnet";
        const bKey = isTestnet
          ? data.BINANCE_TESTNET_API_KEY?.value || data.BINANCE_API_KEY?.value || ""
          : data.BINANCE_API_KEY?.value || "";
        const bSec = isTestnet
          ? data.BINANCE_TESTNET_API_SECRET?.value || data.BINANCE_API_SECRET?.value || ""
          : data.BINANCE_API_SECRET?.value || "";

        if (bKey && bSec && (!testnet.apiKey || !mainnet.apiKey)) {
          setCredentials(bKey, bSec, activeMode);
          setInputKey(bKey);
          setInputSecret(bSec);
        }
      } catch (e) {
        console.error("Failed to load server keys in Settings:", e);
      }
    }
    loadServerKeys();
    return () => { isMounted = false; };
  }, [activeMode]);

  // Risk parameters local state
  const [riskMargin, setRiskMargin] = useState(marginPerTradeUsd);
  const [riskLeverage, setRiskLeverage] = useState(defaultLeverage);
  const [riskMaxPos, setRiskMaxPos] = useState(maxOpenPositions);
  const [riskMinScore, setRiskMinScore] = useState(minSetupScore);
  const [riskCooldown, setRiskCooldown] = useState(cooldownSeconds || 60);
  const [riskConsecLoss, setRiskConsecLoss] = useState(maxConsecutiveLosses || 3);

  // Sync inputs and account balance when activeMode switches or on mount
  useEffect(() => {
    const cfg = activeMode === "testnet" ? testnet : mainnet;
    setInputKey(cfg.apiKey);
    setInputSecret(cfg.apiSecret);
    setTestResult(null);
    setIsEditingBinance(false);
    syncAccountData();
  }, [activeMode, testnet.apiKey, testnet.apiSecret, mainnet.apiKey, mainnet.apiSecret, syncAccountData]);

  // Load current LLM settings
  useEffect(() => {
    async function loadSettings() {
      try {
        const data = await api.getLLMSettings();
        if (data.provider) {
          setEditingProviderId(data.provider);
          if (!safeGet("qa-bot-llm-provider")) {
            setBotProvider(data.provider);
          }
        }
        if (data.model_name && !safeGet("qa-bot-llm-model")) {
          setBotModel(data.model_name);
        }
        if (data.temperature !== undefined) {
          setBotTemperature(data.temperature);
        }
        if (data.timeout_seconds !== undefined) {
          setBotTimeout(data.timeout_seconds);
        }
        if (data.reasoning_effort) {
          setBotReasoningEffort(data.reasoning_effort);
        }
      } catch (err: any) {
        console.warn("Failed to load backend LLM settings:", err.message);
      }
    }
    loadSettings();
  }, []);

  const activeEditingPreset = useMemo(() => {
    return POPULAR_PROVIDERS.find((p) => p.id === editingProviderId) || POPULAR_PROVIDERS[0];
  }, [editingProviderId]);

  const activeBotPreset = useMemo(() => {
    return POPULAR_PROVIDERS.find((p) => p.id === botProvider) || POPULAR_PROVIDERS[0];
  }, [botProvider]);

  const handleSelectEditingProvider = (preset: ProviderPreset) => {
    if (!isEditingLLM) return;
    setEditingProviderId(preset.id);
    const canonicalKey = LLM_CANONICAL_KEYS[preset.id] || `${preset.id.toUpperCase()}_API_KEY`;
    const val = serverKeys[canonicalKey]?.value || providerKeys[preset.id] || "";
    setCurrentKeyInput(val);
  };

  // 1. SAVE BINANCE FUTURES API
  const handleTestAndSaveBinance = async (e?: FormEvent) => {
    if (e) e.preventDefault();
    const cleanKey = inputKey.trim();
    const cleanSec = inputSecret.trim();

    if (!cleanKey || !cleanSec) {
      toast.error(t("settings.toast.enterCredentialsBoth", { mode: activeMode.toUpperCase() }));
      return;
    }

    try {
      setTestingBinance(true);
      const isTestnet = activeMode === "testnet";
      const res = await testFuturesConnection(cleanKey, cleanSec, isTestnet);

      if (res.success) {
        setCredentials(cleanKey, cleanSec, activeMode);
        await syncAccountData();
        setTestResult({
          success: true,
          balance: res.balance,
          available: res.availableBalance,
        });

        // Exchange keys are personal: store them encrypted against this account
        // instead of the operator-wide api_keys.json every user would share.
        await saveUserExchangeKeys(activeMode, cleanKey, cleanSec);

        setIsEditingBinance(false);

        const maskedKey = cleanKey.length > 8 ? `${cleanKey.slice(0, 4)}...${cleanKey.slice(-4)}` : "******";
        sendTerminalLog("SETTINGS", `Updated Binance API Key [${activeMode.toUpperCase()}]: ${maskedKey} (Encrypted per account)`);
        sendTerminalLog("SETTINGS", `Updated Binance Secret Key [${activeMode.toUpperCase()}]: (Encrypted & Secured)`);
        botLogger.info("CONFIG", `Updated Binance API Key & Secret Key [${activeMode.toUpperCase()}] successfully!`);

        toast.success(t("settings.toast.binanceSuccess", { mode: activeMode.toUpperCase() }));
      } else {
        toast.error(t("settings.toast.binanceFailed", { message: res.message || "Invalid credentials" }));
      }
    } catch (err: any) {
      toast.error(t("settings.toast.binanceError", { message: err?.message || String(err) }));
    } finally {
      setTestingBinance(false);
    }
  };

  const handleCancelBinance = () => {
    const cfg = activeMode === "testnet" ? testnet : mainnet;
    setInputKey(cfg.apiKey);
    setInputSecret(cfg.apiSecret);
    setIsEditingBinance(false);
  };

  const handleClearBinance = async () => {
    clearCredentials(activeMode);
    setInputKey("");
    setInputSecret("");
    setTestResult(null);
    setIsEditingBinance(false);

    const isTestnet = activeMode === "testnet";
    const keyName = isTestnet ? "BINANCE_TESTNET_API_KEY" : "BINANCE_API_KEY";
    const secName = isTestnet ? "BINANCE_TESTNET_API_SECRET" : "BINANCE_API_SECRET";
    const updated = await saveKeys({
      [keyName]: "",
      [secName]: "",
    });
    setServerKeys(updated);

    sendTerminalLog("SETTINGS", `Cleared Binance API Key & Secret Key [${activeMode.toUpperCase()}]`, "WARN");
    botLogger.info("CONFIG", `Cleared API Key for environment ${activeMode.toUpperCase()}`);
    toast.info(t("settings.toast.binanceCleared", { mode: activeMode.toUpperCase() }));
  };

  // 2. SAVE AI & LLM CONFIG
  const handleSaveLLM = async (e?: FormEvent) => {
    if (e) e.preventDefault();
    try {
      setSavingBotLLM(true);
      if (currentKeyInput.trim()) {
        const canonicalKey = LLM_CANONICAL_KEYS[editingProviderId] || `${editingProviderId.toUpperCase()}_API_KEY`;
        // Save to backend/data/api_keys.json (Priority 1)
        const updated = await saveKeys({ [canonicalKey]: currentKeyInput.trim() });
        setServerKeys(updated);

        const next = { ...providerKeys, [editingProviderId]: currentKeyInput.trim() };
        setProviderKeys(next);
        safeSet(`qa-llm-key-${editingProviderId}`, currentKeyInput.trim());
        sendTerminalLog("SETTINGS", `Updated API Key for AI Provider [${canonicalKey}]: (Saved to api_keys.json)`);
      }
      safeSet("qa-bot-llm-provider", botProvider);
      safeSet("qa-bot-llm-model", botModel);
      safeSet("qa-bot-strategy-mode", botStrategyMode);

      sendTerminalLog("SETTINGS", `Updated AI Model config: Provider = ${botProvider}, Model = ${botModel}, Mode = ${botStrategyMode}`);

      await api.updateLLMSettings({
        provider: botProvider,
        model_name: botModel,
        api_key: currentKeyInput.trim() || undefined,
        temperature: botTemperature,
        timeout_seconds: botTimeout,
        reasoning_effort: botReasoningEffort || undefined,
      });

      setIsEditingLLM(false);
      toast.success(t("settings.toast.llmSaved", { model: botModel }));
    } catch (err: any) {
      toast.error(t("settings.toast.llmFailed", { message: err?.message || String(err) }));
    } finally {
      setSavingBotLLM(false);
    }
  };

  const handleCancelLLM = () => {
    setBotProvider(safeGet("qa-bot-llm-provider") || "anthropic");
    setBotModel(safeGet("qa-bot-llm-model") || "claude-3-7-sonnet-latest");
    setBotStrategyMode((safeGet("qa-bot-strategy-mode") as any) || "scalping");
    setCurrentKeyInput(providerKeys[editingProviderId] || "");
    setIsEditingLLM(false);
  };

  const handleResetKeyToJson = async (providerId: string) => {
    try {
      const canonicalKey = LLM_CANONICAL_KEYS[providerId] || `${providerId.toUpperCase()}_API_KEY`;
      const updated = await deleteKeyFromJson(canonicalKey);
      setServerKeys(updated);
      const remainingVal = updated[canonicalKey]?.value || "";
      const next = { ...providerKeys, [providerId]: remainingVal };
      setProviderKeys(next);
      safeSet(`qa-llm-key-${providerId}`, remainingVal);
      if (editingProviderId === providerId) {
        setCurrentKeyInput(remainingVal);
      }
      toast.info(t("settings.undoSuccessToast", { key: canonicalKey }));
    } catch (err: any) {
      toast.error(t("settings.undoErrorToast", { error: err?.message || String(err) }));
    }
  };

  // 3. SAVE RISK MANAGEMENT
  const handleSaveRisk = (e?: FormEvent) => {
    if (e) e.preventDefault();
    safeSet("qa-margin-trade", riskMargin);
    safeSet("qa-default-leverage", riskLeverage);
    safeSet("qa-max-positions", riskMaxPos);
    safeSet("qa-min-score", riskMinScore);
    safeSet("qa-cooldown-seconds", riskCooldown);
    safeSet("qa-max-consec-losses", riskConsecLoss);

    setAutoTradingConfig({
      marginPerTradeUsd: riskMargin,
      defaultLeverage: riskLeverage,
      maxOpenPositions: riskMaxPos,
      minSetupScore: riskMinScore,
      cooldownSeconds: riskCooldown,
      maxConsecutiveLosses: riskConsecLoss,
    });

    // Synchronize to Quant Strategy Store
    try {
      const configStore = useStrategyConfigStore.getState();
      configStore.updateParam("marginPerTrade", riskMargin);
      configStore.updateParam("defaultLeverage", riskLeverage);
      configStore.updateParam("maxSlots", riskMaxPos);
      configStore.updateParam("minSetupScore", riskMinScore);
      void configStore.saveConfig();
    } catch {
      // safe fallback
    }

    sendTerminalLog("SETTINGS", `Updated Risk & Capital: Min Score = ${riskMinScore} pts | Margin = $${riskMargin} USDT | Leverage = ${riskLeverage}x | Max Pos = ${riskMaxPos} | Cooldown = ${riskCooldown}s | Circuit Breaker = ${riskConsecLoss} losses`);
    botLogger.info("CONFIG", `Updated Risk Management: Margin $${riskMargin} | Leverage ${riskLeverage}x | Min Score ${riskMinScore} pts | Max ${riskMaxPos} positions`);

    setIsEditingRisk(false);
    toast.success(t("settings.toast.riskSaved"));
  };

  const handleCancelRisk = () => {
    setRiskMargin(marginPerTradeUsd);
    setRiskLeverage(defaultLeverage);
    setRiskMaxPos(maxOpenPositions);
    setRiskMinScore(minSetupScore);
    setRiskCooldown(cooldownSeconds || 60);
    setRiskConsecLoss(maxConsecutiveLosses || 3);
    setIsEditingRisk(false);
  };

  // 4. SAVE PROFILE
  const handleSaveProfile = (e?: FormEvent) => {
    if (e) e.preventDefault();
    const cleanName = traderName.trim() || "Alpha Trader";
    safeSet("qa-trader-name", cleanName);
    setIsEditingProfile(false);
    sendTerminalLog("SETTINGS", `Updated Trader Profile: ${cleanName}`);
    toast.success(t("settings.toast.profileSaved"));
  };

  const handleCancelProfile = () => {
    setTraderName(safeGet("qa-trader-name") || "Alpha Trader");
    setIsEditingProfile(false);
  };

  const tabs: { id: SettingsTab; label: string; icon: any; desc: string }[] = [
    {
      id: "binance",
      label: t("settings.binanceTab"),
      icon: Coins,
      desc: t("settings.binanceDesc"),
    },
    {
      id: "llm",
      label: t("settings.llmTab"),
      icon: Bot,
      desc: t("settings.llmDesc"),
    },
    {
      id: "risk",
      label: t("settings.riskTab"),
      icon: Sliders,
      desc: t("settings.riskDesc"),
    },
    {
      id: "strategy",
      label: t("settings.strategyTab"),
      icon: SlidersHorizontal,
      desc: t("settings.strategyDesc"),
    },
    {
      id: "profile",
      label: t("settings.profileTab"),
      icon: User,
      desc: t("settings.profileDesc"),
    },
    {
      id: "preferences",
      label: t("settings.preferencesTab"),
      icon: Palette,
      desc: t("settings.preferencesDesc"),
    },
  ];

  return (
    <div className="h-full flex flex-col p-3 sm:p-5 space-y-4 overflow-hidden bg-background text-foreground">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-card/90 backdrop-blur-md p-4 rounded-card-md border border-border shadow-xs shrink-0">
        <div className="flex items-center gap-3">
          <div className="p-2.5 rounded-card-sm bg-brand-yellow/10 text-brand-yellow border border-brand-yellow/20 shadow-xs">
            <SlidersHorizontal className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-base sm:text-lg font-bold tracking-tight text-foreground flex items-center gap-2">
              {t("settings.title")}
            </h1>
            <p className="text-xs text-muted-foreground">
              {t("settings.safeLockDesc")}
            </p>
          </div>
        </div>

        {/* Global Connection Badge */}
        <div className="flex items-center gap-2 text-xs">
          <div className={`px-3 py-1.5 rounded-pill border flex items-center gap-2 font-medium shadow-xs ${
            currentModeConfig.isConfigured
              ? "bg-trading-up/10 border-trading-up/30 text-trading-up"
              : "bg-brand-yellow/10 border-brand-yellow/30 text-brand-yellow"
          }`}>
            <span className={`w-2 h-2 rounded-full ${currentModeConfig.isConfigured ? "bg-trading-up animate-pulse" : "bg-brand-yellow"}`} />
            <span>Binance {activeMode.toUpperCase()}: {currentModeConfig.isConfigured ? t("settings.binanceConfigured") : t("settings.binanceNotConfigured")}</span>
          </div>
        </div>
      </div>

      {/* Main Container Layout */}
      <div className="flex-1 min-h-0 flex flex-col lg:grid lg:grid-cols-12 gap-3 lg:gap-5 items-stretch overflow-hidden">
        {/* Mobile / Tablet Horizontal Category Scroll Strip (< lg) */}
        <div className="flex lg:hidden overflow-x-auto scrollbar-thin gap-1.5 pb-1 shrink-0 select-none">
          {tabs.map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => handleTabChange(tab.id as SettingsTab)}
                className={`px-3 py-1.5 rounded-pill text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 border ${
                  isActive
                    ? "bg-brand-yellow text-black border-brand-yellow shadow-subtle"
                    : "bg-card/70 border-border text-muted-foreground hover:text-foreground hover:bg-muted/50"
                }`}
              >
                <Icon className={cn("w-3.5 h-3.5", isActive ? "text-black" : "text-muted-foreground")} />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        {/* Left Column: Navigation Tabs (Desktop Stationary) */}
        <div className="hidden lg:flex lg:col-span-4 flex-col space-y-2 h-full overflow-y-auto pr-1 select-none shrink-0">
          <div className="text-xs font-semibold text-muted-foreground px-2 py-1">
            {t("settings.categories")}
          </div>
          <div className="space-y-1.5">
            {tabs.map((tab) => {
              const Icon = tab.icon;
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  onClick={() => handleTabChange(tab.id as SettingsTab)}
                  className={`w-full text-left p-3 rounded-card-sm border transition-colors duration-150 flex items-center justify-between group cursor-pointer select-none shrink-0 ${
                    isActive
                      ? "bg-brand-yellow/10 border-brand-yellow/50 text-foreground font-bold shadow-xs"
                      : "bg-card/60 hover:bg-card border-border/70 text-muted-foreground hover:text-foreground font-bold"
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className={`p-2 rounded-lg transition-colors ${
                      isActive ? "bg-brand-yellow text-black font-bold" : "bg-muted text-muted-foreground group-hover:text-foreground"
                    }`}>
                      <Icon className="w-4 h-4 shrink-0" />
                    </div>
                    <div className="min-w-0">
                      <div className="text-xs font-bold truncate">{tab.label}</div>
                      <div className="text-xs text-muted-foreground font-normal truncate mt-0.5">
                        {tab.desc}
                      </div>
                    </div>
                  </div>
                  <CheckCircle2
                    className={`w-4 h-4 text-brand-yellow shrink-0 transition-opacity duration-150 ${
                      isActive ? "opacity-100" : "opacity-0"
                    }`}
                  />
                </button>
              );
            })}
          </div>

          {/* Quick Help Card */}
          <div className="p-3.5 rounded-xl border border-border/60 bg-muted/20 text-xs space-y-2 mt-4">
            <div className="flex items-center gap-2 font-medium text-foreground">
              <HelpCircle className="w-3.5 h-3.5 text-primary" />
              <span>{t("settings.safeLockMode")}</span>
            </div>
            <p className="text-xs text-muted-foreground font-normal leading-relaxed">
              {t("settings.safeLockDesc")}
            </p>
          </div>
        </div>

        {/* Right Column: Tab Content Panel (Scroll Y Enabled Exclusively) */}
        <div className="flex-1 lg:col-span-8 h-full overflow-y-auto pr-2 pb-12 [scrollbar-gutter:stable] min-h-0">
          <div key={activeTab} className="space-y-6 animate-in fade-in duration-200">
            {/* ========================================================================= */}
            {/* TAB 1: BINANCE FUTURES API */}
            {/* ========================================================================= */}
            {activeTab === "binance" && (
            <div className="p-5 rounded-card-md border border-border bg-card/80 backdrop-blur space-y-5 shadow-xs">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border/60 pb-4">
                <div className="flex items-center gap-2.5">
                  <div className="p-2 rounded-card-sm bg-brand-yellow/10 text-brand-yellow border border-brand-yellow/20">
                    <Coins className="w-5 h-5" />
                  </div>
                  <div>
                    <h2 className="text-sm font-bold flex items-center gap-2 text-foreground">
                      <span>BINANCE USD-M FUTURES API</span>
                      {currentModeConfig.isConfigured && (
                        <span className={`text-2xs px-2 py-0.5 rounded-pill font-bold ${
                          activeMode === "testnet"
                            ? "bg-trading-up/15 border border-trading-up/30 text-trading-up"
                            : "bg-trading-down/15 border border-trading-down/30 text-trading-down"
                        }`}>
                          {t("settings.connected")} ({activeMode.toUpperCase()})
                        </span>
                      )}
                    </h2>
                    <p className="text-xs text-muted-foreground font-normal">
                      {activeMode === "testnet"
                        ? t("settings.testnetDesc")
                        : t("settings.mainnetDesc")}
                    </p>
                  </div>
                </div>

                {/* 2 Switch Buttons: Testnet vs Live */}
                <div className="grid grid-cols-2 w-[280px] bg-muted/80 p-1 rounded-pill border border-border text-xs">
                  <button
                    type="button"
                    onClick={() => setActiveMode("testnet")}
                    className={`w-full flex items-center justify-center gap-1.5 px-3 py-1.5 font-bold rounded-pill transition-colors cursor-pointer select-none ${
                      activeMode === "testnet"
                        ? "bg-trading-up text-black shadow-xs"
                        : "text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
                    <span>Testnet Demo</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveMode("mainnet")}
                    className={`w-full flex items-center justify-center gap-1.5 px-3 py-1.5 font-bold rounded-pill transition-colors cursor-pointer select-none ${
                      activeMode === "mainnet"
                        ? "bg-brand-yellow text-black shadow-xs"
                        : "text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    <Zap className="w-3.5 h-3.5 shrink-0" />
                    <span>Live Real</span>
                  </button>
                </div>
              </div>

              {/* Security Alert Banner */}
              <div className={`p-3.5 rounded-card-sm border text-xs flex items-start gap-3 ${
                activeMode === "testnet"
                  ? "border-trading-up/30 bg-trading-up/10 text-trading-up"
                  : "border-brand-yellow/30 bg-brand-yellow/10 text-brand-yellow"
              }`}>
                <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" />
                <div className="space-y-0.5">
                  <span className="font-bold">
                    {activeMode === "testnet"
                      ? t("settings.testnetBoxTitle")
                      : t("settings.mainnetBoxTitle")}
                  </span>
                  <p className="text-muted-foreground text-xs font-normal leading-relaxed">
                    {activeMode === "testnet"
                      ? t("settings.testnetBoxDesc")
                      : t("settings.mainnetBoxDesc")}
                  </p>
                </div>
              </div>

              {/* Form Inputs with Read-Only Lock State */}
              <form onSubmit={handleTestAndSaveBinance} className="space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {/* API Key */}
                  <div className="space-y-1">
                    <label className="text-xs font-semibold text-muted-foreground flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <span>Binance {activeMode === "testnet" ? "Testnet" : "Mainnet"} API Key</span>
                        {(() => {
                          const binanceKeyName = activeMode === "testnet" ? "BINANCE_TESTNET_API_KEY" : "BINANCE_API_KEY";
                          const binanceKeyInfo = serverKeys[binanceKeyName];
                          const src = binanceKeyInfo?.source;
                          if (src === "json") {
                            return (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-pill text-2xs font-bold bg-trading-up/15 text-trading-up border border-trading-up/30">
                                <span className="w-1.5 h-1.5 rounded-full bg-trading-up" />
                                {t("settings.priority1Json")}
                              </span>
                            );
                          } else if (src === "env") {
                            return (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-pill text-2xs font-semibold bg-muted text-muted-foreground border border-border">
                                <span className="w-1.5 h-1.5 rounded-full bg-muted-foreground" />
                                {t("settings.priority2Env")}
                              </span>
                            );
                          }
                          return null;
                        })()}
                      </div>
                      {!isEditingBinance && <span className="text-2xs text-muted-foreground font-normal">{t("settings.lockedNotice")}</span>}
                    </label>
                    <input
                      type="text"
                      disabled={!isEditingBinance}
                      value={inputKey}
                      onChange={(e) => setInputKey(e.target.value)}
                      placeholder={
                        !inputKey
                          ? t("settings.apiKeyEnvPlaceholder")
                          : activeMode === "testnet"
                          ? t("settings.apiKeyTestnetPlaceholder")
                          : t("settings.apiKeyMainnetPlaceholder")
                      }
                      className={`w-full px-3 py-2 text-xs rounded-card-sm border transition-all ${
                        isEditingBinance
                          ? "bg-background text-foreground border-brand-yellow/50 ring-2 ring-brand-yellow/20 outline-none"
                          : "bg-muted/40 text-muted-foreground border-border/50 cursor-not-allowed select-none opacity-80"
                      }`}
                    />
                  </div>

                  {/* API Secret */}
                  <div className="space-y-1">
                    <div className="flex items-center justify-between">
                      <label className="text-xs font-semibold text-muted-foreground">
                        Binance {activeMode === "testnet" ? "Testnet" : "Mainnet"} API Secret
                      </label>
                      <button
                        type="button"
                        onClick={() => setShowSecret(!showSecret)}
                        className="text-xs text-muted-foreground hover:text-foreground flex items-center gap-1 cursor-pointer"
                      >
                        {showSecret ? <EyeOff className="w-3 h-3" /> : <Eye className="w-3 h-3" />}
                        {showSecret ? t("settings.hide") : t("settings.show")}
                      </button>
                    </div>
                    <input
                      type={showSecret ? "text" : "password"}
                      disabled={!isEditingBinance}
                      value={inputSecret}
                      onChange={(e) => setInputSecret(e.target.value)}
                      placeholder={
                        !inputSecret
                          ? t("settings.apiSecretEnvPlaceholder")
                          : activeMode === "testnet"
                          ? t("settings.apiSecretTestnetPlaceholder")
                          : t("settings.apiSecretMainnetPlaceholder")
                      }
                      className={`w-full px-3 py-2 text-xs rounded-card-sm border transition-all ${
                        isEditingBinance
                          ? "bg-background text-foreground border-brand-yellow/50 ring-2 ring-brand-yellow/20 outline-none"
                          : "bg-muted/40 text-muted-foreground border-border/50 cursor-not-allowed select-none opacity-80"
                      }`}
                    />
                  </div>
                </div>

                {/* Balance Summary Strip */}
                {(testResult || currentModeConfig.isConfigured) && (
                  <div className="p-3.5 rounded-card-sm border border-border bg-background flex flex-wrap items-center justify-between gap-3 text-xs">
                    <div className="flex items-center gap-2">
                      <ShieldCheck className="w-4 h-4 text-trading-up" />
                      <span>
                        {t("settings.statusLabel")} <b className="text-trading-up font-bold">{t("settings.statusValid")}</b> ({activeMode.toUpperCase()})
                      </span>
                    </div>

                    <div className="flex items-center gap-4">
                      <span>
                        {t("settings.walletBalance")} <b className="text-foreground font-bold tabular-nums">${(testResult?.balance ?? currentModeConfig.liveBalance).toFixed(2)} USDT</b>
                      </span>
                      <span>
                        {t("settings.available")} <b className="text-trading-up font-bold tabular-nums">${(testResult?.available ?? currentModeConfig.availableBalance).toFixed(2)} USDT</b>
                      </span>
                    </div>
                  </div>
                )}

                {/* Bottom Action Bar: Edit vs Save/Cancel */}
                <div className="pt-2 flex items-center justify-between">
                  {currentModeConfig.isConfigured ? (
                    <button
                      type="button"
                      onClick={handleClearBinance}
                      className="px-3.5 py-1.5 rounded-pill border border-trading-down/30 text-xs text-trading-down hover:bg-trading-down/10 font-bold transition flex items-center gap-1.5 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>{t("settings.deleteBinanceKey", { mode: activeMode.toUpperCase() })}</span>
                    </button>
                  ) : (
                    <div />
                  )}

                  {!isEditingBinance ? (
                    <button
                      type="button"
                      onClick={() => setIsEditingBinance(true)}
                      className="px-5 py-2 rounded-pill bg-muted/80 hover:bg-muted text-foreground border border-border text-xs font-bold transition flex items-center gap-1.5 shadow-xs cursor-pointer"
                    >
                      <Pencil className="w-3.5 h-3.5 text-brand-yellow" />
                      <span>{t("settings.editBinanceKey")}</span>
                    </button>
                  ) : (
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={handleCancelBinance}
                        className="px-4 py-2 rounded-pill border border-border text-xs font-medium hover:bg-muted transition flex items-center gap-1 cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" />
                        <span>{t("common.cancel")}</span>
                      </button>
                      <button
                        type="submit"
                        disabled={testingBinance}
                        className={`px-5 py-2 rounded-pill text-xs font-bold transition flex items-center gap-1.5 shadow-subtle cursor-pointer ${
                          activeMode === "testnet"
                            ? "bg-trading-up text-black hover:opacity-90"
                            : "bg-brand-yellow text-black hover:bg-brand-yellow-hover"
                        }`}
                      >
                        {testingBinance ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Zap className="w-3.5 h-3.5" />}
                        <span>{t("settings.saveAndTestKey", { mode: activeMode.toUpperCase() })}</span>
                      </button>
                    </div>
                  )}
                </div>
                <p className="text-2xs text-muted-foreground/80 mt-1">
                  💡 {t("settings.keyPriorityNoteBinance")}
                </p>
              </form>
            </div>
          )}

          {/* ========================================================================= */}
          {/* TAB 2: AI & LLM MODELS */}
          {/* ========================================================================= */}
          {activeTab === "llm" && (
            <div className="p-5 rounded-card-md border border-border bg-card/80 backdrop-blur space-y-5 shadow-xs">
              <div className="flex items-center justify-between pb-3 border-b border-border/60">
                <div className="flex items-center gap-2.5">
                  <div className="p-2 rounded-card-sm bg-brand-yellow/10 text-brand-yellow border border-brand-yellow/20">
                    <Bot className="w-5 h-5" />
                  </div>
                  <div>
                    <h2 className="text-sm font-bold text-foreground">
                      {t("settings.quantAiModelTitle")}
                    </h2>
                    <p className="text-xs text-muted-foreground font-normal">
                      {t("settings.quantAiModelSubtitle")}
                    </p>
                  </div>
                </div>

                {!isEditingLLM ? (
                  <button
                    type="button"
                    onClick={() => setIsEditingLLM(true)}
                    className="px-5 py-2 rounded-pill bg-muted/80 hover:bg-muted text-foreground border border-border text-xs font-bold transition flex items-center gap-1.5 shadow-xs cursor-pointer"
                  >
                    <Pencil className="w-3.5 h-3.5 text-brand-yellow" />
                    <span>{t("settings.editAiConfig")}</span>
                  </button>
                ) : (
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={handleCancelLLM}
                      className="px-4 py-2 rounded-pill border border-border text-xs font-medium hover:bg-muted transition flex items-center gap-1 cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                      <span>{t("common.cancel")}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleSaveLLM()}
                      disabled={savingBotLLM}
                      className="px-5 py-2 rounded-pill bg-brand-yellow text-black text-xs font-bold hover:bg-brand-yellow-hover transition flex items-center gap-1.5 shadow-subtle cursor-pointer"
                    >
                      {savingBotLLM ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
                      <span>{t("settings.saveAiConfig")}</span>
                    </button>
                  </div>
                )}
              </div>

              {/* Provider Selection */}
              <div className="space-y-3.5">
                <div className="text-xs font-bold text-foreground flex items-center gap-1.5">
                  <Key className="w-3.5 h-3.5 text-brand-yellow" />
                  <span>{t("settings.selectProviderPrompt")}</span>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {POPULAR_PROVIDERS.map((preset) => {
                    const isSelected = editingProviderId === preset.id;
                    const canonicalKey = LLM_CANONICAL_KEYS[preset.id] || `${preset.id.toUpperCase()}_API_KEY`;
                    const serverKeyInfo = serverKeys[canonicalKey];
                    const hasKey = Boolean(providerKeys[preset.id]?.trim() || serverKeyInfo?.is_configured);
                    const source = serverKeyInfo?.source || (hasKey ? "json" : "none");

                    return (
                      <button
                        key={preset.id}
                        type="button"
                        disabled={!isEditingLLM}
                        onClick={() => handleSelectEditingProvider(preset)}
                        className={`p-3 rounded-card-sm border text-left transition-all relative ${
                          isSelected
                            ? "border-brand-yellow/50 bg-brand-yellow/10 shadow-xs font-bold"
                            : "bg-background hover:bg-muted/50 border-border/70"
                        } ${!isEditingLLM ? "cursor-not-allowed opacity-80" : "cursor-pointer"}`}
                      >
                        <div className="flex items-center justify-between mb-1">
                          <span className={`text-xs font-bold ${isSelected ? "text-brand-yellow" : "text-foreground"}`}>{preset.label}</span>
                          {hasKey && <Check className="w-3.5 h-3.5 text-trading-up shrink-0" />}
                        </div>
                        <div className="flex items-center justify-between mt-1">
                          <span className="text-2xs text-muted-foreground">
                            {hasKey ? t("settings.apiKeyConfigured") : t("settings.apiKeyNotConfigured")}
                          </span>
                          {hasKey && (
                            <span
                              className={`text-2xs px-1.5 py-0.2 rounded-pill font-bold border ${
                                source === "json"
                                  ? "bg-trading-up/15 text-trading-up border-trading-up/30"
                                  : "bg-muted text-muted-foreground border-border"
                              }`}
                            >
                              {source === "json" ? "JSON" : ".ENV"}
                            </span>
                          )}
                        </div>
                      </button>
                    );
                  })}
                </div>

                {/* API Key Input */}
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-muted-foreground flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <span>{t("settings.apiKeyOfProvider", { provider: activeEditingPreset.label })}</span>
                      {(() => {
                        const activeCanonical = LLM_CANONICAL_KEYS[activeEditingPreset.id];
                        const activeKeyInfo = serverKeys[activeCanonical];
                        const activeSource = activeKeyInfo?.source;
                        if (activeSource === "json") {
                          return (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-pill text-2xs font-bold bg-trading-up/15 text-trading-up border border-trading-up/30">
                              <span className="w-1.5 h-1.5 rounded-full bg-trading-up" />
                              {t("settings.priority1Json")}
                            </span>
                          );
                        } else if (activeSource === "env") {
                          return (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-pill text-2xs font-semibold bg-muted text-muted-foreground border border-border">
                              <span className="w-1.5 h-1.5 rounded-full bg-muted-foreground" />
                              {t("settings.priority2Env")}
                            </span>
                          );
                        }
                        return null;
                      })()}
                    </div>
                    <div className="flex items-center gap-2">
                      {isEditingLLM && serverKeys[LLM_CANONICAL_KEYS[activeEditingPreset.id]]?.source === "json" && (
                        <button
                          type="button"
                          onClick={() => handleResetKeyToJson(activeEditingPreset.id)}
                          className="inline-flex items-center gap-1 text-2xs text-muted-foreground hover:text-foreground transition-colors cursor-pointer"
                          title={t("settings.restoreToEnvTooltip")}
                        >
                          <RotateCcw className="w-3 h-3" />
                          {t("settings.restoreToEnv")}
                        </button>
                      )}
                      {!isEditingLLM && <span className="text-2xs text-muted-foreground font-normal">{t("settings.lockedNotice")}</span>}
                    </div>
                  </label>
                  <input
                    type="password"
                    disabled={!isEditingLLM}
                    value={currentKeyInput}
                    onChange={(e) => setCurrentKeyInput(e.target.value)}
                    placeholder={t("settings.apiKeyProviderPlaceholder", { provider: activeEditingPreset.label })}
                    className={`w-full px-3 py-2 text-xs rounded-card-sm border transition-all ${
                      isEditingLLM
                        ? "bg-background text-foreground border-brand-yellow/50 ring-2 ring-brand-yellow/20 outline-none"
                        : "bg-muted/40 text-muted-foreground border-border/50 cursor-not-allowed select-none opacity-80"
                    }`}
                  />
                  <p className="text-2xs text-muted-foreground/80 mt-1">
                    💡 {t("settings.keyPriorityNoteAi")}
                  </p>
                </div>
              </div>

              {/* Bot LLM Model Selection */}
              <div className="space-y-3 pt-3 border-t border-border/60">
                <div className="text-xs font-bold text-foreground">
                  {t("settings.tradingAiModel")}
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                  <div className="space-y-1">
                    <label className="text-muted-foreground font-medium">{t("settings.providerLabel")}</label>
                    <select
                      disabled={!isEditingLLM}
                      value={botProvider}
                      onChange={(e) => {
                        const pId = e.target.value;
                        setBotProvider(pId);
                        const pObj = POPULAR_PROVIDERS.find((p) => p.id === pId);
                        if (pObj && pObj.models.length > 0) {
                          setBotModel(pObj.models[0].id);
                        }
                      }}
                      className={`w-full px-3 py-2 text-xs rounded-card-sm border font-semibold transition-all ${
                        isEditingLLM
                          ? "bg-background text-foreground border-brand-yellow/50 outline-none"
                          : "bg-muted/40 text-muted-foreground cursor-not-allowed opacity-80"
                      }`}
                    >
                      {POPULAR_PROVIDERS.map((p) => (
                        <option key={p.id} value={p.id}>{p.label}</option>
                      ))}
                    </select>
                  </div>

                  <div className="space-y-1">
                    <label className="text-muted-foreground font-medium">{t("settings.designatedModelLabel")}</label>
                    <select
                      disabled={!isEditingLLM}
                      value={botModel}
                      onChange={(e) => setBotModel(e.target.value)}
                      className={`w-full px-3 py-2 text-xs rounded-card-sm border font-semibold transition-all ${
                        isEditingLLM
                          ? "bg-background text-foreground border-brand-yellow/50 outline-none"
                          : "bg-muted/40 text-muted-foreground cursor-not-allowed opacity-80"
                      }`}
                    >
                      {activeBotPreset.models.map((m) => (
                        <option key={m.id} value={m.id}>{m.label} {m.badgeKey ? `(${t(("settings.badges." + m.badgeKey) as any)})` : ""}</option>
                      ))}
                    </select>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* ========================================================================= */}
          {/* TAB 3: RISK MANAGEMENT */}
          {/* ========================================================================= */}
          {activeTab === "risk" && (
            <div className="p-5 rounded-card-md border border-border bg-card/80 backdrop-blur space-y-5 shadow-xs">
              <div className="flex items-center justify-between border-b border-border/60 pb-4">
                <div>
                  <h2 className="text-sm font-bold flex items-center gap-2 text-foreground">
                    <Sliders className="w-4 h-4 text-brand-yellow" />
                    <span>{t("settings.riskSentinelTitle")}</span>
                  </h2>
                  <p className="text-xs text-muted-foreground font-normal mt-0.5">
                    {t("settings.riskSentinelSubtitle")}
                  </p>
                </div>

                {!isEditingRisk ? (
                  <button
                    type="button"
                    onClick={() => setIsEditingRisk(true)}
                    className="px-5 py-2 rounded-pill bg-muted/80 hover:bg-muted text-foreground border border-border text-xs font-bold transition flex items-center gap-1.5 shadow-xs cursor-pointer"
                  >
                    <Pencil className="w-3.5 h-3.5 text-brand-yellow" />
                    <span>{t("settings.editRiskConfig")}</span>
                  </button>
                ) : (
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={handleCancelRisk}
                      className="px-4 py-2 rounded-pill border border-border text-xs font-medium hover:bg-muted transition flex items-center gap-1 cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                      <span>{t("common.cancel")}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleSaveRisk()}
                      className="px-5 py-2 rounded-pill bg-brand-yellow text-black text-xs font-bold hover:bg-brand-yellow-hover transition flex items-center gap-1.5 shadow-subtle cursor-pointer"
                    >
                      <Save className="w-3.5 h-3.5" />
                      <span>{t("settings.saveRiskConfig")}</span>
                    </button>
                  </div>
                )}
              </div>

              <form onSubmit={handleSaveRisk} className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                  {/* Margin per trade */}
                  <div className="space-y-1.5 p-3.5 rounded-card-sm border border-border bg-background">
                    <label className="font-bold text-foreground flex items-center justify-between">
                      <span>{t("settings.fixedMarginLabel")}</span>
                      <span className="text-xs text-brand-yellow font-bold tabular-nums">${riskMargin} USDT</span>
                    </label>
                    <p className="text-xs text-muted-foreground font-normal">
                      {t("settings.fixedMarginDesc")}
                    </p>
                    <input
                      type="number"
                      disabled={!isEditingRisk}
                      min="5"
                      max="10000"
                      value={riskMargin}
                      onChange={(e) => setRiskMargin(parseFloat(e.target.value) || 10)}
                      className={`w-full px-3 py-1.5 text-xs rounded-card-sm border transition-all ${
                        isEditingRisk
                          ? "bg-background text-foreground border-brand-yellow/50 ring-2 ring-brand-yellow/20 outline-none"
                          : "bg-muted/40 text-muted-foreground border-border/50 cursor-not-allowed select-none opacity-80"
                      }`}
                    />
                  </div>

                  {/* Default Leverage */}
                  <div className="space-y-1.5 p-3.5 rounded-card-sm border border-border bg-background">
                    <label className="font-bold text-foreground flex items-center justify-between">
                      <span>{t("settings.defaultLeverageLabel")}</span>
                      <span className="text-xs text-brand-yellow font-bold tabular-nums">{riskLeverage}x</span>
                    </label>
                    <p className="text-xs text-muted-foreground font-normal">
                      {t("settings.defaultLeverageDesc")}
                    </p>
                    <input
                      type="number"
                      disabled={!isEditingRisk}
                      min="1"
                      max="50"
                      value={riskLeverage}
                      onChange={(e) => setRiskLeverage(parseInt(e.target.value, 10) || 10)}
                      className={`w-full px-3 py-1.5 text-xs rounded-card-sm border transition-all ${
                        isEditingRisk
                          ? "bg-background text-foreground border-brand-yellow/50 ring-2 ring-brand-yellow/20 outline-none"
                          : "bg-muted/40 text-muted-foreground border-border/50 cursor-not-allowed select-none opacity-80"
                      }`}
                    />
                  </div>

                  {/* Max Open Positions */}
                  <div className="space-y-1.5 p-3.5 rounded-card-sm border border-border bg-background">
                    <label className="font-bold text-foreground flex items-center justify-between">
                      <span>{t("settings.maxConcurrentPosLabel")}</span>
                      <span className="text-xs text-brand-yellow font-bold tabular-nums">{riskMaxPos} {t("settings.positionsUnit")}</span>
                    </label>
                    <p className="text-xs text-muted-foreground font-normal">
                      {t("settings.maxConcurrentPosDesc")}
                    </p>
                    <input
                      type="number"
                      disabled={!isEditingRisk}
                      min="1"
                      max="10"
                      value={riskMaxPos}
                      onChange={(e) => setRiskMaxPos(parseInt(e.target.value, 10) || 2)}
                      className={`w-full px-3 py-1.5 text-xs rounded-card-sm border transition-all ${
                        isEditingRisk
                          ? "bg-background text-foreground border-brand-yellow/50 ring-2 ring-brand-yellow/20 outline-none"
                          : "bg-muted/40 text-muted-foreground border-border/50 cursor-not-allowed select-none opacity-80"
                      }`}
                    />
                  </div>

                  {/* Minimum Setup Score */}
                  <div className="space-y-1.5 p-3.5 rounded-card-sm border border-border bg-background">
                    <label className="font-bold text-foreground flex items-center justify-between">
                      <span>{t("settings.minScoreLabel")}</span>
                      <span className="text-xs text-brand-yellow font-bold tabular-nums">≥ {riskMinScore} {t("settings.pointsUnit")}</span>
                    </label>
                    <p className="text-xs text-muted-foreground font-normal">
                      {t("settings.minScoreDesc")}
                    </p>
                    <input
                      type="number"
                      disabled={!isEditingRisk}
                      min="0"
                      max="100"
                      value={riskMinScore}
                      onChange={(e) => {
                        const val = parseInt(e.target.value, 10);
                        setRiskMinScore(isNaN(val) ? 0 : Math.max(0, Math.min(100, val)));
                      }}
                      className={`w-full px-3 py-1.5 text-xs rounded-card-sm border transition-all ${
                        isEditingRisk
                          ? "bg-background text-foreground border-brand-yellow/50 ring-2 ring-brand-yellow/20 outline-none"
                          : "bg-muted/40 text-muted-foreground border-border/50 cursor-not-allowed select-none opacity-80"
                      }`}
                    />
                  </div>

                  {/* Trade Cooldown */}
                  <div className="space-y-1.5 p-3.5 rounded-card-sm border border-brand-yellow/30 bg-brand-yellow/5">
                    <label className="font-bold text-foreground flex items-center justify-between">
                      <span className="flex items-center gap-1.5 text-brand-yellow">
                        <Zap className="w-3.5 h-3.5" />
                        <span>{t("settings.cooldownLabel")}</span>
                      </span>
                      <span className="text-xs text-brand-yellow font-bold tabular-nums">{riskCooldown}s ({Math.round(riskCooldown / 60 * 10) / 10} {t("settings.minutesUnit")})</span>
                    </label>
                    <p className="text-xs text-muted-foreground font-normal">
                      {t("settings.cooldownDesc")}
                    </p>
                    <input
                      type="number"
                      disabled={!isEditingRisk}
                      min="10"
                      max="3600"
                      step="10"
                      value={riskCooldown}
                      onChange={(e) => setRiskCooldown(parseInt(e.target.value, 10) || 60)}
                      className={`w-full px-3 py-1.5 text-xs rounded-card-sm border transition-all ${
                        isEditingRisk
                          ? "bg-background text-foreground border-brand-yellow/50 ring-2 ring-brand-yellow/20 outline-none"
                          : "bg-muted/40 text-muted-foreground border-border/50 cursor-not-allowed select-none opacity-80"
                      }`}
                    />
                  </div>

                  {/* Consecutive Loss Circuit Breaker */}
                  <div className="space-y-1.5 p-3.5 rounded-card-sm border border-trading-down/30 bg-trading-down/5">
                    <label className="font-bold text-foreground flex items-center justify-between">
                      <span className="flex items-center gap-1.5 text-trading-down">
                        <ShieldAlert className="w-3.5 h-3.5" />
                        <span>{t("settings.circuitBreakerLabel")}</span>
                      </span>
                      <span className="text-xs text-trading-down font-bold tabular-nums">{riskConsecLoss} {t("settings.lossesUnit")}</span>
                    </label>
                    <p className="text-xs text-muted-foreground font-normal">
                      {t("settings.circuitBreakerDesc")}
                    </p>
                    <input
                      type="number"
                      disabled={!isEditingRisk}
                      min="1"
                      max="10"
                      value={riskConsecLoss}
                      onChange={(e) => setRiskConsecLoss(parseInt(e.target.value, 10) || 3)}
                      className={`w-full px-3 py-1.5 text-xs rounded-card-sm border transition-all ${
                        isEditingRisk
                          ? "bg-background text-foreground border-brand-yellow/50 ring-2 ring-brand-yellow/20 outline-none"
                          : "bg-muted/40 text-muted-foreground border-border/50 cursor-not-allowed select-none opacity-80"
                      }`}
                    />
                  </div>
                </div>
              </form>
            </div>
          )}

          {/* ========================================================================= */}
          {/* TAB 4: QUANT STRATEGY & ALGORITHMS CONFIGURATION */}
          {/* ========================================================================= */}
          {activeTab === "strategy" && <QuantStrategySettings />}

          {/* ========================================================================= */}
          {/* TAB 5: TRADER PROFILE */}
          {/* ========================================================================= */}
          {activeTab === "profile" && (
            <div className="p-5 rounded-card-md border border-border bg-card/80 backdrop-blur space-y-5 shadow-xs">
              <div className="flex items-center justify-between border-b border-border/60 pb-4">
                <div>
                  <h2 className="text-sm font-bold flex items-center gap-2 text-foreground">
                    <User className="w-4 h-4 text-brand-yellow" />
                    <span>{t("settings.profileTitle")}</span>
                  </h2>
                  <p className="text-xs text-muted-foreground font-normal mt-0.5">
                    {t("settings.profileSubtitle")}
                  </p>
                </div>

                {!isEditingProfile ? (
                  <button
                    type="button"
                    onClick={() => setIsEditingProfile(true)}
                    className="px-5 py-2 rounded-pill bg-muted/80 hover:bg-muted text-foreground border border-border text-xs font-bold transition flex items-center gap-1.5 shadow-xs cursor-pointer"
                  >
                    <Pencil className="w-3.5 h-3.5 text-brand-yellow" />
                    <span>{t("settings.editProfile")}</span>
                  </button>
                ) : (
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={handleCancelProfile}
                      className="px-4 py-2 rounded-pill border border-border text-xs font-medium hover:bg-muted transition flex items-center gap-1 cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                      <span>{t("common.cancel")}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleSaveProfile()}
                      className="px-5 py-2 rounded-pill bg-brand-yellow text-black text-xs font-bold hover:bg-brand-yellow-hover transition flex items-center gap-1.5 shadow-subtle cursor-pointer"
                    >
                      <Save className="w-3.5 h-3.5" />
                      <span>{t("settings.saveProfile")}</span>
                    </button>
                  </div>
                )}
              </div>

              <form onSubmit={handleSaveProfile} className="space-y-4">
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-muted-foreground">{t("settings.traderNameLabel")}</label>
                  <input
                    type="text"
                    disabled={!isEditingProfile}
                    value={traderName}
                    onChange={(e) => setTraderName(e.target.value)}
                    className={`w-full px-3 py-2 text-xs rounded-card-sm border font-medium transition-all ${
                      isEditingProfile
                        ? "bg-background text-foreground border-brand-yellow/50 ring-2 ring-brand-yellow/20 outline-none"
                        : "bg-muted/40 text-muted-foreground border-border/50 cursor-not-allowed select-none opacity-80"
                    }`}
                  />
                </div>

                <div className="p-3.5 rounded-card-sm border border-border bg-background text-xs space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-muted-foreground">{t("settings.accountTier")}</span>
                    <span className="font-bold text-brand-yellow">QUANT PRO VIP</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-muted-foreground">{t("settings.signalAlgo")}</span>
                    <span className="font-bold text-foreground">Trend-Aligned Quant Engine v3.0</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-muted-foreground">Engine Status:</span>
                    <span className="font-bold text-trading-up">Operational (WebSocket User Data Stream)</span>
                  </div>
                </div>
              </form>
            </div>
          )}

          {/* ========================================================================= */}
          {/* TAB 6: PREFERENCES */}
          {/* ========================================================================= */}
          {activeTab === "preferences" && (
            <div className="p-5 rounded-card-md border border-border bg-card/80 backdrop-blur space-y-5 shadow-xs">
              <div className="border-b border-border/60 pb-4">
                <h2 className="text-sm font-bold flex items-center gap-2 text-foreground">
                  <Palette className="w-4 h-4 text-brand-yellow" />
                  <span>{t("settings.preferencesTitle")}</span>
                </h2>
                <p className="text-xs text-muted-foreground font-normal mt-0.5">
                  {t("settings.preferencesSubtitle")}
                </p>
              </div>

              <div className="space-y-4 text-xs">
                {/* Theme Selector */}
                <div className="p-3.5 rounded-card-sm border border-border bg-background flex items-center justify-between">
                  <div>
                    <div className="font-bold text-foreground">{t("settings.themeSettingTitle")}</div>
                    <div className="text-xs text-muted-foreground font-normal">{t("settings.themeSettingDesc")}</div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      toggle();
                      sendTerminalLog("SETTINGS", `Updated Interface Theme: ${!dark ? "Dark Mode (Binance Dark)" : "Light Mode (Clean Light)"}`);
                    }}
                    className="px-4 py-2 rounded-pill border border-border bg-muted/60 hover:bg-muted font-bold transition cursor-pointer"
                  >
                    {dark ? t("settings.darkModeBinance") : t("settings.lightModeClean")}
                  </button>
                </div>

                {/* Sound Notification */}
                <div className="p-3.5 rounded-card-sm border border-border bg-background flex items-center justify-between">
                  <div>
                    <div className="font-bold text-foreground">{t("settings.soundAlertTitle")}</div>
                    <div className="text-xs text-muted-foreground font-normal">{t("settings.soundAlertDesc")}</div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      const next = !soundEnabled;
                      setSoundEnabled(next);
                      safeSet("qa-sound", next ? "enabled" : "disabled");
                      sendTerminalLog("SETTINGS", `Updated Signal Sound: ${next ? "ENABLED" : "DISABLED"}`);
                      toast.success(next ? t("settings.toast.soundEnabled") : t("settings.toast.soundDisabled"));
                    }}
                    className={`px-4 py-2 rounded-pill font-bold transition cursor-pointer ${
                      soundEnabled ? "bg-brand-yellow text-black hover:bg-brand-yellow-hover" : "border border-border bg-muted/60 text-muted-foreground"
                    }`}
                  >
                    {soundEnabled ? t("settings.soundActive") : t("settings.soundInactive")}
                  </button>
                </div>
              </div>
            </div>
          )}
          </div>
        </div>
      </div>
    </div>
  );
}
