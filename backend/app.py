import os
import re
from datetime import datetime
from pathlib import Path
from flask import Flask, jsonify, request
from flask_cors import CORS
import mysql.connector
from mysql.connector import Error
from dotenv import load_dotenv

# Load environment variables from the project root .env file
ROOT_DIR = Path(__file__).resolve().parent.parent
load_dotenv(ROOT_DIR / ".env")

app = Flask(__name__)

# Restrict CORS to the local frontend / Node proxy origins
ALLOWED_ORIGINS = [
    origin.strip()
    for origin in os.getenv(
        "ALLOWED_ORIGINS",
        "http://localhost:3000,http://127.0.0.1:3000",
    ).split(",")
    if origin.strip()
]
CORS(app, resources={r"/api/*": {"origins": ALLOWED_ORIGINS}})

PYTHON_PORT = int(os.getenv("PYTHON_PORT", "5001"))

# Standard college departments and matching aliases already stored in MySQL
DEPARTMENT_GROUPS = [
    {
        "code": "CSE",
        "name": "CSE",
        "full_name": "Computer Science & Engineering",
        "aliases": ["CSE", "Computer Science", "Computer Science and Engineering"],
    },
    {
        "code": "AI & DS",
        "name": "AI & DS",
        "full_name": "Artificial Intelligence & Data Science",
        "aliases": ["AI & DS", "Artificial Intelligence", "Data Science", "AI&DS"],
    },
    {
        "code": "IT",
        "name": "IT",
        "full_name": "Information Technology",
        "aliases": ["IT", "Information Technology"],
    },
    {
        "code": "ECE",
        "name": "ECE",
        "full_name": "Electronics & Communication",
        "aliases": ["ECE", "Electronics", "Electronics and Communication"],
    },
    {
        "code": "EEE",
        "name": "EEE",
        "full_name": "Electrical & Electronics",
        "aliases": ["EEE", "Electrical", "Electrical Engineering"],
    },
    {
        "code": "Civil Engineering",
        "name": "Civil Engineering",
        "full_name": "Civil Engineering",
        "aliases": ["Civil Engineering", "Civil"],
    },
    {
        "code": "Mechanical Engineering",
        "name": "Mechanical Engineering",
        "full_name": "Mechanical Engineering",
        "aliases": ["Mechanical Engineering", "Mechanical"],
    },
    {
        "code": "Architecture",
        "name": "Architecture",
        "full_name": "Architecture",
        "aliases": ["Architecture", "B.Arch"],
    },
]


def get_db_connection():
    """Open a connection to the local XAMPP MySQL database using .env settings."""
    return mysql.connector.connect(
        host=os.getenv("DB_HOST", "localhost"),
        port=int(os.getenv("DB_PORT", "3306")),
        user=os.getenv("DB_USER", "root"),
        password=os.getenv("DB_PASSWORD", ""),
        database=os.getenv("DB_NAME", "student_db"),
    )


def get_department_aliases(dept_name):
    """Return all MySQL department strings that belong to a standard department."""
    if not dept_name:
        return []
    target = dept_name.strip().lower()
    for group in DEPARTMENT_GROUPS:
        if group["name"].lower() == target or any(
            a.lower() == target for a in group["aliases"]
        ):
            return group["aliases"]
    return [dept_name.strip()]


def get_existing_tables(cursor):
    """Inspect which tables currently exist in student_db."""
    cursor.execute("SHOW TABLES")
    return {row[0] for row in cursor.fetchall()}


def validate_student_payload(payload):
    """Validate student details received from the frontend JSON request."""
    name = str(payload.get("studentName") or payload.get("name") or "").strip()
    register_number = str(
        payload.get("registerNumber") or payload.get("register_number") or ""
    ).strip()
    department = str(payload.get("department") or "").strip()
    email = str(payload.get("email") or "").strip()
    phone = str(payload.get("phoneNumber") or payload.get("phone") or "").strip()

    errors = {}

    if not name:
        errors["studentName"] = "Student Name is required."
    elif len(name) < 2 or len(name) > 100:
        errors["studentName"] = "Student Name must be between 2 and 100 characters."

    if not register_number:
        errors["registerNumber"] = "Register Number is required."
    elif not re.fullmatch(r"[A-Za-z0-9-]+", register_number):
        errors["registerNumber"] = (
            "Register Number may only contain letters, numbers, and hyphens."
        )
    elif len(register_number) > 30:
        errors["registerNumber"] = "Register Number must be 30 characters or fewer."

    if not department:
        errors["department"] = "Department is required."
    elif len(department) > 50:
        errors["department"] = "Department must be 50 characters or fewer."

    if not email:
        errors["email"] = "Email is required."
    elif not re.fullmatch(r"[^\s@]+@[^\s@]+\.[^\s@]+", email):
        errors["email"] = "Please enter a valid email address."
    elif len(email) > 100:
        errors["email"] = "Email must be 100 characters or fewer."

    digits_only = re.sub(r"[\s\-()+]", "", phone)
    if not phone:
        errors["phoneNumber"] = "Phone Number is required."
    elif not re.fullmatch(r"\d{7,15}", digits_only) or len(phone) > 15:
        errors["phoneNumber"] = (
            "Please enter a valid phone number (7 to 15 digits, max 15 characters)."
        )

    return {
        "is_valid": len(errors) == 0,
        "errors": errors,
        "data": {
            "name": name,
            "register_number": register_number,
            "department": department,
            "email": email,
            "phone": phone,
        },
    }


