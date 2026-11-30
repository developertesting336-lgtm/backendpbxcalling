const Call = require("../callSchema");
const Extension = require("../extensionSchema");
const { broadcastToFreshdesk, freshdeskClients } = require("../services/websocketService");
const { fetchTicketsByPhone } = require("../services/freshdeskService");

// 🔹 1. Trigger CTI Popup
async function triggerPopup(req, res) {
  try {
    const body = req.body;
    const {
      direction,
      caller,
      extension,
      callId,
      queue,
      language,
      timestamp,
      email,
      agent,
    } = body;

    // Validation
    if (!caller?.number || !callId) {
      return res.status(400).json({
        error: "Missing required fields",
        required: ["caller.number", "callId"],
        example: {
          event: "ringing",
          direction: "inbound",
          caller: { number: "+16138888888", name: "John Doe" },
          callId: "abc123",
        },
      });
    }

    // Today's time range
    const startOfDay = new Date();
    startOfDay.setHours(0, 0, 0, 0);

    const endOfDay = new Date();
    endOfDay.setHours(23, 59, 59, 999);

    // Find active extension for today
    const extensionRecord = await Extension.findOne({
      extension,
      createdAt: {
        $gte: startOfDay,
        $lte: endOfDay,
      },
    });

    if (!extensionRecord) {
      return res.status(404).json({
        success: false,
        message: "No active extension found for today",
      });
    }

    const ExtensionEmail = extensionRecord.email;

    // Save Call in MongoDB
    const savedCall = await Call.create({
      callId: callId,
      callerPhone: caller?.number,
      agent: agent || ExtensionEmail || email,
      callName: caller?.name || "Unknown",
      callDuration: 0,
      source: "client",
      startedAt: timestamp ? new Date(timestamp) : new Date(),
    });

    // Lookup Freshdesk tickets non-blocking
    let tickets = [];
    try {
      tickets = await fetchTicketsByPhone(caller?.number);
    } catch (ticketErr) {
      console.warn("⚠️ Could not fetch tickets from Freshdesk:", ticketErr.message);
    }

    // Payload for Freshdesk popup
    const callData = {
      event: "incoming_call",
      direction: direction || "inbound",
      caller: {
        callId: callId,
        number: caller.number,
        name: caller.name || "Unknown",
        source: "client",
        caller_email: caller?.email,
        agent: agent || ExtensionEmail || "",
        timestamp: timestamp || new Date().toISOString(),
        queue,
        language,
        tickets: tickets,
      },
      extension,
    };

    const clientsCount = broadcastToFreshdesk(callData);

    res.json({
      success: true,
      message: "Popup triggered successfully",
      clients: clientsCount,
      call_saved: true,
      call_db_id: savedCall._id,
      data: callData,
    });
  } catch (error) {
    console.error("❌ Error saving call:", error);
    if (error.code === 11000) {
      return res.status(409).json({
        success: false,
        message: `A call with callId '${req.body.callId}' already exists in the database. Please use a unique callId.`,
        error: error.message,
      });
    }
    res.status(500).json({
      success: false,
      message: "Failed to trigger popup or save call",
      error: error.message,
    });
  }
}

// 🔹 2. Get Calls by Agent Email
async function getCallsByEmail(req, res) {
  try {
    const email = req.params.email || req.query.email;

    if (!email) {
      return res.status(400).json({
        success: false,
        message: "Email is required. Example: /api/calls?email=agent@example.com or /api/calls/agent@example.com",
      });
    }

    const cleanEmail = email.trim();

    const calls = await Call.find({
      agent: { $regex: new RegExp(`^${cleanEmail}$`, "i") },
    })
      .sort({ createdAt: -1 })
      .lean();

    res.status(200).json({
      success: true,
      email: cleanEmail,
      count: calls.length,
      data: calls,
    });
  } catch (error) {
    console.error("❌ Error fetching calls by email:", error);
    res.status(500).json({
      success: false,
      message: "Server error fetching call information",
    });
  }
}

// 🔹 3. Update Call Duration
async function updateCallDuration(req, res) {
  try {
    const { email, callerName, callId, callDuration } = req.body;

    if (!email || !callId || callDuration === undefined) {
      return res.status(400).json({
        success: false,
        message: "email, callId and callDuration are required",
      });
    }

    const updatedCall = await Call.findOneAndUpdate(
      {
        callId: callId,
        agent: email,
      },
      {
        callDuration: callDuration,
        callName: callerName,
      },
      { new: true }
    );

    if (!updatedCall) {
      return res.status(404).json({
        success: false,
        message: "Call not found",
      });
    }

    const callData = {
      event: "updating_call",
      caller: {
        callId: callId,
        email: email || "",
        callDuration: callDuration,
      },
    };
    const clientsCount = broadcastToFreshdesk(callData);

    res.status(200).json({
      success: true,
      message: "Call duration updated successfully",
      data: updatedCall,
      clients: clientsCount,
    });
  } catch (error) {
    console.error("Error updating call duration:", error);
    res.status(500).json({
      success: false,
      message: "Server error",
    });
  }
}

// 🔹 4. Simulate a Call
function simulateCall(req, res) {
  const {
    requester_phone,
    responder_email,
    call_reference_id,
    duration = 30,
  } = req.body;

  if (!requester_phone || !responder_email || !call_reference_id) {
    return res.status(400).json({
      error: "All fields are required",
      example: {
        requester_phone: "16138888888",
        responder_email: "agent@example.com",
        call_reference_id: "777777777",
        duration: 45,
      },
    });
  }

  console.log(`📞 Simulating call: ${requester_phone} for ${duration}s`);

  // Step 1: Incoming call
  broadcastToFreshdesk({
    event: "incoming_call",
    caller: {
      callId: call_reference_id,
      number: requester_phone,
      email: responder_email,
      source: "simulation",
      timestamp: new Date().toISOString(),
    },
  });

  // Step 2: Auto-answer after 2 seconds
  setTimeout(() => {
    broadcastToFreshdesk({
      event: "call_answered",
      callId: call_reference_id,
      timestamp: new Date().toISOString(),
    });
  }, 2000);

  // Step 3: Auto-end after duration
  setTimeout(() => {
    broadcastToFreshdesk({
      event: "call_ended",
      callId: call_reference_id,
      duration: duration,
      timestamp: new Date().toISOString(),
    });
  }, duration * 1000);

  res.json({
    success: true,
    message: `Call simulation started for ${requester_phone}`,
    callId: call_reference_id,
    duration: duration,
    clients: freshdeskClients.size,
    timeline: [
      { action: "incoming_call", after: "0s" },
      { action: "call_answered", after: "2s" },
      { action: "call_ended", after: `${duration}s` },
    ],
  });
}

// 🔹 5. WebSocket Test
function testWebSocket(req, res) {
  const testData = {
    event: "test_message",
    message: "WebSocket test from server",
    timestamp: new Date().toISOString(),
    data: { test: "success", code: 200 },
  };

  broadcastToFreshdesk(testData);

  res.json({
    success: true,
    message: "Test message sent to all WebSocket clients",
    data: testData,
    clients: freshdeskClients.size,
  });
}

module.exports = {
  triggerPopup,
  getCallsByEmail,
  updateCallDuration,
  simulateCall,
  testWebSocket,
};
