import { httpsCallable } from "firebase/functions";
import { functions } from "./firebase";

export type HrChatMessage = {
  role: "user" | "model";
  text: string;
};

export async function askHrAssistant(messages: HrChatMessage[]): Promise<string> {
  if (!functions) {
    throw new Error("Firebase is not configured. Connect the app before using the HR assistant.");
  }

  const ask = httpsCallable<{ messages: HrChatMessage[] }, { answer: string }>(
    functions,
    "askHrAssistant",
  );
  let result: Awaited<ReturnType<typeof ask>>;
  try {
    result = await ask({ messages });
  } catch (error) {
    const code =
      typeof error === "object" && error !== null && "code" in error ? String(error.code) : "";
    if (code === "functions/not-found" || code === "functions/unavailable") {
      throw new Error(
        "The Gemini backend is not deployed yet or is unavailable. Follow functions/README.md to configure and deploy it.",
      );
    }
    if (code === "functions/unauthenticated") {
      throw new Error("Sign in again before sending an HR question.");
    }
    throw error;
  }
  const answer = result.data.answer?.trim();
  if (!answer) throw new Error("The HR assistant returned an empty answer. Please try again.");
  return answer;
}
