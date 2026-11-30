const Extension = require("../extensionSchema");

// 🔹 Get All Extensions Created Today
async function getTodayExtensions(req, res) {
  try {
    const startOfDay = new Date();
    startOfDay.setHours(0, 0, 0, 0);

    const endOfDay = new Date();
    endOfDay.setHours(23, 59, 59, 999);

    const extensions = await Extension.find({
      createdAt: {
        $gte: startOfDay,
        $lte: endOfDay,
      },
    })
      .select("extension email createdAt updatedAt")
      .sort({ createdAt: -1 });

    res.status(200).json({
      success: true,
      count: extensions.length,
      data: extensions,
    });
  } catch (error) {
    console.error("❌ Error fetching today's extensions:", error);
    res.status(500).json({
      success: false,
      message: "Failed to fetch today's extension emails",
    });
  }
}

// 🔹 Register an Extension for Today
async function createExtension(req, res) {
  try {
    const { email, extension } = req.body;

    if (!email || !extension) {
      return res.status(400).json({
        success: false,
        message: "Email and extension are required",
      });
    }

    const startOfDay = new Date();
    startOfDay.setHours(0, 0, 0, 0);

    const endOfDay = new Date();
    endOfDay.setHours(23, 59, 59, 999);

    // Check if extension already created today
    const existingToday = await Extension.findOne({
      extension: String(extension).trim(),
      createdAt: {
        $gte: startOfDay,
        $lte: endOfDay,
      },
    });

    if (existingToday) {
      return res.status(409).json({
        success: false,
        message: "This extension is already used today, Use another Extension",
        createdAt: existingToday.createdAt,
      });
    }

    const newExtension = await Extension.create({
      email: String(email).trim().toLowerCase(),
      extension: String(extension).trim(),
    });

    res.status(201).json({
      success: true,
      message: "Extension saved successfully",
      data: newExtension,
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
