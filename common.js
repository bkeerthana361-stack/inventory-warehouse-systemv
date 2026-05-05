/**
 * Common frontend utilities
 * Handles authentication, API calls, navbar rendering, and session storage.
 */

// Base URL for backend API – adjust if backend runs on a different port
const API_BASE = 'http://localhost:5000/api';

/**
 * Store JWT token and user data in sessionStorage after login.
 */
function setAuth(token, user) {
    sessionStorage.setItem('token', token);
    sessionStorage.setItem('user', JSON.stringify(user));
}

/**
 * Retrieve stored JWT token.
 */
function getToken() {
    return sessionStorage.getItem('token');
}

/**
 * Retrieve stored user object.
 */
function getUser() {
    return JSON.parse(sessionStorage.getItem('user'));
}

/**
 * Ensure user is authenticated; redirect to login page if not.
 */
function requireAuth() {
    const user = getUser();
    if (!user) window.location.href = 'index.html';
    return user;
}

/**
 * Logout: clear session and redirect to login.
 */
function logout() {
    sessionStorage.removeItem('token');
    sessionStorage.removeItem('user');
    window.location.href = 'index.html';
}

/**
 * Wrapper for fetch that includes authentication token and JSON headers.
 */
async function apiFetch(url, options = {}) {
    const token = getToken();
    console.log('apiFetch: token present?', !!token);
    const headers = {
        'Content-Type': 'application/json',
        ...(token && { 'Authorization': `Bearer ${token}` })
    };
    try {
        const response = await fetch(API_BASE + url, { ...options, headers });
        if (!response.ok) {
            const error = await response.json();
            console.log('apiFetch error response:', error);
            throw new Error(error.message || 'Request failed');
        }
        return response.json();
    } catch (err) {
        console.log('apiFetch network error:', err);
        throw err;
    }
}

/**
 * Render the role‑based navigation bar.
 * Called on every page (except login) after DOM loads.
 */
function renderNavbar() {
    const user = requireAuth();
    const nav = document.getElementById('navbar');
    if (!nav) return;

    // Define which links each role can see
    const roleLinks = {
        admin: ['Dashboard', 'Products', 'Stock-In', 'Stock-Out', 'Locations', 'Tracking', 'Users'],
        inventory_manager: ['Dashboard', 'Products', 'Stock-In', 'Tracking'],
        warehouse_manager: ['Dashboard', 'Products', 'Stock-In', 'Stock-Out', 'Locations', 'Tracking'],
        warehouse_staff: ['Dashboard', 'Products', 'Stock-Out', 'Locations', 'Tracking']
    };

    // Map link names to actual HTML files
    const pages = {
        'Dashboard': 'dashboard.html',
        'Products': 'products.html',
        'Stock-In': 'stockin.html',
        'Stock-Out': 'stockout.html',
        'Locations': 'locations.html',
        'Tracking': 'tracking.html',
        'Users': 'users.html'
    };

    let html = '<div class="nav-container"><span class="logo">Warehouse System</span><div class="nav-links">';
    (roleLinks[user.role] || []).forEach(link => {
        html += `<a href="${pages[link]}">${link}</a>`;
    });
    html += '</div><button class="logout-btn" onclick="logout()">Logout</button></div>';
    nav.innerHTML = html;
}

// After page loads, render navbar on all pages except the login page
document.addEventListener('DOMContentLoaded', () => {
    if (window.location.pathname.endsWith('index.html') || window.location.pathname === '/') return;
    renderNavbar();
});