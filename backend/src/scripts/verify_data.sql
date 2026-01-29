-- Quick verification query for SMD database
-- Run this in SQL Server Management Studio or sqlcmd

USE smd;
GO

-- Check tables
SELECT 'tables' as check_type, COUNT(*) as count
FROM INFORMATION_SCHEMA.TABLES
WHERE
    TABLE_TYPE = 'BASE TABLE';

-- Check roles
SELECT 'roles' as check_type, COUNT(*) as count FROM roles;

-- List all roles
SELECT role_id, role_name FROM roles ORDER BY role_name;

-- Check users
SELECT 'users' as check_type, COUNT(*) as count FROM users;

-- Check subjects
SELECT 'subjects' as check_type, COUNT(*) as count FROM subjects;

-- Check programs
SELECT 'programs' as check_type, COUNT(*) as count FROM programs;