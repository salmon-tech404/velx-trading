import { describe, it, expect, beforeEach, vi } from "vitest";
import { useSquareStudioStore } from "../store/squareStudioStore";

describe("Square Studio Attached Images & Memory-Only Storage", () => {
  beforeEach(() => {
    useSquareStudioStore.setState({
      attachedImages: [],
      postContent: "Test call keo post content",
    });
    localStorage.clear();
    vi.restoreAllMocks();
  });

  it("adds images up to 4 and prevents adding more than 4", () => {
    const store = useSquareStudioStore.getState();

    const img1 = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=";
    const img2 = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+M8AAQUBAScY42YAAAAASUVORK5CYII=";
    const img3 = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=";
    const img4 = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+E8AAQUBAScY42YAAAAASUVORK5CYII=";
    const img5 = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+P8AAQUBAScY42YAAAAASUVORK5CYII=";

    expect(store.addAttachedImage(img1)).toBe(true);
    expect(store.addAttachedImage(img2)).toBe(true);
    expect(store.addAttachedImage(img3)).toBe(true);
    expect(store.addAttachedImage(img4)).toBe(true);

    const currentImages = useSquareStudioStore.getState().attachedImages;
    expect(currentImages).toHaveLength(4);

    // 5th image must be rejected
    expect(useSquareStudioStore.getState().addAttachedImage(img5)).toBe(false);
    expect(useSquareStudioStore.getState().attachedImages).toHaveLength(4);
  });

  it("removes a specific image by id", () => {
    const store = useSquareStudioStore.getState();
    store.addAttachedImage("data:image/png;base64,sample1");
    store.addAttachedImage("data:image/png;base64,sample2");

    let images = useSquareStudioStore.getState().attachedImages;
    expect(images).toHaveLength(2);
    const firstId = images[0].id;

    store.removeAttachedImage(firstId);
    images = useSquareStudioStore.getState().attachedImages;
    expect(images).toHaveLength(1);
    expect(images[0].dataUrl).toBe("data:image/png;base64,sample2");
  });

  it("clears all attached images", () => {
    const store = useSquareStudioStore.getState();
    store.addAttachedImage("data:image/png;base64,sample1");
    store.addAttachedImage("data:image/png;base64,sample2");

    expect(useSquareStudioStore.getState().attachedImages).toHaveLength(2);
    store.clearAttachedImages();
    expect(useSquareStudioStore.getState().attachedImages).toHaveLength(0);
  });

  it("guarantees attached images are ephemeral and never saved to localStorage", () => {
    const store = useSquareStudioStore.getState();
    store.addAttachedImage("data:image/png;base64,secretChart");

    // Check all localStorage items
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      const val = localStorage.getItem(key || "");
      expect(val).not.toContain("secretChart");
    }
  });

  it("sends images in publish payload and clears attachedImages on success", async () => {
    useSquareStudioStore.setState({
      scheduleConfig: {
        dailyLimit: 5,
        cooldownMinutes: 60,
        sessions: { asia: true, europe: true, us: true },
        minScore: 80,
        noDuplicateHours: 4,
        autoDisclaimer: true,
        filterJunkCoins: true,
        squareApiKey: "test-api-key-123",
      },
    });

    const store = useSquareStudioStore.getState();
    store.addAttachedImage("data:image/png;base64,myChart");

    let sentBody: any = null;
    global.fetch = vi.fn().mockImplementation(async (url: string, init?: RequestInit) => {
      if (url === "/api/square/publish") {
        sentBody = JSON.parse(init?.body as string);
        return {
          ok: true,
          json: async () => ({
            success: true,
            post_id: "SQ-123456",
            square_url: "https://binance.com/square/post/123456",
          }),
        };
      }
      return { ok: true, json: async () => ({}) };
    });

    const success = await store.publishPostNow();
    expect(success).toBe(true);

    // Verify images were sent
    expect(sentBody).not.toBeNull();
    expect(sentBody.images).toEqual(["data:image/png;base64,myChart"]);

    // Verify attachedImages is cleared in store state (RAM freed)
    expect(useSquareStudioStore.getState().attachedImages).toHaveLength(0);
  });
});
