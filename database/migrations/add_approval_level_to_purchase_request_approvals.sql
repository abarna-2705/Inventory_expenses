-- Add approval_level column to purchase_request_approvals table
ALTER TABLE purchase_request_approvals 
ADD COLUMN approval_level INT DEFAULT 1 AFTER approver_id;

-- Update existing records based on user roles
UPDATE purchase_request_approvals pra
INNER JOIN users u ON pra.approver_id = u.id
SET pra.approval_level = CASE
    WHEN u.role = 'manager' THEN 1
    WHEN u.role = 'ceo' OR u.department LIKE '%Chief Executive%' THEN 2
    WHEN u.role = 'finance' THEN 3
    WHEN u.role = 'admin' THEN 1
    ELSE 1
END;
