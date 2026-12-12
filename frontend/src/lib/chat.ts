import type { NdaFormValues } from "./nda/types";

export interface ChatMessage {
  role: "user" | "assistant";
  content: string;
}

export interface ChatTurn {
  reply: string;
  fields: NdaFormValues;
}

/** The first message of every chat, shown without calling the AI. */
export const GREETING: ChatMessage = {
  role: "assistant",
  content:
    "Hi! I'll help you draft a Mutual Non-Disclosure Agreement. To start, who are the two parties, and what will they share confidential information for?",
};

/** Sends the conversation and current fields to the AI; resolves to its reply and updated fields. */
export async function sendChat(
  messages: ChatMessage[],
  fields: NdaFormValues,
  today: string,
): Promise<ChatTurn> {
  const response = await fetch("/api/chat", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ messages, fields, today }),
  });
  if (!response.ok) throw new Error(`Chat request failed: ${response.status}`);
  return response.json();
}
