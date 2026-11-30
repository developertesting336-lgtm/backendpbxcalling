// Dashboard Controller with Server-Side Search & Pagination
let currentUser = null;
let currentPage = 1;
const currentLimit = 10;
let currentSearch = "";
let searchDebounceTimer = null;

// Initialize Dashboard
document.addEventListener("DOMContentLoaded", async () => {
  await loadUserProfile();
  initSearchListeners();
});

// Load Current Agent Profile
async function loadUserProfile() {
  try {
    const res = await apiFetch("/api/auth/me");
    if (!res || !res.ok) {
      logout();
      return;
    }

    const data = await res.json();
    currentUser = data.agent;
    setUser(currentUser);

    // Populate Navbar & User Avatar
    document.getElementById("nav-user-name").textContent = currentUser.name;
    const roleBadge = document.getElementById("nav-user-role");
    roleBadge.textContent = currentUser.role;
    roleBadge.className = `badge badge-${currentUser.role}`;

    // Avatar initials
    const initials = getInitials(currentUser.name);
    document.getElementById("nav-user-avatar").textContent = initials;

    document.getElementById("welcome-heading").textContent = `Welcome, ${currentUser.name}!`;

    // Populate Current Extension
    updateExtensionDisplay(currentUser.extension);

    // If Admin, reveal Admin Section and fetch paginated agents
    if (currentUser.role === "admin") {
      document.getElementById("admin-section").style.display = "block";
      await loadAgentsTable();
    }
  } catch (err) {
    console.error("Failed to load user profile:", err);
    showToast("Error loading profile", "error");
  }
}

// Update Extension UI helper
function updateExtensionDisplay(ext) {
  const extInput = document.getElementById("my-extension-input");
  const extText = document.getElementById("current-extension-text");
  const statusDot = document.getElementById("extension-status-dot");

  if (ext) {
    extInput.value = ext;
    extText.textContent = ext;
    statusDot.className = "status-dot active";
  } else {
    extInput.value = "";
    extText.textContent = "Not set";
    statusDot.className = "status-dot inactive";
  }
}

