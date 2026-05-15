-- Create locations table for inventory product mapping across Indian states and union territories
CREATE TABLE locations (
    id INT PRIMARY KEY AUTO_INCREMENT,
    state VARCHAR(100) NOT NULL COMMENT 'Indian state or union territory',
    division VARCHAR(200) NOT NULL,
    station_name VARCHAR(200) NOT NULL,
    is_active BOOLEAN DEFAULT TRUE,
    created_by INT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (created_by) REFERENCES users(id),
    INDEX idx_state (state),
    INDEX idx_division (division),
    INDEX idx_is_active (is_active)
);
