import React, { useState, useEffect } from "react";
import { useTranslation } from "react-i18next";
import {
  Sparkles,
  Copy,
  CheckCircle2,
  AlertTriangle,
  RefreshCw,
  ExternalLink,
  Globe,
  FileText,
  Clock,
  BookOpen,
  Trash2,
  Shuffle,
  Flame,
  Coins,
  Filter,
  Search,
  ArrowRight,
  Info,
  Image as ImageIcon,
  Send,
  Eye,
  Crop,
  ChevronDown,
  X,
} from "lucide-react";
import { marked } from "marked";
import ReactMarkdown, { defaultUrlTransform } from "react-markdown";
import remarkGfm from "remark-gfm";
import { useSquareStudioStore, normalizeTokenSymbol } from "../store/squareStudioStore";
import type { NewsTopicCategory, NewsSelectionMode } from "../types/squareStudio.types";

const TOPIC_CATEGORIES = [
  { id: "all" as NewsTopicCategory, labelKey: "squareStudio.news.catAll" },
  { id: "macro_btc" as NewsTopicCategory, labelKey: "squareStudio.news.catMacroBtc" },
  { id: "ai_crypto" as NewsTopicCategory, labelKey: "squareStudio.news.catAiCrypto" },
  { id: "trading_intel" as NewsTopicCategory, labelKey: "squareStudio.news.catTradingIntel" },
  { id: "eth_l2" as NewsTopicCategory, labelKey: "squareStudio.news.catEthL2" },
  { id: "defi_rwa" as NewsTopicCategory, labelKey: "squareStudio.news.catDefiRwa" },
  { id: "regulation" as NewsTopicCategory, labelKey: "squareStudio.news.catRegulation" },
  { id: "security" as NewsTopicCategory, labelKey: "squareStudio.news.catSecurity" },
  { id: "altcoins" as NewsTopicCategory, labelKey: "squareStudio.news.catAltcoins" },
] as const;

export type SegmentWidth = "original" | "100%" | "75%" | "50%";

export interface DraftSegment {
  id: string;
  type: "text" | "image";
  value: string;
  alt?: string;
  width?: SegmentWidth;
}

export const parseDraftToSegments = (draft: string): DraftSegment[] => {
  const segments: DraftSegment[] = [];
  const regex = /!\[(.*?)\]\(((?:data:image\/[a-zA-Z0-9.-]+;base64,[A-Za-z0-9+/=]+|https?:\/\/[^\)]+))\)/g;
  let lastIdx = 0;
  let match: RegExpExecArray | null;
  let textIndex = 0;
  let imgIndex = 0;

  while ((match = regex.exec(draft)) !== null) {
    const textPart = draft.substring(lastIdx, match.index);
    if (textPart || segments.length === 0) {
      segments.push({
        id: `text-${textIndex++}`,
        type: "text",
        value: textPart.trimEnd(),
      });
    }
    const rawAlt = match[1] || "";
    const caption = rawAlt === "Image" ? "" : rawAlt;
    segments.push({
      id: `img-${imgIndex++}`,
      type: "image",
      value: match[2],
      alt: caption,
      width: "original",
    });
    lastIdx = regex.lastIndex;
  }

  const trailingText = draft.substring(lastIdx);
  if (trailingText || segments.length === 0 || (segments.length > 0 && segments[segments.length - 1].type === "image")) {
    segments.push({
      id: `text-${textIndex++}`,
      type: "text",
      value: trailingText.replace(/^\n+/, ""),
    });
  }

  return segments;
};

export const serializeSegmentsToDraft = (segs: DraftSegment[]): string => {
  let result = "";
  for (let i = 0; i < segs.length; i++) {
    const seg = segs[i];
    if (seg.type === "image") {
      const caption = seg.alt?.trim() ? seg.alt.trim() : "Image";
      const prefix = result.trim() ? "\n\n" : "";
      result += `${prefix}![${caption}](${seg.value})\n\n`;
    } else {
      result += seg.value;
    }
  }
  return result;
};

type CropAspect = "free" | "5:2" | "16:9" | "4:3" | "1:1";

// Pasted images live in the draft as data URLs; react-markdown's default transform would drop them.
const previewUrlTransform = (url: string, key: string): string =>
  key === "src" && url.startsWith("data:image/") ? url : defaultUrlTransform(url);

