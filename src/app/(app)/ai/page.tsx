"use client";

import { useState } from "react";
import { Sparkles } from "lucide-react";
import { useAuth } from "@/providers/auth-provider";
import { apiPost } from "@/lib/api";
import { useUserStore } from "@/stores/userStore";
import { viewerLanguageTag } from "@/lib/translate-post";

type Turn = { role: "user" | "assistant"; text: string };

export default function AiPage() {
  const { getToken } = useAuth();
  const county = useUserStore((s) => s.userDetails?.county);
  const [turns, setTurns] = useState<Turn[]>([]);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);

  const send = async () => {
    const question = text.trim();
    if (!question || busy) return;
    const history = turns.map((turn) => ({ role: turn.role, content: turn.text }));
    setTurns((prev) => [...prev, { role: "user", text: question }]);
    setText("");
    setBusy(true);
    try {
      const token = await getToken();
      const data = await apiPost<{ answer?: string }>(
        "/api/ai/civic/ask",
        {
          question,
          county,
          language: viewerLanguageTag(),
          history,
        },
        token,
      );
      setTurns((prev) => [
        ...prev,
        { role: "assistant", text: data.answer?.trim() || "No answer came back." },
      ]);
    } catch (err) {
      console.error(err);
      setTurns((prev) => [
        ...prev,
        { role: "assistant", text: "The assistant could not answer just now." },
      ]);
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <header className="sticky top-0 z-20 border-b border-border bg-background/80 px-4 py-3 backdrop-blur-md">
        <div className="flex items-center gap-2">
          <Sparkles className="h-5 w-5 text-primary" />
          <div>
            <h1 className="text-xl font-bold">Chat AI</h1>
            <p className="text-sm text-muted-foreground">Ask about civic news and local context</p>
          </div>
        </div>
      </header>
      <div className="flex min-h-[70vh] flex-col">
        <div className="flex-1 space-y-3 p-4">
          {turns.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              Ask a question about your county, a news topic, or a public conversation.
            </p>
          ) : (
            turns.map((turn, index) => (
              <div
                key={`${turn.role}-${index}`}
                className={
                  turn.role === "user"
                    ? "ml-8 rounded-2xl bg-primary px-3 py-2 text-sm text-primary-foreground"
                    : "mr-8 rounded-2xl bg-muted px-3 py-2 text-sm"
                }
              >
                {turn.text}
              </div>
            ))
          )}
          {busy ? <p className="text-xs text-muted-foreground">Thinking…</p> : null}
        </div>
        <form
          className="sticky bottom-0 flex gap-2 border-t border-border bg-background p-3"
          onSubmit={(event) => {
            event.preventDefault();
            void send();
          }}
        >
          <input
            value={text}
            onChange={(event) => setText(event.target.value)}
            placeholder="Ask something"
            className="flex-1 rounded-full border border-border bg-background px-4 py-2 text-sm outline-none"
          />
          <button
            type="submit"
            disabled={busy || !text.trim()}
            className="rounded-full bg-primary px-4 py-2 text-sm font-bold text-primary-foreground disabled:opacity-50"
          >
            Send
          </button>
        </form>
      </div>
    </>
  );
}