def format_mysql_error(err):
    """Return a clear, user-friendly HTTP status code and message for MySQL errors."""
    errno = getattr(err, "errno", None)

    if errno == 1062:
        return (
            409,
            "A student with this Register Number or Email is already registered.",
        )
    if errno == 1146:
        return (
            500,
            "The 'students' table was not found in the configured database.",
        )
    if errno == 1045:
        return (
            500,
            "MySQL access denied. Check DB_USER and DB_PASSWORD in your .env file.",
        )
    if errno == 1049:
        return (
            500,
            "Database not found. Check DB_NAME in your .env file and ensure student_db exists in XAMPP.",
        )
    if errno in (2002, 2003):
        return (
            500,
            "Could not connect to MySQL. Make sure XAMPP MySQL is started and check DB_HOST/DB_PORT in .env.",
        )

    return (500, f"Database error: {err.msg}")


@app.get("/api/health")
def health_check():
    """Check whether the Flask backend can connect to MySQL."""
    connection = None
    cursor = None
    try:
        connection = get_db_connection()
        cursor = connection.cursor()
        cursor.execute("SELECT 1")
        cursor.fetchone()
        return jsonify({"status": "ok", "database": "connected"}), 200
    except Error as e:
        status_code, message = format_mysql_error(e)
        return (
            jsonify(
                {
                    "status": "error",
                    "database": "disconnected",
                    "message": message,
                }
            ),
            status_code,
        )
    finally:
        if cursor is not None:
            cursor.close()
        if connection is not None and connection.is_connected():
            connection.close()


@app.get("/api/dashboard/stats")
def get_dashboard_stats():
    """Return real dashboard statistics computed from student_db."""
    connection = None
    cursor = None
    try:
        connection = get_db_connection()
        cursor = connection.cursor(dictionary=True)

        # Inspect existing tables in student_db
        raw_cursor = connection.cursor()
        existing_tables = get_existing_tables(raw_cursor)
        raw_cursor.close()

        cursor.execute("SELECT COUNT(*) AS total FROM students")
        total_students = cursor.fetchone()["total"]

        cursor.execute(
            """
            SELECT department, COUNT(*) AS count
            FROM students
            GROUP BY department
            ORDER BY count DESC, department ASC
            """
        )
        raw_dept_rows = cursor.fetchall()

        cursor.execute(
            """
            SELECT id, name, register_number, department, email, phone
            FROM students
            ORDER BY id DESC
            LIMIT 5
            """
        )
        recent_students = cursor.fetchall()

        now_year = datetime.now().year
        active_academic_year = f"{now_year}-{str(now_year + 1)[-2:]}"

        return (
            jsonify(
                {
                    "success": True,
                    "stats": {
                        "total_students": total_students,
                        "total_departments": len(raw_dept_rows),
                        "todays_attendance": None,
                        "pending_leave_requests": None,
                        "pending_od_requests": None,
                        "active_academic_year": active_academic_year,
                    },
                    "available_tables": sorted(list(existing_tables)),
                    "raw_departments": raw_dept_rows,
                    "recent_students": recent_students,
                }
            ),
            200,
        )

    except Error as e:
        print("Database error (GET /api/dashboard/stats):", e)
        status_code, message = format_mysql_error(e)
        return jsonify({"success": False, "message": message}), status_code

    finally:
        if cursor is not None:
            cursor.close()
        if connection is not None and connection.is_connected():
            connection.close()


@app.get("/api/departments")
def get_departments():
    """Return the 8 standard college departments with real student counts from MySQL."""
    connection = None
    cursor = None
    try:
        connection = get_db_connection()
        cursor = connection.cursor(dictionary=True)

        cursor.execute(
            """
            SELECT department, COUNT(*) AS count
            FROM students
            GROUP BY department
            """
        )
        db_counts = {
            (row["department"] or "").strip().lower(): row["count"]
            for row in cursor.fetchall()
        }

        departments = []
        matched_keys = set()

        for group in DEPARTMENT_GROUPS:
            total = 0
            for alias in group["aliases"]:
                key = alias.lower()
                if key in db_counts:
                    total += db_counts[key]
                    matched_keys.add(key)
            departments.append(
                {
                    "code": group["code"],
                    "name": group["name"],
                    "full_name": group["full_name"],
                    "student_count": total,
                }
            )

        # Include any unexpected department names already in MySQL so no record is hidden
        for key, count in db_counts.items():
            if key and key not in matched_keys:
                departments.append(
                    {
                        "code": key.title(),
                        "name": key.title(),
                        "full_name": key.title(),
                        "student_count": count,
                    }
                )

        return (
            jsonify(
                {
                    "success": True,
                    "count": len(departments),
                    "departments": departments,
                }
            ),
            200,
        )

    except Error as e:
        print("Database error (GET /api/departments):", e)
        status_code, message = format_mysql_error(e)
        return jsonify({"success": False, "message": message}), status_code

    finally:
        if cursor is not None:
            cursor.close()
        if connection is not None and connection.is_connected():
            connection.close()


@app.get("/api/students")
def get_students():
    """Fetch saved student records from `students`, optionally filtered by department."""
    department_filter = (request.args.get("department") or "").strip()
    connection = None
    cursor = None

    try:
        connection = get_db_connection()
        cursor = connection.cursor(dictionary=True)

        if department_filter:
            aliases = get_department_aliases(department_filter)
            placeholders = ", ".join(["%s"] * len(aliases))
            query = f"""
                SELECT id, name, register_number, department, email, phone
                FROM students
                WHERE LOWER(TRIM(department)) IN ({placeholders})
                ORDER BY id DESC
            """
            cursor.execute(query, tuple(a.lower() for a in aliases))
        else:
            cursor.execute(
                """
                SELECT id, name, register_number, department, email, phone
                FROM students
                ORDER BY id DESC
                """
            )

        records = cursor.fetchall()

        return (
            jsonify(
                {
                    "success": True,
                    "count": len(records),
                    "department": department_filter or None,
                    "students": records,
                }
            ),
            200,
        )

    except Error as e:
        print("Database error (GET /api/students):", e)
        status_code, message = format_mysql_error(e)
        return jsonify({"success": False, "message": message}), status_code

    finally:
        if cursor is not None:
            cursor.close()
        if connection is not None and connection.is_connected():
            connection.close()


@app.get("/api/students/<int:student_id>")
def get_student_profile(student_id):
    """Fetch an individual student's profile from MySQL by ID."""
    connection = None
    cursor = None
    try:
        connection = get_db_connection()
        cursor = connection.cursor(dictionary=True)

        cursor.execute(
            """
            SELECT id, name, register_number, department, email, phone
            FROM students
            WHERE id = %s
            """,
            (student_id,),
        )
        student = cursor.fetchone()

        if not student:
            return (
                jsonify(
                    {
                        "success": False,
                        "message": f"Student with ID {student_id} was not found.",
                    }
                ),
                404,
            )

        return (
            jsonify(
                {
                    "success": True,
                    "student": student,
                    "modules": {
                        "attendance": None,
                        "leave_od": None,
                        "marks": None,
                        "subjects": None,
                        "activities": None,
                        "clubs": None,
                        "sports": None,
                        "placements": None,
                        "academic_history": None,
                    },
                }
            ),
            200,
        )

    except Error as e:
        print("Database error (GET /api/students/<id>):", e)
        status_code, message = format_mysql_error(e)
        return jsonify({"success": False, "message": message}), status_code

    finally:
        if cursor is not None:
            cursor.close()
        if connection is not None and connection.is_connected():
            connection.close()


@app.post("/api/students")
def add_student():
    """Validate JSON input and insert a new student into the existing `students` table."""
    payload = request.get_json(silent=True)
    if not isinstance(payload, dict):
        return (
            jsonify(
                {
                    "success": False,
                    "message": "Invalid JSON request body.",
                }
            ),
            400,
        )

    validation = validate_student_payload(payload)
    if not validation["is_valid"]:
        return (
            jsonify(
                {
                    "success": False,
                    "message": "Please fix the validation errors and try again.",
                    "errors": validation["errors"],
                }
            ),
            400,
        )

    data = validation["data"]
    connection = None
    cursor = None

    try:
        connection = get_db_connection()
        cursor = connection.cursor()

        # Parameterized query using the exact existing table & column names
        query = """
            INSERT INTO students
            (name, register_number, department, email, phone)
            VALUES (%s, %s, %s, %s, %s)
        """
        values = (
            data["name"],
            data["register_number"],
            data["department"],
            data["email"],
            data["phone"],
        )

        cursor.execute(query, values)
        connection.commit()

        return (
            jsonify(
                {
                    "success": True,
                    "message": "Student registered successfully.",
                    "student": {
                        "id": cursor.lastrowid,
                        "name": data["name"],
                        "register_number": data["register_number"],
                        "department": data["department"],
                        "email": data["email"],
                        "phone": data["phone"],
                    },
                }
            ),
            201,
        )

    except Error as e:
        print("Database error (POST /api/students):", e)
        if connection is not None and connection.is_connected():
            connection.rollback()
        status_code, message = format_mysql_error(e)
        return jsonify({"success": False, "message": message}), status_code

    finally:
        if cursor is not None:
            cursor.close()
        if connection is not None and connection.is_connected():
            connection.close()


if __name__ == "__main__":
    print(f"Flask Python backend starting at http://127.0.0.1:{PYTHON_PORT}")
    app.run(host="127.0.0.1", port=PYTHON_PORT, debug=True)
