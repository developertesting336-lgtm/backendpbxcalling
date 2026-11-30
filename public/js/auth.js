// Auth Helper Functions - Cookie-based Authentication
const USER_KEY = "cti_agent_user";

// Clean up legacy localStorage token if present
localStorage.removeItem("cti_agent_token");

function getUser() {
  const user = localStorage.getItem(USER_KEY);
  try {
    return user ? JSON.parse(user) : null;
  } catch (e) {
    return null;
  }
}

function setUser(user) {
  if (user) {
    localStorage.setItem(USER_KEY, JSON.stringify(user));
  } else {
    localStorage.removeItem(USER_KEY);
  }
}

function clearAuth() {
  localStorage.removeItem(USER_KEY);
  localStorage.removeItem("cti_agent_token");
}

// Log out agent and clear HTTP-only cookie
async function logout() {
  try {
    await fetch("/api/auth/logout", {
      method: "POST",
      credentials: "include",
    });
  } catch (err) {
    console.error("Logout error:", err);
  } finally {
    clearAuth();
    window.location.replace("/login.html");
  }
}

// Wrapper for API fetch requests with automatic HTTP-only cookie transmission
async function apiFetch(url, options = {}) {
  const headers = {
    "Content-Type": "application/json",
    ...(options.headers || {}),
  };

  const response = await fetch(url, {
    ...options,
    headers,
    credentials: "include", // 🍪 Ensures browser automatically sends the HTTP-only cookie
  });

  if (response.status === 401 || response.status === 403) {
    // Session expired or unauthorized
    const path = window.location.pathname;
    if (!path.includes("login.html") && !path.includes("signup.html")) {
      clearAuth();
      window.location.replace("/login.html");
      return null;
    }
  }

  return response;
}

// Verify session status with backend
async function checkAuth() {
  try {
    const res = await apiFetch("/api/auth/me");
    if (res && res.ok) {
      const data = await res.json();
      setUser(data.agent);
      return data.agent;
    }
  } catch (e) {
    // not logged in
  }
  return null;
}

// Toast message notifications
function showToast(message, type = "info") {
  let container = document.getElementById("toast-container");
  if (!container) {
    container = document.createElement("div");
    container.id = "toast-container";
    document.body.appendChild(container);
  }

  const toast = document.createElement("div");
  toast.className = `toast toast-${type}`;
  toast.textContent = message;

  container.appendChild(toast);

  setTimeout(() => {
    toast.style.opacity = "0";
    toast.style.transform = "translateY(10px)";
    toast.style.transition = "all 0.3s ease";
    setTimeout(() => toast.remove(), 300);
  }, 3500);
}

// Universal Password Visibility Toggle
function initPasswordToggles() {
  document.querySelectorAll(".toggle-password-btn").forEach((btn) => {
    if (btn.dataset.initialized) return;
    btn.dataset.initialized = "true";

    btn.addEventListener("click", () => {
      const wrapper = btn.closest(".password-input-wrapper") || btn.parentElement;
      const input = wrapper.querySelector("input");
      if (!input) return;

      const eyeIcon = btn.querySelector(".eye-icon");
      const eyeOffIcon = btn.querySelector(".eye-off-icon");

      if (input.type === "password") {
        input.type = "text";
        if (eyeIcon) eyeIcon.style.display = "none";
        if (eyeOffIcon) eyeOffIcon.style.display = "block";
      } else {
        input.type = "password";
        if (eyeIcon) eyeIcon.style.display = "block";
        if (eyeOffIcon) eyeOffIcon.style.display = "none";
      }
    });
  });
}

document.addEventListener("DOMContentLoaded", () => {
  initPasswordToggles();
});
