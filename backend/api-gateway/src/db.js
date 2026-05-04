const mysql = require("mysql2/promise");

const pool = mysql.createPool({
  user: process.env.MYSQL_USER || "root",
  password: process.env.MYSQL_PASSWORD || "",
  host: process.env.MYSQL_HOST || "localhost",
  port: process.env.MYSQL_PORT || 3306,
  database: process.env.MYSQL_DB || "genidochayat",
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0,
});

async function connectDatabase() {
  try {
    const connection = await pool.getConnection();
    console.log("Connected to MySQL");
    connection.release();
    return pool;
  } catch (error) {
    console.error(
      "Failed to connect to MySQL database. Functionality will be degraded.",
      error.message,
    );
    // Don't throw so local test server stays alive.
    return pool;
  }
}

async function closeDatabase() {
  await pool.end();
  console.log("MySQL connection closed");
}

module.exports = {
  pool,
  connectDatabase,
  closeDatabase,
  query: async (text, params) => {
    // Quick Postgres $1 -> MySQL ? converter for backward compatibility
    let mysqlText = text.replace(/\$\d+/g, "?");
    // Remove "RETURNING *" since MySQL doesn't support it directly in the query
    mysqlText = mysqlText.replace(/RETURNING\s+\*/gi, "").trim();

    // Execute query
    const [rows, fields] = await pool.query(mysqlText, params);

    // Return pg-like signature
    return { rows, rowCount: rows.length };
  },
};
