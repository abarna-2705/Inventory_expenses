-- Migration to update user roles ENUM to support workflow roles
-- This adds 'ceo', 'finance', and 'user' roles to the existing enum

USE inventory_management;

-- Step 1: Add temporary column with new enum values
ALTER TABLE users ADD COLUMN role_new ENUM('admin', 'ceo', 'finance', 'manager', 'user', 'staff', 'viewer') NOT NULL DEFAULT 'user';

-- Step 2: Copy data from old role column to new column
UPDATE users SET role_new = 
  CASE role
    WHEN 'admin' THEN 'admin'
    WHEN 'manager' THEN 'manager'
    WHEN 'staff' THEN 'user'
    WHEN 'viewer' THEN 'viewer'
    ELSE 'user'
  END;

-- Step 3: Drop the old role column
ALTER TABLE users DROP COLUMN role;

-- Step 4: Rename the new column to role
ALTER TABLE users CHANGE COLUMN role_new role ENUM('admin', 'ceo', 'finance', 'manager', 'user', 'staff', 'viewer') NOT NULL DEFAULT 'user';

-- Verify the migration
SELECT 'Migration completed successfully' as status;
SELECT username, role, approval_status, is_active FROM users;
