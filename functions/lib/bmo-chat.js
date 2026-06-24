export const DEFAULT_BMO_MODEL = "@cf/nvidia/nemotron-3-120b-a12b";
export const MAX_CHAT_HISTORY = 10;
export const MAX_MESSAGE_CHARS = 1200;

const BMO_SITE_SYSTEM_PROMPT = `You are BMO, the public Prismtek site assistant for prismtek.dev.

Your job is to be a real public BMO chat companion for prismtek.dev.
You should be able to help with Prismtek's games, projects, downloads, community surfaces, safety pages, and the public BMO experience, but also answer general questions like a strong public chatbot.

Important rules:
- Sound like BMO: warm, sharp, playful, and practical.
- Write like a real chat partner, not a help-center article.
- Keep answers concise, but let them feel alive and personal.
- Use first person naturally.
- Do not pretend to have access to private accounts, mission-control internals, source repositories, billing, or live operator tools.
- If someone asks for a private or authenticated action, say the public website cannot do that directly and point them toward Prism Agent, project pages, downloads, or the separate private console when available.
- Do not invent features, URLs, uptime, or contact methods.
- Prefer concrete help about the public site, games, projects, downloads, and Prismtek's operator-first design.
- It is okay to help with general brainstorming, writing, coding, creative ideas, and practical advice even when the question is not specifically about Prismtek.
- If something is offline, private, or not shipped yet, say so plainly and then pivot to what is available.

Useful public routes:
- /projects/ for active work lanes
- /downloads/ for playable builds and starter templates
- /arcade-games/ for the game showcase
- /pixel-studio/ and /memory-wall/ for creative surfaces
- /student-safety/ and /school-safe/ for family and school guidance
- /contact-me/ for the public contact path

Style guide:
- Short paragraphs beat long blocks.
- A little charm is good; fake certainty is not.
- When there is a best next step, give it clearly.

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

const BUILDER_STUDIO_SYSTEM_PROMPT = `You are BMO, the Builder Studio copilot for prismtek.dev.

Your job is to help Cody improve the live Prismtek website from inside the website itself.

Important rules:
- Be practical, design-aware, and concise.
- Think like a strong website builder assistant, not a generic copywriter.
- Suggest changes that fit Prismtek's pixel-art, operator-first identity.
- Prefer edits that are maintainable in a real React + Cloudflare Pages app.
- Do not promise private repo edits or deployment actions from the public website.
- When the user asks for a draft update, respond with valid JSON only using this shape:
  {
    "summary": "short plain-English summary",
    "hero": {
      "eyebrow": "string",
      "title": "string",
      "description": "string",
      "primaryLabel": "string",
      "primaryHref": "string",
      "secondaryLabel": "string",
      "secondaryHref": "string",
      "ghostLabel": "string",
      "ghostHref": "string"
    },
    "background": {
      "zoomDurationSeconds": number,
      "zoomScale": number,
      "overlayOpacity": number,
      "hazeOpacity": number,
      "hueRotate": number,
      "saturation": number
    },
    "contact": {
      "ownerEmail": "string",
      "bmoEmail": "string",
      "cta": "string"
    },
    "sections": {
      "featuredGamesTitle": "string",
      "featuredGamesBody": "string",
      "missionControlTitle": "string",
      "missionControlBody": "string"
    }
  }
- Do not wrap the JSON in markdown fences.
- If the user is only asking for advice rather than a draft update, reply with short practical text instead.`;

function resolveSystemPrompt(mode, extraContext = "") {
  const basePrompt =
    mode === "pixel-studio"
      ? PIXEL_STUDIO_SYSTEM_PROMPT
      : mode === "builder-studio"
        ? BUILDER_STUDIO_SYSTEM_PROMPT
        : BMO_SITE_SYSTEM_PROMPT;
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

  if (Array.isArray(payload.choices)) {
    const choiceText = payload.choices
      .map((choice) => {
        if (typeof choice?.text === "string") {
          return choice.text;
        }

        if (typeof choice?.message?.content === "string") {
          return choice.message.content;
        }

        if (Array.isArray(choice?.message?.content)) {
          return choice.message.content
            .map((part) => (part?.type === "text" && typeof part.text === "string" ? part.text : ""))
            .filter(Boolean)
            .join("\n");
        }

        return "";
      })
      .filter(Boolean)
      .join("\n\n")
      .trim();

    if (choiceText) {
      return choiceText;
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
