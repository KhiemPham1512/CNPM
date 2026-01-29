-- Seed Subject Data
-- Insert sample Computer Science subjects

USE SMD_DB;
GO

-- Insert subjects (Computer Science department, department_id = 1)
INSERT INTO
    subjects (code, name, department_id)
VALUES (
        'CS101',
        'Introduction to Computer Science',
        1
    ),
    (
        'CS102',
        'Programming Fundamentals',
        1
    ),
    (
        'CS201',
        'Object-Oriented Programming',
        1
    ),
    (
        'CS202',
        'Data Structures and Algorithms',
        1
    ),
    (
        'CS203',
        'Database Management Systems',
        1
    ),
    (
        'CS204',
        'Operating Systems',
        1
    ),
    (
        'CS205',
        'Computer Networks',
        1
    ),
    (
        'CS206',
        'Software Engineering',
        1
    ),
    (
        'CS207',
        'Web Application Development',
        1
    ),
    (
        'CS208',
        'Artificial Intelligence Fundamentals',
        1
    );

GO

-- Verify insertion
SELECT * FROM subjects ORDER BY code;
GO