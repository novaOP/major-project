"use client";

import React from "react";

interface Message {
  role: "user" | "bot";
  text: string;
}

const ChatbotWidget: React.FC = () => {
  const [open, setOpen] = React.useState(false);
  const [messages, setMessages] = React.useState<Message[]>([
    { role: "bot", text: "Hi! I’m PropGenie 🏡 How can I help today?" },
  ]);
  const [input, setInput] = React.useState("");
  const [loading, setLoading] = React.useState(false);

  const send = async () => {
    if (!input.trim() || loading) return;
    const userText = input.trim();
    setMessages((m) => [...m, { role: "user", text: userText }]);
    setInput("");
    setLoading(true);
    try {
      const base = process.env.NEXT_PUBLIC_API_BASE_URL || "";
      const res = await fetch(`${base}/chatbot/chat`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: userText }),
      });
      const data = await res.json();
      const botText = data?.message || "Sorry, I ran into an issue.";
      setMessages((m) => [...m, { role: "bot", text: botText }]);
    } catch (e: any) {
      setMessages((m) => [
        ...m,
        { role: "bot", text: "I couldn't reach the assistant. Please try again." },
      ]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed bottom-4 right-4 z-50">
      {open && (
        <div className="w-80 h-96 bg-white rounded-xl shadow-xl border flex flex-col overflow-hidden">
          <div className="px-3 py-2 bg-primary-700 text-white flex items-center justify-between">
            <div className="font-semibold">PropGenie</div>
            <button onClick={() => setOpen(false)} className="text-white">✕</button>
          </div>
          <div className="flex-1 overflow-auto p-3 space-y-3">
            {messages.map((m, i) => (
              <div key={i} className={`text-sm ${m.role === "user" ? "text-right" : "text-left"}`}>
                <span className={`inline-block px-3 py-2 rounded-lg ${m.role === "user" ? "bg-primary-100 text-primary-900" : "bg-gray-100 text-gray-900"}`} dangerouslySetInnerHTML={{ __html: m.text }} />
              </div>
            ))}
            {loading && <div className="text-xs text-gray-500">Thinking…</div>}
          </div>
          <div className="p-2 border-t flex items-center gap-2">
            <input
              className="flex-1 border rounded px-2 py-2 text-sm"
              placeholder="Ask about rentals…"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") send();
              }}
            />
            <button
              onClick={send}
              className="bg-primary-700 text-white text-sm px-3 py-2 rounded"
              disabled={loading}
            >
              Send
            </button>
          </div>
        </div>
      )}

      {!open && (
        <button
          onClick={() => setOpen(true)}
          className="w-14 h-14 rounded-full bg-primary-700 text-white shadow-xl flex items-center justify-center"
          aria-label="Open chat"
        >
          💬
        </button>
      )}
    </div>
  );
};

export default ChatbotWidget; 