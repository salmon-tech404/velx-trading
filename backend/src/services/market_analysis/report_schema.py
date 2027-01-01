"""Schema of the narrative the LLM must return. Verdict, confidence and prices are not part of it."""

from __future__ import annotations

from typing import List

from pydantic import BaseModel, ConfigDict, Field


class Bullet(BaseModel):
    model_config = ConfigDict(extra="ignore")

    text: str = Field(..., min_length=1)
    fact_ids: List[str] = Field(default_factory=list)


class Section(BaseModel):
    model_config = ConfigDict(extra="ignore")

    title: str = Field(..., min_length=1)
    bullets: List[Bullet] = Field(default_factory=list)


class Report(BaseModel):
    model_config = ConfigDict(extra="ignore")

    tldr: str = Field(..., min_length=1)
    sections: List[Section] = Field(..., min_length=1, max_length=8)
    bull_case: List[Bullet] = Field(default_factory=list)
    bear_case: List[Bullet] = Field(default_factory=list)
    watch_next: List[Bullet] = Field(default_factory=list)
    risk_notes: List[Bullet] = Field(default_factory=list)

    def all_bullets(self) -> List[Bullet]:
        out: List[Bullet] = [b for s in self.sections for b in s.bullets]
        return out + self.bull_case + self.bear_case + self.watch_next + self.risk_notes
