# FairSplit — Group Expense & Shared Bill Tracker

Full-stack web application for tracking shared bills, splitting expenses equally or with custom amounts, monitoring per-member payment statuses, and exporting expense reports to CSV.

## Tech Stack
- **Frontend:** React, Vite, Tailwind CSS
- **Backend:** Node.js, Express
- **Database:** MySQL (`mysql2/promise` with transaction-safe CRUD)

## Database Setup
Run the following SQL in MySQL Workbench:

```sql
CREATE DATABASE IF NOT EXISTS fairsplit_db;
USE fairsplit_db;

CREATE TABLE IF NOT EXISTS expenses (
  id INT AUTO_INCREMENT PRIMARY KEY,
  title VARCHAR(150) NOT NULL,
  category VARCHAR(50) NOT NULL,
  date DATE NOT NULL,
  total_amount DECIMAL(10, 2) NOT NULL,
  status ENUM('Pending', 'Settled') DEFAULT 'Pending',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS expense_shares (
  id INT AUTO_INCREMENT PRIMARY KEY,
  expense_id INT NOT NULL,
  member_name VARCHAR(100) NOT NULL,
  amount DECIMAL(10, 2) NOT NULL,
  is_paid BOOLEAN DEFAULT FALSE,
  paid_at DATETIME NULL,
  FOREIGN KEY (expense_id) REFERENCES expenses(id) ON DELETE CASCADE
);