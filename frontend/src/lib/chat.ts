import type { FieldValues } from "./documents/types";

export interface ChatMessage {
  role: "user" | "assistant";
  content: string;
}

/** The AI's turn: its reply, the chosen document (null until one is chosen) and its fields. */
export interface ChatTurn {
  reply: string;
  documentId: string | null;
  fields: FieldValues;
}

/** The first message of every chat, shown without calling the AI. */
export const GREETING: ChatMessage = {
  role: "assistant",
  content:
    "Hi! I'll help you draft a legal agreement, such as an NDA, a cloud service agreement or a data processing agreement. What do you need?",
};

/** Sends the conversation, the chosen document and its fields to the AI; resolves to its turn. */
export async function sendChat(
  messages: ChatMessage[],
  documentId: string | null,
  fields: FieldValues,
  today: string,
): Promise<ChatTurn> {
  const response = await fetch("/api/chat", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ messages, documentId, fields, today }),
  });
  if (!response.ok) throw new Error(`Chat request failed: ${response.status}`);
  return response.json();
}