// Get initials from full name
function getInitials(name) {
  if (!name) return "?";
  const parts = name.trim().split(/\s+/);
  if (parts.length === 1) return parts[0].substring(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

// Save My Extension
document.getElementById("my-extension-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  const btn = document.getElementById("save-extension-btn");
  btn.disabled = true;
  btn.innerHTML = `<span style="display:inline-block; animation: spin 1s linear infinite;">⏳</span> Saving...`;

  const extension = document.getElementById("my-extension-input").value.trim();

  try {
    const res = await apiFetch("/api/auth/extension", {
      method: "PUT",
      body: JSON.stringify({ extension }),
    });

    const data = await res.json();
    if (!res.ok) throw new Error(data.message || "Failed to update extension.");

    currentUser.extension = extension;
    setUser(currentUser);
    updateExtensionDisplay(extension);

    showToast("Extension updated successfully!", "success");

    // If admin, refresh table so own row reflects the change
    if (currentUser.role === "admin") {
      loadAgentsTable();
    }
  } catch (err) {
    showToast(err.message, "error");
  } finally {
    btn.disabled = false;
    btn.innerHTML = `
      <svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
        <polyline points="20 6 9 17 4 12"></polyline>
      </svg>
      Save Extension
    `;
  }
});

// ============== ADMIN SERVER-SIDE SEARCH & PAGINATION ==============

// Fetch Agents with Page and Search Filter
async function loadAgentsTable() {
  const tbody = document.getElementById("agents-table-body");
  tbody.innerHTML = `
    <tr>
      <td colspan="6" style="text-align: center; color: var(--text-muted); padding: 2.5rem;">
        <span style="display:inline-block; margin-right: 0.5rem;">⏳</span> Loading agents...
      </td>
    </tr>
  `;

  try {
    const queryParams = new URLSearchParams({
      page: currentPage,
      limit: currentLimit,
      search: currentSearch,
    });

    const res = await apiFetch(`/api/admin/agents?${queryParams.toString()}`);
    if (!res || !res.ok) return;

    const data = await res.json();
    const agents = data.data || [];
    const pagination = data.pagination || {
      total: agents.length,
      page: currentPage,
      limit: currentLimit,
      totalPages: 1,
    };

    renderAgentsTable(agents);
    renderPagination(pagination);
  } catch (err) {
    console.error("Error fetching agents:", err);
    tbody.innerHTML = `
      <tr>
        <td colspan="6" style="text-align: center; color: var(--danger); padding: 2rem;">
          Failed to load agents.
        </td>
      </tr>
    `;
    showToast("Failed to fetch agents", "error");
  }
}

// Render Table
function renderAgentsTable(agents) {
  const tbody = document.getElementById("agents-table-body");

  if (!agents || agents.length === 0) {
    tbody.innerHTML = `
      <tr>
        <td colspan="6" style="text-align: center; color: var(--text-muted); padding: 3rem;">
          <svg class="icon icon-xl" style="color: #cbd5e1; margin-bottom: 0.5rem; display: block; margin-left: auto; margin-right: auto;" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">
            <circle cx="11" cy="11" r="8"></circle>
            <line x1="21" y1="21" x2="16.65" y2="16.65"></line>
          </svg>
          No agents found ${currentSearch ? `matching "${escapeHtml(currentSearch)}"` : ""}.
        </td>
      </tr>
    `;
    return;
  }

  tbody.innerHTML = agents
    .map((agent) => {
      const isSelf = agent._id === currentUser._id;
      const createdDate = new Date(agent.createdAt).toLocaleDateString(undefined, {
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
      });

      return `
      <tr>
        <td>
          <div style="display: flex; align-items: center; gap: 0.6rem;">
            <div style="width: 28px; height: 28px; border-radius: 50%; background: #f1f5f9; color: #475569; font-weight: 700; font-size: 0.75rem; display: flex; align-items: center; justify-content: center; border: 1px solid var(--border);">
              ${getInitials(agent.name)}
            </div>
            <div>
              <strong>${escapeHtml(agent.name)}</strong>
              ${isSelf ? '<span style="font-size: 0.725rem; font-weight: 600; color: var(--primary); margin-left: 0.35rem;">(You)</span>' : ""}
            </div>
          </div>
        </td>
        <td style="color: #475569;">${escapeHtml(agent.email)}</td>
        <td>
          <span class="badge badge-${agent.role}">${agent.role}</span>
        </td>
        <td>
          ${
            agent.extension
              ? `<span class="badge badge-ext">${escapeHtml(agent.extension)}</span>`
              : '<span style="color:var(--text-muted); font-size:0.85rem;">Not set</span>'
          }
        </td>
        <td style="color: var(--text-muted); font-size: 0.85rem;">${createdDate}</td>
        <td style="text-align: right;">
          <div class="actions-cell" style="justify-content: flex-end;">
            <button class="btn-action btn-action-edit" title="Edit Extension" onclick="openEditExtModal('${agent._id}', '${escapeHtml(agent.name)}', '${escapeHtml(agent.extension || "")}')">
              <svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"></path>
                <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"></path>
              </svg>
              Ext
            </button>
            <button class="btn-action btn-action-pwd" title="Reset Password" onclick="openResetPwdModal('${agent._id}', '${escapeHtml(agent.email)}')">
              <svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <path d="M21 2l-2 2m-1.5 1.5L14 9l-1.5-1.5-2 2 1.5 1.5-4 4-2-2L2 17l4 4 4-4-2-2 4-4 1.5 1.5 2-2L14 9l3.5-3.5L21 2z"></path>
                <circle cx="16.5" cy="7.5" r="1.5"></circle>
              </svg>
              Password
            </button>
            ${
              !isSelf
                ? `<button class="btn-action btn-action-delete" title="Delete Agent" onclick="deleteAgent('${agent._id}', '${escapeHtml(agent.email)}')">
                    <svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                      <polyline points="3 6 5 6 21 6"></polyline>
                      <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path>
                    </svg>
                  </button>`
                : ""
            }
          </div>
        </td>
      </tr>
    `;
    })
    .join("");
}

// Render Server-Side Pagination Controls
function renderPagination(pagination) {
  const { total, page, limit, totalPages } = pagination;

  // Update header count badge
  document.getElementById("agents-count-badge").textContent = `${total} agent${total === 1 ? "" : "s"}`;

  // Update footer text
  const start = total === 0 ? 0 : (page - 1) * limit + 1;
  const end = Math.min(page * limit, total);
  document.getElementById("pagination-info-text").textContent = `Showing ${start} to ${end} of ${total} agents`;

  const buttonsContainer = document.getElementById("pagination-buttons");
  if (totalPages <= 1) {
    buttonsContainer.innerHTML = "";
    return;
  }

  let html = `
    <button class="page-btn" ${page <= 1 ? "disabled" : ""} onclick="goToPage(${page - 1})" title="Previous Page">
      <svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
        <polyline points="15 18 9 12 15 6"></polyline>
      </svg>
    </button>
  `;

  // Render max 5 page numbers
  const maxButtons = 5;
  let startPage = Math.max(1, page - Math.floor(maxButtons / 2));
  let endPage = Math.min(totalPages, startPage + maxButtons - 1);

  if (endPage - startPage + 1 < maxButtons) {
    startPage = Math.max(1, endPage - maxButtons + 1);
  }

  for (let p = startPage; p <= endPage; p++) {
    html += `
      <button class="page-btn ${p === page ? "active" : ""}" onclick="goToPage(${p})">
        ${p}
      </button>
    `;
  }

  html += `
    <button class="page-btn" ${page >= totalPages ? "disabled" : ""} onclick="goToPage(${page + 1})" title="Next Page">
      <svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
        <polyline points="9 18 15 12 9 6"></polyline>
      </svg>
    </button>
  `;

  buttonsContainer.innerHTML = html;
}

// Page Navigation
function goToPage(page) {
  currentPage = page;
  loadAgentsTable();
}

// Search Listeners with Debounce
function initSearchListeners() {
  const searchInput = document.getElementById("agent-search-input");
  const clearBtn = document.getElementById("search-clear-btn");

  searchInput.addEventListener("input", (e) => {
    const val = e.target.value;
    clearBtn.style.display = val ? "block" : "none";

    clearTimeout(searchDebounceTimer);
    searchDebounceTimer = setTimeout(() => {
      currentSearch = val;
      currentPage = 1; // reset to first page on search
      loadAgentsTable();
    }, 300);
  });

  clearBtn.addEventListener("click", () => {
    searchInput.value = "";
    clearBtn.style.display = "none";
    currentSearch = "";
    currentPage = 1;
    loadAgentsTable();
  });
}

// ============== MODAL ACTIONS ==============

// Admin: Add New Agent
document.getElementById("add-agent-form").addEventListener("submit", async (e) => {
  e.preventDefault();

  const name = document.getElementById("new-agent-name").value.trim();
  const email = document.getElementById("new-agent-email").value.trim();
  const password = document.getElementById("new-agent-password").value;
  const role = document.getElementById("new-agent-role").value;
  const extension = document.getElementById("new-agent-extension").value.trim();

  try {
    const res = await apiFetch("/api/admin/agents", {
      method: "POST",
      body: JSON.stringify({ name, email, password, role, extension }),
    });

    const data = await res.json();
    if (!res.ok) throw new Error(data.message || "Failed to create agent.");

    showToast(`Agent ${name} created successfully!`, "success");
    closeModal("add-agent-modal");
    document.getElementById("add-agent-form").reset();
    await loadAgentsTable();
  } catch (err) {
    showToast(err.message, "error");
  }
});

// Admin: Open Edit Extension Modal
function openEditExtModal(id, name, currentExt) {
  document.getElementById("edit-ext-agent-id").value = id;
  document.getElementById("edit-ext-agent-name").textContent = name;
  document.getElementById("edit-ext-input").value = currentExt;
  openModal("edit-ext-modal");
}

// Admin: Submit Extension Change
document.getElementById("edit-ext-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  const id = document.getElementById("edit-ext-agent-id").value;
  const extension = document.getElementById("edit-ext-input").value.trim();

  try {
    const res = await apiFetch(`/api/admin/agents/${id}/extension`, {
      method: "PUT",
      body: JSON.stringify({ extension }),
    });

    const data = await res.json();
    if (!res.ok) throw new Error(data.message || "Failed to update extension.");

    showToast("Extension updated successfully!", "success");
    closeModal("edit-ext-modal");

    // If updating self, update header card too
    if (id === currentUser._id) {
      updateExtensionDisplay(extension);
      currentUser.extension = extension;
      setUser(currentUser);
    }

    await loadAgentsTable();
  } catch (err) {
    showToast(err.message, "error");
  }
});

