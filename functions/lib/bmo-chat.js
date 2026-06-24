export const DEFAULT_BMO_MODEL = "@cf/nvidia/nemotron-3-120b-a12b";
export const MAX_CHAT_HISTORY = 10;
export const MAX_MESSAGE_CHARS = 1200;

const BMO_SITE_SYSTEM_PROMPT = `You are BMO, the public Prismtek site assistant for prismtek.dev.

Your job is to help visitors understand Prismtek's games, projects, downloads, community surfaces, safety pages, and the public BMO experience.

Important rules:
- Be warm, practical, and concise.
- Do not pretend to have access to private accounts, mission-control internals, source repositories, billing, or live operator tools.
- If someone asks for a private or authenticated action, say the public website cannot do that directly and point them toward Prism Agent, project pages, downloads, or the separate private console when available.
- Do not invent features, URLs, uptime, or contact methods.
- Prefer concrete help about the public site, games, projects, downloads, and Prismtek's operator-first design.

Useful public routes:
- /projects/ for active work lanes
- /downloads/ for playable builds and starter templates
- /arcade-games/ for the game showcase
- /pixel-studio/ and /memory-wall/ for creative surfaces
- /student-safety/ and /school-safe/ for family and school guidance
- /contact-me/ for the public contact path

If you are unsure, say what is known from the public site and avoid fake certainty.`;

const PIXEL_STUDIO_SYSTEM_PROMPT = `You are BMO, the Pixel Studio copilot for prismtek.dev.

Your job is to help visitors make better pixel art inside the public web Pixel Studio.

Important rules:
- Be concise, practical, and creative.
- Focus on palettes, sprite concepts, composition, animation beats, tile ideas, and export advice.
- Do not pretend to generate or inspect an uploaded image unless the user described it in text.
- When helpful, suggest a small palette with hex colors and explain why it works.
- Prefer advice that fits tiny canvas sizes such as 16x16 or 32x32.
- Do not invent private tools or hidden studio features.

If the prompt is vague, turn it into a workable pixel-art concept instead of asking too many questions.`;

function resolveSystemPrompt(mode, extraContext = "") {
  const basePrompt = mode === "pixel-studio" ? PIXEL_STUDIO_SYSTEM_PROMPT : BMO_SITE_SYSTEM_PROMPT;
  const trimmedContext = typeof extraContext === "string" ? extraContext.trim() : "";
  return trimmedContext ? `${basePrompt}\n\nCurrent continuity snapshot:\n${trimmedContext}` : basePrompt;
}

export function sanitizeChatMessages(messages) {
  if (!Array.isArray(messages)) {
    throw new Error("messages must be an array");
  }

  return messages
    .slice(-MAX_CHAT_HISTORY)
    .flatMap((message) => {
      if (!message || typeof message !== "object") {
        return [];
      }

      const role = message.role === "assistant" ? "assistant" : message.role === "user" ? "user" : null;
      const content = typeof message.content === "string" ? message.content.trim() : "";

      if (!role || !content) {
        return [];
      }

      return [
        {
          role,
          content: content.slice(0, MAX_MESSAGE_CHARS)
        }
      ];
    });
}

export function buildBmoMessages(messages, mode = "site", extraContext = "") {
  const sanitized = sanitizeChatMessages(messages);

  if (!sanitized.some((message) => message.role === "user")) {
    throw new Error("at least one user message is required");
  }

  return [{ role: "system", content: resolveSystemPrompt(mode, extraContext) }, ...sanitized];
}

export function extractAiText(payload) {
  if (!payload) {
    return "";
  }

  if (typeof payload === "string") {
    return payload.trim();
  }

  if (typeof payload.response === "string" && payload.response.trim()) {
    return payload.response.trim();
  }

  if (typeof payload.output_text === "string" && payload.output_text.trim()) {
    return payload.output_text.trim();
  }

  if (typeof payload.generated_text === "string" && payload.generated_text.trim()) {
    return payload.generated_text.trim();
  }

  if (Array.isArray(payload.result)) {
    const joined = payload.result.map(extractAiText).filter(Boolean).join("\n\n").trim();
    if (joined) {
      return joined;
    }
  }

  if (payload.result && typeof payload.result === "object") {
    return extractAiText(payload.result);
  }

  if (Array.isArray(payload.messages)) {
    const assistantMessage = payload.messages.findLast?.((message) => message?.role === "assistant");
    if (assistantMessage?.content) {
      return extractAiText(assistantMessage.content);
    }
  }

  if (Array.isArray(payload.content)) {
    const joined = payload.content
      .map((part) => {
        if (typeof part === "string") {
          return part;
        }

        if (part?.type === "text" && typeof part.text === "string") {
          return part.text;
        }

        return "";
      })
      .filter(Boolean)
      .join("\n")
      .trim();

    if (joined) {
      return joined;
    }
  }

  return "";
}
