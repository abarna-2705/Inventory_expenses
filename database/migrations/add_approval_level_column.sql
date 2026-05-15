-- Add approval_level column to purchase_request_approvals table
-- This enables sequential approval workflow: Level 1 = Managers, Level 2 = CEO, Level 3 = Finance

ALTER TABLE purchase_request_approvals 
ADD COLUMN IF NOT EXISTS approval_level INT NOT NULL DEFAULT 1 
COMMENT '1=Manager, 2=CEO, 3=Finance';

-- Update existing records to set proper approval levels based on user roles
UPDATE purchase_request_approvals pra
INNER JOIN users u ON pra.approver_id = u.id
SET pra.approval_level = CASE
  WHEN u.role = 'admin' THEN 2  -- CEO level
  WHEN u.role = 'manager' AND u.department = 'Finance' THEN 3  -- Finance level
  WHEN u.role = 'manager' THEN 1  -- Regular manager level
  ELSE 1
END;

-- Add index for better query performance
CREATE INDEX IF NOT EXISTS idx_approval_level ON purchase_request_approvals(approval_level);
