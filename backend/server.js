/**
 * Main server file
 * Sets up Express, middleware, routes, and tests database connection before starting.
 */

const express = require('express');
const cors = require('cors');
const path = require('path');
require('dotenv').config();

// Import database connection pool
const db = require('./config/db');

// Import route modules
const authRoutes = require('./routes/authRoutes');
const userRoutes = require('./routes/userRoutes');
const productRoutes = require('./routes/productRoutes');
const inventoryRoutes = require('./routes/inventoryRoutes');
const stockInRoutes = require('./routes/stockInRoutes');
const stockOutRoutes = require('./routes/stockOutRoutes');
const locationRoutes = require('./routes/locationRoutes');
const productLocationRoutes = require('./routes/productLocationRoutes');
const anomalyRoutes = require('./routes/anomalyRoutes');
const mlRoutes = require('./routes/mlRoutes');

const app = express();

// Middleware
app.use(cors());
app.use(express.json());

// Serve static frontend files (HTML, CSS, JS) from the project root
app.use(express.static(path.join(__dirname, '..')));

// API route mounting
app.use('/api/auth', authRoutes);
app.use('/api/users', userRoutes);
app.use('/api/products', productRoutes);
app.use('/api/inventory', inventoryRoutes);
app.use('/api/stockin', stockInRoutes);
app.use('/api/stockout', stockOutRoutes);
app.use('/api/locations', locationRoutes);
app.use('/api/product-locations', productLocationRoutes);
app.use('/api/anomalies', anomalyRoutes);
app.use('/api/ml', mlRoutes);

const PORT = process.env.PORT || 5000;

// Test database connection before starting the server
db.getConnection()
    .then(connection => {
        console.log('Connected to database successfully');
        connection.release(); // Release connection back to pool
        app.listen(PORT, () => console.log(`Server running on port ${PORT}`));
    })
    .catch(err => {
        console.error('Database connection failed:', err.message);
        process.exit(1); // Exit if database connection fails
    });