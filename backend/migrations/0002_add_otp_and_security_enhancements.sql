-- ===========================================================================
-- Migration 0002: Add 6-Digit OTP and Security Enhancements
-- Created: 2026-09-13
-- Description: Ensures otp_code and attempts_count columns on email_verifications table.
-- ===========================================================================

-- 1. Ensure OTP code and attempts count exist on email_verifications
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_name = 'email_verifications' AND column_name = 'otp_code'
    ) THEN
        ALTER TABLE email_verifications ADD COLUMN otp_code TEXT;
    END IF;

    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_name = 'email_verifications' AND column_name = 'attempts_count'
    ) THEN
        ALTER TABLE email_verifications ADD COLUMN attempts_count INTEGER NOT NULL DEFAULT 0;
    END IF;
END $$;

-- 2. Performance Index for OTP verification lookups
CREATE INDEX IF NOT EXISTS idx_email_verif_otp ON email_verifications(otp_code);
