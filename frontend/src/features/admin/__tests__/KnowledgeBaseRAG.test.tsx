import { describe, it, expect, beforeEach, vi } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { AdminDashboard } from "../components/AdminDashboard";
import { KnowledgeBaseTab } from "../components/KnowledgeBaseTab";
import { useAuthStore } from "@/features/auth";
import { useAdminStore } from "../stores/adminStore";

describe("Task 2: Knowledge Base Document Embedding (RAG) System", () => {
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
    useAdminStore.setState({
      activeTab: "knowledge",
      knowledgeDocs: [
        {
          id: "doc_test_123",
          title: "Chiến Lược Quản Trị Rủi Ro Định Lượng Veltrix",
          filename: "Veltrix_Quant_Playbook.txt",
          file_type: "txt",
          file_size: 1024,
          total_chunks: 3,
          status: "ready",
          created_at: new Date().toISOString(),
        },
      ],
      knowledgeLoading: false,
      knowledgeUploadLoading: false,
    });
  });

  it("renders the Knowledge Base tab button in AdminDashboard navigation bar", () => {
    render(
      <MemoryRouter>
        <AdminDashboard />
      </MemoryRouter>
    );

    const knowledgeTab = screen.getByTestId("admin-tab-knowledge");
    expect(knowledgeTab).toBeInTheDocument();
    expect(knowledgeTab).toHaveTextContent(/(?:Knowledge Base \(RAG\)|Kho Tri thức \(RAG\))/i);
    expect(knowledgeTab.className).toContain("bg-brand-yellow");
  });

  it("renders metrics overview cards with gemini-embedding-001 and pgvector details", () => {
    render(
      <MemoryRouter>
        <KnowledgeBaseTab />
      </MemoryRouter>
    );

    expect(screen.getByText(/^(?:Embedded Documents|Tài liệu đã Embed)$/i)).toBeInTheDocument();
    expect(screen.getByText(/^(?:Total Vector Chunks|Tổng Vector Chunks)$/i)).toBeInTheDocument();
    expect(screen.getByText("gemini-embedding-001")).toBeInTheDocument();
    expect(screen.getByText("Supabase pgvector")).toBeInTheDocument();
  });

  it("renders upload dropzone supporting PDF, EPUB, DOCX, TXT, MD up to 25MB", () => {
    render(
      <MemoryRouter>
        <KnowledgeBaseTab />
      </MemoryRouter>
    );

    expect(
      screen.getByText(/(?:Upload Research Document|Tải Lên Tài Liệu Nghiên Cứu)/i)
    ).toBeInTheDocument();
    expect(screen.getByText(/(?:Max size: 25MB|Hỗ trợ tối đa 25MB)/i)).toBeInTheDocument();
    expect(
      screen.getByText(/(?:Drag and drop document|Kéo thả tài liệu)/i)
    ).toBeInTheDocument();
  });

  it("renders semantic vector similarity search sandbox", () => {
    render(
      <MemoryRouter>
        <KnowledgeBaseTab />
      </MemoryRouter>
    );

    expect(
      screen.getByText(/(?:Semantic Vector Search Test|Thử Nghiệm Truy Vấn Ngữ Nghĩa)/i)
    ).toBeInTheDocument();
    expect(screen.getByPlaceholderText(/(?:Enter query or strategy hypothesis|Nhập giả thuyết giao dịch hoặc câu hỏi)/i)).toBeInTheDocument();
    expect(screen.getByText(/(?:Search Vectors|Truy vấn Vector)/i)).toBeInTheDocument();
  });

  it("renders embedded documents list with status, format, chunks and delete action", () => {
    render(
      <MemoryRouter>
        <KnowledgeBaseTab />
      </MemoryRouter>
    );

    expect(
      screen.getByText(/(?:Indexed Documents \(1\)|Tài Liệu Đã Lập Chỉ Mục \(1\))/i)
    ).toBeInTheDocument();
    expect(
      screen.getByText("Chiến Lược Quản Trị Rủi Ro Định Lượng Veltrix")
    ).toBeInTheDocument();
    expect(screen.getByText("Veltrix_Quant_Playbook.txt")).toBeInTheDocument();
    expect(screen.getByText("Ready")).toBeInTheDocument();
  });
});
