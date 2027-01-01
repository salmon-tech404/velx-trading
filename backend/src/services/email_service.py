"""Email Service for sending activation, password reset, and notification emails.

Supports:
- SMTP with SSL/TLS when configured via .env (SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASSWORD, SMTP_FROM)
- Dev/Local Mode: Logs formatted email content to terminal and returns development links
"""

from __future__ import annotations

import logging
import os
import smtplib
from email.mime.multipart import MIMEMultipart
from email.mime.text import MIMEText
from typing import Dict, Any

logger = logging.getLogger(__name__)

SMTP_HOST = os.getenv("SMTP_HOST")
SMTP_PORT = int(os.getenv("SMTP_PORT", "587"))
SMTP_USER = os.getenv("SMTP_USER")
SMTP_PASSWORD = os.getenv("SMTP_PASSWORD")
SMTP_FROM = os.getenv("SMTP_FROM", "no-reply@veltrixtrading.com")
APP_URL = os.getenv("APP_URL", "http://localhost:5899")


class EmailService:
    @staticmethod
    def is_smtp_configured() -> bool:
        return bool(SMTP_HOST and SMTP_USER and SMTP_PASSWORD)

    @classmethod
    def send_email(
        cls,
        to_email: str,
        subject: str,
        html_content: str,
        plain_content: str = "",
    ) -> Dict[str, Any]:
        """Send an email or log it to console if SMTP is not configured."""
        if not cls.is_smtp_configured():
            # Dev mode fallback: log to console
            print("\n" + "=" * 60, flush=True)
            print(f"📧 [EMAIL NOTIFICATION (DEV MODE)]", flush=True)
            print(f"To:      {to_email}", flush=True)
            print(f"Subject: {subject}", flush=True)
            print(f"Body:\n{plain_content or html_content}", flush=True)
            print("=" * 60 + "\n", flush=True)
            return {
                "sent": False,
                "mode": "dev_console",
                "message": "Email logged to console in development mode.",
            }

        try:
            msg = MIMEMultipart("alternative")
            msg["Subject"] = subject
            msg["From"] = SMTP_FROM
            msg["To"] = to_email

            if plain_content:
                msg.attach(MIMEText(plain_content, "plain", "utf-8"))
            msg.attach(MIMEText(html_content, "html", "utf-8"))

            if SMTP_PORT == 465:
                server = smtplib.SMTP_SSL(SMTP_HOST, SMTP_PORT, timeout=10)
            else:
                server = smtplib.SMTP(SMTP_HOST, SMTP_PORT, timeout=10)
                server.starttls()

            server.login(SMTP_USER, SMTP_PASSWORD)
            server.sendmail(SMTP_FROM, [to_email], msg.as_string())
            server.quit()

            logger.info("Sent email to %s: %s", to_email, subject)
            return {"sent": True, "mode": "smtp"}
        except Exception as exc:
            logger.error("Failed to send SMTP email to %s: %s", to_email, exc)
            return {"sent": False, "mode": "error", "error": str(exc)}

    @classmethod
    def send_verification_email(cls, to_email: str, token: str, otp_code: Optional[str] = None) -> Dict[str, Any]:
        """Send verification email with 6-digit OTP code and verification link."""
        otp_code = otp_code or "123456"
        otp_mins = int(os.getenv("OTP_EXPIRY_MINUTES", "15"))
        link = f"{APP_URL}/verify-email?token={token}"
        subject = f"Mã xác thực tài khoản Veltrix Trading: {otp_code}"
        plain = f"Chào bạn,\n\nMã OTP xác thực tài khoản của bạn là: {otp_code}\nMã có hiệu lực trong {otp_mins} phút.\n\nHoặc truy cập: {link}"
        html = f"""
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; background: #181A20; color: #EAECEF; border-radius: 12px; border: 1px solid #2B313A;">
            <h2 style="color: #F0B90B; margin-top: 0;">Veltrix Trading - Kích hoạt tài khoản</h2>
            <p>Chào bạn,</p>
            <p>Mã OTP xác thực tài khoản nội bộ Veltrix Trading của bạn là:</p>
            <div style="text-align: center; margin: 25px 0;">
                <span style="display: inline-block; background-color: #F0B90B; color: #000; font-size: 28px; font-weight: bold; letter-spacing: 6px; padding: 12px 32px; border-radius: 10px; font-family: monospace;">{otp_code}</span>
            </div>
            <p style="text-align: center; color: #848E9C; font-size: 12px;">Mã OTP có hiệu lực trong {otp_mins} phút. Bạn cũng có thể liên hệ Quản trị viên (Admin) để nhận hỗ trợ kích hoạt trực tiếp.</p>
        </div>
        """
        res = cls.send_email(to_email, subject, html, plain)
        res["token"] = token
        res["otp_code"] = otp_code
        res["link"] = link
        return res

    @classmethod
    def send_password_reset_email(cls, to_email: str, token: str) -> Dict[str, Any]:
        """Send password reset email with token link."""
        otp_mins = int(os.getenv("OTP_EXPIRY_MINUTES", "15"))
        link = f"{APP_URL}/reset-password?token={token}"
        subject = "Khôi phục mật khẩu Veltrix Trading"
        plain = f"Chào bạn,\n\nBạn đã yêu cầu đặt lại mật khẩu. Vui lòng truy cập liên kết sau:\n{link}\n\nLiên kết hết hạn sau {otp_mins} phút."
        html = f"""
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; background: #181A20; color: #EAECEF; border-radius: 12px; border: 1px solid #2B313A;">
            <h2 style="color: #F0B90B; margin-top: 0;">Veltrix Trading - Đặt lại mật khẩu</h2>
            <p>Chào bạn,</p>
            <p>Hệ thống nhận được yêu cầu đặt lại mật khẩu cho tài khoản của bạn. Nhấn vào nút bên dưới để tiến hành đổi mật khẩu mới:</p>
            <div style="text-align: center; margin: 30px 0;">
                <a href="{link}" style="background-color: #F0B90B; color: #000; padding: 12px 28px; text-decoration: none; border-radius: 9999px; font-weight: bold; display: inline-block;">Đặt lại mật khẩu</a>
            </div>
            <p style="color: #848E9C; font-size: 12px;">Hoặc dán liên kết này vào trình duyệt: <br><a href="{link}" style="color: #F0B90B;">{link}</a></p>
            <p style="color: #848E9C; font-size: 12px; border-top: 1px solid #2B313A; padding-top: 12px;">Liên kết này có hiệu lực trong vòng {otp_mins} phút. Nếu bạn không yêu cầu điều này, xin vui lòng bỏ qua email.</p>
        </div>
        """
        res = cls.send_email(to_email, subject, html, plain)
        res["token"] = token
        res["link"] = link
        return res


email_service = EmailService()
