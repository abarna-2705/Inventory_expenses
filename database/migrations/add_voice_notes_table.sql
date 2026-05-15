-- Migration: Add purchase_request_voice_notes table
-- Date: 2025-11-17
-- Description: Add voice notes support for purchase requests

USE inventory_management;

-- Create purchase_request_voice_notes table
CREATE TABLE IF NOT EXISTS purchase_request_voice_notes (
    id INT PRIMARY KEY AUTO_INCREMENT,
    pr_id INT NOT NULL,
    recorded_by INT NOT NULL,
    transcript TEXT,
    audio_mime_type VARCHAR(100) NOT NULL,
    audio_duration INT,
    audio_content LONGBLOB NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (pr_id) REFERENCES purchase_requests(id) ON DELETE CASCADE,
    FOREIGN KEY (recorded_by) REFERENCES users(id)
);

-- Add index for faster lookups
CREATE INDEX IF NOT EXISTS idx_pr_voice_notes_pr_id ON purchase_request_voice_notes(pr_id);
CREATE INDEX IF NOT EXISTS idx_pr_voice_notes_recorded_by ON purchase_request_voice_notes(recorded_by);

-- Verify table creation
SELECT 'Voice notes table created successfully' AS status;
