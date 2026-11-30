const Agent = require("../agentSchema");

let bcrypt;
try {
  bcrypt = require("bcryptjs");
} catch (e) {
  // handled dynamically
}

// Helper to escape regex special characters
function escapeRegex(text) {
  return text.replace(/[-[\]{}()*+?.,\\^$|#\s]/g, "\\$&");
}

// 🔹 GET ALL AGENTS (With Server-Side Search & Pagination)
async function getAllAgents(req, res) {
  try {
    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const limit = Math.min(100, Math.max(1, parseInt(req.query.limit, 10) || 10));
    const search = (req.query.search || "").trim();

    const query = {};
    if (search) {
      const regex = new RegExp(escapeRegex(search), "i");
      query.$or = [
        { name: regex },
        { email: regex },
        { extension: regex },
        { role: regex },
      ];
    }

    const total = await Agent.countDocuments(query);
    const totalPages = Math.ceil(total / limit) || 1;

    const agents = await Agent.find(query)
      .select("-password")
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit);

    res.status(200).json({
      success: true,
      count: agents.length,
      data: agents,
      pagination: {
        total,
        page,
        limit,
        totalPages,
        hasPrev: page > 1,
        hasNext: page < totalPages,
      },
    });
  } catch (error) {
    console.error("Admin fetch agents error:", error);
    res.status(500).json({
      success: false,
      message: "Failed to retrieve agents list.",
    });
  }
}

// 🔹 CREATE AGENT BY ADMIN
async function createAgent(req, res) {
  try {
    if (!bcrypt) {
      return res.status(500).json({
        success: false,
        message: "bcryptjs is not installed. Please run 'npm install'.",
      });
    }

    const { name, email, password, role = "agent", extension = "" } = req.body;

    if (!name || !email || !password) {
      return res.status(400).json({
        success: false,
        message: "Name, email, and password are required.",
      });
    }

    if (password.length < 4) {
      return res.status(400).json({
        success: false,
        message: "Password must be at least 4 characters long.",
      });
    }

    const normalizedEmail = email.trim().toLowerCase();

    const existingAgent = await Agent.findOne({ email: normalizedEmail });
    if (existingAgent) {
      return res.status(409).json({
        success: false,
        message: "An agent with this email already exists.",
      });
    }

    const hashedPassword = await bcrypt.hash(password, 10);

    const newAgent = await Agent.create({
      name: name.trim(),
      email: normalizedEmail,
      password: hashedPassword,
      role: role === "admin" ? "admin" : "agent",
      extension: String(extension).trim(),
    });

    const sanitized = newAgent.toObject();
    delete sanitized.password;

    res.status(201).json({
      success: true,
      message: "Agent created successfully.",
      agent: sanitized,
    });
  } catch (error) {
    console.error("Admin create agent error:", error);
    res.status(500).json({
      success: false,
      message: "Failed to create agent.",
      error: error.message,
    });
  }
}

// 🔹 ADMIN UPDATE ANY AGENT'S EXTENSION
async function updateAgentExtension(req, res) {
  try {
    const { id } = req.params;
    const { extension } = req.body;

    if (extension === undefined || extension === null) {
      return res.status(400).json({
        success: false,
        message: "Extension is required.",
      });
    }

    const updatedAgent = await Agent.findByIdAndUpdate(
      id,
      { extension: String(extension).trim() },
      { new: true }
    ).select("-password");

    if (!updatedAgent) {
      return res.status(404).json({
        success: false,
        message: "Agent not found.",
      });
    }

    res.status(200).json({
      success: true,
      message: "Agent extension updated successfully.",
      agent: updatedAgent,
    });
  } catch (error) {
    console.error("Admin update extension error:", error);
    res.status(500).json({
      success: false,
      message: "Failed to update extension.",
    });
  }
}

// 🔹 ADMIN RESET ANY AGENT'S PASSWORD
async function resetAgentPassword(req, res) {
  try {
    if (!bcrypt) {
      return res.status(500).json({
        success: false,
        message: "bcryptjs is not installed. Please run 'npm install'.",
      });
    }

    const { id } = req.params;
    const { newPassword } = req.body;

    if (!newPassword || newPassword.length < 4) {
      return res.status(400).json({
        success: false,
        message: "New password must be at least 4 characters long.",
      });
    }

    const hashedPassword = await bcrypt.hash(newPassword, 10);

    const updatedAgent = await Agent.findByIdAndUpdate(
      id,
      { password: hashedPassword },
      { new: true }
    ).select("-password");

    if (!updatedAgent) {
      return res.status(404).json({
        success: false,
        message: "Agent not found.",
      });
    }

    const isSelf = String(req.user.id) === String(id);
    if (isSelf) {
      res.clearCookie("token", {
        httpOnly: true,
        sameSite: "lax",
        secure: process.env.NODE_ENV === "production",
        path: "/",
      });
    }

    res.status(200).json({
      success: true,
      message: isSelf
        ? "Your password was updated. Please log in again."
        : "Password reset successfully.",
      requireRelogin: isSelf,
    });
  } catch (error) {
    console.error("Admin reset password error:", error);
    res.status(500).json({
      success: false,
      message: "Failed to reset password.",
    });
  }
}

// 🔹 ADMIN DELETE AGENT
async function deleteAgent(req, res) {
  try {
    const { id } = req.params;

    if (id === req.user.id) {
      return res.status(400).json({
        success: false,
        message: "You cannot delete your own admin account.",
      });
    }

    const deleted = await Agent.findByIdAndDelete(id);
    if (!deleted) {
      return res.status(404).json({
        success: false,
        message: "Agent not found.",
      });
    }

    res.status(200).json({
      success: true,
      message: `Agent ${deleted.email} deleted successfully.`,
    });
  } catch (error) {
    console.error("Admin delete agent error:", error);
    res.status(500).json({
      success: false,
      message: "Failed to delete agent.",
    });
  }
}

module.exports = {
  getAllAgents,
  createAgent,
  updateAgentExtension,
  resetAgentPassword,
  deleteAgent,
};
