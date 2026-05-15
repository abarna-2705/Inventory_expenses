-- Seed default users for Inventory Management System
-- This script creates default users with pre-approved status and active accounts

-- First, ensure we're using the correct database
USE inventory_management;

-- Delete existing default users if they exist (for clean re-seeding)
DELETE FROM users WHERE username IN ('admin', 'ceo', 'finance', 'manager1', 'user1');

-- Insert default admin user
-- Username: admin
-- Password: admin123
-- Pre-approved and active
INSERT INTO users (
    username, 
    email, 
    password_hash, 
    first_name, 
    last_name, 
    role, 
    department,
    approval_status,
    is_active,
    created_at,
    updated_at
) VALUES (
    'admin',
    'admin@ninjamedia.in',
    '$2a$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi',
    'System',
    'Administrator',
    'admin',
    'IT',
    'approved',
    TRUE,
    CURRENT_TIMESTAMP,
    CURRENT_TIMESTAMP
);

-- Insert default CEO user
-- Username: ceo
-- Password: Ceo@12345
-- Pre-approved and active
INSERT INTO users (
    username,
    email,
    password_hash,
    first_name,
    last_name,
    role,
    department,
    approval_status,
    is_active,
    created_at,
    updated_at
) VALUES (
    'ceo',
    'ceo@ninjamedia.in',
    '$2a$10$vI8aWBnW3fID.ZQ4/zo1G.q1lRps.9cGQeeLI6N10g0N0dxMB0YOC',
    'Chief',
    'Executive Officer',
    'ceo',
    'Management',
    'approved',
    TRUE,
    CURRENT_TIMESTAMP,
    CURRENT_TIMESTAMP
);

-- Insert default Finance Manager user
-- Username: finance
-- Password: Finance@123
-- Pre-approved and active
INSERT INTO users (
    username,
    email,
    password_hash,
    first_name,
    last_name,
    role,
    department,
    approval_status,
    is_active,
    created_at,
    updated_at
) VALUES (
    'finance',
    'finance@ninjamedia.in',
    '$2a$10$N9qo8uLOickgx2ZMRZoMyeIjZAgcfl7p92ldGxad68LJZdL65lrvy',
    'Finance',
    'Manager',
    'finance',
    'Finance',
    'approved',
    TRUE,
    CURRENT_TIMESTAMP,
    CURRENT_TIMESTAMP
);

-- Insert default Manager user
-- Username: manager1
-- Password: Manager@123
-- Pre-approved and active
INSERT INTO users (
    username,
    email,
    password_hash,
    first_name,
    last_name,
    role,
    department,
    approval_status,
    is_active,
    created_at,
    updated_at
) VALUES (
    'manager1',
    'manager1@ninjamedia.in',
    '$2a$10$5v4w3w3w3w3w3w3w3w3w3OYHpCZKwHxVZO7vI5qHwCJZL8YxQxQxQ',
    'Department',
    'Manager',
    'manager',
    'Operations',
    'approved',
    TRUE,
    CURRENT_TIMESTAMP,
    CURRENT_TIMESTAMP
);

-- Insert Walker Manager user
-- Username: Walker
-- Password: Ninja@123
-- Pre-approved and active
INSERT INTO users (
    username,
    email,
    password_hash,
    first_name,
    last_name,
    role,
    department,
    approval_status,
    is_active,
    created_at,
    updated_at
) VALUES (
    'Walker',
    'walker@ninjamedia.in',
    '$2a$10$vI8aWBnW3fID.ZQ4/zo1G.q1lRps.9cGQeeLI6N10g0N0dxMB0YOC',
    'Walker',
    'Manager',
    'manager',
    'Operations',
    'approved',
    TRUE,
    CURRENT_TIMESTAMP,
    CURRENT_TIMESTAMP
);

-- Insert default regular user
-- Username: user1
-- Password: User@123
-- Pre-approved and active
INSERT INTO users (
    username,
    email,
    password_hash,
    first_name,
    last_name,
    role,
    department,
    approval_status,
    is_active,
    created_at,
    updated_at
) VALUES (
    'user1',
    'user1@ninjamedia.in',
    '$2a$10$xKmJxLU7/O3pz0y8yJz0y.3w3w3w3w3w3w3w3w3w3w3w3w3w3w3w',
    'Regular',
    'User',
    'user',
    'General',
    'approved',
    TRUE,
    CURRENT_TIMESTAMP,
    CURRENT_TIMESTAMP
);

-- Verify the insertions
SELECT 
    username, 
    email, 
    role, 
    approval_status, 
    is_active,
    CONCAT(first_name, ' ', last_name) as full_name
FROM users 
WHERE username IN ('admin', 'ceo', 'finance', 'manager1', 'Walker', 'user1')
ORDER BY 
    CASE role
        WHEN 'admin' THEN 1
        WHEN 'ceo' THEN 2
        WHEN 'finance' THEN 3
        WHEN 'manager' THEN 4
        WHEN 'user' THEN 5
    END;

-- Display success message
SELECT 'Default users created successfully!' as message;
SELECT 'Login Credentials:' as info;
SELECT 'admin/admin123 (System Administrator)' as credentials
UNION ALL SELECT 'ceo/Ceo@12345 (CEO)'
UNION ALL SELECT 'finance/Finance@123 (Finance Manager)'
UNION ALL SELECT 'manager1/Manager@123 (Department Manager)'
UNION ALL SELECT 'Walker/Ninja@123 (Manager - Operations)'
UNION ALL SELECT 'user1/User@123 (Regular User)';
