const path = require("path");
const mysql = require("mysql2/promise");
const dotenv = require("dotenv");

// Load environment variables from the project root .env file
dotenv.config({ path: path.resolve(__dirname, "..", ".env") });

// Create a MySQL connection pool using values from .env
const pool = mysql.createPool({
  host: process.env.DB_HOST || "localhost",
  port: Number(process.env.DB_PORT) || 3306,
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME || "student_details_db",
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0,
});

// Helper function to test the MySQL connection on server startup
async function testConnection() {
  const connection = await pool.getConnection();
  try {
    await connection.ping();
    console.log("MySQL connection successful.");
  } finally {
    connection.release();
  }
}

module.exports = {
  pool,
  testConnection,
};
