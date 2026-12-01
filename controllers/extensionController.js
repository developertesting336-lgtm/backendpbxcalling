const Agent = require("../agentSchema");

// 🔹 Get All Agents with Assigned Extensions
async function getTodayExtensions(req, res) {
  try {
    const agents = await Agent.find({
      extension: { $exists: true, $ne: "" },
    })
      .select("name extension email role createdAt updatedAt")
      .sort({ updatedAt: -1 });

    res.status(200).json({
      success: true,
      count: agents.length,
      data: agents,
    });
  } catch (error) {
    console.error("❌ Error fetching agent extensions:", error);
    res.status(500).json({
      success: false,
      message: "Failed to fetch agent extension emails",
    });
  }
}

// 🔹 Assign / Update Extension on Agent Schema by Email
async function createExtension(req, res) {
  try {
    const { email, extension } = req.body;

    if (!email || !extension || !String(extension).trim()) {
      return res.status(400).json({
        success: false,
        message: "Email and extension are required",
      });
    }

    const normalizedEmail = String(email).trim().toLowerCase();
    const trimmedExtension = String(extension).trim();

    // Check if extension is already assigned to a different agent
    const existingAgent = await Agent.findOne({
      extension: trimmedExtension,
      email: { $ne: normalizedEmail },
    });

    if (existingAgent) {
      return res.status(409).json({
        success: false,
        message: "This extension is already assigned to another agent. Use another extension.",
        assignedTo: existingAgent.email,
      });
    }

    const updatedAgent = await Agent.findOneAndUpdate(
      { email: normalizedEmail },
      { extension: trimmedExtension },
      { new: true }
    ).select("-password");

    if (!updatedAgent) {
      return res.status(404).json({
        success: false,
        message: `No agent found with email '${normalizedEmail}'`,
      });
    }

    res.status(200).json({
      success: true,
      message: "Extension saved successfully",
      data: updatedAgent,
    });
  } catch (error) {
    console.error("❌ Error saving extension:", error);
    res.status(500).json({
      success: false,
      message: "Failed to save extension",
    });
  }
}

module.exports = {
  getTodayExtensions,
  createExtension,
};
