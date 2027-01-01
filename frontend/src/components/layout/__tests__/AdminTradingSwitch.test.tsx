import { describe, it, expect, beforeEach, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { Layout } from "../Layout";
import { useAuthStore } from "@/features/auth";

// Mock matchMedia
beforeEach(() => {
  Object.defineProperty(window, "matchMedia", {
    writable: true,
    value: vi.fn().mockImplementation((query) => ({
      matches: false,
      media: query,
      onchange: null,
      addListener: vi.fn(),
      removeListener: vi.fn(),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      dispatchEvent: vi.fn(),
    })),
  });
});

describe("Task 1: Admin | Trading Switch & Layout Separation", () => {
  it("streamlines account menu by omitting Admin | Trading switch button", () => {
    useAuthStore.setState({
      user: {
        id: "admin-1",
        email: "admin@example.com",
        role: "admin",
        is_active: true,
        email_verified: true,
        created_at: new Date().toISOString(),
      },
      accessToken: "fake-admin-token",
      isInitialized: true,
    });

    render(
      <MemoryRouter initialEntries={["/"]}>
        <Layout />
      </MemoryRouter>
    );

    // Click profile pill to open menu
    const profileBtn = screen.getByLabelText(/user profile and settings/i);
    fireEvent.click(profileBtn);

    // Verify switch-admin-btn and switch-trading-btn are not in the popover menu
    expect(screen.queryByTestId("switch-admin-btn")).not.toBeInTheDocument();
    expect(screen.queryByTestId("switch-trading-btn")).not.toBeInTheDocument();

    // Verify the old single link 'Trang Quản trị (Admin)' is completely removed
    expect(screen.queryByText("Trang Quản trị (Admin)")).not.toBeInTheDocument();
  });

  it("strictly HIDES Admin | Trading switch for regular users", () => {
    useAuthStore.setState({
      user: {
        id: "user-2",
        email: "regular@example.com",
        role: "user",
        is_active: true,
        email_verified: true,
        created_at: new Date().toISOString(),
      },
      accessToken: "fake-user-token",
      isInitialized: true,
    });

    render(
      <MemoryRouter initialEntries={["/"]}>
        <Layout />
      </MemoryRouter>
    );

    const profileBtn = screen.getByLabelText(/user profile and settings/i);
    fireEvent.click(profileBtn);

    // Must NOT have switch buttons
    expect(screen.queryByTestId("switch-admin-btn")).not.toBeInTheDocument();
    expect(screen.queryByTestId("switch-trading-btn")).not.toBeInTheDocument();
    expect(screen.queryByText("Trang Quản trị (Admin)")).not.toBeInTheDocument();
  });

  it("strictly HIDES Admin | Trading switch for guest (unauthenticated)", () => {
    useAuthStore.setState({
      user: null,
      accessToken: null,
      isInitialized: true,
    });

    render(
      <MemoryRouter initialEntries={["/"]}>
        <Layout />
      </MemoryRouter>
    );

    const profileBtn = screen.getByLabelText(/user profile and settings/i);
    fireEvent.click(profileBtn);

    expect(screen.queryByTestId("switch-admin-btn")).not.toBeInTheDocument();
    expect(screen.queryByTestId("switch-trading-btn")).not.toBeInTheDocument();
    expect(screen.queryByText("Trang Quản trị (Admin)")).not.toBeInTheDocument();
  });

  it("renders dedicated Admin Header layout when on /admin route with Return to Trading button", () => {
    useAuthStore.setState({
      user: {
        id: "admin-1",
        email: "admin@example.com",
        role: "admin",
        is_active: true,
        email_verified: true,
        created_at: new Date().toISOString(),
      },
      accessToken: "fake-admin-token",
      isInitialized: true,
    });

    render(
      <MemoryRouter initialEntries={["/admin"]}>
        <Layout />
      </MemoryRouter>
    );

    // Dedicated return button exists on Admin Header
    expect(screen.getByTestId("return-to-trading-btn")).toBeInTheDocument();
    expect(screen.getByText("Admin Control Center")).toBeInTheDocument();

    // Trading navigation search bar should NOT be present in Admin Header
    expect(screen.queryByPlaceholderText(/search e.g. btc/i)).not.toBeInTheDocument();
  });
});
