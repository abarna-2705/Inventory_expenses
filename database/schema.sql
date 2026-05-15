-- Inventory and Procurement Management Database Schema
-- MySQL Database Creation Script

CREATE DATABASE IF NOT EXISTS inventory_management;
USE inventory_management;

-- ============================
-- 1. USERS AND AUTHENTICATION
-- ============================

CREATE TABLE users (
    id INT PRIMARY KEY AUTO_INCREMENT,
    username VARCHAR(50) UNIQUE NOT NULL,
    email VARCHAR(100) UNIQUE NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    first_name VARCHAR(50) NOT NULL,
    last_name VARCHAR(50) NOT NULL,
    role ENUM('admin', 'manager', 'staff', 'viewer') NOT NULL DEFAULT 'staff',
    department VARCHAR(100),
    phone VARCHAR(20),
    profile_image LONGTEXT,
    is_active BOOLEAN DEFAULT TRUE,
    last_login TIMESTAMP NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

CREATE TABLE user_sessions (
    id INT PRIMARY KEY AUTO_INCREMENT,
    user_id INT NOT NULL,
    token_hash VARCHAR(255) NOT NULL,
    expires_at TIMESTAMP NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

-- ============================
-- 2. SUPPLIERS MANAGEMENT
-- ============================

CREATE TABLE suppliers (
    id INT PRIMARY KEY AUTO_INCREMENT,
    name VARCHAR(200) NOT NULL,
    contact_person VARCHAR(100),
    email VARCHAR(100),
    phone VARCHAR(20),
    address TEXT,
    city VARCHAR(100),
    state VARCHAR(100),
    pincode VARCHAR(10),
    country VARCHAR(100) DEFAULT 'India',
    gst_number VARCHAR(20),
    pan_number VARCHAR(15),
    payment_terms VARCHAR(100),
    credit_limit DECIMAL(15,2) DEFAULT 0,
    rating DECIMAL(3,2) DEFAULT 0,
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

CREATE TABLE supplier_performance (
    id INT PRIMARY KEY AUTO_INCREMENT,
    supplier_id INT NOT NULL,
    delivery_rating DECIMAL(3,2) DEFAULT 0,
    quality_rating DECIMAL(3,2) DEFAULT 0,
    service_rating DECIMAL(3,2) DEFAULT 0,
    total_orders INT DEFAULT 0,
    on_time_deliveries INT DEFAULT 0,
    evaluation_date DATE,
    comments TEXT,
    evaluated_by INT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (supplier_id) REFERENCES suppliers(id) ON DELETE CASCADE,
    FOREIGN KEY (evaluated_by) REFERENCES users(id)
);

-- ============================
-- 3. INVENTORY MANAGEMENT
-- ============================

CREATE TABLE categories (
    id INT PRIMARY KEY AUTO_INCREMENT,
    name VARCHAR(100) NOT NULL,
    description TEXT,
    parent_id INT NULL,
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (parent_id) REFERENCES categories(id)
);

CREATE TABLE units (
    id INT PRIMARY KEY AUTO_INCREMENT,
    name VARCHAR(50) NOT NULL,
    abbreviation VARCHAR(10) NOT NULL,
    description TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE items (
    id INT PRIMARY KEY AUTO_INCREMENT,
    item_code VARCHAR(50) UNIQUE NOT NULL,
    name VARCHAR(200) NOT NULL,
    description TEXT,
    category_id INT,
    unit_id INT,
    minimum_stock DECIMAL(10,2) DEFAULT 0,
    reorder_level DECIMAL(10,2) DEFAULT 0,
    maximum_stock DECIMAL(10,2) DEFAULT 0,
    current_stock DECIMAL(10,2) DEFAULT 0,
    unit_price DECIMAL(10,2) DEFAULT 0,
    barcode VARCHAR(100),
    qr_code VARCHAR(100),
    location VARCHAR(100),
    is_active BOOLEAN DEFAULT TRUE,
    created_by INT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (category_id) REFERENCES categories(id),
    FOREIGN KEY (unit_id) REFERENCES units(id),
    FOREIGN KEY (created_by) REFERENCES users(id)
);

CREATE TABLE stock_movements (
    id INT PRIMARY KEY AUTO_INCREMENT,
    item_id INT NOT NULL,
    movement_type ENUM('IN', 'OUT', 'ADJUSTMENT', 'TRANSFER') NOT NULL,
    quantity DECIMAL(10,2) NOT NULL,
    unit_price DECIMAL(10,2),
    reference_type ENUM('GRN', 'ISSUE', 'RETURN', 'ADJUSTMENT', 'TRANSFER') NOT NULL,
    reference_id INT,
    remarks TEXT,
    performed_by INT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (item_id) REFERENCES items(id),
    FOREIGN KEY (performed_by) REFERENCES users(id)
);

-- ============================
-- 4. PROCUREMENT MANAGEMENT
-- ============================

CREATE TABLE purchase_requests (
    id INT PRIMARY KEY AUTO_INCREMENT,
    pr_number VARCHAR(50) UNIQUE NOT NULL,
    department VARCHAR(100),
    requested_by INT NOT NULL,
    priority ENUM('LOW', 'MEDIUM', 'HIGH', 'URGENT') DEFAULT 'MEDIUM',
    status ENUM('DRAFT', 'SUBMITTED', 'APPROVED', 'REJECTED', 'CONVERTED') DEFAULT 'DRAFT',
    total_amount DECIMAL(15,2) DEFAULT 0,
    justification TEXT,
    required_date DATE,
    approved_by INT NULL,
    approved_at TIMESTAMP NULL,
    rejection_reason TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (requested_by) REFERENCES users(id),
    FOREIGN KEY (approved_by) REFERENCES users(id)
);

CREATE TABLE purchase_request_items (
    id INT PRIMARY KEY AUTO_INCREMENT,
    pr_id INT NOT NULL,
    item_id INT,
    item_description VARCHAR(500),
    quantity DECIMAL(10,2) NOT NULL,
    unit_price DECIMAL(10,2),
    total_price DECIMAL(15,2),
    remarks TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (pr_id) REFERENCES purchase_requests(id) ON DELETE CASCADE,
    FOREIGN KEY (item_id) REFERENCES items(id)
);

CREATE TABLE purchase_request_approvals (
    id INT PRIMARY KEY AUTO_INCREMENT,
    pr_id INT NOT NULL,
    approver_id INT NOT NULL,
    approval_level INT DEFAULT 1,
    status ENUM('PENDING', 'APPROVED', 'REJECTED') DEFAULT 'PENDING',
    remark TEXT,
    decided_at TIMESTAMP NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (pr_id) REFERENCES purchase_requests(id) ON DELETE CASCADE,
    FOREIGN KEY (approver_id) REFERENCES users(id)
);

CREATE TABLE purchase_request_voice_notes (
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

CREATE TABLE rfq_requests (
    id INT PRIMARY KEY AUTO_INCREMENT,
    rfq_number VARCHAR(50) UNIQUE NOT NULL,
    pr_id INT,
    title VARCHAR(200),
    description TEXT,
    status ENUM('DRAFT', 'SENT', 'RESPONSES_RECEIVED', 'EVALUATED', 'CLOSED') DEFAULT 'DRAFT',
    quote_deadline DATE,
    terms_conditions TEXT,
    created_by INT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (pr_id) REFERENCES purchase_requests(id),
    FOREIGN KEY (created_by) REFERENCES users(id)
);

CREATE TABLE rfq_suppliers (
    id INT PRIMARY KEY AUTO_INCREMENT,
    rfq_id INT NOT NULL,
    supplier_id INT NOT NULL,
    sent_at TIMESTAMP NULL,
    response_received BOOLEAN DEFAULT FALSE,
    response_date TIMESTAMP NULL,
    total_quote_amount DECIMAL(15,2),
    remarks TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (rfq_id) REFERENCES rfq_requests(id) ON DELETE CASCADE,
    FOREIGN KEY (supplier_id) REFERENCES suppliers(id)
);

CREATE TABLE supplier_quotes (
    id INT PRIMARY KEY AUTO_INCREMENT,
    rfq_supplier_id INT NOT NULL,
    item_description VARCHAR(500),
    quantity DECIMAL(10,2),
    unit_price DECIMAL(10,2),
    total_price DECIMAL(15,2),
    delivery_time_days INT,
    warranty_period VARCHAR(100),
    remarks TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (rfq_supplier_id) REFERENCES rfq_suppliers(id) ON DELETE CASCADE
);

CREATE TABLE purchase_orders (
    id INT PRIMARY KEY AUTO_INCREMENT,
    po_number VARCHAR(50) UNIQUE NOT NULL,
    supplier_id INT NOT NULL,
    rfq_id INT,
    pr_id INT,
    status ENUM('DRAFT', 'PENDING', 'ORDERED', 'PARTIALLY_RECEIVED', 'RECEIVED', 'CLOSED', 'CANCELLED') DEFAULT 'DRAFT',
    order_date DATE,
    expected_delivery_date DATE,
    actual_delivery_date DATE,
    total_amount DECIMAL(15,2) DEFAULT 0,
    tax_amount DECIMAL(15,2) DEFAULT 0,
    discount_amount DECIMAL(15,2) DEFAULT 0,
    net_amount DECIMAL(15,2) DEFAULT 0,
    payment_terms VARCHAR(200),
    delivery_address TEXT,
    special_instructions TEXT,
    created_by INT,
    approved_by INT,
    approved_at TIMESTAMP NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (supplier_id) REFERENCES suppliers(id),
    FOREIGN KEY (rfq_id) REFERENCES rfq_requests(id),
    FOREIGN KEY (pr_id) REFERENCES purchase_requests(id),
    FOREIGN KEY (created_by) REFERENCES users(id),
    FOREIGN KEY (approved_by) REFERENCES users(id)
);

CREATE TABLE purchase_order_items (
    id INT PRIMARY KEY AUTO_INCREMENT,
    po_id INT NOT NULL,
    item_id INT,
    item_description VARCHAR(500),
    quantity DECIMAL(10,2) NOT NULL,
    received_quantity DECIMAL(10,2) DEFAULT 0,
    unit_price DECIMAL(10,2),
    total_price DECIMAL(15,2),
    tax_rate DECIMAL(5,2) DEFAULT 0,
    discount_rate DECIMAL(5,2) DEFAULT 0,
    remarks TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (po_id) REFERENCES purchase_orders(id) ON DELETE CASCADE,
    FOREIGN KEY (item_id) REFERENCES items(id)
);

-- ============================
-- 5. GOODS RECEIPT AND INVOICING
-- ============================

CREATE TABLE goods_receipt_notes (
    id INT PRIMARY KEY AUTO_INCREMENT,
    grn_number VARCHAR(50) UNIQUE NOT NULL,
    po_id INT NOT NULL,
    supplier_id INT NOT NULL,
    receipt_date DATE,
    invoice_number VARCHAR(100),
    invoice_date DATE,
    invoice_amount DECIMAL(15,2),
    status ENUM('DRAFT', 'RECEIVED', 'VERIFIED', 'REJECTED') DEFAULT 'DRAFT',
    received_by INT,
    verified_by INT,
    verified_at TIMESTAMP NULL,
    remarks TEXT,
    quality_check_status ENUM('PENDING', 'PASSED', 'FAILED') DEFAULT 'PENDING',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (po_id) REFERENCES purchase_orders(id),
    FOREIGN KEY (supplier_id) REFERENCES suppliers(id),
    FOREIGN KEY (received_by) REFERENCES users(id),
    FOREIGN KEY (verified_by) REFERENCES users(id)
);

CREATE TABLE grn_items (
    id INT PRIMARY KEY AUTO_INCREMENT,
    grn_id INT NOT NULL,
    po_item_id INT NOT NULL,
    item_id INT,
    quantity_ordered DECIMAL(10,2),
    quantity_received DECIMAL(10,2),
    quantity_accepted DECIMAL(10,2),
    quantity_rejected DECIMAL(10,2),
    unit_price DECIMAL(10,2),
    batch_number VARCHAR(100),
    expiry_date DATE,
    quality_remarks TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (grn_id) REFERENCES goods_receipt_notes(id) ON DELETE CASCADE,
    FOREIGN KEY (po_item_id) REFERENCES purchase_order_items(id),
    FOREIGN KEY (item_id) REFERENCES items(id)
);

-- ============================
-- 6. STOCK ISSUES AND RETURNS
-- ============================

CREATE TABLE stock_issues (
    id INT PRIMARY KEY AUTO_INCREMENT,
    issue_number VARCHAR(50) UNIQUE NOT NULL,
    department VARCHAR(100),
    issued_to INT,
    purpose VARCHAR(500),
    issue_date DATE,
    status ENUM('DRAFT', 'ISSUED', 'RETURNED', 'CLOSED') DEFAULT 'DRAFT',
    total_value DECIMAL(15,2) DEFAULT 0,
    issued_by INT,
    approved_by INT,
    remarks TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (issued_to) REFERENCES users(id),
    FOREIGN KEY (issued_by) REFERENCES users(id),
    FOREIGN KEY (approved_by) REFERENCES users(id)
);

CREATE TABLE stock_issue_items (
    id INT PRIMARY KEY AUTO_INCREMENT,
    issue_id INT NOT NULL,
    item_id INT NOT NULL,
    quantity_requested DECIMAL(10,2),
    quantity_issued DECIMAL(10,2),
    unit_price DECIMAL(10,2),
    total_value DECIMAL(15,2),
    remarks TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (issue_id) REFERENCES stock_issues(id) ON DELETE CASCADE,
    FOREIGN KEY (item_id) REFERENCES items(id)
);

CREATE TABLE stock_returns (
    id INT PRIMARY KEY AUTO_INCREMENT,
    return_number VARCHAR(50) UNIQUE NOT NULL,
    issue_id INT,
    returned_by INT,
    return_date DATE,
    reason VARCHAR(500),
    status ENUM('PENDING', 'ACCEPTED', 'REJECTED') DEFAULT 'PENDING',
    total_value DECIMAL(15,2) DEFAULT 0,
    processed_by INT,
    processed_at TIMESTAMP NULL,
    remarks TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (issue_id) REFERENCES stock_issues(id),
    FOREIGN KEY (returned_by) REFERENCES users(id),
    FOREIGN KEY (processed_by) REFERENCES users(id)
);

CREATE TABLE stock_return_items (
    id INT PRIMARY KEY AUTO_INCREMENT,
    return_id INT NOT NULL,
    item_id INT NOT NULL,
    quantity_returned DECIMAL(10,2),
    quantity_accepted DECIMAL(10,2),
    condition_status ENUM('GOOD', 'DAMAGED', 'EXPIRED') DEFAULT 'GOOD',
    unit_price DECIMAL(10,2),
    total_value DECIMAL(15,2),
    remarks TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (return_id) REFERENCES stock_returns(id) ON DELETE CASCADE,
    FOREIGN KEY (item_id) REFERENCES items(id)
);

-- ============================
-- 7. FINANCIAL TRACKING
-- ============================

CREATE TABLE invoices (
    id INT PRIMARY KEY AUTO_INCREMENT,
    invoice_number VARCHAR(100) UNIQUE NOT NULL,
    supplier_id INT NOT NULL,
    po_id INT,
    grn_id INT,
    invoice_date DATE,
    due_date DATE,
    subtotal DECIMAL(15,2) DEFAULT 0,
    tax_amount DECIMAL(15,2) DEFAULT 0,
    discount_amount DECIMAL(15,2) DEFAULT 0,
    total_amount DECIMAL(15,2) DEFAULT 0,
    paid_amount DECIMAL(15,2) DEFAULT 0,
    balance_amount DECIMAL(15,2) DEFAULT 0,
    status ENUM('PENDING', 'PARTIALLY_PAID', 'PAID', 'OVERDUE', 'CANCELLED') DEFAULT 'PENDING',
    payment_terms VARCHAR(200),
    gst_treatment VARCHAR(100),
    place_of_supply VARCHAR(100),
    remarks TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (supplier_id) REFERENCES suppliers(id),
    FOREIGN KEY (po_id) REFERENCES purchase_orders(id),
    FOREIGN KEY (grn_id) REFERENCES goods_receipt_notes(id)
);

CREATE TABLE payments (
    id INT PRIMARY KEY AUTO_INCREMENT,
    payment_number VARCHAR(50) UNIQUE NOT NULL,
    invoice_id INT,
    supplier_id INT NOT NULL,
    payment_date DATE,
    amount DECIMAL(15,2),
    payment_method ENUM('CASH', 'CHEQUE', 'BANK_TRANSFER', 'UPI', 'CREDIT_CARD') DEFAULT 'BANK_TRANSFER',
    reference_number VARCHAR(100),
    bank_details TEXT,
    status ENUM('PENDING', 'PROCESSED', 'CLEARED', 'REJECTED') DEFAULT 'PENDING',
    processed_by INT,
    remarks TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (invoice_id) REFERENCES invoices(id),
    FOREIGN KEY (supplier_id) REFERENCES suppliers(id),
    FOREIGN KEY (processed_by) REFERENCES users(id)
);

-- ============================
-- 8. NOTIFICATIONS AND ALERTS
-- ============================

CREATE TABLE notifications (
    id INT PRIMARY KEY AUTO_INCREMENT,
    user_id INT,
    type ENUM('LOW_STOCK', 'APPROVAL_PENDING', 'PO_DELIVERY', 'PAYMENT_DUE', 'GENERAL') NOT NULL,
    title VARCHAR(200) NOT NULL,
    message TEXT,
    reference_type VARCHAR(50),
    reference_id INT,
    is_read BOOLEAN DEFAULT FALSE,
    priority ENUM('LOW', 'MEDIUM', 'HIGH') DEFAULT 'MEDIUM',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    read_at TIMESTAMP NULL,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE TABLE system_settings (
    id INT PRIMARY KEY AUTO_INCREMENT,
    setting_key VARCHAR(100) UNIQUE NOT NULL,
    setting_value TEXT,
    description TEXT,
    data_type ENUM('STRING', 'INTEGER', 'DECIMAL', 'BOOLEAN', 'JSON') DEFAULT 'STRING',
    updated_by INT,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (updated_by) REFERENCES users(id)
);

-- ============================
-- INDEXES FOR PERFORMANCE
-- ============================

-- Users table indexes
CREATE INDEX idx_users_email ON users(email);
CREATE INDEX idx_users_username ON users(username);
CREATE INDEX idx_users_role ON users(role);

-- Suppliers table indexes
CREATE INDEX idx_suppliers_name ON suppliers(name);
CREATE INDEX idx_suppliers_gst ON suppliers(gst_number);

-- Items table indexes
CREATE INDEX idx_items_code ON items(item_code);
CREATE INDEX idx_items_name ON items(name);
CREATE INDEX idx_items_category ON items(category_id);
CREATE INDEX idx_items_barcode ON items(barcode);

-- Purchase requests indexes
CREATE INDEX idx_pr_number ON purchase_requests(pr_number);
CREATE INDEX idx_pr_status ON purchase_requests(status);
CREATE INDEX idx_pr_requested_by ON purchase_requests(requested_by);

-- Purchase orders indexes
CREATE INDEX idx_po_number ON purchase_orders(po_number);
CREATE INDEX idx_po_status ON purchase_orders(status);
CREATE INDEX idx_po_supplier ON purchase_orders(supplier_id);
CREATE INDEX idx_po_date ON purchase_orders(order_date);

-- Stock movements indexes
CREATE INDEX idx_stock_movements_item ON stock_movements(item_id);
CREATE INDEX idx_stock_movements_type ON stock_movements(movement_type);
CREATE INDEX idx_stock_movements_date ON stock_movements(created_at);

-- Notifications indexes
CREATE INDEX idx_notifications_user ON notifications(user_id);
CREATE INDEX idx_notifications_type ON notifications(type);
CREATE INDEX idx_notifications_read ON notifications(is_read);

CREATE TABLE notification_contacts (
    id INT PRIMARY KEY AUTO_INCREMENT,
    name VARCHAR(150) NOT NULL,
    contact_type ENUM('email', 'phone') NOT NULL,
    email VARCHAR(200),
    phone VARCHAR(25),
    domain VARCHAR(120),
    allow_email BOOLEAN DEFAULT FALSE,
    allow_whatsapp BOOLEAN DEFAULT FALSE,
    allow_sms BOOLEAN DEFAULT FALSE,
    allow_call BOOLEAN DEFAULT FALSE,
    notes VARCHAR(255),
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    CONSTRAINT chk_notification_contacts_email_domain CHECK (
        contact_type <> 'email' OR domain IN ('ninjamedia.in', 'ninjacorp.in')
    )
);


CREATE TABLE locations (
    id INT PRIMARY KEY AUTO_INCREMENT,
    state VARCHAR(100) NOT NULL COMMENT 'Indian state or union territory',
    division VARCHAR(200) NOT NULL,
    station_name VARCHAR(200) NOT NULL,
    station_code VARCHAR(50) NOT NULL,
    is_active BOOLEAN DEFAULT TRUE,
    created_by INT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (created_by) REFERENCES users(id),
    INDEX idx_state (state),
    INDEX idx_division (division),
    INDEX idx_is_active (is_active)
);

CREATE TABLE assets (
  id INT NOT NULL AUTO_INCREMENT,
  assets_type VARCHAR(100) NOT NULL,
  category VARCHAR(200) NOT NULL,
  assets_code VARCHAR(200) NOT NULL,
  model VARCHAR(200) NOT NULL,
  brand VARCHAR(200) NOT NULL,
  status VARCHAR(200) NOT NULL,
  assigned_by VARCHAR(200) NOT NULL,
  assigned_to VARCHAR(200) NOT NULL,
  purchase_date DATE NOT NULL,
  purchase_cost VARCHAR(200) NOT NULL,
  vendor_supplier VARCHAR(200) NOT NULL,
  warranty_start_date DATE NOT NULL,
  warranty_end_date DATE NOT NULL,
  created_by INT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  CONSTRAINT fk_assets_user FOREIGN KEY (created_by) REFERENCES users(id)
) 


-- ============================
-- INITIAL DATA INSERTION
-- ============================

-- Insert default units
INSERT INTO units (name, abbreviation, description) VALUES
('Pieces', 'PCS', 'Individual pieces or units'),
('Kilograms', 'KG', 'Weight in kilograms'),
('Meters', 'MTR', 'Length in meters'),
('Liters', 'LTR', 'Volume in liters'),
('Boxes', 'BOX', 'Items packed in boxes'),
('Sets', 'SET', 'Complete sets of items'),
('Dozens', 'DOZ', 'Items counted in dozens'),
('Packets', 'PKT', 'Items in packets');

-- Insert default categories
INSERT INTO categories (name, description) VALUES
('Office Supplies', 'General office stationery and supplies'),
('IT Equipment', 'Computers, laptops, and IT accessories'),
('Furniture', 'Office furniture and fixtures'),
('Raw Materials', 'Manufacturing raw materials'),
('Maintenance', 'Maintenance and repair items'),
('Safety Equipment', 'Safety and security equipment'),
('Consumables', 'Consumable items and supplies');

-- Insert default users with pre-approved status and active accounts
-- These users can login immediately without approval

-- Admin user (password: admin123)
INSERT INTO users (username, email, password_hash, first_name, last_name, role, department, approval_status, is_active) VALUES
('admin', 'admin@ninjamedia.in', '$2a$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi', 'System', 'Administrator', 'admin', 'IT', 'approved', TRUE);

-- CEO user (password: Ceo@12345)
INSERT INTO users (username, email, password_hash, first_name, last_name, role, department, approval_status, is_active) VALUES
('ceo', 'ceo@ninjamedia.in', '$2a$10$vI8aWBnW3fID.ZQ4/zo1G.q1lRps.9cGQeeLI6N10g0N0dxMB0YOC', 'Chief', 'Executive Officer', 'ceo', 'Management', 'approved', TRUE);

-- Finance Manager user (password: Finance@123)
INSERT INTO users (username, email, password_hash, first_name, last_name, role, department, approval_status, is_active) VALUES
('finance', 'finance@ninjamedia.in', '$2a$10$N9qo8uLOickgx2ZMRZoMyeIjZAgcfl7p92ldGxad68LJZdL65lrvy', 'Finance', 'Manager', 'finance', 'Finance', 'approved', TRUE);

-- Manager user (password: Manager@123)
INSERT INTO users (username, email, password_hash, first_name, last_name, role, department, approval_status, is_active) VALUES
('manager1', 'manager1@ninjamedia.in', '$2a$10$5v4w3w3w3w3w3w3w3w3w3OYHpCZKwHxVZO7vI5qHwCJZL8YxQxQxQ', 'Department', 'Manager', 'manager', 'Operations', 'approved', TRUE);

-- Manager user Walker (password: Ninja@123)
INSERT INTO users (username, email, password_hash, first_name, last_name, role, department, approval_status, is_active) VALUES
('Walker', 'walker@ninjamedia.in', '$2a$10$vI8aWBnW3fID.ZQ4/zo1G.q1lRps.9cGQeeLI6N10g0N0dxMB0YOC', 'Walker', 'Manager', 'manager', 'Operations', 'approved', TRUE);

-- Regular user (password: User@123)
INSERT INTO users (username, email, password_hash, first_name, last_name, role, department, approval_status, is_active) VALUES
('user1', 'user1@ninjamedia.in', '$2a$10$xKmJxLU7/O3pz0y8yJz0y.3w3w3w3w3w3w3w3w3w3w3w3w3w3w3w', 'Regular', 'User', 'user', 'General', 'approved', TRUE);

-- Insert default system settings
INSERT INTO system_settings (setting_key, setting_value, description, data_type) VALUES
('auto_generate_po_numbers', 'true', 'Auto generate purchase order numbers', 'BOOLEAN'),
('auto_generate_pr_numbers', 'true', 'Auto generate purchase request numbers', 'BOOLEAN'),
('default_currency', 'INR', 'Default currency for the system', 'STRING'),
('low_stock_notification_threshold', '10', 'Percentage threshold for low stock notifications', 'INTEGER'),
('auto_send_low_stock_alerts', 'true', 'Automatically send low stock alerts', 'BOOLEAN'),
('default_payment_terms', '30 days', 'Default payment terms for suppliers', 'STRING'),
('gst_rate_default', '18', 'Default GST rate percentage', 'DECIMAL');

COMMIT;