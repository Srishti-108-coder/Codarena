const API_BASE = '';

/* ===== Theme Management ===== */
function getTheme() {
  return localStorage.getItem('theme') || 'dark';
}

function setTheme(theme) {
  localStorage.setItem('theme', theme);
  document.documentElement.setAttribute('data-theme', theme);
  updateThemeButton();
  // Notify Monaco editor if it exists
  if (typeof monaco !== 'undefined' && window.editor) {
    monaco.editor.setTheme(theme === 'light' ? 'vs-light' : 'vs-dark');
  }
  // Dispatch custom event for other listeners
  window.dispatchEvent(new CustomEvent('themechange', { detail: theme }));
}

function toggleTheme() {
  const next = getTheme() === 'dark' ? 'light' : 'dark';
  setTheme(next);
}

function initTheme() {
  const theme = getTheme();
  document.documentElement.setAttribute('data-theme', theme);
}

function updateThemeButton() {
  const btn = document.getElementById('theme-toggle-btn');
  if (!btn) return;
  btn.textContent = getTheme() === 'dark' ? '☀️' : '🌙';
  btn.title = getTheme() === 'dark' ? 'Switch to light mode' : 'Switch to dark mode';
}

/* ===== Auth Functions ===== */
function getToken() {
  return localStorage.getItem('token');
}

function setToken(token) {
  localStorage.setItem('token', token);
}

function removeToken() {
  localStorage.removeItem('token');
}

function getUser() {
  const user = localStorage.getItem('user');
  return user ? JSON.parse(user) : null;
}

function setUser(user) {
  localStorage.setItem('user', JSON.stringify(user));
}

function removeUser() {
  localStorage.removeItem('user');
}

function isLoggedIn() {
  return !!getToken();
}

/* ===== API Function ===== */
async function api(endpoint, options = {}) {
  const url = `${API_BASE}${endpoint}`;
  const headers = {
    'Content-Type': 'application/json',
    ...options.headers
  };

  const token = getToken();
  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  try {
    const response = await fetch(url, {
      ...options,
      headers
    });

    const textData = await response.text();
    
    if (!response.ok) {
      let data;
      try {
        data = JSON.parse(textData);
      } catch {
        throw new Error(`HTTP ${response.status}`);
      }
      throw new Error(data?.error || `HTTP ${response.status}`);
    }

    try {
      return JSON.parse(textData);  // Parse JSON string to object
    } catch {
      return textData;  // Return as-is if not valid JSON
    }
  } catch (err) {
    // Handle specific auth errors - check error message for token issues
    if (err.message && (err.message.includes('TOKEN_EXPIRED') || err.message.includes('TOKEN_INVALID') || err.message.includes('TOKEN_USER_NOT_FOUND'))) {
      // Clear invalid/expired token and redirect to login
      removeToken();
      removeUser();
      showToast('Session expired. Please sign in again.', 'error');
      setTimeout(() => {
        window.location.href = '/login.html';
      }, 1500);
    } else {
      showToast(err.message || 'An error occurred', 'error');
    }
    throw err;
  }
}

/* ===== Navbar ===== */
function renderNavbar() {
  const token = getToken();
  const user = getUser();
  const navUser = document.getElementById('nav-user');
  if (!navUser) return;

  // Show user info if either token or user exists
  const isAuthenticated = !!(token || user);
  
  const themeBtn = `<button id="theme-toggle-btn" class="theme-toggle" onclick="toggleTheme()" title="Toggle theme">☀️</button>`;

  if (isAuthenticated && user) {
    navUser.innerHTML = `
      ${themeBtn}
      <a href="/contests.html" class="nav-link">Contests</a>
      <a href="/profile.html" class="nav-link">${user.username || 'User'}</a>
      <img src="${user.avatar_url || 'https://api.dicebear.com/7.x/avataaars/svg?seed=default'}" alt="avatar" class="nav-avatar">
      <button class="btn btn-sm btn-secondary" onclick="logout()">Logout</button>
    `;
  } else {
    navUser.innerHTML = `
      ${themeBtn}
      <a href="/contests.html" class="nav-link">Contests</a>
      <a href="/login.html" class="btn btn-primary btn-sm">Sign In</a>
    `;
  }
  updateThemeButton();
}

function logout() {
  removeToken();
  removeUser();
  window.location.href = '/';
}

/* ===== Toast Notifications ===== */
function showToast(message, type = 'info') {
  let container = document.querySelector('.toast-container');
  if (!container) {
    container = document.createElement('div');
    container.className = 'toast-container';
    document.body.appendChild(container);
  }

  const toast = document.createElement('div');
  toast.className = `toast toast-${type}`;
  toast.textContent = message;
  container.appendChild(toast);

  setTimeout(() => {
    toast.style.opacity = '0';
    toast.style.transform = 'translateX(100%)';
    setTimeout(() => toast.remove(), 300);
  }, 3000);
}

/* ===== Utilities ===== */
function formatDate(dateStr) {
  return new Date(dateStr).toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  });
}

function getDifficultyColor(diff) {
  return diff === 'Easy' ? 'badge-easy' : diff === 'Medium' ? 'badge-medium' : 'badge-hard';
}

// Initialize navbar and theme on all pages
document.addEventListener('DOMContentLoaded', () => {
  initTheme();
  renderNavbar();
});
