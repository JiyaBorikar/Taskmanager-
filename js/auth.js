// auth.js — Multi-user authentication with name & email display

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

// Save session (store email)
function setSession(email) {
  localStorage.setItem(SESSION_KEY, email);
  window.currentUserEmail = email;
}

// Get session email
function getSession() {
  return localStorage.getItem(SESSION_KEY);
}

// Clear session
function clearSession() {
  localStorage.removeItem(SESSION_KEY);
  window.currentUserEmail = null;
}

// Get logged-in user object
function getCurrentUserData() {
  const email = getSession();
  const users = getUsers();
  return users.find(u => u.email === email) || null;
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

    if (!name || !email || !pass || !confirm) {
      errorBox.textContent = "All fields are required.";
      return;
    }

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

// Expose for app.js
window.getCurrentUserData = getCurrentUserData;
window.getSession = getSession;
window.clearSession = clearSession;
