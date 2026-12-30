
const express = require("express");
const path = require("path");
const dotenv = require("dotenv");

dotenv.config({ path: path.resolve(__dirname, "..", ".env") });

const app = express();
const PORT = Number(process.env.PORT) || 3000;
const PYTHON_API = process.env.PYTHON_API || "http://127.0.0.1:5001";
const FRONTEND_DIR = path.resolve(__dirname, "..", "frontend");

app.use(express.json({ limit: "20kb" }));
app.use(express.static(FRONTEND_DIR));

// Forward a request to the Python API
async function forwardToPython(endpoint, options = {}) {
    const response = await fetch(`${PYTHON_API}${endpoint}`, options);

    const data = await response.json();

    return {
        status: response.status,
        data
    };
}

// API: Check backend & database health through Python
app.get("/api/health", async (req, res) => {
    try {
        const result = await forwardToPython("/api/health");

        res.status(result.status).json(result.data);
    } catch (error) {
        console.error("Python API connection failed:", error.message);

        res.status(502).json({
            status: "error",
            database: "unknown",
            message: "Cannot connect to Python backend. Check whether backend/app.py is running."
        });
    }
});

// API: Get students through Python
app.get("/api/students", async (req, res) => {
    try {
        const result = await forwardToPython("/api/students");

        res.status(result.status).json(result.data);
    } catch (error) {
        console.error("Python API connection failed:", error.message);

        res.status(502).json({
            message: "Cannot connect to Python backend. Check whether app.py is running."
        });
    }
});

// API: Send new student details to Python
app.post("/api/students", async (req, res) => {
    try {
        const result = await forwardToPython("/api/students", {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify(req.body)
        });

        res.status(result.status).json(result.data);
    } catch (error) {
        console.error("Python API connection failed:", error.message);

        res.status(502).json({
            message: "Cannot connect to Python backend. Check whether app.py is running."
        });
    }
});

app.listen(PORT, () => {
    console.log(`Node.js server running at http://localhost:3000`);
});
