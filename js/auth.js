// Fake authentication using localStorage

const USERS_KEY = "taskmaster_users";
const SESSION_KEY = "taskmaster_session";

// Load users from localStorage
function getUsers() {
  return JSON.parse(localStorage.getItem(USERS_KEY) || "[]");
}

// Save users to localStorage
function saveUsers(users) {
  localStorage.setItem(USERS_KEY, JSON.stringify(users));
}

// Save session
function setSession(email) {
  localStorage.setItem(SESSION_KEY, email);
}

// Get session
function getSession() {
  return localStorage.getItem(SESSION_KEY);
}

// Clear session
function clearSession() {
  localStorage.removeItem(SESSION_KEY);
}

// Redirect helper
function goTo(page) {
  window.location.href = page;
}

// Handle signup
const signupForm = document.getElementById("signupForm");
if (signupForm) {
  signupForm.addEventListener("submit", (e) => {
    e.preventDefault();
    const name = document.getElementById("signupName").value.trim();
    const email = document.getElementById("signupEmail").value.trim();
    const pass = document.getElementById("signupPassword").value;
    const confirm = document.getElementById("signupConfirm").value;
    const errorBox = document.getElementById("signupError");

    if (pass !== confirm) {
      errorBox.textContent = "Passwords do not match.";
      return;
    }

    let users = getUsers();
    if (users.find((u) => u.email === email)) {
      errorBox.textContent = "Email already registered.";
      return;
    }

    users.push({ name, email, password: pass });
    saveUsers(users);
    setSession(email);
    goTo("index.html");
  });
}

// Handle login
const loginForm = document.getElementById("loginForm");
if (loginForm) {
  loginForm.addEventListener("submit", (e) => {
    e.preventDefault();
    const email = document.getElementById("loginEmail").value.trim();
    const pass = document.getElementById("loginPassword").value;
    const errorBox = document.getElementById("loginError");

    const users = getUsers();
    const user = users.find((u) => u.email === email && u.password === pass);

    if (user) {
      setSession(email);
      goTo("index.html");
    } else {
      errorBox.textContent = "Invalid email or password.";
    }
  });
}

// Protect Task Manager (index.html)
if (window.location.pathname.endsWith("index.html")) {
  if (!getSession()) {
    goTo("login.html");
  }
}

// Logout button handler
const logoutBtn = document.getElementById("logoutBtn");
if (logoutBtn) {
  logoutBtn.addEventListener("click", () => {
    clearSession();
    goTo("login.html");
  });
}

// --- Multi-user Extension for auth.js ---

// Expose current user globally so app.js can access it
window.currentUserEmail = getSession();

// Keep it updated on login/signup
document.addEventListener("DOMContentLoaded", () => {
  if (getSession()) {
    window.currentUserEmail = getSession();
  } else {
    window.currentUserEmail = null;
  }
});

// --- End Multi-user Extension ---

