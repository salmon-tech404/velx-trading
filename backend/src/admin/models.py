"""Pydantic schemas for Admin operations."""

from __future__ import annotations

from typing import Any, Dict, Optional
from pydantic import BaseModel, Field


class UserStatusUpdateRequest(BaseModel):
    is_active: bool


class UserRoleUpdateRequest(BaseModel):
    role: str = Field(..., pattern="^(user|admin)$")


class UserNoteCreateRequest(BaseModel):
    note: str = Field(..., min_length=1, max_length=2000)


class UpdateSystemConfigsRequest(BaseModel):
    category: str
    configs: Dict[str, Any]
    reason: Optional[str] = "Admin update via Dashboard"


class AdminDirectVerifyRequest(BaseModel):
    email_or_user_id: str = Field(..., min_length=1)


class AdminOtpRegenerateRequest(BaseModel):
    email: str = Field(..., min_length=1)
