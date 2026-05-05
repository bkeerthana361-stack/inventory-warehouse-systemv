/**
 * Database connection configuration using MySQL connection pool.
 * This file exports a promise-based pool for use with async/await.
 */

const mysql = require('mysql2');
require('dotenv').config();

// Create a connection pool to manage multiple database connections
const pool = mysql.createPool({
    host: process.env.DB_HOST || 'localhost',     // Database host (default: localhost)
    user: process.env.DB_USER || 'root',          // Database username (default: root)
    password: process.env.DB_PASSWORD || '',      // Database password (default: empty)
    database: process.env.DB_NAME || 'inventory_db', // Database name (default: inventory_db)
    waitForConnections: true,                     // Queue connection requests when no connection available
    connectionLimit: 10,                          // Maximum number of connections in the pool
    queueLimit: 0                                 // Unlimited queue size (0 = unlimited)
});

// Export the pool with promise support (for async/await syntax)
module.exports = pool.promise();