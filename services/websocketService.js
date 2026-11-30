// WebSocket Shared State and Broadcast Helpers
const freshdeskClients = new Set();
const activeCalls = new Map();

function broadcastToFreshdesk(data) {
  let sentCount = 0;

  freshdeskClients.forEach((client) => {
    // readyState === 1 means WebSocket.OPEN
    if (client.readyState === 1) {
      try {
        client.send(JSON.stringify(data));
        sentCount++;
      } catch (error) {
        console.error("Error sending to WebSocket client:", error);
      }
    }
  });

  console.log(`📤 Sent to ${sentCount} client(s)`);
  return sentCount;
}

function handleCallAction(data, ws) {
  console.log("📞 Call action received:", data);

  // Acknowledge the PBX call action
  if (ws && ws.readyState === 1) {
    ws.send(
      JSON.stringify({
        event: "action_acknowledged",
        action: data.action,
        callId: data.callId,
        timestamp: new Date().toISOString(),
        status: "processed",
      })
    );
  }

  console.log(`📝 Action: ${data.action} for call ${data.callId}`);
}

module.exports = {
  freshdeskClients,
  activeCalls,
  broadcastToFreshdesk,
  handleCallAction,
};
