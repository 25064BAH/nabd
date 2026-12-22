SET NAMES utf8mb4;
SET time_zone = '+00:00';

CREATE TABLE IF NOT EXISTS roles (
  id INT AUTO_INCREMENT PRIMARY KEY,
  code VARCHAR(32) NOT NULL UNIQUE,
  label_fr VARCHAR(64) NOT NULL,
  label_ar VARCHAR(64) NOT NULL
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS permissions (
  id INT AUTO_INCREMENT PRIMARY KEY,
  code VARCHAR(64) NOT NULL UNIQUE
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS role_permissions (
  role_id INT NOT NULL,
  permission_id INT NOT NULL,
  PRIMARY KEY(role_id, permission_id),
  FOREIGN KEY (role_id) REFERENCES roles(id) ON DELETE CASCADE,
  FOREIGN KEY (permission_id) REFERENCES permissions(id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS users (
  id CHAR(36) PRIMARY KEY,
  email VARCHAR(190) NOT NULL UNIQUE,
  full_name VARCHAR(190) NOT NULL,
  password_hash VARCHAR(255) NOT NULL,
  role_id INT NOT NULL,
  phone VARCHAR(32) NULL,
  professional_id VARCHAR(64) NULL,
  department_id INT NULL,
  is_active TINYINT(1) NOT NULL DEFAULT 1,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (role_id) REFERENCES roles(id)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS refresh_tokens (
  id CHAR(36) PRIMARY KEY,
  user_id CHAR(36) NOT NULL,
  token_hash VARCHAR(255) NOT NULL,
  expires_at DATETIME NOT NULL,
  revoked TINYINT(1) NOT NULL DEFAULT 0,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  INDEX idx_rt_user (user_id)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS departments (
  id CHAR(36) PRIMARY KEY,
  name VARCHAR(128) NOT NULL,
  name_ar VARCHAR(128) NULL,
  is_active TINYINT(1) NOT NULL DEFAULT 1,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS patients (
  id CHAR(36) PRIMARY KEY,
  code VARCHAR(32) NOT NULL UNIQUE,
  first_name VARCHAR(128) NOT NULL,
  last_name VARCHAR(128) NOT NULL,
  gender ENUM('M','F') NOT NULL,
  birth_date DATE NULL,
  phone VARCHAR(32) NULL,
  address VARCHAR(255) NULL,
  allergies TEXT NULL,
  medical_history TEXT NULL,
  notes TEXT NULL,
  is_archived TINYINT(1) NOT NULL DEFAULT 0,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_patients_name (last_name, first_name),
  INDEX idx_patients_phone (phone)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS consultations (
  id CHAR(36) PRIMARY KEY,
  patient_id CHAR(36) NOT NULL,
  doctor_id CHAR(36) NOT NULL,
  department_id CHAR(36) NULL,
  reason VARCHAR(255) NOT NULL,
  clinical_notes TEXT NULL,
  diagnosis VARCHAR(255) NULL,
  status ENUM('open','closed') NOT NULL DEFAULT 'open',
  consulted_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (patient_id) REFERENCES patients(id),
  FOREIGN KEY (doctor_id) REFERENCES users(id),
  FOREIGN KEY (department_id) REFERENCES departments(id),
  INDEX idx_consult_patient (patient_id),
  INDEX idx_consult_date (consulted_at)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS prescriptions (
  id CHAR(36) PRIMARY KEY,
  number VARCHAR(32) NOT NULL UNIQUE,
  patient_id CHAR(36) NOT NULL,
  doctor_id CHAR(36) NOT NULL,
  consultation_id CHAR(36) NULL,
  status ENUM('draft','pending','partially_delivered','delivered','cancelled') NOT NULL DEFAULT 'pending',
  notes TEXT NULL,
  prescribed_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (patient_id) REFERENCES patients(id),
  FOREIGN KEY (doctor_id) REFERENCES users(id),
  FOREIGN KEY (consultation_id) REFERENCES consultations(id),
  INDEX idx_rx_status (status)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS medication_categories (
  id CHAR(36) PRIMARY KEY,
  name VARCHAR(128) NOT NULL,
  name_ar VARCHAR(128) NULL
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS medications (
  id CHAR(36) PRIMARY KEY,
  name VARCHAR(190) NOT NULL,
  dci VARCHAR(190) NULL,
  form VARCHAR(64) NULL,
  dosage VARCHAR(64) NULL,
  category_id CHAR(36) NULL,
  description TEXT NULL,
  min_stock INT NOT NULL DEFAULT 0,
  unit VARCHAR(32) NOT NULL DEFAULT 'box',
  is_active TINYINT(1) NOT NULL DEFAULT 1,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (category_id) REFERENCES medication_categories(id),
  INDEX idx_med_name (name)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS suppliers (
  id CHAR(36) PRIMARY KEY,
  name VARCHAR(190) NOT NULL,
  phone VARCHAR(32) NULL,
  address VARCHAR(255) NULL
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS medication_batches (
  id CHAR(36) PRIMARY KEY,
  medication_id CHAR(36) NOT NULL,
  batch_number VARCHAR(64) NOT NULL,
  quantity_received INT NOT NULL,
  quantity_available INT NOT NULL,
  received_at DATE NOT NULL,
  expiry_date DATE NOT NULL,
  supplier_id CHAR(36) NULL,
  purchase_price DECIMAL(12,2) NULL,
  FOREIGN KEY (medication_id) REFERENCES medications(id),
  FOREIGN KEY (supplier_id) REFERENCES suppliers(id),
  INDEX idx_batch_exp (expiry_date),
  INDEX idx_batch_med (medication_id)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS prescription_items (
  id CHAR(36) PRIMARY KEY,
  prescription_id CHAR(36) NOT NULL,
  medication_id CHAR(36) NOT NULL,
  dosage VARCHAR(128) NULL,
  frequency VARCHAR(128) NULL,
  duration VARCHAR(64) NULL,
  instructions VARCHAR(255) NULL,
  quantity INT NOT NULL DEFAULT 1,
  delivered_qty INT NOT NULL DEFAULT 0,
  FOREIGN KEY (prescription_id) REFERENCES prescriptions(id) ON DELETE CASCADE,
  FOREIGN KEY (medication_id) REFERENCES medications(id)
) ENGINE=InnoDB;

-- Append-only : jamais UPDATE/DELETE sur cette table
CREATE TABLE IF NOT EXISTS stock_movements (
  id CHAR(36) PRIMARY KEY,
  idempotency_key VARCHAR(96) NOT NULL UNIQUE,
  medication_id CHAR(36) NOT NULL,
  batch_id CHAR(36) NULL,
  movement_type ENUM('in','out_rx','out_exceptional','loss','adjustment') NOT NULL,
  quantity INT NOT NULL,
  prescription_id CHAR(36) NULL,
  reason VARCHAR(255) NULL,
  user_id CHAR(36) NOT NULL,
  device_id VARCHAR(96) NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (medication_id) REFERENCES medications(id),
  FOREIGN KEY (batch_id) REFERENCES medication_batches(id),
  FOREIGN KEY (user_id) REFERENCES users(id)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS stock_conflicts (
  id CHAR(36) PRIMARY KEY,
  medication_id CHAR(36) NOT NULL,
  batch_id CHAR(36) NULL,
  requested_qty INT NOT NULL,
  available_qty INT NOT NULL,
  payload JSON NULL,
  resolved TINYINT(1) NOT NULL DEFAULT 0,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (medication_id) REFERENCES medications(id)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS sync_queue (
  id CHAR(36) PRIMARY KEY,
  idempotency_key VARCHAR(96) NOT NULL UNIQUE,
  device_id VARCHAR(96) NULL,
  user_id CHAR(36) NOT NULL,
  entity VARCHAR(64) NOT NULL,
  operation VARCHAR(32) NOT NULL,
  payload JSON NOT NULL,
  status ENUM('pending','applied','failed','conflict') NOT NULL DEFAULT 'pending',
  error_message VARCHAR(255) NULL,
  client_created_at DATETIME NULL,
  synced_at DATETIME NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS audit_logs (
  id CHAR(36) PRIMARY KEY,
  user_id CHAR(36) NULL,
  action VARCHAR(64) NOT NULL,
  entity VARCHAR(64) NULL,
  entity_id CHAR(36) NULL,
  old_value JSON NULL,
  new_value JSON NULL,
  device_id VARCHAR(96) NULL,
  ip VARCHAR(64) NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_audit_user (user_id),
  INDEX idx_audit_date (created_at)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS notifications (
  id CHAR(36) PRIMARY KEY,
  role_code VARCHAR(32) NULL,
  user_id CHAR(36) NULL,
  type VARCHAR(32) NOT NULL,
  title VARCHAR(190) NOT NULL,
  body VARCHAR(500) NULL,
  is_read TINYINT(1) NOT NULL DEFAULT 0,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB;