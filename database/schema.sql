-- =========================================================
-- Student Details Website - Database Setup Script
-- =========================================================
-- Run this script in MySQL Workbench or the MySQL CLI:
--   mysql -u root -p < database/schema.sql
-- =========================================================

-- 1. Create the database if it does not already exist
CREATE DATABASE IF NOT EXISTS student_db
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

-- 2. Switch to the database
USE student_db;

-- 3. Create the `students` table
CREATE TABLE IF NOT EXISTS students (
  id INT AUTO_INCREMENT PRIMARY KEY,
  student_name VARCHAR(100) NOT NULL,
  register_number VARCHAR(50) NOT NULL UNIQUE,
  department VARCHAR(100) NOT NULL,
  email VARCHAR(150) NOT NULL UNIQUE,
  phone_number VARCHAR(20) NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
