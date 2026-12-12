"use client";

import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from "react";
import { GREETING, sendChat, type ChatMessage } from "@/lib/chat";
import type { NdaFormValues } from "@/lib/nda/types";

interface Props {
  values: NdaFormValues;
  today: string;
  onFieldsChange: (values: NdaFormValues) => void;
}

/** A free-form chat with the AI, which asks about the NDA and fills in its fields. */
export function NdaChat({ values, today, onFieldsChange }: Props) {
  const [messages, setMessages] = useState<ChatMessage[]>([GREETING]);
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
      const turn = await sendChat(history, values, today);
      setMessages([...history, { role: "assistant", content: turn.reply }]);
      onFieldsChange(turn.fields);
    } catch (e) {
      console.error(e);
      setMessages(messages);
      // Restore the failed message, unless the user has typed a new one meanwhile.
      setDraft((current) => (current === "" ? text : current));
      setError("The assistant could not answer. Please try again.");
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
