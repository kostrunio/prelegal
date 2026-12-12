"use client";

import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from "react";
import Link from "next/link";
import { GREETING, sendChat, type ChatMessage, type ChatTurn } from "@/lib/chat";
import { ApiError } from "@/lib/api";
import type { FieldValues } from "@/lib/documents/types";

interface Props {
  /** A saved conversation to continue; a new chat starts with the greeting. */
  initialMessages?: ChatMessage[];
  documentId: string | null;
  values: FieldValues;
  today: string;
  /** Called after each answer with the AI's turn and the whole conversation so far. */
  onTurn: (turn: ChatTurn, messages: ChatMessage[]) => void;
}

const FAILED = "The assistant could not answer. Please try again.";
/** The session ends when the server restarts, as its database is reset. */
const SIGNED_OUT = "Your session has ended.";

/** A free-form chat with the AI, which picks the document and fills in its fields. */
export function DocumentChat({ initialMessages = [GREETING], documentId, values, today, onTurn }: Props) {
  const [messages, setMessages] = useState<ChatMessage[]>(initialMessages);
  const [draft, setDraft] = useState("");
  const [waiting, setWaiting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ block: "end" });
  }, [messages, waiting]);

  async function send(event?: FormEvent) {
    event?.preventDefault();
    const text = draft.trim();
    if (!text || waiting) return;

    const history: ChatMessage[] = [...messages, { role: "user", content: text }];
    setMessages(history);
    setDraft("");
    setWaiting(true);
    setError(null);
    try {
      const turn = await sendChat(history, documentId, values, today);
      const answered: ChatMessage[] = [...history, { role: "assistant", content: turn.reply }];
      setMessages(answered);
      onTurn(turn, answered);
    } catch (e) {
      console.error(e);
      setMessages(messages);
      // Restore the failed message, unless the user has typed a new one meanwhile.
      setDraft((current) => (current === "" ? text : current));
      setError(e instanceof ApiError && e.status === 401 ? SIGNED_OUT : FAILED);
    } finally {
      setWaiting(false);
    }
  }

  function handleKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) send(event);
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="flex-1 overflow-y-auto pb-4">
        <ol aria-label="Chat messages" className="space-y-3">
          {messages.map((message, i) => (
            <li
              key={i}
              className={
                message.role === "user"
                  ? "ml-8 rounded-lg bg-primary px-3 py-2 text-sm whitespace-pre-wrap text-white"
                  : "mr-8 rounded-lg bg-stone-100 px-3 py-2 text-sm whitespace-pre-wrap text-stone-800"
              }
            >
              {message.content}
            </li>
          ))}
          {waiting && (
            <li className="mr-8 rounded-lg bg-stone-100 px-3 py-2 text-sm text-muted" aria-live="polite">
              Thinking…
            </li>
          )}
        </ol>
        <div ref={endRef} />
      </div>

      {error && (
        <p role="alert" className="mb-2 text-sm text-red-700">
          {error}
          {error === SIGNED_OUT && (
            <>
              {" "}
              <Link href="/" className="font-semibold underline">
                Sign in again
              </Link>
            </>
          )}
        </p>
      )}
      <form onSubmit={send} className="flex gap-2 border-t border-stone-200 pt-4">
        <textarea
          aria-label="Your message"
          rows={2}
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder="Type your answer…"
          className="flex-1 resize-none rounded-md border border-stone-300 bg-white px-3 py-2 text-sm shadow-xs focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/30"
        />
        <button
          type="submit"
          disabled={waiting || !draft.trim()}
          className="self-end rounded-md bg-secondary px-4 py-2 text-sm font-semibold text-white shadow-sm hover:opacity-90 focus:outline-none focus-visible:ring-2 focus-visible:ring-secondary/40 disabled:opacity-60"
        >
          Send
        </button>
      </form>
    </div>
  );
}
