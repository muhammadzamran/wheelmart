-- ============================================================================
-- WheelMart — Migration 005: Shared conversation / reply system
--
-- ADDITIVE ONLY.
--
-- Adds one generic `conversation_replies` table used by BOTH inboxes:
--   · contact_messages  (general enquiries, no vehicle)
--   · vehicle_enquiries (vehicle-specific leads, keep their vehicle link)
--
-- A reply points at a thread via (thread_type, thread_id) rather than a
-- foreign key to one table, so the same reply/threading logic serves both
-- inboxes with no duplicated code. Referential integrity is enforced in the
-- application layer, which deletes replies alongside their parent thread.
--
-- Also extends contact_messages with the status workflow and starring.
--
-- No "USE <database>" — the runner connects using DB_NAME.
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1. contact_messages: status workflow, starring
--
-- The legacy `is_read` column is intentionally KEPT and backfilled below, so
-- older code paths and existing data continue to work unchanged.
-- ----------------------------------------------------------------------------

ALTER TABLE contact_messages
  ADD COLUMN status ENUM('new', 'read', 'replied', 'resolved', 'closed')
             NOT NULL DEFAULT 'new' AFTER message,
  ADD COLUMN is_starred TINYINT(1) NOT NULL DEFAULT 0 AFTER status,
  ADD COLUMN replied_at TIMESTAMP NULL DEFAULT NULL AFTER is_starred;

-- Backfill: anything previously flagged read becomes status 'read'.
UPDATE contact_messages SET status = 'read' WHERE is_read = 1 AND status = 'new';

CREATE INDEX idx_contact_messages_status ON contact_messages (status, created_at);

-- ----------------------------------------------------------------------------
-- 2. vehicle_enquiries: align the status workflow with contact_messages
--
-- The existing ENUM only had new/replied/closed. Widening it to the shared
-- five-state workflow is a non-destructive change: every existing value
-- remains valid.
-- ----------------------------------------------------------------------------

ALTER TABLE vehicle_enquiries
  MODIFY COLUMN status ENUM('new', 'read', 'replied', 'resolved', 'closed')
                NOT NULL DEFAULT 'new';

ALTER TABLE vehicle_enquiries
  ADD COLUMN is_starred TINYINT(1) NOT NULL DEFAULT 0 AFTER status,
  ADD COLUMN replied_at TIMESTAMP NULL DEFAULT NULL AFTER is_starred;

-- ----------------------------------------------------------------------------
-- 3. conversation_replies — the shared thread table
--
-- thread_type: 'message'  → contact_messages.id
--              'enquiry'  → vehicle_enquiries.id
--
-- email_status records whether the reply actually left the server:
--   pending — saved, but SMTP is not configured yet (or send not attempted)
--   sent    — accepted by the SMTP server
--   failed  — send attempted and rejected (see error_note)
--
-- This means replies are ALWAYS preserved in the database even with no SMTP
-- configured, and enabling SMTP later requires no schema or UI change.
-- ----------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS conversation_replies (
  id           INT UNSIGNED NOT NULL AUTO_INCREMENT,
  thread_type  ENUM('message', 'enquiry') NOT NULL,
  thread_id    INT UNSIGNED NOT NULL,
  admin_id     INT UNSIGNED NULL,
  body         TEXT         NOT NULL,
  email_status ENUM('pending', 'sent', 'failed') NOT NULL DEFAULT 'pending',
  error_note   VARCHAR(255) NULL,
  sent_at      TIMESTAMP    NULL DEFAULT NULL,
  created_at   TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at   TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP
                            ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_replies_thread (thread_type, thread_id, created_at),
  CONSTRAINT fk_replies_admin
    FOREIGN KEY (admin_id) REFERENCES admins (id)
    ON DELETE SET NULL
) ENGINE = InnoDB;
