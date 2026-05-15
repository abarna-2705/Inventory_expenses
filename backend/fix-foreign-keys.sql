-- Fix purchase_requests table with proper constraints
PRAGMA foreign_keys = OFF;
BEGIN TRANSACTION;

-- Create temporary table with correct structure
CREATE TABLE purchase_requests_fixed (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    pr_number VARCHAR(50) NOT NULL UNIQUE,
    department VARCHAR(100) NOT NULL,
    requested_by INTEGER NOT NULL,
    priority TEXT DEFAULT 'MEDIUM',
    status TEXT DEFAULT 'DRAFT',
    total_amount DECIMAL(15,2) DEFAULT 0,
    justification TEXT,
    required_date DATE,
    approved_by INTEGER,
    approved_at DATETIME,
    rejection_reason TEXT,
    created_at DATETIME NOT NULL,
    updated_at DATETIME NOT NULL,
    quote_price DECIMAL(15, 2),
    quote_document TEXT,
    quote_uploaded_by INTEGER,
    quote_uploaded_at DATETIME,
    FOREIGN KEY (requested_by) REFERENCES users(id) ON DELETE NO ACTION ON UPDATE CASCADE,
    FOREIGN KEY (approved_by) REFERENCES users(id) ON DELETE SET NULL ON UPDATE CASCADE,
    FOREIGN KEY (quote_uploaded_by) REFERENCES users(id) ON DELETE SET NULL ON UPDATE CASCADE
);

-- Copy all data
INSERT INTO purchase_requests_fixed 
SELECT * FROM purchase_requests;

-- Drop old table
DROP TABLE purchase_requests;

-- Rename new table
ALTER TABLE purchase_requests_fixed RENAME TO purchase_requests;

COMMIT;
PRAGMA foreign_keys = ON;
