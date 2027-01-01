import { describe, it, expect, beforeEach, vi, afterEach } from "vitest";
import { render, screen, fireEvent, waitFor, createEvent } from "@testing-library/react";
import React from "react";
import { NewsEditorPanel } from "../components/NewsEditorPanel";
import { useSquareStudioStore } from "../store/squareStudioStore";

describe("Square News Long Article: Cover, Inline Images & Direct Publishing", () => {
  const originalFetch = globalThis.fetch;

  beforeEach(() => {
    vi.restoreAllMocks();

    class MockFileReader {
      onload: ((ev: any) => void) | null = null;
      readAsDataURL(file: File) {
        setTimeout(() => {
          this.onload?.({ target: { result: `data:${file.type};base64,mock_${file.name}` } });
        }, 0);
      }
    }
    vi.stubGlobal("FileReader", MockFileReader);

    useSquareStudioStore.setState({
      studioMode: "news",
      newsTopics: [],
      selectedNewsTopicId: "",
      newsDraft: "Initial draft content",
      newsTitle: "Test Article Title",
      newsCoverImage: null,
      isPublishingNews: false,
      newsSelectionMode: "hot",
      newsTokenSymbol: "ETH",
      newsArticleFormat: "long_analysis",
      newsEmptyReason: null,
      newsDuplicateRisk: null,
      isFetchingNews: false,
      isGeneratingNews: false,
      scheduleConfig: {
        ...useSquareStudioStore.getState().scheduleConfig,
        squareApiKey: "mock-square-api-key",
      },
    });

    globalThis.fetch = vi.fn().mockImplementation(async (input: any) => {
      const url = typeof input === "string" ? input : input?.url || "";
      if (url.includes("/api/square/news/publish")) {
        return {
          ok: true,
          json: async () => ({
            success: true,
            post_id: "sq_12345",
            content_type: 2,
            cover_url: "https://bin.bnbstatic.com/cover.png",
            images_uploaded: 1,
            message: "Article published successfully",
          }),
        } as any;
      }
      if (url.includes("/api/square/news/topics")) {
        return {
          ok: true,
          json: async () => ({ status: "ok", count: 0, topics: [] }),
        } as any;
      }
      return { ok: true, json: async () => ({}) } as any;
    });
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
    vi.unstubAllGlobals();
  });

  it("renders cover dropzone, article title, and publish button", () => {
    render(<NewsEditorPanel />);

    expect(screen.getByTestId("cover-dropzone")).toBeInTheDocument();
    expect(screen.getByTestId("news-title-input")).toBeInTheDocument();
    expect(screen.getByTestId("publish-news-btn")).toBeInTheDocument();
    expect(screen.getByTestId("news-draft-textarea")).toBeInTheDocument();
  });

  it("allows typing article title and updates store", () => {
    render(<NewsEditorPanel />);

    const titleInput = screen.getByTestId("news-title-input") as HTMLInputElement;
    fireEvent.change(titleInput, { target: { value: "Bitcoin Halving 2026 Deep Dive" } });

    expect(useSquareStudioStore.getState().newsTitle).toBe("Bitcoin Halving 2026 Deep Dive");
  });

  it("sets cover image when file is selected", async () => {
    render(<NewsEditorPanel />);

    const coverInput = screen.getByTestId("cover-file-input") as HTMLInputElement;
    const fakeFile = new File(["fake-image-bytes"], "cover.png", { type: "image/png" });

    fireEvent.change(coverInput, { target: { files: [fakeFile] } });

    await waitFor(() => {
      expect(useSquareStudioStore.getState().newsCoverImage).toBe("data:image/png;base64,mock_cover.png");
    });
  });

  it("handles clipboard paste of cover image on cover dropzone", async () => {
    render(<NewsEditorPanel />);

    const dropzone = screen.getByTestId("cover-dropzone");
    const fakeFile = new File(["clipboard-cover"], "pasted-cover.jpg", { type: "image/jpeg" });

    const pasteEvent = createEvent.paste(dropzone);
    Object.defineProperty(pasteEvent, "clipboardData", {
      value: {
        items: [
          {
            type: "image/jpeg",
            getAsFile: () => fakeFile,
          },
        ],
      },
    });
    fireEvent(dropzone, pasteEvent);

    await waitFor(() => {
      expect(useSquareStudioStore.getState().newsCoverImage).toBe("data:image/jpeg;base64,mock_pasted-cover.jpg");
    });
  });

  it("inserts inline image markdown at cursor on textarea paste", async () => {
    useSquareStudioStore.setState({
      newsDraft: "Paragraph 1\n\nParagraph 2",
    });

    render(<NewsEditorPanel />);

    const textarea = screen.getByTestId("news-draft-textarea") as HTMLTextAreaElement;
    // Set selection cursor between Paragraph 1 and Paragraph 2
    textarea.selectionStart = 13;
    textarea.selectionEnd = 13;

    const fakeInlineFile = new File(["inline-image"], "chart.png", { type: "image/png" });

    const pasteEvent = createEvent.paste(textarea);
    Object.defineProperty(pasteEvent, "clipboardData", {
      value: {
        items: [
          {
            type: "image/png",
            getAsFile: () => fakeInlineFile,
          },
        ],
      },
    });
    fireEvent(textarea, pasteEvent);

    await waitFor(() => {
      const draft = useSquareStudioStore.getState().newsDraft;
      expect(draft).toContain("![Image](data:image/png;base64,mock_chart.png)");
      expect(draft.startsWith("Paragraph 1\n\n")).toBe(true);
      expect(draft.endsWith("Paragraph 2")).toBe(true);
    });
  });

  it("toggles between edit mode and markdown preview mode", async () => {
    useSquareStudioStore.setState({
      newsDraft: "# Header Analysis\n\nHere is **bold** text and an image: ![Chart](https://bin.bnbstatic.com/chart.png)",
    });

    render(<NewsEditorPanel />);

    // In edit mode by default
    expect(screen.getByTestId("news-draft-textarea")).toBeInTheDocument();
    expect(screen.queryByTestId("news-preview-area")).not.toBeInTheDocument();

    // Click preview toggle
    const previewBtn = screen.getByTestId("view-preview-btn");
    fireEvent.click(previewBtn);

    await waitFor(() => {
      expect(screen.getByTestId("news-preview-area")).toBeInTheDocument();
      expect(screen.queryByTestId("news-draft-textarea")).not.toBeInTheDocument();
    });

    // Click edit toggle to go back
    const editBtn = screen.getByTestId("view-edit-btn");
    fireEvent.click(editBtn);

    await waitFor(() => {
      expect(screen.getByTestId("news-draft-textarea")).toBeInTheDocument();
    });
  });

  it("publishes article to Square when publish button is clicked", async () => {
    useSquareStudioStore.setState({
      newsTitle: "My Exclusive News Report",
      newsDraft: "Comprehensive market analysis content...",
      newsCoverImage: "data:image/jpeg;base64,myCoverData",
      newsArticleFormat: "market_update",
      scheduleConfig: {
        ...useSquareStudioStore.getState().scheduleConfig,
        squareApiKey: "mock-square-api-key",
      },
    });

    render(<NewsEditorPanel />);

    const publishBtn = screen.getByTestId("publish-news-btn");
    expect(publishBtn).not.toBeDisabled();

    fireEvent.click(publishBtn);

    await waitFor(() => {
      expect(globalThis.fetch).toHaveBeenCalledWith(
        "/api/square/news/publish",
        expect.objectContaining({
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            title: "My Exclusive News Report",
            content: "Comprehensive market analysis content...",
            cover_image: "data:image/jpeg;base64,myCoverData",
            article_format: "market_update",
          }),
        })
      );
    });

    // Draft, title, cover cleared after successful publish
    await waitFor(() => {
      expect(useSquareStudioStore.getState().newsDraft).toBe("");
      expect(useSquareStudioStore.getState().newsTitle).toBe("");
      expect(useSquareStudioStore.getState().newsCoverImage).toBeNull();
    });
  });

  it("renders visual inline image card instead of raw base64 code string in visual mode", async () => {
    const mockBase64 = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=";
    useSquareStudioStore.setState({
      newsDraft: `Phần mở đầu bài viết.\n\n![Minh họa](${mockBase64})\n\nPhần kết luận sau ảnh.`,
    });

    render(<NewsEditorPanel />);

    // In visual edit mode, an actual <img> element is rendered with the base64 src
    const inlineImg = screen.getByRole("img", { name: /minh họa/i }) as HTMLImageElement;
    expect(inlineImg).toBeInTheDocument();
    expect(inlineImg.src).toBe(mockBase64);

    // The textareas should contain only clean text, NOT the raw base64 code string
    const textareas = screen.getAllByRole("textbox") as HTMLTextAreaElement[];
    // Filter out title input
    const draftTextareas = textareas.filter((ta) => ta.getAttribute("data-testid")?.startsWith("news-draft-textarea"));
    expect(draftTextareas.length).toBe(2);
    expect(draftTextareas[0].value.trim()).toBe("Phần mở đầu bài viết.");
    expect(draftTextareas[1].value.trim()).toBe("Phần kết luận sau ảnh.");
    expect(draftTextareas[0].value).not.toContain("data:image/png;base64");
    expect(draftTextareas[1].value).not.toContain("data:image/png;base64");
  });

  it("removes inline image when delete image button is clicked", async () => {
    const mockBase64 = "data:image/png;base64,testimagedata123";
    useSquareStudioStore.setState({
      newsDraft: `Đoạn 1.\n\n![Chart](${mockBase64})\n\nĐoạn 2.`,
    });

    render(<NewsEditorPanel />);

    const deleteBtn = screen.getByRole("button", { name: /delete|xóa ảnh/i });
    expect(deleteBtn).toBeInTheDocument();
    fireEvent.click(deleteBtn);

    await waitFor(() => {
      const draft = useSquareStudioStore.getState().newsDraft;
      expect(draft).not.toContain("testimagedata123");
      expect(draft).toContain("Đoạn 1.");
      expect(draft).toContain("Đoạn 2.");
    });
  });

  it("allows switching to raw markdown mode to view and edit raw markdown code", async () => {
    const mockBase64 = "data:image/png;base64,testimagedata123";
    useSquareStudioStore.setState({
      newsDraft: `Đoạn 1.\n\n![Chart](${mockBase64})\n\nĐoạn 2.`,
    });

    render(<NewsEditorPanel />);

    // Click 'Mã Markdown' button
    const rawBtn = screen.getByTestId("view-raw-btn");
    fireEvent.click(rawBtn);

    await waitFor(() => {
      const textarea = screen.getByTestId("news-draft-textarea") as HTMLTextAreaElement;
      expect(textarea.value).toContain(`![Chart](${mockBase64})`);
    });
  });

  it("updates caption and markdown draft when typing in the caption input under image", async () => {
    const mockBase64 = "data:image/png;base64,chartmock";
    useSquareStudioStore.setState({
      newsDraft: `Đầu bài viết.\n\n![](${mockBase64})\n\nCuối bài viết.`,
    });

    render(<NewsEditorPanel />);

    const captionInput = screen.getByPlaceholderText(/viết chú thích|write a caption/i);
    expect(captionInput).toBeInTheDocument();

    fireEvent.change(captionInput, { target: { value: "Biểu đồ ETH/USDT khung 4H" } });

    await waitFor(() => {
      const draft = useSquareStudioStore.getState().newsDraft;
      expect(draft).toContain("![Biểu đồ ETH/USDT khung 4H](data:image/png;base64,chartmock)");
    });
  });

  it("opens crop modal when Crop button is clicked on the image", async () => {
    const mockBase64 = "data:image/png;base64,cropmock";
    useSquareStudioStore.setState({
      newsDraft: `Đoạn 1.\n\n![Image](${mockBase64})\n\nĐoạn 2.`,
    });

    render(<NewsEditorPanel />);

    const cropBtn = screen.getByTestId("inline-crop-btn");
    expect(cropBtn).toBeInTheDocument();
    fireEvent.click(cropBtn);

    await waitFor(() => {
      expect(screen.getByRole("heading", { name: /crop image|cắt ảnh/i })).toBeInTheDocument();
      expect(screen.getByRole("button", { name: /5:2/i })).toBeInTheDocument();
      expect(screen.getByRole("button", { name: /16:9/i })).toBeInTheDocument();
      expect(screen.getByRole("button", { name: /apply crop|áp dụng cắt/i })).toBeInTheDocument();
    });
  });
});