export const NewsEditorPanel: React.FC = () => {
  const { t } = useTranslation();

  const {
    newsTopics,
    selectedNewsTopicId,
    newsDraft,
    setNewsDraft,
    clearNewsDraftAndTopic,
    newsTitle,
    setNewsTitle,
    newsCoverImage,
    setNewsCoverImage,
    isPublishingNews,
    publishNewsArticleNow,
    isGeneratingNews,
    generateNewsArticleAI,
    shuffleNewsTopic,
    showToast,
    newsSelectionMode,
    setNewsSelectionMode,
    newsTokenSymbol,
    setNewsTokenSymbol,
    newsConfig,
    setNewsConfig,
    fetchNewsTopics,
    newsEmptyReason,
    newsArticleFormat,
    newsDuplicateRisk,
    setStudioMode,
  } = useSquareStudioStore();

  const [copyMenuOpen, setCopyMenuOpen] = useState<boolean>(false);
  const [tokenInput, setTokenInput] = useState(newsTokenSymbol || "ETH");
  const [viewMode, setViewMode] = useState<"edit" | "markdown" | "preview">("edit");
  const [activeSegmentIndex, setActiveSegmentIndex] = useState<number>(0);
  const [cropModalOpen, setCropModalOpen] = useState<boolean>(false);
  const [cropTargetIdx, setCropTargetIdx] = useState<number | null>(null);
  const [cropAspectRatio, setCropAspectRatio] = useState<CropAspect>("5:2");
  const [openWidthMenuIdx, setOpenWidthMenuIdx] = useState<number | null>(null);
  const [segmentWidths, setSegmentWidths] = useState<Record<number, SegmentWidth>>({});

  const segments = React.useMemo(() => parseDraftToSegments(newsDraft), [newsDraft]);

  const textareaRef = React.useRef<HTMLTextAreaElement | null>(null);
  const coverFileInputRef = React.useRef<HTMLInputElement | null>(null);
  const inlineFileInputRef = React.useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (newsTokenSymbol) {
      setTokenInput(newsTokenSymbol);
    }
  }, [newsTokenSymbol]);

  const hasContent = newsDraft.trim().length > 0;
  const wordCount = hasContent ? newsDraft.trim().split(/\s+/).length : 0;
  const readingTime = wordCount > 0 ? Math.max(1, Math.round(wordCount / 180)) : 0;

  const currentStory = selectedNewsTopicId
    ? newsTopics.find((s) => s.id === selectedNewsTopicId) || null
    : null;

  const canClear = hasContent || Boolean(selectedNewsTopicId) || Boolean(newsTitle.trim()) || Boolean(newsCoverImage);

  const handleClear = () => {
    if (!canClear) return;
    clearNewsDraftAndTopic();
    setNewsTitle("");
    setNewsCoverImage(null);
    showToast(
      t("squareStudio.toasts.copyContentClearedTitle"),
      t("squareStudio.toasts.copyContentClearedMsg")
    );
  };

  // Clean Markdown draft removing heavy base64 strings and ensuring Binance Square compliance
  const getCleanMarkdownDraft = (draft: string): string => {
    let clean = draft.replace(
      /!\[(.*?)\]\(data:image\/[a-zA-Z0-9.+-]+;base64,[^\)]+\)/g,
      (_match, alt) => `\n\n*(Ảnh minh họa: ${alt || "Chèn hình ảnh tại đây"})*\n\n`
    );
    clean = clean.replace(/^(?:[ \t]*)#{3,6}\s*(.+)$/gm, "## $1");
    clean = clean.replace(/\*{3,}/g, "**");
    return clean.trim();
  };

  const handleCopyMarkdown = async () => {
    if (!hasContent) return;
    try {
      const cleanDraft = getCleanMarkdownDraft(newsDraft);
      if (typeof window !== "undefined" && navigator.clipboard) {
        await navigator.clipboard.writeText(cleanDraft);
      }
      showToast(
        t("squareStudio.toasts.copyMarkdownSuccessTitle", "Đã sao chép Markdown!"),
        t(
          "squareStudio.toasts.copyMarkdownSuccessMsg",
          "Dán vào tab Markdown trên Binance Square để tiêu đề, in đậm và trích dẫn hiển thị đẹp nhất."
        )
      );
      setCopyMenuOpen(false);
    } catch {
      showToast(
        t("squareStudio.toasts.connErrorTitle", "Lỗi"),
        t("squareStudio.toasts.copyClipboardError", "Không thể sao chép vào bộ nhớ đệm.")
      );
    }
  };

  const handleCopyRichText = async () => {
    if (!hasContent) return;
    try {
      const textForHtml = newsDraft.replace(
        /!\[(.*?)\]\(data:image\/[a-zA-Z0-9.+-]+;base64,[^\)]+\)/g,
        (_match, alt) => `\n\n*[Ảnh minh họa: ${alt || "Chèn hình ảnh tại đây"}]*\n\n`
      );
      const cleanMarkdown = getCleanMarkdownDraft(newsDraft);
      const htmlContent = await marked.parse(textForHtml);

      if (typeof window !== "undefined" && navigator.clipboard && window.ClipboardItem) {
        const textBlob = new Blob([cleanMarkdown], { type: "text/plain" });
        const htmlBlob = new Blob([htmlContent], { type: "text/html" });
        await navigator.clipboard.write([
          new ClipboardItem({
            "text/plain": textBlob,
            "text/html": htmlBlob,
          }),
        ]);
      } else {
        await navigator.clipboard.writeText(cleanMarkdown);
      }

      showToast(
        t("squareStudio.toasts.copyRichSuccessTitle", "Đã sao chép Rich Text!"),
        t(
          "squareStudio.toasts.copyRichSuccessMsg",
          "Dán vào tab Soạn thảo (Trực quan) trên Binance Square."
        )
      );
      setCopyMenuOpen(false);
    } catch {
      showToast(
        t("squareStudio.toasts.connErrorTitle", "Lỗi"),
        t("squareStudio.toasts.copyClipboardError", "Không thể sao chép vào bộ nhớ đệm.")
      );
    }
  };

  const handleCopyInlineImage = async (imgSrc: string) => {
    try {
      let writeBlob: Blob;
      if (imgSrc.startsWith("data:image/")) {
        const parts = imgSrc.split(",");
        const mimeMatch = parts[0].match(/:(.*?);/);
        const mime = mimeMatch ? mimeMatch[1] : "image/png";
        const bstr = atob(parts[1]);
        let n = bstr.length;
        const u8arr = new Uint8Array(n);
        while (n--) {
          u8arr[n] = bstr.charCodeAt(n);
        }
        const rawBlob = new Blob([u8arr], { type: mime });

        if (mime !== "image/png") {
          const img = new Image();
          img.src = URL.createObjectURL(rawBlob);
          await new Promise((res) => {
            img.onload = res;
          });
          const canvas = document.createElement("canvas");
          canvas.width = img.naturalWidth || img.width;
          canvas.height = img.naturalHeight || img.height;
          const ctx = canvas.getContext("2d");
          if (ctx) {
            ctx.drawImage(img, 0, 0);
            writeBlob = await new Promise<Blob>((res) =>
              canvas.toBlob((b) => res(b || rawBlob), "image/png")
            );
          } else {
            writeBlob = rawBlob;
          }
        } else {
          writeBlob = rawBlob;
        }
      } else {
        const resp = await fetch(imgSrc);
        const fetchedBlob = await resp.blob();
        if (fetchedBlob.type !== "image/png") {
          const img = new Image();
          img.src = URL.createObjectURL(fetchedBlob);
          await new Promise((res) => {
            img.onload = res;
          });
          const canvas = document.createElement("canvas");
          canvas.width = img.naturalWidth || img.width;
          canvas.height = img.naturalHeight || img.height;
          const ctx = canvas.getContext("2d");
          if (ctx) {
            ctx.drawImage(img, 0, 0);
            writeBlob = await new Promise<Blob>((res) =>
              canvas.toBlob((b) => res(b || fetchedBlob), "image/png")
            );
          } else {
            writeBlob = fetchedBlob;
          }
        } else {
          writeBlob = fetchedBlob;
        }
      }

      if (typeof window !== "undefined" && navigator.clipboard && window.ClipboardItem) {
        await navigator.clipboard.write([
          new ClipboardItem({ "image/png": writeBlob }),
        ]);
        showToast(
          t("squareStudio.toasts.imageCopiedTitle", "Đã sao chép ảnh!"),
          t(
            "squareStudio.toasts.imageCopiedMsg",
            "Đặt con trỏ vào dòng trống giữa 2 đoạn văn trên Binance Square rồi bấm Ctrl+V để dán."
          )
        );
      }
    } catch {
      showToast(t("common.error", "Lỗi"), "Không thể sao chép ảnh vào clipboard.");
    }
  };

  const handleGenerate = async () => {
    await generateNewsArticleAI();
  };

  const handlePublish = async () => {
    await publishNewsArticleNow();
  };

  const handleCoverFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file && file.type.startsWith("image/")) {
      const reader = new FileReader();
      reader.onload = (ev) => {
        const res = ev.target?.result;
        if (typeof res === "string") {
          setNewsCoverImage(res);
          showToast(
            t("squareStudio.toasts.coverPastedTitle"),
            t("squareStudio.toasts.coverPastedMsg")
          );
        }
      };
      reader.readAsDataURL(file);
    }
    if (coverFileInputRef.current) coverFileInputRef.current.value = "";
  };

  const handleCoverPaste = (e: React.ClipboardEvent<HTMLDivElement>) => {
    const items = e.clipboardData?.items;
    if (!items) return;
    for (let i = 0; i < items.length; i++) {
      if (items[i].type.startsWith("image/")) {
        const file = items[i].getAsFile();
        if (!file) continue;
        e.preventDefault();
        const reader = new FileReader();
        reader.onload = (ev) => {
          const res = ev.target?.result;
          if (typeof res === "string") {
            setNewsCoverImage(res);
            showToast(
              t("squareStudio.toasts.coverPastedTitle"),
              t("squareStudio.toasts.coverPastedMsg")
            );
          }
        };
        reader.readAsDataURL(file);
        break;
      }
    }
  };

  const handleCoverDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    const file = e.dataTransfer.files?.[0];
    if (file && file.type.startsWith("image/")) {
      const reader = new FileReader();
      reader.onload = (ev) => {
        const res = ev.target?.result;
        if (typeof res === "string") {
          setNewsCoverImage(res);
          showToast(
            t("squareStudio.toasts.coverPastedTitle"),
            t("squareStudio.toasts.coverPastedMsg")
          );
        }
      };
      reader.readAsDataURL(file);
    }
  };

  const handleSegmentChange = (newVal: string, segIdx: number) => {
    const updated = segments.map((s, idx) =>
      idx === segIdx ? { ...s, value: newVal } : s
    );
    setNewsDraft(serializeSegmentsToDraft(updated));
  };

  const widthLabels: Record<SegmentWidth, string> = {
    original: t("squareStudio.news.widthOriginal", "Gốc"),
    "100%": t("squareStudio.news.widthFull", "Rộng (100%)"),
    "75%": t("squareStudio.news.widthMedium", "Vừa (75%)"),
    "50%": t("squareStudio.news.widthSmall", "Nhỏ (50%)"),
  };

  const getWidthClass = (width?: SegmentWidth) => {
    switch (width) {
      case "100%":
        return "w-full max-w-full";
      case "75%":
        return "w-full max-w-2xl";
      case "50%":
        return "w-full max-w-lg";
      case "original":
      default:
        return "w-full max-w-3xl";
    }
  };

  const handleCaptionChange = (newCaption: string, segIdx: number) => {
    const updated = segments.map((s, idx) =>
      idx === segIdx ? { ...s, alt: newCaption } : s
    );
    setNewsDraft(serializeSegmentsToDraft(updated));
  };

  const handleChangeWidth = (width: SegmentWidth, segIdx: number) => {
    setSegmentWidths((prev) => ({ ...prev, [segIdx]: width }));
    setOpenWidthMenuIdx(null);
  };

  const handleOpenCrop = (idx: number) => {
    setCropTargetIdx(idx);
    setCropAspectRatio("5:2");
    setCropModalOpen(true);
  };

  const handleApplyCrop = () => {
    if (cropTargetIdx === null || cropTargetIdx >= segments.length) return;
    const targetSeg = segments[cropTargetIdx];
    if (targetSeg.type !== "image") return;

    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => {
      let cropW = img.width;
      let cropH = img.height;
      if (cropAspectRatio === "5:2") {
        if (img.width / img.height > 5 / 2) {
          cropW = img.height * (5 / 2);
        } else {
          cropH = img.width / (5 / 2);
        }
      } else if (cropAspectRatio === "16:9") {
        if (img.width / img.height > 16 / 9) {
          cropW = img.height * (16 / 9);
        } else {
          cropH = img.width / (16 / 9);
        }
      } else if (cropAspectRatio === "4:3") {
        if (img.width / img.height > 4 / 3) {
          cropW = img.height * (4 / 3);
        } else {
          cropH = img.width / (4 / 3);
        }
      } else if (cropAspectRatio === "1:1") {
        const minDim = Math.min(img.width, img.height);
        cropW = minDim;
        cropH = minDim;
      }

      const cropX = Math.max(0, (img.width - cropW) / 2);
      const cropY = Math.max(0, (img.height - cropH) / 2);

      const canvas = document.createElement("canvas");
      canvas.width = cropW;
      canvas.height = cropH;
      const ctx = canvas.getContext("2d");
      if (ctx) {
        ctx.drawImage(img, cropX, cropY, cropW, cropH, 0, 0, cropW, cropH);
        const croppedUrl = canvas.toDataURL("image/jpeg", 0.92);
        const updated = segments.map((s, idx) =>
          idx === cropTargetIdx ? { ...s, value: croppedUrl } : s
        );
        setNewsDraft(serializeSegmentsToDraft(updated));
        showToast(
          t("squareStudio.toasts.cropAppliedTitle", "Đã cắt ảnh"),
          t("squareStudio.toasts.cropAppliedMsg", "Hình ảnh đã được cắt theo tỷ lệ đã chọn.")
        );
      }
      setCropModalOpen(false);
      setCropTargetIdx(null);
    };
    img.src = targetSeg.value;
  };

  const handleRemoveImageSegment = (imgIdx: number) => {
    const newSegments = segments.filter((_, idx) => idx !== imgIdx);
    setNewsDraft(serializeSegmentsToDraft(newSegments));
    showToast(
      t("squareStudio.toasts.imageRemovedTitle", "Đã xóa ảnh"),
      t("squareStudio.toasts.imageRemovedMsg", "Ảnh nội dung đã được gỡ khỏi bài viết.")
    );
  };

  const insertInlineImageInSegment = (segIdx: number, cursorPos: number, dataUrl: string) => {
    const currentSegments = parseDraftToSegments(newsDraft);
    const target = currentSegments[segIdx];
    const fullText = target && target.type === "text" ? target.value : "";
    const before = fullText.slice(0, cursorPos).trimEnd();
    const after = fullText.slice(cursorPos).trimStart();

    const newSegments: DraftSegment[] = [];
    for (let i = 0; i < currentSegments.length; i++) {
      if (i === segIdx) {
        if (before || i === 0) {
          newSegments.push({ id: `text-${Date.now()}-1`, type: "text", value: before });
        }
        newSegments.push({ id: `img-${Date.now()}-2`, type: "image", value: dataUrl, alt: "" });
        newSegments.push({ id: `text-${Date.now()}-3`, type: "text", value: after });
      } else {
        newSegments.push(currentSegments[i]);
      }
    }

    setNewsDraft(serializeSegmentsToDraft(newSegments));
    showToast(
      t("squareStudio.toasts.imageAttachedTitle", "Đã chèn ảnh"),
      t("squareStudio.toasts.imageAttachedMsg", "Ảnh đã được chèn vào bài viết. Cuộn xuống để xem tiếp đoạn văn bên dưới.")
    );
  };

  const insertInlineImageAtCursor = (dataUrl: string) => {
    const targetIdx = activeSegmentIndex < segments.length && segments[activeSegmentIndex].type === "text"
      ? activeSegmentIndex
      : segments.length - 1;
    const targetSeg = segments[targetIdx];
    const cursorPos = targetSeg && targetSeg.type === "text" ? targetSeg.value.length : 0;
    insertInlineImageInSegment(targetIdx, cursorPos, dataUrl);
  };

  const handleSegmentPaste = (
    e: React.ClipboardEvent<HTMLTextAreaElement>,
    segIdx: number
  ) => {
    const items = e.clipboardData?.items;
    if (!items) return;

    for (let i = 0; i < items.length; i++) {
      if (items[i].type.startsWith("image/")) {
        const file = items[i].getAsFile();
        if (!file) continue;

        e.preventDefault();
        const target = e.currentTarget;
        const cursorPos = target ? target.selectionStart : 0;

        const reader = new FileReader();
        reader.onload = (ev) => {
          const res = ev.target?.result;
          if (typeof res === "string") {
            insertInlineImageInSegment(segIdx, cursorPos, res);
          }
        };
        reader.readAsDataURL(file);
        return;
      }
    }
  };

  const handleSegmentDrop = (
    e: React.DragEvent<HTMLTextAreaElement>,
    segIdx: number
  ) => {
    const files = e.dataTransfer?.files;
    if (files && files.length > 0) {
      for (let i = 0; i < files.length; i++) {
        if (files[i].type.startsWith("image/")) {
          e.preventDefault();
          const target = e.currentTarget;
          const cursorPos = target ? target.selectionStart : 0;
          const reader = new FileReader();
          reader.onload = (ev) => {
            const res = ev.target?.result;
            if (typeof res === "string") {
              insertInlineImageInSegment(segIdx, cursorPos, res);
            }
          };
          reader.readAsDataURL(files[i]);
          return;
        }
      }
    }
  };

  const handleRawPaste = (e: React.ClipboardEvent<HTMLTextAreaElement>) => {
    const items = e.clipboardData?.items;
    if (!items) return;
    for (let i = 0; i < items.length; i++) {
      if (items[i].type.startsWith("image/")) {
        const file = items[i].getAsFile();
        if (!file) continue;
        e.preventDefault();
        const target = e.currentTarget;
        const start = target ? target.selectionStart : newsDraft.length;
        const end = target ? target.selectionEnd : newsDraft.length;
        const reader = new FileReader();
        reader.onload = (ev) => {
          const res = ev.target?.result;
          if (typeof res === "string") {
            const placeholder = `\n\n![Image](${res})\n\n`;
            setNewsDraft(newsDraft.slice(0, start) + placeholder + newsDraft.slice(end));
            showToast(
              t("squareStudio.toasts.imageAttachedTitle", "Đã chèn ảnh"),
              t("squareStudio.toasts.imageAttachedMsg", "Hình ảnh đã được chèn vào vị trí con trỏ.")
            );
          }
        };
        reader.readAsDataURL(file);
        return;
      }
    }
  };

  const handleRawDrop = (e: React.DragEvent<HTMLTextAreaElement>) => {
    const files = e.dataTransfer?.files;
    if (files && files.length > 0) {
      for (let i = 0; i < files.length; i++) {
        if (files[i].type.startsWith("image/")) {
          e.preventDefault();
          const target = e.currentTarget;
          const start = target ? target.selectionStart : newsDraft.length;
          const end = target ? target.selectionEnd : newsDraft.length;
          const reader = new FileReader();
          reader.onload = (ev) => {
            const res = ev.target?.result;
            if (typeof res === "string") {
              const placeholder = `\n\n![Image](${res})\n\n`;
              setNewsDraft(newsDraft.slice(0, start) + placeholder + newsDraft.slice(end));
              showToast(
                t("squareStudio.toasts.imageAttachedTitle", "Đã chèn ảnh"),
                t("squareStudio.toasts.imageAttachedMsg", "Hình ảnh đã được chèn vào vị trí con trỏ.")
              );
            }
          };
          reader.readAsDataURL(files[i]);
          return;
        }
      }
    }
  };

  const handleInlineFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file && file.type.startsWith("image/")) {
      const reader = new FileReader();
      reader.onload = (ev) => {
        const res = ev.target?.result;
        if (typeof res === "string") {
          insertInlineImageAtCursor(res);
        }
      };
      reader.readAsDataURL(file);
    }
    if (inlineFileInputRef.current) inlineFileInputRef.current.value = "";
  };

  const handleModeChange = (mode: NewsSelectionMode) => {
    setNewsSelectionMode(mode);
  };

  const handleSearchToken = () => {
    const norm = normalizeTokenSymbol(tokenInput);
    setNewsTokenSymbol(norm || "ETH");
    fetchNewsTopics(true);
  };

  const isVerified = Boolean(
    currentStory &&
      (currentStory.verification_status === "verified" || currentStory.verified_source_count >= 2)
  );

  const getFormatLabel = (fmt: string | null): string => {
    if (!fmt) return "";
    switch (fmt) {
      case "breaking":
        return t("squareStudio.news.formatBreaking", "Breaking");
      case "explainer":
        return t("squareStudio.news.formatExplainer", "Explainer");
      case "data_driven":
        return t("squareStudio.news.formatDataDriven", "Data-Driven");
      case "what_to_watch":
        return t("squareStudio.news.formatWhatToWatch", "What to Watch");
      default:
        return fmt;
    }
  };

  const isTokenEmpty =
    newsSelectionMode === "token" &&
    (newsTopics.length === 0 || newsEmptyReason === "no_recent_news_for_symbol");

  return (
    <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 shadow-xs flex flex-col h-full min-h-0 overflow-hidden">
      {/* Top Header - Streamlined, Concise */}
      <div className="shrink-0 flex items-center justify-between gap-3 mb-2.5 pb-2.5 border-b border-slate-100 dark:border-slate-800">
        <div className="flex items-center gap-2 min-w-0">
          <div className="w-7 h-7 rounded-lg bg-blue-500/10 border border-blue-400/30 flex items-center justify-center text-blue-600 dark:text-blue-400 font-medium shrink-0">
            <BookOpen className="w-3.5 h-3.5" />
          </div>
          <div className="flex items-center gap-2 min-w-0">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              {t("squareStudio.news.editorTitle", "News Analysis Studio")}
            </h3>
            {hasContent && currentStory && (
              <>
                <span
                  className={`shrink-0 inline-flex items-center gap-1 px-2 py-0.5 rounded-full font-medium text-2xs border ${
                    isVerified
                      ? "bg-emerald-50 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 border-emerald-300/80 dark:border-emerald-700"
                      : "bg-amber-50 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 border-amber-300/80 dark:border-amber-700"
                  }`}
                >
                  {isVerified ? (
                    <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                  ) : (
                    <AlertTriangle className="w-3 h-3 text-amber-600" />
                  )}
                  <span>{currentStory.badge_text || (isVerified ? t("squareStudio.news.crossVerified") : t("squareStudio.news.singleSource"))}</span>
                </span>
                <span className="text-xs text-slate-600 dark:text-slate-400 truncate max-w-sm hidden sm:inline font-medium" title={currentStory.title}>
                  • {currentStory.title}
                </span>
              </>
            )}
          </div>
        </div>

        {/* Stats & Metadata Badges */}
        <div className="flex items-center gap-2 text-2xs">
          <span className="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700 flex items-center gap-1.5">
            <FileText className="w-3 h-3 text-blue-500" />
            <strong className="tabular-nums font-semibold">{wordCount}</strong>
            <span>{t("squareStudio.editor.wordsUnit")}</span>
          </span>
          <span className="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700 flex items-center gap-1.5">
            <Clock className="w-3 h-3 text-amber-500" />
            <strong className="tabular-nums font-semibold">{readingTime}</strong>
            <span>{t("squareStudio.news.minRead")}</span>
          </span>
        </div>
      </div>

      {/* 3-Mode Selector Toolbar */}
      <div className="shrink-0 flex flex-wrap items-center justify-between gap-2.5 mb-2.5 pb-2.5 border-b border-slate-100 dark:border-slate-800">
        <div className="flex items-center gap-1.5 p-1 bg-slate-100 dark:bg-slate-800 rounded-xl">
          <button
            type="button"
            data-testid="mode-hot-btn"
            onClick={() => handleModeChange("hot")}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
              newsSelectionMode === "hot"
                ? "bg-white dark:bg-slate-900 text-blue-600 dark:text-blue-400 shadow-2xs"
                : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200"
            }`}
          >
            <Flame className="w-3.5 h-3.5 text-orange-500" />
            <span>{t("squareStudio.news.modeHot", "Hot News")}</span>
          </button>

          <button
            type="button"
            data-testid="mode-token-btn"
            onClick={() => handleModeChange("token")}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
              newsSelectionMode === "token"
                ? "bg-white dark:bg-slate-900 text-blue-600 dark:text-blue-400 shadow-2xs"
                : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200"
            }`}
          >
            <Coins className="w-3.5 h-3.5 text-emerald-500" />
            <span>{t("squareStudio.news.modeToken", "Theo token")}</span>
          </button>

          <button
            type="button"
            data-testid="mode-category-btn"
            onClick={() => handleModeChange("category")}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
              newsSelectionMode === "category"
                ? "bg-white dark:bg-slate-900 text-blue-600 dark:text-blue-400 shadow-2xs"
                : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200"
            }`}
          >
            <Filter className="w-3.5 h-3.5 text-indigo-500" />
            <span>{t("squareStudio.news.modeCategory", "Theo chủ đề")}</span>
          </button>
        </div>

        {/* Secondary Mode Controls: Token input or Category Select */}
        {newsSelectionMode === "token" && (
          <div className="flex items-center gap-2">
            <div className="relative flex items-center">
              <input
                type="text"
                data-testid="news-token-input"
                value={tokenInput}
                onChange={(e) => setTokenInput(e.target.value.toUpperCase())}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    handleSearchToken();
                  }
                }}
                placeholder={t("squareStudio.news.tokenInputPlaceholder", "Enter symbol (e.g. ETH, BTC)...")}
                className="w-44 sm:w-56 px-3 py-1.5 bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 rounded-xl text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:border-blue-400 font-medium placeholder:font-normal"
              />
            </div>
            <button
              type="button"
              data-testid="news-token-search-btn"
              onClick={handleSearchToken}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold shadow-2xs transition-all cursor-pointer"
            >
              <Search className="w-3.5 h-3.5" />
              <span>{t("squareStudio.news.searchTokenBtn", "Tìm kiếm")}</span>
            </button>
          </div>
        )}

        {newsSelectionMode === "category" && (
          <div className="flex items-center gap-2">
            <label className="text-2xs font-medium text-slate-500 dark:text-slate-400">
              {t("squareStudio.news.categorySelectLabel", "Chủ đề")}:
            </label>
            <select
              data-testid="news-category-select"
              value={newsConfig.selectedTopicCategory}
              onChange={(e) => {
                const cat = e.target.value as NewsTopicCategory;
                setNewsConfig({ selectedTopicCategory: cat });
              }}
              className="px-3 py-1.5 bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 rounded-xl text-xs text-slate-900 dark:text-slate-100 font-medium focus:outline-none focus:border-blue-400 cursor-pointer"
            >
              {TOPIC_CATEGORIES.map((cat) => (
                <option key={cat.id} value={cat.id}>
                  {t(cat.labelKey)}
                </option>
              ))}
            </select>
          </div>
        )}
      </div>

      {/* Duplicate Risk Warning */}
      {newsDuplicateRisk && (
        <div
          data-testid="news-duplicate-risk-banner"
          className="shrink-0 mb-2.5 px-3 py-2 rounded-xl bg-amber-50 dark:bg-amber-950/50 border border-amber-300 dark:border-amber-700/70 flex items-center gap-2.5 text-xs text-amber-900 dark:text-amber-200"
        >
          <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
          <span>
            {t("squareStudio.news.duplicateRiskWarning", {
              title: newsDuplicateRisk.similar_title,
              similarity: Math.round(newsDuplicateRisk.similarity * 100),
            })}
          </span>
        </div>
      )}

      {/* Token Empty State Warning */}
      {isTokenEmpty && (
        <div
          data-testid="news-token-empty-banner"
          className="shrink-0 mb-3 p-4 rounded-xl bg-amber-50/80 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/60 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs"
        >
          <div className="flex items-center gap-2.5 text-amber-800 dark:text-amber-300">
            <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
            <span className="font-medium">
              {t("squareStudio.news.noTokenNews", {
                symbol: normalizeTokenSymbol(newsTokenSymbol) || "token",
              })}
            </span>
          </div>
          <button
            type="button"
            data-testid="switch-to-token-analysis-btn"
            onClick={() => setStudioMode("token")}
            className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-700 text-white font-semibold text-xs transition shadow-2xs cursor-pointer shrink-0"
          >
            <span>{t("squareStudio.news.switchToTokenAnalysis", "Chuyển sang Token Analysis")}</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Actions Toolbar */}
      <div className="shrink-0 flex flex-wrap items-center justify-between gap-2.5 mb-2.5">
        <div className="flex flex-wrap items-center gap-2">
          {/* AI Generate Button */}
          <button
            type="button"
            disabled={isGeneratingNews || isTokenEmpty}
            onClick={handleGenerate}
            className="flex items-center gap-2 px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold shadow-xs hover:shadow-md transition-all cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
          >
            {isGeneratingNews ? (
              <RefreshCw className="w-4 h-4 animate-spin text-white" />
            ) : (
              <Sparkles className="w-4 h-4 text-amber-300" />
            )}
            <span>
              {isGeneratingNews
                ? t("squareStudio.news.synthesizing")
                : hasContent
                ? t("squareStudio.news.aiRegenerateBtn")
                : t("squareStudio.news.aiGenerateBtn")}
            </span>
          </button>

          {/* Shuffle / Next Diverse Topic Button */}
          <button
            type="button"
            disabled={isGeneratingNews || newsTopics.length === 0}
            onClick={shuffleNewsTopic}
            className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700 text-xs font-medium shadow-2xs transition-all cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
            title={t("squareStudio.news.shuffleTopicTooltip")}
          >
            <Shuffle className="w-3.5 h-3.5 text-blue-500" />
            <span>{t("squareStudio.news.shuffleTopicBtn")}</span>
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Clear Button */}
          <button
            type="button"
            onClick={handleClear}
            disabled={!canClear}
            className={`p-2.5 rounded-xl border transition-colors shadow-2xs text-xs flex items-center gap-1.5 font-normal ${
              canClear
                ? "bg-slate-100 dark:bg-slate-800 hover:bg-rose-50 dark:hover:bg-rose-950/40 hover:text-rose-600 dark:hover:text-rose-400 hover:border-rose-200 dark:border-rose-800 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 cursor-pointer"
                : "bg-slate-50 dark:bg-slate-900 border-slate-200/50 dark:border-slate-800/50 text-slate-400 dark:text-slate-600 cursor-not-allowed opacity-50"
            }`}
            title={t("squareStudio.news.clearContentTooltip")}
          >
            <Trash2 className="w-4 h-4" />
            <span>{t("squareStudio.news.clearBtn")}</span>
          </button>

          {/* Copy Button with Format Dropdown */}
          <div className="relative">
            <div className="flex items-center">
              <button
                type="button"
                data-testid="copy-news-btn"
                onClick={handleCopyMarkdown}
                disabled={!hasContent}
                className={`p-2.5 rounded-l-xl border-y border-l transition-colors shadow-2xs text-xs flex items-center gap-1.5 font-normal ${
                  hasContent
                    ? "bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:text-slate-900 cursor-pointer"
                    : "bg-slate-50 dark:bg-slate-900 border-slate-200/50 dark:border-slate-800/50 text-slate-400 dark:text-slate-600 cursor-not-allowed opacity-50"
                }`}
                title="Sao chép Markdown chuẩn để dán vào tab Markdown của Binance Square"
              >
                <Copy className="w-4 h-4 text-blue-500" />
                <span>{t("squareStudio.editor.copyBtn", "Sao chép")}</span>
              </button>
              <button
                type="button"
                data-testid="copy-news-options-btn"
                onClick={() => setCopyMenuOpen((prev) => !prev)}
                disabled={!hasContent}
                className={`p-2.5 rounded-r-xl border transition-colors shadow-2xs text-xs flex items-center justify-center ${
                  hasContent
                    ? "bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 border-slate-200 dark:border-slate-700 text-slate-500 dark:text-slate-400 cursor-pointer"
                    : "bg-slate-50 dark:bg-slate-900 border-slate-200/50 dark:border-slate-800/50 text-slate-400 dark:text-slate-600 cursor-not-allowed opacity-50"
                }`}
                title="Tùy chọn sao chép"
              >
                <ChevronDown className="w-3.5 h-3.5" />
              </button>
            </div>

            {copyMenuOpen && hasContent && (
              <div className="absolute right-0 top-full mt-1.5 w-64 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl shadow-xl py-1.5 z-40 flex flex-col text-xs">
                <button
                  type="button"
                  onClick={handleCopyMarkdown}
                  className="px-3.5 py-2 text-left flex items-start gap-2.5 hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer"
                >
                  <Copy className="w-4 h-4 text-blue-500 shrink-0 mt-0.5" />
                  <div>
                    <div className="font-semibold text-slate-800 dark:text-slate-200">Sao chép Markdown</div>
                    <div className="text-2xs text-slate-600 dark:text-slate-400">Khuyên dùng — Dán vào tab Markdown của Square</div>
                  </div>
                </button>
                <div className="h-px bg-slate-100 dark:bg-slate-800 my-1" />
                <button
                  type="button"
                  onClick={handleCopyRichText}
                  className="px-3.5 py-2 text-left flex items-start gap-2.5 hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer"
                >
                  <Eye className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
                  <div>
                    <div className="font-semibold text-slate-800 dark:text-slate-200">Sao chép Rich Text</div>
                    <div className="text-2xs text-slate-600 dark:text-slate-400">Dán vào tab Trực quan (đã tách ảnh an toàn)</div>
                  </div>
                </button>
              </div>
            )}
          </div>

          {/* Submit / Publish Button */}
          <button
            type="button"
            data-testid="publish-news-btn"
            onClick={handlePublish}
            disabled={isPublishingNews || !hasContent || !newsTitle.trim()}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold shadow-xs hover:shadow-md transition-all cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
            title={t("squareStudio.news.publishArticleTooltip", "Đăng bài viết dài lên Binance Square qua OpenAPI")}
          >
            {isPublishingNews ? (
              <RefreshCw className="w-3.5 h-3.5 animate-spin text-white" />
            ) : (
              <Send className="w-3.5 h-3.5 text-white" />
            )}
            <span>
              {isPublishingNews
                ? t("squareStudio.news.publishingArticle", "Đang đăng...")
                : t("squareStudio.news.publishArticleBtn", "Đăng lên Square")}
            </span>
          </button>
        </div>
      </div>

      {/* Active Story Banner */}
      {currentStory && (
        <div className="shrink-0 mb-2.5 px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700/80 flex flex-col gap-2 text-xs">
          <div className="flex items-center justify-between gap-3 flex-wrap">
            <div className="flex items-center gap-2 min-w-0 flex-1">
              <span className="text-2xs font-semibold text-blue-600 dark:text-blue-400 shrink-0">
                {t("squareStudio.news.activeTopicLabel", "Selected Topic:")}
              </span>
              <span className="font-semibold text-slate-800 dark:text-slate-200 truncate block text-xs" title={currentStory.title}>
                {currentStory.title}
              </span>
            </div>

            {/* Badges: Hot Score, Format, Verified, Already Written */}
            <div className="flex items-center gap-2 shrink-0 flex-wrap">
              {/* Hot Score Badge */}
              <span
                data-testid="topic-hot-score-badge"
                title={t("squareStudio.news.hotScoreTooltip", "Hotness score based on publisher tier, recency, and market momentum")}
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-2xs font-semibold bg-orange-50 dark:bg-orange-950/60 text-orange-700 dark:text-orange-300 border border-orange-200 dark:border-orange-800 cursor-help"
              >
                <Flame className="w-3 h-3 text-orange-500" />
                <span>🔥 Hot: {currentStory.hot_score != null ? currentStory.hot_score.toFixed(1) : "0.0"}</span>
                <Info className="w-2.5 h-2.5 text-orange-400" />
              </span>

              {/* Format Badge */}
              {newsArticleFormat && (
                <span
                  data-testid="topic-format-badge"
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-2xs font-semibold bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-800"
                >
                  <FileText className="w-3 h-3 text-blue-500" />
                  <span>{t("squareStudio.news.formatLabel", { format: getFormatLabel(newsArticleFormat) })}</span>
                </span>
              )}

              {/* Already Written Badge */}
              {currentStory.already_written && (
                <span
                  data-testid="topic-already-written-badge"
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-2xs font-semibold bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300 border border-slate-300 dark:border-slate-600"
                >
                  <Clock className="w-3 h-3 text-slate-500" />
                  <span>
                    {t("squareStudio.news.writtenAt", {
                      time: currentStory.written_at
                        ? new Date(currentStory.written_at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })
                        : "",
                    })}
                  </span>
                </span>
              )}

              {/* Verification Badge */}
              <span
                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-2xs font-medium border ${
                  isVerified
                    ? "bg-emerald-50 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 border-emerald-300/80 dark:border-emerald-700"
                    : "bg-amber-50 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 border-amber-300/80 dark:border-amber-700"
                }`}
              >
                {isVerified ? (
                  <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                ) : (
                  <AlertTriangle className="w-3 h-3 text-amber-600" />
                )}
                <span>
                  {currentStory.badge_text ||
                    (isVerified ? t("squareStudio.news.crossVerified") : t("squareStudio.news.singleSource"))}
                </span>
              </span>
            </div>
          </div>
        </div>
      )}

      {/* Cover Image Upload & Paste Area (5:2 ratio) */}
      <div className="shrink-0 mb-2.5">
        {newsCoverImage ? (
          <div className="relative w-full aspect-[5/2] max-h-36 sm:max-h-40 rounded-xl overflow-hidden border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 group">
            <img
              src={newsCoverImage}
              alt="Cover"
              className="w-full h-full object-cover"
            />
            <div className="absolute inset-0 bg-black/45 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-2">
              <button
                type="button"
                onClick={() => coverFileInputRef.current?.click()}
                className="px-3 py-1.5 rounded-lg bg-white/95 hover:bg-white text-slate-800 text-xs font-semibold shadow-xs flex items-center gap-1.5 transition cursor-pointer"
              >
                <ImageIcon className="w-3.5 h-3.5 text-blue-600" />
                <span>{t("squareStudio.news.changeCover", "Thay đổi ảnh")}</span>
              </button>
              <button
                type="button"
                onClick={() => setNewsCoverImage(null)}
                className="px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold shadow-xs flex items-center gap-1.5 transition cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>{t("squareStudio.news.removeCover", "Xóa ảnh bìa")}</span>
              </button>
            </div>
            <span className="absolute bottom-2 left-2 px-2 py-0.5 rounded bg-black/60 text-white text-2xs font-medium backdrop-blur-xs">
              {t("squareStudio.news.coverImageTitle", "Tỷ lệ chuẩn 5:2")}
            </span>
          </div>
        ) : (
          <div
            tabIndex={0}
            data-testid="cover-dropzone"
            onClick={() => coverFileInputRef.current?.click()}
            onPaste={handleCoverPaste}
            onDragOver={(e) => e.preventDefault()}
            onDrop={handleCoverDrop}
            className="w-full h-20 sm:h-24 rounded-xl border-2 border-dashed border-slate-200 dark:border-slate-700 hover:border-blue-400 dark:hover:border-blue-500 bg-slate-50/50 dark:bg-slate-800/30 hover:bg-slate-100/50 dark:hover:bg-slate-800/60 transition-all flex flex-col items-center justify-center cursor-pointer p-3 text-center focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500"
          >
            <div className="flex items-center gap-1.5 text-slate-700 dark:text-slate-300 font-medium text-xs mb-0.5">
              <ImageIcon className="w-3.5 h-3.5 text-blue-500" />
              <span>{t("squareStudio.news.coverImageTitle", "Tải lên ảnh bìa (Tỷ lệ chuẩn 5:2)")}</span>
            </div>
            <p className="text-2xs text-slate-400 dark:text-slate-500">
              {t("squareStudio.news.coverImageTip", "Hỗ trợ JPG, PNG, WebP • Nhấp chọn file, kéo thả hoặc click vào đây rồi nhấn Ctrl + V để dán")}
            </p>
          </div>
        )}
        <input
          ref={coverFileInputRef}
          type="file"
          data-testid="cover-file-input"
          accept="image/*"
          className="hidden"
          onChange={handleCoverFileChange}
        />
        <input
          ref={inlineFileInputRef}
          type="file"
          data-testid="inline-file-input"
          accept="image/*"
          className="hidden"
          onChange={handleInlineFileChange}
        />
      </div>

      {/* Article Title Input */}
      <div className="shrink-0 mb-2.5">
        <input
          type="text"
          data-testid="news-title-input"
          value={newsTitle}
          onChange={(e) => setNewsTitle(e.target.value)}
          placeholder={t("squareStudio.news.articleTitlePlaceholder", "Thêm tiêu đề bài viết của bạn (VD: Bitcoin vượt đỉnh 100K...)")}
          className="w-full px-3.5 py-2 bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 rounded-xl text-xs sm:text-sm font-semibold text-slate-900 dark:text-slate-100 placeholder:text-slate-400 placeholder:font-normal focus:outline-none focus:border-blue-400 focus:bg-white dark:focus:bg-slate-800 transition-colors"
        />
      </div>

      {/* Editor Sub-Bar: Mode Switch (Visual vs Markdown vs Preview) + Insert Image */}
      <div className="shrink-0 flex items-center justify-between gap-2 mb-1.5 px-0.5">
        <div className="flex items-center gap-1 p-0.5 bg-slate-100 dark:bg-slate-800 rounded-lg">
          <button
            type="button"
            data-testid="view-edit-btn"
            onClick={() => setViewMode("edit")}
            className={`flex items-center gap-1 px-2.5 py-1 rounded-md text-2xs font-semibold transition cursor-pointer ${
              viewMode === "edit"
                ? "bg-white dark:bg-slate-900 text-blue-600 dark:text-blue-400 shadow-2xs"
                : "text-slate-500 hover:text-slate-800 dark:hover:text-slate-200"
            }`}
          >
            <Sparkles className="w-3 h-3 text-blue-500" />
            <span>{t("squareStudio.news.tabVisual", "Soạn thảo (Trực quan)")}</span>
          </button>
          <button
            type="button"
            data-testid="view-raw-btn"
            onClick={() => setViewMode("markdown")}
            className={`flex items-center gap-1 px-2.5 py-1 rounded-md text-2xs font-semibold transition cursor-pointer ${
              viewMode === "markdown"
                ? "bg-white dark:bg-slate-900 text-blue-600 dark:text-blue-400 shadow-2xs"
                : "text-slate-500 hover:text-slate-800 dark:hover:text-slate-200"
            }`}
          >
            <FileText className="w-3 h-3" />
            <span>{t("squareStudio.news.tabRawMarkdown", "Mã Markdown")}</span>
          </button>
          <button
            type="button"
            data-testid="view-preview-btn"
            onClick={() => setViewMode("preview")}
            className={`flex items-center gap-1 px-2.5 py-1 rounded-md text-2xs font-semibold transition cursor-pointer ${
              viewMode === "preview"
                ? "bg-white dark:bg-slate-900 text-blue-600 dark:text-blue-400 shadow-2xs"
                : "text-slate-500 hover:text-slate-800 dark:hover:text-slate-200"
            }`}
          >
            <Eye className="w-3 h-3" />
            <span>{t("squareStudio.news.tabPreview", "Xem trước (Preview)")}</span>
          </button>
        </div>

        {viewMode !== "preview" && (
          <div className="flex items-center gap-2">
            <span className="hidden sm:inline text-2xs text-slate-400 dark:text-slate-500 italic">
              {t("squareStudio.news.pasteImageInlineHint", "Đặt con trỏ và nhấn Ctrl + V để dán ảnh vào bài")}
            </span>
            <button
              type="button"
              data-testid="insert-inline-image-btn"
              onClick={() => inlineFileInputRef.current?.click()}
              className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700 text-2xs font-medium transition cursor-pointer"
              title={t("squareStudio.news.insertImageTooltip", "Chèn ảnh vào vị trí con trỏ")}
            >
              <ImageIcon className="w-3 h-3 text-blue-500" />
              <span>{t("squareStudio.news.insertImageBtn", "Chèn ảnh")}</span>
            </button>
          </div>
        )}
      </div>

      {/* Binance Square Formatting Tip Banner */}
      <div className="shrink-0 mb-2 px-3 py-1.5 rounded-xl bg-blue-50/70 dark:bg-blue-950/30 border border-blue-200/60 dark:border-blue-800/40 text-2xs text-blue-700 dark:text-blue-300 flex items-center gap-2">
        <Info className="w-3.5 h-3.5 text-blue-500 shrink-0" />
        <span className="leading-tight">
          <strong>Mẹo Binance Square:</strong> Dán vào tab <strong>Markdown</strong> để tiêu đề, in đậm và trích dẫn hiển thị đẹp nhất. Bấm <strong>Copy ảnh</strong> trên từng hình để dán xen kẽ giữa các đoạn văn.
        </span>
      </div>

      {/* Main Draft Editor / Preview Area */}
      <div className="flex-1 min-h-0 flex flex-col mb-3">
        {viewMode === "edit" ? (
          segments.length === 1 && segments[0].type === "text" ? (
            <textarea
              ref={textareaRef}
              data-testid="news-draft-textarea"
              value={segments[0].value}
              onChange={(e) => handleSegmentChange(e.target.value, 0)}
              onPaste={(e) => handleSegmentPaste(e, 0)}
              onDrop={(e) => handleSegmentDrop(e, 0)}
              onDragOver={(e) => e.preventDefault()}
              onFocus={() => setActiveSegmentIndex(0)}
              placeholder={t("squareStudio.news.emptyEditorTip")}
              className="w-full flex-1 min-h-[220px] p-4 bg-slate-50/60 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-700 rounded-xl text-xs sm:text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 leading-relaxed font-sans focus:outline-none focus:border-blue-400 dark:focus:border-blue-500 focus:bg-white dark:focus:bg-slate-800 transition-colors resize-none overflow-y-auto"
            />
          ) : (
            <div className="w-full flex-1 min-h-[260px] p-4 bg-slate-50/60 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-700 rounded-xl overflow-y-auto flex flex-col space-y-3">
              {segments.map((seg, idx) => {
                if (seg.type === "image") {
                  const segWidth = segmentWidths[idx] || seg.width || "original";
                  return (
                    <figure
                      key={seg.id}
                      className={`relative my-2 group flex flex-col items-center mx-auto transition-all ${getWidthClass(segWidth)}`}
                    >
                      {/* Floating overlay image container */}
                      <div className="relative w-full rounded-2xl overflow-hidden bg-slate-900 border border-slate-200/60 dark:border-slate-800 shadow-sm">
                        {/* Top-Left: Crop & Width Controls Pill */}
                        <div className="absolute top-3 left-3 z-10 flex items-center gap-1.5 bg-black/65 hover:bg-black/80 backdrop-blur-md text-white rounded-lg px-2.5 py-1 text-2xs font-medium transition shadow-sm border border-white/10">
                          {/* Copy Image Button */}
                          <button
                            type="button"
                            onClick={() => handleCopyInlineImage(seg.value)}
                            className="flex items-center gap-1 text-emerald-300 hover:text-emerald-200 transition cursor-pointer font-medium"
                            title="Sao chép ảnh này vào clipboard để dán xen kẽ giữa các đoạn văn trên Binance Square"
                          >
                            <Copy className="w-3 h-3 text-emerald-400" />
                            <span>Copy ảnh</span>
                          </button>

                          <span className="text-white/30">|</span>

                          <button
                            type="button"
                            data-testid="inline-crop-btn"
                            onClick={() => handleOpenCrop(idx)}
                            className="flex items-center gap-1 hover:text-blue-300 transition cursor-pointer"
                            title={t("squareStudio.news.cropTitle", "Cắt ảnh")}
                          >
                            <Crop className="w-3 h-3" />
                            <span>{t("squareStudio.news.cropBtn", "Crop")}</span>
                          </button>

                          <span className="text-white/30">|</span>

                          <div className="relative">
                            <button
                              type="button"
                              onClick={() => setOpenWidthMenuIdx(openWidthMenuIdx === idx ? null : idx)}
                              className="flex items-center gap-1 hover:text-blue-300 transition cursor-pointer"
                            >
                              <span>{t("squareStudio.news.widthLabel", "Width:")} {widthLabels[segWidth]}</span>
                              <ChevronDown className="w-2.5 h-2.5" />
                            </button>

                            {openWidthMenuIdx === idx && (
                              <div className="absolute left-0 top-full mt-1.5 w-32 bg-slate-900/95 border border-slate-700/80 rounded-lg shadow-xl backdrop-blur-md py-1 z-30 flex flex-col text-2xs">
                                {(["original", "100%", "75%", "50%"] as SegmentWidth[]).map((wKey) => (
                                  <button
                                    key={wKey}
                                    type="button"
                                    onClick={() => handleChangeWidth(wKey, idx)}
                                    className={`px-3 py-1.5 text-left flex items-center justify-between hover:bg-white/10 transition cursor-pointer ${
                                      segWidth === wKey ? "text-blue-400 font-semibold" : "text-white"
                                    }`}
                                  >
                                    <span>{widthLabels[wKey]}</span>
                                    {segWidth === wKey && <CheckCircle2 className="w-2.5 h-2.5" />}
                                  </button>
                                ))}
                              </div>
                            )}
                          </div>
                        </div>

                        {/* Top-Right: Circular Close/Delete Button */}
                        <button
                          type="button"
                          onClick={() => handleRemoveImageSegment(idx)}
                          className="absolute top-3 right-3 z-10 w-7 h-7 rounded-full bg-black/65 hover:bg-red-600/90 backdrop-blur-md text-white flex items-center justify-center transition shadow-sm border border-white/10 cursor-pointer"
                          title={t("squareStudio.news.removeImageTitle", "Xóa ảnh này")}
                          aria-label={t("common.delete", "Xóa ảnh")}
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>

                        {/* Rendered Visual Image */}
                        <img
                          src={seg.value}
                          alt={seg.alt || "Article graphic"}
                          className="w-full h-auto object-contain max-h-60 sm:max-h-72 select-none block mx-auto"
                        />
                      </div>

                      {/* Centered Caption Underneath */}
                      <div className="w-full flex justify-center mt-2 px-4">
                        <input
                          type="text"
                          value={seg.alt || ""}
                          onChange={(e) => handleCaptionChange(e.target.value, idx)}
                          placeholder={t("squareStudio.news.captionPlaceholder", "Viết chú thích")}
                          className="w-full max-w-md text-center text-xs text-slate-500 dark:text-slate-400 placeholder:text-slate-400/70 dark:placeholder:text-slate-500 bg-transparent border-none focus:outline-none focus:ring-0 py-1 italic hover:placeholder:text-slate-500 transition-colors"
                        />
                      </div>
                    </figure>
                  );
                }

                return (
                  <div
                    key={seg.id}
                    className="flex flex-col bg-slate-50/80 dark:bg-slate-800/40 border border-slate-200/90 dark:border-slate-700/80 rounded-xl p-3 focus-within:border-blue-400 dark:focus-within:border-blue-500 focus-within:bg-white dark:focus-within:bg-slate-800/80 transition-all shadow-2xs"
                  >
                    <div className="flex items-center justify-between text-2xs text-slate-400 dark:text-slate-500 mb-1 select-none">
                      <span className="flex items-center gap-1 font-medium text-slate-600 dark:text-slate-300">
                        <FileText className="w-3 h-3 text-blue-500" />
                        <span>
                          {idx === 0
                            ? t("squareStudio.news.segFirst", "Đoạn văn mở đầu")
                            : t("squareStudio.news.segContinuation", "Đoạn văn tiếp theo (sau ảnh)")}
                        </span>
                      </span>
                      <span className="tabular-nums">
                        {seg.value.trim().length > 0 ? `${seg.value.trim().split(/\s+/).length} từ` : "Chưa có nội dung"}
                      </span>
                    </div>
                    <textarea
                      ref={idx === 0 ? textareaRef : undefined}
                      data-testid={idx === 0 ? "news-draft-textarea" : `news-draft-textarea-${idx}`}
                      value={seg.value}
                      onChange={(e) => handleSegmentChange(e.target.value, idx)}
                      onPaste={(e) => handleSegmentPaste(e, idx)}
                      onDrop={(e) => handleSegmentDrop(e, idx)}
                      onDragOver={(e) => e.preventDefault()}
                      onFocus={() => setActiveSegmentIndex(idx)}
                      placeholder={
                        idx === 0
                          ? t("squareStudio.news.emptyEditorTip")
                          : t("squareStudio.news.continueWritingTip", "Tiếp tục viết nội dung...")
                      }
                      rows={Math.max(3, seg.value.split("\n").length)}
                      className="w-full bg-transparent text-xs sm:text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 leading-relaxed font-sans focus:outline-none resize-y min-h-[60px]"
                    />
                  </div>
                );
              })}
            </div>
          )
        ) : viewMode === "markdown" ? (
          <textarea
            ref={textareaRef}
            data-testid="news-draft-textarea"
            value={newsDraft}
            onChange={(e) => setNewsDraft(e.target.value)}
            onPaste={handleRawPaste}
            onDrop={handleRawDrop}
            onDragOver={(e) => e.preventDefault()}
            placeholder={t("squareStudio.news.emptyEditorTip")}
            className="w-full flex-1 min-h-[220px] p-4 bg-slate-50/60 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-700 rounded-xl text-xs sm:text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 leading-relaxed font-sans focus:outline-none focus:border-blue-400 dark:focus:border-blue-500 focus:bg-white dark:focus:bg-slate-800 transition-colors resize-none overflow-y-auto"
          />
        ) : (
          <div
            data-testid="news-preview-area"
            className="w-full flex-1 min-h-[220px] p-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl overflow-y-auto text-xs sm:text-sm text-slate-900 dark:text-slate-100 leading-relaxed"
          >
            {newsCoverImage && (
              <div className="mb-4 rounded-xl overflow-hidden aspect-[5/2] max-h-48 w-full bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
                <img src={newsCoverImage} alt="Cover Preview" className="w-full h-full object-cover" />
              </div>
            )}
            {newsTitle && (
              <h1 className="text-base sm:text-lg font-bold text-slate-900 dark:text-slate-100 mb-3 border-b border-slate-100 dark:border-slate-800 pb-2">
                {newsTitle}
              </h1>
            )}
            {hasContent ? (
              // react-markdown never renders raw HTML from the draft (it comes from crawled news via the LLM).
              <div className="prose prose-sm dark:prose-invert max-w-none space-y-2.5 [&_img]:rounded-xl [&_img]:max-h-80 [&_img]:w-auto [&_img]:my-2 [&_h2]:text-sm [&_h2]:font-bold [&_h3]:text-xs [&_h3]:font-bold [&_p]:text-xs [&_p]:leading-relaxed">
                <ReactMarkdown remarkPlugins={[remarkGfm]} urlTransform={previewUrlTransform}>
                  {newsDraft}
                </ReactMarkdown>
              </div>
            ) : (
              <p className="text-slate-400 dark:text-slate-500 italic text-center py-8">
                {t("squareStudio.news.emptyEditorTip")}
              </p>
            )}
          </div>
        )}
      </div>

      {/* Source Reference Inspector Panel */}
      <div className="shrink-0 bg-slate-50 dark:bg-slate-800/60 rounded-xl p-3 border border-slate-200/80 dark:border-slate-700/80">
        <div className="flex items-center justify-between mb-2 pb-1.5 border-b border-slate-200/60 dark:border-slate-700/60">
          <div className="flex items-center gap-1.5 text-2xs font-semibold text-slate-700 dark:text-slate-300">
            <Globe className="w-3.5 h-3.5 text-blue-500" />
            <span>{t("squareStudio.news.sourcesTitle")}</span>
            <span className="px-1.5 py-0.5 rounded-md bg-blue-100 dark:bg-blue-950/60 text-blue-800 dark:text-blue-300 tabular-nums text-2xs font-semibold">
              {currentStory?.sources ? currentStory.sources.length : 0}
            </span>
          </div>
          <span className="text-2xs text-muted-foreground">
            {t("squareStudio.news.sourcesSub")}
          </span>
        </div>

        <div className="space-y-1.5 max-h-28 overflow-y-auto pr-1">
          {currentStory?.sources && currentStory.sources.length > 0 ? (
            currentStory.sources.map((s, idx) => (
              <div
                key={`${s.name}-${idx}`}
                className="flex items-center justify-between gap-2 text-2xs bg-white dark:bg-slate-900 px-2.5 py-1.5 rounded-lg border border-slate-200/60 dark:border-slate-700/60 hover:border-blue-300 dark:hover:border-blue-700 transition-colors"
              >
                <div className="flex items-center gap-2 truncate min-w-0">
                  <span className="px-1.5 py-0.5 rounded font-medium text-2xs bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-200 shrink-0">
                    {s.name}
                  </span>
                  <span className="text-slate-700 dark:text-slate-300 truncate">
                    {s.title}
                  </span>
                </div>

                <div className="flex items-center gap-2.5 shrink-0">
                  <span className="text-slate-400 dark:text-slate-500 tabular-nums text-2xs hidden sm:inline">
                    {s.published_at
                      ? new Date(s.published_at).toLocaleTimeString([], {
                          hour: "2-digit",
                          minute: "2-digit",
                        })
                      : t("squareStudio.news.latest")}
                  </span>
                  {s.url && (
                    <a
                      href={s.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-blue-600 hover:text-blue-700 dark:text-blue-400 dark:hover:text-blue-300 font-medium hover:underline p-1 text-2xs"
                      title={t("squareStudio.news.openSourceTooltip")}
                    >
                      <span>{t("squareStudio.news.openSource")}</span>
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  )}
                </div>
              </div>
            ))
          ) : (
            <p className="text-2xs text-slate-400 dark:text-slate-500 italic py-2 text-center">
              {t("squareStudio.news.emptySourcesTip")}
            </p>
          )}
        </div>
      </div>

      {/* Crop Image Modal */}
      {cropModalOpen && cropTargetIdx !== null && segments[cropTargetIdx] && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-xs">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl max-w-xl w-full p-5 shadow-2xl flex flex-col gap-4">
            <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
              <div className="flex items-center gap-2">
                <Crop className="w-4 h-4 text-blue-500" />
                <h4 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  {t("squareStudio.news.cropTitle", "Cắt ảnh")}
                </h4>
              </div>
              <button
                type="button"
                onClick={() => {
                  setCropModalOpen(false);
                  setCropTargetIdx(null);
                }}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Aspect Ratio Options */}
            <div className="flex flex-wrap items-center gap-2">
              {([
                { id: "5:2", label: t("squareStudio.news.cropSquareBinance", "5:2 (Chuẩn Binance)") },
                { id: "16:9", label: t("squareStudio.news.cropWidescreen", "16:9 (Ngang)") },
                { id: "4:3", label: t("squareStudio.news.cropStandard", "4:3 (Tiêu chuẩn)") },
                { id: "1:1", label: t("squareStudio.news.cropSquare", "1:1 (Vuông)") },
                { id: "free", label: t("squareStudio.news.cropFree", "Tự do") },
              ] satisfies { id: CropAspect; label: string }[]).map((asp) => (
                <button
                  key={asp.id}
                  type="button"
                  onClick={() => setCropAspectRatio(asp.id)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
                    cropAspectRatio === asp.id
                      ? "bg-blue-600 text-white shadow-2xs"
                      : "bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700"
                  }`}
                >
                  {asp.label}
                </button>
              ))}
            </div>

            {/* Image Preview Box */}
            <div className="relative rounded-xl overflow-hidden bg-slate-950 flex items-center justify-center max-h-72 border border-slate-200 dark:border-slate-800 p-2">
              <img
                src={segments[cropTargetIdx].value}
                alt="Crop Preview"
                className={`max-h-64 object-contain transition-all ${
                  cropAspectRatio === "5:2"
                    ? "aspect-[5/2]"
                    : cropAspectRatio === "16:9"
                    ? "aspect-[16/9]"
                    : cropAspectRatio === "4:3"
                    ? "aspect-[4/3]"
                    : cropAspectRatio === "1:1"
                    ? "aspect-square"
                    : ""
                }`}
              />
            </div>

            {/* Action buttons */}
            <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-slate-100 dark:border-slate-800">
              <button
                type="button"
                onClick={() => {
                  setCropModalOpen(false);
                  setCropTargetIdx(null);
                }}
                className="px-4 py-2 rounded-xl text-xs font-medium bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 transition cursor-pointer"
              >
                {t("squareStudio.news.cropCancelBtn", "Hủy")}
              </button>
              <button
                type="button"
                onClick={handleApplyCrop}
                className="px-4 py-2 rounded-xl text-xs font-semibold bg-blue-600 hover:bg-blue-700 text-white transition shadow-2xs cursor-pointer flex items-center gap-1.5"
              >
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>{t("squareStudio.news.cropApplyBtn", "Áp dụng cắt")}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
