/**
 * Common frontend utilities
 * Handles authentication, API calls, navbar rendering, and session storage.
 */

// Base URL for backend API.
// Auto-detects environment:
//   • localhost / 127.0.0.1 → local dev backend on port 5000
//   • anywhere else (Netlify, custom domain) → Clever Cloud production backend
const API_BASE = (() => {
    const host = window.location.hostname;
    if (host === 'localhost' || host === '127.0.0.1' || host === '') {
        return 'http://localhost:5000/api';
    }
    return 'https://app-cefcadb2-411e-4683-a7be-12b1fe3ea6fe.cleverapps.io/api';
})();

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

    const currentPage = window.location.pathname.split('/').pop();
    let html = '<div class="nav-container"><a href="dashboard.html" class="logo" style="text-decoration:none;">Stockwise AI</a><div class="nav-links">';
    (roleLinks[user.role] || []).forEach(link => {
        const page = pages[link];
        html += `<a href="${page}"${currentPage === page ? ' class="active"' : ''}>${link}</a>`;
    });
    html += '</div><button class="logout-btn" onclick="logout()">Sign out</button></div>';
    nav.innerHTML = html;
}

// After page loads, render navbar on all pages except the login page
document.addEventListener('DOMContentLoaded', () => {
    if (window.location.pathname.endsWith('index.html') || window.location.pathname === '/') return;
    renderNavbar();
});