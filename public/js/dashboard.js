// Dashboard Controller
let currentUser = null;
let allAgentsList = [];

// Initialize Dashboard
document.addEventListener("DOMContentLoaded", async () => {
  if (!getToken()) {
    window.location.replace("/login.html");
    return;
  }

  await loadUserProfile();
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

    // Populate Navbar & Header
    document.getElementById("nav-user-name").textContent = currentUser.name;
    const roleBadge = document.getElementById("nav-user-role");
    roleBadge.textContent = currentUser.role;
    roleBadge.className = `badge badge-${currentUser.role}`;

    document.getElementById("welcome-heading").textContent = `Welcome, ${currentUser.name}!`;

    // Populate Current Extension
    const extInput = document.getElementById("my-extension-input");
    const extText = document.getElementById("current-extension-text");

    if (currentUser.extension) {
      extInput.value = currentUser.extension;
      extText.textContent = currentUser.extension;
    } else {
      extInput.value = "";
      extText.textContent = "Not set";
    }

    // If Admin, show Admin Section and load agents table
    if (currentUser.role === "admin") {
      document.getElementById("admin-section").style.display = "block";
      await loadAgentsTable();
    }
  } catch (err) {
    console.error("Failed to load user profile:", err);
    showToast("Error loading profile", "error");
  }
}

// Update My Extension Form
document.getElementById("my-extension-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  const btn = document.getElementById("save-extension-btn");
  btn.disabled = true;
  btn.textContent = "Saving...";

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
    document.getElementById("current-extension-text").textContent = extension || "Not set";

    showToast("Extension updated successfully!", "success");

    // If admin is updating their own extension, refresh the table too
    if (currentUser.role === "admin") {
      loadAgentsTable();
    }
  } catch (err) {
    showToast(err.message, "error");
  } finally {
    btn.disabled = false;
    btn.textContent = "Save Extension";
  }
});

// ============== ADMIN FUNCTIONS ==============

// Load All Agents
async function loadAgentsTable() {
  try {
    const res = await apiFetch("/api/admin/agents");
    if (!res || !res.ok) return;

    const data = await res.json();
    allAgentsList = data.data || [];
    renderAgentsTable(allAgentsList);
  } catch (err) {
    console.error("Error fetching agents:", err);
    showToast("Failed to fetch agents", "error");
  }
}

// Render Table
function renderAgentsTable(agents) {
  const tbody = document.getElementById("agents-table-body");
  const countText = document.getElementById("agents-count-text");
  countText.textContent = `${agents.length} agent${agents.length === 1 ? "" : "s"} registered`;

  if (agents.length === 0) {
    tbody.innerHTML = `
      <tr>
        <td colspan="6" style="text-align: center; color: var(--text-muted); padding: 2rem;">
          No agents found.
        </td>
      </tr>
    `;
    return;
  }

  tbody.innerHTML = agents
    .map((agent) => {
      const isSelf = agent._id === currentUser._id;
      const createdDate = new Date(agent.createdAt).toLocaleDateString();

      return `
      <tr>
        <td>
          <strong>${escapeHtml(agent.name)}</strong>
          ${isSelf ? '<span style="font-size: 0.75rem; color: var(--primary); margin-left: 0.4rem;">(You)</span>' : ""}
        </td>
        <td>${escapeHtml(agent.email)}</td>
        <td>
          <span class="badge badge-${agent.role}">${agent.role}</span>
        </td>
        <td>
          ${
            agent.extension
              ? `<span class="badge" style="background:#e0e7ff; color:#3730a3; font-size:0.85rem;">${escapeHtml(agent.extension)}</span>`
              : '<span style="color:var(--text-muted); font-size:0.85rem;">Not set</span>'
          }
        </td>
        <td style="color: var(--text-muted); font-size: 0.85rem;">${createdDate}</td>
        <td>
          <div class="actions-cell">
            <button class="btn btn-outline btn-sm" onclick="openEditExtModal('${agent._id}', '${escapeHtml(agent.name)}', '${escapeHtml(agent.extension || "")}')">
              ✏️ Ext
            </button>
            <button class="btn btn-outline btn-sm" onclick="openResetPwdModal('${agent._id}', '${escapeHtml(agent.email)}')">
              🔑 Password
            </button>
            ${
              !isSelf
                ? `<button class="btn btn-danger btn-sm" onclick="deleteAgent('${agent._id}', '${escapeHtml(agent.email)}')">
                    🗑️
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

// Search Filter
document.getElementById("agent-search-input")?.addEventListener("input", (e) => {
  const query = e.target.value.toLowerCase().trim();
  if (!query) {
    renderAgentsTable(allAgentsList);
    return;
  }

  const filtered = allAgentsList.filter(
    (agent) =>
      agent.name.toLowerCase().includes(query) ||
      agent.email.toLowerCase().includes(query) ||
      (agent.extension && agent.extension.toLowerCase().includes(query))
  );

  renderAgentsTable(filtered);
});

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
      document.getElementById("my-extension-input").value = extension;
      document.getElementById("current-extension-text").textContent = extension || "Not set";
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

    showToast("Password reset successfully!", "success");
    closeModal("reset-pwd-modal");
  } catch (err) {
    showToast(err.message, "error");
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
