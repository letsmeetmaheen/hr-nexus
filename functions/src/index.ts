import { defineSecret } from "firebase-functions/params";
import { HttpsError, onCall } from "firebase-functions/v2/https";

const geminiApiKey = defineSecret("GEMINI_API_KEY");

type ChatMessage = {
  role: "user" | "model";
  text: string;
};

type GeminiResponse = {
  candidates?: Array<{
    content?: {
      parts?: Array<{ text?: string }>;
    };
  }>;
};

const systemInstruction = [
  "You are HR NEXUS, a helpful human-resources information assistant.",
  "Answer HR questions clearly, practically, and in the language used by the user.",
  "For non-HR questions, politely explain that you focus on HR topics.",
  "Use short sections or bullets when useful, and ask a clarifying question when important context is missing.",
  "Distinguish general best practices from company-specific policy; do not invent company policies.",
  "Employment law depends on country and region. Ask for the jurisdiction when it matters and avoid presenting legal advice as definitive.",
  "Do not make hiring, firing, compensation, medical, or other high-impact decisions about a person.",
  "For sensitive cases involving harassment, discrimination, safety, or mental health, respond empathetically and recommend the appropriate HR or professional contact.",
  "Do not claim access to HR NEXUS employee records or private company documents.",
].join(" ");

export const askHrAssistant = onCall(
  {
    region: "asia-south1",
    timeoutSeconds: 60,
    maxInstances: 3,
    secrets: [geminiApiKey],
  },
  async (request) => {
    if (!request.auth) {
      throw new HttpsError("unauthenticated", "Sign in to use the HR assistant.");
    }

    const rawMessages = request.data?.messages;
    if (!Array.isArray(rawMessages) || rawMessages.length === 0 || rawMessages.length > 12) {
      throw new HttpsError("invalid-argument", "Send between 1 and 12 chat messages.");
    }

    const messages: ChatMessage[] = rawMessages.map((message: unknown, index: number) => {
      if (
        typeof message !== "object" ||
        message === null ||
        !("role" in message) ||
        !("text" in message)
      ) {
        throw new HttpsError("invalid-argument", `Message ${index + 1} is invalid.`);
      }
      const { role, text } = message as { role: unknown; text: unknown };
      if ((role !== "user" && role !== "model") || typeof text !== "string" || !text.trim()) {
        throw new HttpsError("invalid-argument", `Message ${index + 1} is invalid.`);
      }
      if (text.length > 3000) {
        throw new HttpsError("invalid-argument", `Message ${index + 1} is too long.`);
      }
      return { role, text: text.trim() };
    });

    if (messages[messages.length - 1].role !== "user") {
      throw new HttpsError("invalid-argument", "The last chat message must be a user question.");
    }

    let response: Response;
    try {
      response = await fetch(
        "https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent",
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "x-goog-api-key": geminiApiKey.value(),
          },
          signal: AbortSignal.timeout(45000),
          body: JSON.stringify({
            systemInstruction: { parts: [{ text: systemInstruction }] },
            contents: messages.map(({ role, text }) => ({
              role,
              parts: [{ text }],
            })),
            generationConfig: { temperature: 0.3, maxOutputTokens: 900 },
          }),
        },
      );
    } catch {
      throw new HttpsError("unavailable", "The HR assistant service is temporarily unavailable.");
    }

    if (!response.ok) {
      if (response.status === 429) {
        throw new HttpsError(
          "resource-exhausted",
          "The AI service is busy. Please try again soon.",
        );
      }
      if (response.status === 401 || response.status === 403) {
        throw new HttpsError(
          "failed-precondition",
          "Gemini is not configured correctly. Ask an administrator to check the server secret.",
        );
      }
      throw new HttpsError("unavailable", `Gemini returned HTTP ${response.status}.`);
    }

    const result = (await response.json()) as GeminiResponse;
    const answer = result.candidates?.[0]?.content?.parts
      ?.map((part) => part.text ?? "")
      .join("")
      .trim();
    if (!answer) {
      throw new HttpsError("internal", "Gemini did not return an answer. Please try again.");
    }
    return { answer };
  },
);