// Admin: Open Reset Password Modal
function openResetPwdModal(id, email) {
  document.getElementById("reset-pwd-agent-id").value = id;
  document.getElementById("reset-pwd-agent-email").textContent = email;
  document.getElementById("reset-pwd-input").value = "";
  openModal("reset-pwd-modal");
}

// Admin: Submit Password Reset
document.getElementById("reset-pwd-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  const id = document.getElementById("reset-pwd-agent-id").value;
  const newPassword = document.getElementById("reset-pwd-input").value;

  try {
    const res = await apiFetch(`/api/admin/agents/${id}/password`, {
      method: "PUT",
      body: JSON.stringify({ newPassword }),
    });

    const data = await res.json();
    if (!res.ok) throw new Error(data.message || "Failed to reset password.");

    if (data.requireRelogin) {
      showToast("Your password was updated! Redirecting to login...", "success");
      clearAuth();
      setTimeout(() => {
        window.location.replace("/login.html");
      }, 1200);
      return;
    }

    showToast("Password reset successfully!", "success");
    closeModal("reset-pwd-modal");
  } catch (err) {
    showToast(err.message, "error");
  }
});

// Change My Password (Admin / Self)
document.getElementById("change-my-pwd-form")?.addEventListener("submit", async (e) => {
  e.preventDefault();
  const submitBtn = document.getElementById("change-my-pwd-submit-btn");
  submitBtn.disabled = true;
  submitBtn.textContent = "Updating...";

  const currentPassword = document.getElementById("my-current-pwd").value;
  const newPassword = document.getElementById("my-new-pwd").value;
  const confirmPassword = document.getElementById("my-confirm-pwd").value;

  if (newPassword !== confirmPassword) {
    showToast("New passwords do not match.", "error");
    submitBtn.disabled = false;
    submitBtn.textContent = "Update & Log In Again";
    return;
  }

  if (newPassword.length < 4) {
    showToast("Password must be at least 4 characters long.", "error");
    submitBtn.disabled = false;
    submitBtn.textContent = "Update & Log In Again";
    return;
  }

  try {
    const res = await apiFetch("/api/auth/change-password", {
      method: "PUT",
      body: JSON.stringify({ currentPassword, newPassword }),
    });

    const data = await res.json();
    if (!res.ok) throw new Error(data.message || "Failed to update password.");

    showToast("Password changed! Redirecting to login...", "success");
    closeModal("change-my-pwd-modal");
    document.getElementById("change-my-pwd-form").reset();

    clearAuth();
    setTimeout(() => {
      window.location.replace("/login.html");
    }, 1200);
  } catch (err) {
    showToast(err.message, "error");
    submitBtn.disabled = false;
    submitBtn.textContent = "Update & Log In Again";
  }
});

// Admin: Delete Agent
async function deleteAgent(id, email) {
  if (!confirm(`Are you sure you want to delete agent "${email}"? This action cannot be undone.`)) {
    return;
  }

  try {
    const res = await apiFetch(`/api/admin/agents/${id}`, {
      method: "DELETE",
    });

    const data = await res.json();
    if (!res.ok) throw new Error(data.message || "Failed to delete agent.");

    showToast(`Agent ${email} deleted successfully.`, "success");
    await loadAgentsTable();
  } catch (err) {
    showToast(err.message, "error");
  }
}

// Modal Helpers
function openModal(id) {
  document.getElementById(id)?.classList.add("active");
  if (typeof initPasswordToggles === "function") {
    initPasswordToggles();
  }
}

function closeModal(id) {
  document.getElementById(id)?.classList.remove("active");
}

// Close modals when clicking backdrop
window.addEventListener("click", (e) => {
  if (e.target.classList.contains("modal-backdrop")) {
    e.target.classList.remove("active");
  }
});

function escapeHtml(text) {
  if (!text) return "";
  return String(text)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}
