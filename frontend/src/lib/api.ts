import type { ChatMessage } from "./chat";
import type { FieldValues } from "./documents/types";

/** A failed /api request, with the server's message when it sent one. */
export class ApiError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
  }
}

/** Sends a JSON request to the backend; resolves to the JSON reply, or throws an ApiError. */
export async function api<T>(path: string, method = "GET", body?: unknown): Promise<T> {
  const response = await fetch(path, {
    method,
    headers: body === undefined ? undefined : { "Content-Type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  if (!response.ok) throw new ApiError(response.status, await errorMessage(response));
  return response.status === 204 ? (undefined as T) : response.json();
}

/** The `detail` of a FastAPI error: a string, or a list of validation errors. */
async function errorMessage(response: Response): Promise<string> {
  const { detail } = await response.json().catch(() => ({ detail: undefined }));
  if (typeof detail === "string") return detail;
  if (Array.isArray(detail) && detail[0]?.msg) return detail[0].msg;
  return `Request failed: ${response.status}`;
}

export interface User {
  id: number;
  email: string;
}

export type AuthMode = "signin" | "signup";

export function authenticate(mode: AuthMode, email: string, password: string): Promise<User> {
  return api<User>(`/api/auth/${mode}`, "POST", { email, password });
}

export const currentUser = () => api<User>("/api/auth/me");
export const signOut = () => api<void>("/api/auth/signout", "POST");

/** A document as saved in the user's history. */
export interface DocumentSummary {
  id: number;
  documentId: string;
  fields: FieldValues;
  updatedAt: string;
}

export interface SavedDocument extends DocumentSummary {
  messages: ChatMessage[];
}

export type DocumentDraft = Pick<SavedDocument, "documentId" | "fields" | "messages">;

export const listDocuments = () => api<DocumentSummary[]>("/api/documents");
export const getDocument = (id: string) => api<SavedDocument>(`/api/documents/${id}`);

/** Saves the draft as a new document, or over the saved one with this id. */
export function saveDocument(draft: DocumentDraft, id: number | null): Promise<SavedDocument> {
  return id === null
    ? api<SavedDocument>("/api/documents", "POST", draft)
    : api<SavedDocument>(`/api/documents/${id}`, "PUT", draft);
}
