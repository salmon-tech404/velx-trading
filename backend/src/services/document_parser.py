"""Document Parser supporting PDF, EPUB, DOCX (Word), and TXT/Markdown."""

from __future__ import annotations

import io
import logging
import re
import zipfile
import xml.etree.ElementTree as ET
from pathlib import Path
from typing import Dict, List, Tuple

logger = logging.getLogger(__name__)


class DocumentParseError(Exception):
    """Raised when parsing fails."""
    pass


class DocumentParser:
    """Robust extractor for financial, trading, and quantitative books/documents."""

    @staticmethod
    def extract_text(file_bytes: bytes, filename: str) -> Tuple[str, List[Dict[str, Any]]]:
        """Extract plain text and structural segments from file bytes.

        Returns:
            (full_text, segments_metadata)
            where segments_metadata is a list of {'page': int, 'text': str, 'title': str}
        """
        ext = Path(filename).suffix.lower()

        if ext == ".pdf":
            return DocumentParser._parse_pdf(file_bytes)
        elif ext == ".epub":
            return DocumentParser._parse_epub(file_bytes)
        elif ext in (".docx", ".doc"):
            return DocumentParser._parse_docx(file_bytes)
        elif ext in (".txt", ".md", ".markdown"):
            return DocumentParser._parse_text(file_bytes)
        else:
            # Fallback: try plain text
            return DocumentParser._parse_text(file_bytes)

    @staticmethod
    def _parse_pdf(file_bytes: bytes) -> Tuple[str, List[Dict[str, Any]]]:
        """Parse PDF document using PyMuPDF (fitz)."""
        try:
            import fitz
        except ImportError:
            raise DocumentParseError("PyMuPDF (fitz) is required for PDF parsing.")

        try:
            doc = fitz.open(stream=file_bytes, filetype="pdf")
            segments = []
            full_text_parts = []

            for page_num in range(len(doc)):
                page = doc.load_page(page_num)
                text = page.get_text("text").strip()
                if text:
                    segments.append({
                        "page": page_num + 1,
                        "text": text,
                        "title": f"Trang {page_num + 1}",
                    })
                    full_text_parts.append(text)

            doc.close()
            full_text = "\n\n".join(full_text_parts)
            return full_text, segments
        except Exception as e:
            logger.error("Failed to parse PDF: %s", e)
            raise DocumentParseError(f"Không thể đọc file PDF: {e}")

    @staticmethod
    def _parse_epub(file_bytes: bytes) -> Tuple[str, List[Dict[str, Any]]]:
        """Parse EPUB ebook using PyMuPDF (fitz) or fallback HTML stripping."""
        try:
            import fitz
            doc = fitz.open(stream=file_bytes, filetype="epub")
            segments = []
            full_text_parts = []

            for page_num in range(len(doc)):
                page = doc.load_page(page_num)
                text = page.get_text("text").strip()
                if text:
                    segments.append({
                        "page": page_num + 1,
                        "text": text,
                        "title": f"Chương / Phần {page_num + 1}",
                    })
                    full_text_parts.append(text)

            doc.close()
            full_text = "\n\n".join(full_text_parts)
            return full_text, segments
        except Exception as exc:
            logger.warning("PyMuPDF failed on EPUB, trying zip XML fallback: %s", exc)
            return DocumentParser._parse_epub_fallback(file_bytes)

    @staticmethod
    def _parse_epub_fallback(file_bytes: bytes) -> Tuple[str, List[Dict[str, Any]]]:
        """Fallback EPUB extraction using zipfile and HTML regex stripping."""
        try:
            zf = zipfile.ZipFile(io.BytesIO(file_bytes))
            full_text_parts = []
            segments = []
            idx = 1

            for name in zf.namelist():
                if name.endswith((".html", ".xhtml", ".htm")):
                    content = zf.read(name).decode("utf-8", errors="ignore")
                    clean_text = re.sub(r"<[^>]+>", " ", content)
                    clean_text = re.sub(r"\s+", " ", clean_text).strip()
                    if clean_text:
                        segments.append({
                            "page": idx,
                            "text": clean_text,
                            "title": Path(name).stem,
                        })
                        full_text_parts.append(clean_text)
                        idx += 1

            full_text = "\n\n".join(full_text_parts)
            return full_text, segments
        except Exception as e:
            raise DocumentParseError(f"Không thể đọc file EPUB: {e}")

    @staticmethod
    def _parse_docx(file_bytes: bytes) -> Tuple[str, List[Dict[str, Any]]]:
        """Parse Word document (.docx) using python-docx or zipfile XML fallback."""
        try:
            import docx
            doc = docx.Document(io.BytesIO(file_bytes))
            full_text_parts = []
            segments = []
            curr_section = "Mở đầu"
            curr_text = []

            for i, p in enumerate(doc.paragraphs):
                txt = p.text.strip()
                if not txt:
                    continue
                if p.style.name.startswith("Heading"):
                    if curr_text:
                        combined = "\n".join(curr_text)
                        segments.append({"page": len(segments) + 1, "text": combined, "title": curr_section})
                        full_text_parts.append(combined)
                        curr_text = []
                    curr_section = txt

                curr_text.append(txt)

            if curr_text:
                combined = "\n".join(curr_text)
                segments.append({"page": len(segments) + 1, "text": combined, "title": curr_section})
                full_text_parts.append(combined)

            full_text = "\n\n".join(full_text_parts)
            return full_text, segments
        except Exception as exc:
            logger.warning("python-docx failed, trying XML extraction: %s", exc)
            return DocumentParser._parse_docx_xml_fallback(file_bytes)

    @staticmethod
    def _parse_docx_xml_fallback(file_bytes: bytes) -> Tuple[str, List[Dict[str, Any]]]:
        """Fallback DOCX parsing directly from word/document.xml."""
        try:
            zf = zipfile.ZipFile(io.BytesIO(file_bytes))
            xml_content = zf.read("word/document.xml")
            tree = ET.fromstring(xml_content)
            # Namespace for Word
            ns = {"w": "http://schemas.openxmlformats.org/wordprocessingml/2006/main"}
            paragraphs = []
            for p in tree.iterfind(".//w:p", ns):
                texts = [t.text for t in p.iterfind(".//w:t", ns) if t.text]
                if texts:
                    paragraphs.append("".join(texts))

            full_text = "\n\n".join(paragraphs)
            segments = [{"page": 1, "text": full_text, "title": "Tài liệu Word"}]
            return full_text, segments
        except Exception as e:
            raise DocumentParseError(f"Không thể đọc file DOCX: {e}")

    @staticmethod
    def _parse_text(file_bytes: bytes) -> Tuple[str, List[Dict[str, Any]]]:
        """Parse plain text or Markdown file."""
        for enc in ("utf-8", "utf-8-sig", "latin-1", "cp1252"):
            try:
                full_text = file_bytes.decode(enc).strip()
                segments = [{"page": 1, "text": full_text, "title": "Nội dung văn bản"}]
                return full_text, segments
            except UnicodeDecodeError:
                continue
        raise DocumentParseError("Không thể giải mã file văn bản.")
