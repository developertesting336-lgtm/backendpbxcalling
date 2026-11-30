const Agent = require("../agentSchema");
const { JWT_SECRET } = require("../middleware/authMiddleware");

let bcrypt;
let jwt;
try {
  bcrypt = require("bcryptjs");
  jwt = require("jsonwebtoken");
} catch (e) {
  // handled dynamically
}

// Standard secure HTTP-only cookie configuration
const COOKIE_OPTIONS = {
  httpOnly: true, // Prevents JavaScript / XSS access
  secure: process.env.NODE_ENV === "production", // HTTPS in production
  sameSite: "lax",
  maxAge: 7 * 24 * 60 * 60 * 1000, // 7 days
  path: "/",
};

// 🔹 SIGNUP
async function signup(req, res) {
  try {
    if (!bcrypt || !jwt) {
      return res.status(500).json({
        success: false,
        message: "Server missing bcryptjs or jsonwebtoken. Run 'npm install'.",
      });
    }

    const { name, email, password } = req.body;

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

    // Check if email already registered
    const existingAgent = await Agent.findOne({ email: normalizedEmail });
    if (existingAgent) {
      return res.status(409).json({
        success: false,
        message: "An agent with this email already exists.",
      });
    }

    // First user to sign up automatically becomes an admin, otherwise default to "agent"
    const agentCount = await Agent.countDocuments();
    const role = agentCount === 0 ? "admin" : "agent";

    // 🔒 Passwords hashed securely using bcrypt with 10 salt rounds
    const hashedPassword = await bcrypt.hash(password, 10);

    const newAgent = await Agent.create({
      name: name.trim(),
      email: normalizedEmail,
      password: hashedPassword,
      role: role,
      extension: "",
    });

    const token = jwt.sign(
      {
        id: newAgent._id,
        email: newAgent.email,
        role: newAgent.role,
        name: newAgent.name,
      },
      JWT_SECRET,
      { expiresIn: "7d" }
    );

    // 🍪 Send token in secure HTTP-only cookie
    res.cookie("token", token, COOKIE_OPTIONS);

    res.status(201).json({
      success: true,
      message: `Account created successfully as ${role}.`,
      agent: {
        id: newAgent._id,
        name: newAgent.name,
        email: newAgent.email,
        role: newAgent.role,
        extension: newAgent.extension,
      },
    });
  } catch (error) {
    console.error("Signup error:", error);
    res.status(500).json({
      success: false,
      message: "Server error during registration.",
      error: error.message,
    });
  }
}

// 🔹 LOGIN
async function login(req, res) {
  try {
    if (!bcrypt || !jwt) {
      return res.status(500).json({
        success: false,
        message: "Server missing bcryptjs or jsonwebtoken. Run 'npm install'.",
      });
    }

    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({
        success: false,
        message: "Email and password are required.",
      });
    }

    const normalizedEmail = email.trim().toLowerCase();
    const agent = await Agent.findOne({ email: normalizedEmail });

    if (!agent) {
      return res.status(401).json({
        success: false,
        message: "Invalid email or password.",
      });
    }

    // 🔒 Compare with bcrypt-hashed password
    const isMatch = await bcrypt.compare(password, agent.password);
    if (!isMatch) {
      return res.status(401).json({
        success: false,
        message: "Invalid email or password.",
      });
    }

    const token = jwt.sign(
      {
        id: agent._id,
        email: agent.email,
        role: agent.role,
        name: agent.name,
      },
      JWT_SECRET,
      { expiresIn: "7d" }
    );

    // 🍪 Send token in secure HTTP-only cookie
    res.cookie("token", token, COOKIE_OPTIONS);

    res.status(200).json({
      success: true,
      message: "Login successful.",
      agent: {
        id: agent._id,
        name: agent.name,
        email: agent.email,
        role: agent.role,
        extension: agent.extension,
      },
    });
  } catch (error) {
    console.error("Login error:", error);
    res.status(500).json({
      success: false,
      message: "Server error during login.",
      error: error.message,
    });
  }
}

// 🔹 LOGOUT (Clears HTTP-only Cookie)
function logout(req, res) {
  res.clearCookie("token", {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
  });

  res.status(200).json({
    success: true,
    message: "Logged out successfully.",
  });
}

// 🔹 GET CURRENT AGENT PROFILE
async function getMe(req, res) {
  try {
    const agent = await Agent.findById(req.user.id).select("-password");
    if (!agent) {
      return res.status(404).json({
        success: false,
        message: "Agent not found.",
      });
    }

    res.status(200).json({
      success: true,
      agent,
    });
  } catch (error) {
    console.error("Profile fetch error:", error);
    res.status(500).json({
      success: false,
      message: "Failed to load agent profile.",
    });
  }
}

// 🔹 AGENT UPDATES THEIR OWN EXTENSION ONLY
async function updateMyExtension(req, res) {
  try {
    const { extension } = req.body;

    if (extension === undefined || extension === null) {
      return res.status(400).json({
        success: false,
        message: "Extension is required.",
      });
    }

    // Strictly uses req.user.id from the verified JWT cookie
    const updatedAgent = await Agent.findByIdAndUpdate(
      req.user.id,
      { extension: String(extension).trim() },
      { new: true }
    ).select("-password");

    res.status(200).json({
      success: true,
      message: "Extension updated successfully.",
      agent: updatedAgent,
    });
  } catch (error) {
    console.error("Update extension error:", error);
    res.status(500).json({
      success: false,
      message: "Failed to update extension.",
    });
  }
}

// 🔹 CHANGE MY PASSWORD (Clears session cookie so user must log in again)
async function changePassword(req, res) {
  try {
    if (!bcrypt) {
      return res.status(500).json({
        success: false,
        message: "bcryptjs is not installed. Please run 'npm install'.",
      });
    }

    const { currentPassword, newPassword } = req.body;

    if (!newPassword || newPassword.length < 4) {
      return res.status(400).json({
        success: false,
        message: "New password must be at least 4 characters long.",
      });
    }

    const agent = await Agent.findById(req.user.id);
    if (!agent) {
      return res.status(404).json({
        success: false,
        message: "Agent not found.",
      });
    }

    // Verify current password if provided
    if (currentPassword) {
      const isMatch = await bcrypt.compare(currentPassword, agent.password);
      if (!isMatch) {
        return res.status(401).json({
          success: false,
          message: "Current password does not match.",
        });
      }
    }

    // 🔒 Hash new password with bcrypt
    const hashedPassword = await bcrypt.hash(newPassword, 10);
    agent.password = hashedPassword;
    await agent.save();

    // 🍪 Invalidate current session cookie
    res.clearCookie("token", {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
    });

    res.status(200).json({
      success: true,
      message: "Password changed successfully. Please log in again.",
      requireRelogin: true,
    });
  } catch (error) {
    console.error("Change password error:", error);
    res.status(500).json({
      success: false,
      message: "Failed to change password.",
      error: error.message,
    });
  }
}

module.exports = {
  signup,
  login,
  logout,
  getMe,
  updateMyExtension,
  changePassword,
};
