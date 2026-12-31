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

// Forward a request to the Python Flask API
async function forwardToPython(endpoint, options = {}) {
    const response = await fetch(`${PYTHON_API}${endpoint}`, options);
    const text = await response.text();

    let data;
    try {
        data = JSON.parse(text);
    } catch {
        data = {
            success: false,
            message: `Unexpected response from Python backend (HTTP ${response.status}).`
        };
    }

    return {
        status: response.status,
        data
    };
}

function sendProxyError(res, error) {
    console.error("Python API connection failed:", error.message);
    res.status(502).json({
        success: false,
        status: "error",
        database: "unknown",
        message: `Cannot connect to Python backend at ${PYTHON_API}. Start it with: python backend/app.py`
    });
}

// Forward GET requests for health, dashboard stats, departments, and student profiles
app.get("/api/health", async (req, res) => {
    try {
        const result = await forwardToPython("/api/health");
        res.status(result.status).json(result.data);
    } catch (error) {
        sendProxyError(res, error);
    }
});

app.get("/api/dashboard/stats", async (req, res) => {
    try {
        const result = await forwardToPython("/api/dashboard/stats");
        res.status(result.status).json(result.data);
    } catch (error) {
        sendProxyError(res, error);
    }
});

app.get("/api/departments", async (req, res) => {
    try {
        const result = await forwardToPython("/api/departments");
        res.status(result.status).json(result.data);
    } catch (error) {
        sendProxyError(res, error);
    }
});

app.get("/api/students", async (req, res) => {
    try {
        const query = req.originalUrl.includes("?")
            ? req.originalUrl.slice(req.originalUrl.indexOf("?"))
            : "";
        const result = await forwardToPython(`/api/students${query}`);
        res.status(result.status).json(result.data);
    } catch (error) {
        sendProxyError(res, error);
    }
});

app.get("/api/students/:id", async (req, res) => {
    try {
        const result = await forwardToPython(
            `/api/students/${encodeURIComponent(req.params.id)}`
        );
        res.status(result.status).json(result.data);
    } catch (error) {
        sendProxyError(res, error);
    }
});

// Forward POST /api/students to Python Flask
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
        sendProxyError(res, error);
    }
});

app.listen(PORT, () => {
    console.log(`Node.js server running at http://localhost:${PORT}`);
    console.log(`Forwarding /api/* requests to Python backend at ${PYTHON_API}`);
});
