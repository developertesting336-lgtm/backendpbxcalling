const DOMAIN = "iremboassist.freshdesk.com";

function getAuthHeader() {
  return process.env.credentialheader;
}

async function createFreshdeskTicket(body) {
  const url = `https://${DOMAIN}/api/v2/tickets`;
  const auth = getAuthHeader();

  const payload = {
    email: body.email || "caller@example.com",
    subject: `Testing Jitendra Incoming Call - ${body.caller?.number || "Unknown"}`,
    description: `Call from ${body.caller?.number || "Unknown"}`,
    status: 2,
    priority: 1,
    group_id: 47000660006,
    responder_id: 47094053714,
    custom_fields: {
      cf_institution: "IremboPay",
      cf_tags: "Voice of Customer",
      cf_issue_description626460: "Drop call before providing information",
      cf_customer_type: "Citizen",
      cf_language: "English",
      cf_tagged_by: "Aline Umutoniwase",
      cf_service341113: "RPPA_RRA_TD | Tender Document Fee",
      cf_tag311712: "Query",
    },
  };

  try {
    const response = await fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Basic ${auth}`,
      },
      body: JSON.stringify(payload),
    });

    const result = await response.json();

    if (!response.ok) {
      console.error("Freshdesk Ticket Creation Error:", response.status, result);
      return null;
    }

    console.log("Ticket Created Successfully in Freshdesk");
    return result;
  } catch (error) {
    console.error("Freshdesk Ticket Request Failed:", error);
    return null;
  }
}

async function fetchTicketsByPhone(phone) {
  const auth = getAuthHeader();
  if (!phone || !auth) return [];

  try {
    const contactRes = await fetch(
      `https://${DOMAIN}/api/v2/search/contacts?query="phone:${encodeURIComponent(phone)}"`,
      { headers: { Authorization: `Basic ${auth}` } }
    );

    const contactData = await contactRes.json();
    if (!contactData.results || !contactData.results.length) {
      return [];
    }

    const contactId = contactData.results[0].id;

    const ticketRes = await fetch(
      `https://${DOMAIN}/api/v2/tickets?requester_id=${contactId}`,
      { headers: { Authorization: `Basic ${auth}` } }
    );

    const ticketData = await ticketRes.json();
    return Array.isArray(ticketData) ? ticketData : [];
  } catch (error) {
    console.warn("⚠️ Fetch ticket error:", error.message);
    return [];
  }
}

module.exports = {
  DOMAIN,
  createFreshdeskTicket,
  fetchTicketsByPhone,
};
