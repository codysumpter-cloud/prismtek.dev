const DEFAULT_BMO_EMAIL = "bmo-tron@agentmail.to";
const DEFAULT_OWNER_EMAIL = "prismtek@agentmail.to";
const DEFAULT_AGENTMAIL_API_BASE = "https://api.agentmail.to";

function sanitizeEmail(value, fallback = "") {
  if (typeof value !== "string") {
    return fallback;
  }

  const normalized = value.trim().toLowerCase();
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalized) ? normalized : fallback;
}

function sanitizeToken(value) {
  return typeof value === "string" && value.trim() ? value.trim() : "";
}

function sanitizeBaseUrl(value) {
  if (typeof value !== "string" || !value.trim()) {
    return DEFAULT_AGENTMAIL_API_BASE;
  }

  try {
    return new URL(value).toString().replace(/\/$/, "");
  } catch {
    return DEFAULT_AGENTMAIL_API_BASE;
  }
}

function buildAgentMailUrl(config, path) {
  return new URL(path, `${config.apiBaseUrl}/`).toString();
}

function buildAgentMailError(response, payload) {
  const fallback = `AgentMail request failed (${response.status}).`;
  const error = new Error(fallback);
  error.status = response.status;
  if (!payload || typeof payload !== "object") {
    return error;
  }

  const maybeMessage =
    payload.message ||
    payload.error ||
    payload.detail ||
    payload.title ||
    (Array.isArray(payload.errors) ? payload.errors[0]?.message : "");

  error.message = typeof maybeMessage === "string" && maybeMessage.trim() ? maybeMessage : fallback;
  return error;
}

async function agentMailRequest(config, path, init = {}) {
  if (!config.apiKey) {
    throw new Error("AgentMail API key is not configured.");
  }

  const headers = new Headers(init.headers || {});
  headers.set("accept", "application/json");
  headers.set("authorization", `Bearer ${config.apiKey}`);

  const response = await fetch(buildAgentMailUrl(config, path), {
    ...init,
    headers
  });

  const rawBody = await response.text();
  let payload = null;
  if (rawBody) {
    try {
      payload = JSON.parse(rawBody);
    } catch {
      payload = null;
    }
  }

  if (!response.ok) {
    throw buildAgentMailError(response, payload);
  }

  return payload;
}

async function listInboxes(config) {
  const payload = await agentMailRequest(config, "/v0/inboxes?limit=100");
  return Array.isArray(payload?.inboxes) ? payload.inboxes : [];
}

async function getInbox(config, inboxId) {
  return agentMailRequest(config, `/v0/inboxes/${encodeURIComponent(inboxId)}`);
}

export function readAgentMailConfig(env) {
  return {
    apiKey: sanitizeToken(env?.AGENTMAIL_API_KEY),
    apiBaseUrl: sanitizeBaseUrl(env?.AGENTMAIL_API_BASE_URL),
    bmoEmail: sanitizeEmail(env?.AGENTMAIL_BMO_EMAIL, DEFAULT_BMO_EMAIL),
    ownerEmail: sanitizeEmail(env?.AGENTMAIL_OWNER_EMAIL, DEFAULT_OWNER_EMAIL),
    bmoInboxId: sanitizeToken(env?.AGENTMAIL_BMO_INBOX_ID),
    ownerInboxId: sanitizeToken(env?.AGENTMAIL_OWNER_INBOX_ID)
  };
}

async function resolveInbox(config, which) {
  const targetEmail = which === "bmo" ? config.bmoEmail : config.ownerEmail;
  const targetInboxId = which === "bmo" ? config.bmoInboxId : config.ownerInboxId;

  if (!config.apiKey || !targetEmail) {
    return null;
  }

  if (targetInboxId) {
    try {
      const inbox = await getInbox(config, targetInboxId);
      if (inbox?.email === targetEmail) {
        return inbox;
      }
    } catch (error) {
      if (error?.status && error.status !== 404) {
        throw error;
      }
    }
  }

  const inboxes = await listInboxes(config);
  return inboxes.find((entry) => entry.email === targetEmail) ?? null;
}

function redactInbox(inbox, expectedEmail) {
  if (!inbox) {
    return {
      found: false,
      email: expectedEmail,
      inboxId: null
    };
  }

  return {
    found: true,
    email: inbox.email || expectedEmail,
    inboxId: inbox.inboxId || null,
    displayName: inbox.displayName || null
  };
}

export async function readAgentMailStatus(env) {
  const config = readAgentMailConfig(env);

  if (!config.apiKey) {
    return {
      healthy: false,
      configured: false,
      provider: "agentmail",
      mode: "not-configured",
      addresses: {
        bmo: config.bmoEmail,
        owner: config.ownerEmail
      },
      inboxes: {
        bmo: redactInbox(null, config.bmoEmail),
        owner: redactInbox(null, config.ownerEmail)
      },
      relayReady: false
    };
  }

  try {
    const [bmoInbox, ownerInbox] = await Promise.all([resolveInbox(config, "bmo"), resolveInbox(config, "owner")]);

    return {
      healthy: Boolean(bmoInbox && ownerInbox),
      configured: true,
      provider: "agentmail",
      mode: bmoInbox && ownerInbox ? "relay-ready" : "partial",
      addresses: {
        bmo: config.bmoEmail,
        owner: config.ownerEmail
      },
      inboxes: {
        bmo: redactInbox(bmoInbox, config.bmoEmail),
        owner: redactInbox(ownerInbox, config.ownerEmail)
      },
      relayReady: Boolean(bmoInbox && ownerInbox)
    };
  } catch (error) {
    return {
      healthy: false,
      configured: true,
      provider: "agentmail",
      mode: "error",
      addresses: {
        bmo: config.bmoEmail,
        owner: config.ownerEmail
      },
      inboxes: {
        bmo: redactInbox(null, config.bmoEmail),
        owner: redactInbox(null, config.ownerEmail)
      },
      relayReady: false,
      error: error instanceof Error ? error.message : "AgentMail request failed."
    };
  }
}

export async function relayContactMessage(env, contact) {
  const config = readAgentMailConfig(env);

  if (!config.apiKey) {
    return {
      delivered: false,
      status: "agentmail-not-configured",
      provider: "agentmail"
    };
  }

  const [bmoInbox, ownerInbox] = await Promise.all([resolveInbox(config, "bmo"), resolveInbox(config, "owner")]);

  if (!bmoInbox || !ownerInbox) {
    return {
      delivered: false,
      status: "inbox-missing",
      provider: "agentmail",
      bmoInboxReady: Boolean(bmoInbox),
      ownerInboxReady: Boolean(ownerInbox)
    };
  }

  const subject = `[Prismtek.dev] ${contact.subject}`;
  const text = [
    `New website contact for Prismtek.`,
    ``,
    `From: ${contact.senderName} <${contact.senderEmail}>`,
    `Submitted: ${contact.createdAt}`,
    `Source: ${contact.source}`,
    ``,
    contact.message
  ].join("\n");

  const result = await agentMailRequest(config, `/v0/inboxes/${encodeURIComponent(bmoInbox.inboxId)}/messages/send`, {
    method: "POST",
    headers: {
      "content-type": "application/json"
    },
    body: JSON.stringify({
      to: [ownerInbox.email],
      subject,
      text,
      replyTo: [contact.senderEmail]
    })
  });

  return {
    delivered: true,
    status: "sent",
    provider: "agentmail",
    messageId: result?.messageId ?? null,
    threadId: result?.threadId ?? null,
    from: bmoInbox.email,
    to: ownerInbox.email
  };
}
