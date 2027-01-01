-- ===========================================================================
-- Migration 0006: Add decision_ref to trades
-- Created: 2026-09-17
-- Description: Link each trade row to the immutable decision-snapshot record
--              (governance ledger, data/decision_ledger.jsonl) written at the
--              moment the entry was decided, so the Telegram AI agent can
--              answer "why LONG/SHORT" by retrieving the real snapshot
--              instead of reconstructing a reason after the fact.
-- ===========================================================================

ALTER TABLE trades ADD COLUMN IF NOT EXISTS decision_ref TEXT;

COMMENT ON COLUMN trades.decision_ref IS
    'governance ledger record_hash of the entry decision snapshot (data/decision_ledger.jsonl)';
