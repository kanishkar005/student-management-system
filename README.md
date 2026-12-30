# Student Management System (Student Details Website)

A beginner-friendly full-stack web application for registering students and viewing saved student records from a local **XAMPP MySQL** database.

## Tech Stack
- **Frontend:** HTML, CSS, JavaScript (`frontend/`)
- **Web Proxy / Static Server:** Node.js & Express.js (`backend/server.js`, port `3000`)
- **Backend API:** Python & Flask (`backend/app.py`, port `5001`) using `mysql-connector-python`
- **Database:** MySQL (XAMPP) — database `student_db`, table `students`

---

## Project Structure

```text
Student Details Website/
├── backend/
│   ├── app.py             # Python Flask API connecting to MySQL via .env
│   ├── requirements.txt   # Python dependencies
│   ├── server.js          # Express static server + proxy to Flask API
│   └── db.js              # Unused legacy Node MySQL pool helper
├── database/
│   └── schema.sql         # Reference SQL setup script
├── frontend/
│   ├── index.html         # Student registration form
│   ├── dashboard.html     # Student records dashboard table
│   ├── css/
│   │   └── styles.css     # Responsive styles
│   └── js/
│       ├── register.js    # Form validation & POST /api/students
│       └── dashboard.js   # GET /api/students & table rendering
├── .env.example           # Safe environment template (no real passwords)
├── .gitignore             # Excludes .env, node_modules, __pycache__, etc.
├── package.json           # Node.js scripts and dependencies
└── README.md              # Project overview and setup instructions
```

---

## Requirements
- **Python 3.10+** and `pip`
- **Node.js** and `npm`
- **XAMPP** (with **MySQL** service started)

---

## Database Configuration

Make sure your local MySQL server (XAMPP) has the `student_db` database and `students` table with these columns:

- `id` (`INT`, `PRIMARY KEY`, `AUTO_INCREMENT`)
- `name` (`VARCHAR(100)`, `NOT NULL`)
- `register_number` (`VARCHAR(30)`, `NOT NULL`, `UNIQUE`)
- `department` (`VARCHAR(50)`, `NOT NULL`)
- `email` (`VARCHAR(100)`, nullable)
- `phone` (`VARCHAR(15)`, nullable)

---

## Setup Instructions

### 1. Create your local `.env` file
Copy `.env.example` to `.env` in the project root and update it with your real local MySQL credentials:

```env
PORT=3000
PYTHON_PORT=5001
PYTHON_API=http://127.0.0.1:5001
ALLOWED_ORIGINS=http://localhost:3000,http://127.0.0.1:3000

DB_HOST=localhost
DB_PORT=3306
DB_USER=root
DB_PASSWORD=your_mysql_password_or_leave_blank_for_default_xampp
DB_NAME=student_db
```

> **Security Note:** Never commit `.env` or share real database passwords on GitHub. `.gitignore` already excludes `.env`.

### 2. Install dependencies
From the project root folder:

```powershell
# Python backend dependencies
pip install -r backend/requirements.txt

# Node.js proxy dependencies
npm install
```

---

## Running the Project

Open **two terminals** in the project root folder:

**Terminal 1 — Start the Python Flask backend (port 5001):**
```powershell
python backend/app.py
```

**Terminal 2 — Start the Node.js frontend/proxy server (port 3000):**
```powershell
npm start
```

Then open in your browser:
- **Registration Form:** `http://localhost:3000/`
- **Dashboard:** `http://localhost:3000/dashboard.html`
- **Health Check:** `http://localhost:3000/api/health`

---

## API Endpoints

| Method | Endpoint | Description |
|--------|----------|-------------|
| `GET` | `/api/health` | Verifies that Flask can connect to MySQL |
| `GET` | `/api/students` | Retrieves all saved student records from `student_db.students` |
| `POST` | `/api/students` | Validates JSON input and inserts a new student using parameterized SQL (`%s`) |

---

## Troubleshooting
- **`Cannot connect to Python backend`**: Make sure `python backend/app.py` is running in Terminal 1.
- **`Could not connect to MySQL`**: Confirm MySQL is started in XAMPP Control Panel and check `DB_HOST`/`DB_PORT` in `.env`.
- **`MySQL access denied`**: Double-check `DB_USER` and `DB_PASSWORD` in `.env`.
- **`A student with this Register Number or Email is already registered`**: `register_number` has a `UNIQUE` constraint in MySQL.
