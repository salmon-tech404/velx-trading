import { describe, it, expect, beforeEach, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { AdminDashboard } from "../components/AdminDashboard";
import { useAuthStore } from "@/features/auth";
import { useAdminStore } from "../stores/adminStore";

describe("Task 3: Admin Tabs Redesign", () => {
  beforeEach(() => {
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
    useAdminStore.setState({ activeTab: "configs" });
  });

  it("renders all 5 core navigation tabs clearly on their dedicated tab bar", () => {
    render(
      <MemoryRouter>
        <AdminDashboard />
      </MemoryRouter>
    );

    const configsTab = screen.getByTestId("admin-tab-configs");
    const usersTab = screen.getByTestId("admin-tab-users");
    const otpsTab = screen.getByTestId("admin-tab-otps");
    const analyticsTab = screen.getByTestId("admin-tab-analytics");
    const auditTab = screen.getByTestId("admin-tab-audit");

    expect(configsTab).toBeInTheDocument();
    expect(usersTab).toBeInTheDocument();
    expect(otpsTab).toBeInTheDocument();
    expect(analyticsTab).toBeInTheDocument();
    expect(auditTab).toBeInTheDocument();

    // Default active tab is configs: should have bg-brand-yellow
    expect(configsTab.className).toContain("bg-brand-yellow");
    expect(usersTab.className).not.toContain("bg-brand-yellow");
  });

  it("switches active tab when clicked and updates styles immediately", () => {
    render(
      <MemoryRouter>
        <AdminDashboard />
      </MemoryRouter>
    );

    const usersTab = screen.getByTestId("admin-tab-users");
    fireEvent.click(usersTab);

    // usersTab should now be active with bg-brand-yellow
    expect(usersTab.className).toContain("bg-brand-yellow");
    expect(useAdminStore.getState().activeTab).toBe("users");

    // Click OTP tab
    const otpsTab = screen.getByTestId("admin-tab-otps");
    fireEvent.click(otpsTab);
    expect(otpsTab.className).toContain("bg-brand-yellow");
    expect(useAdminStore.getState().activeTab).toBe("otps");
  });

  it("renders quick Return to Trading button on the header", () => {
    render(
      <MemoryRouter>
        <AdminDashboard />
      </MemoryRouter>
    );

    const backBtn = screen.getByTestId("admin-back-trading-btn");
    expect(backBtn).toBeInTheDocument();
  });
});
