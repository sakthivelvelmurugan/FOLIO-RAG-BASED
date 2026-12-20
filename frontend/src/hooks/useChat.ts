import { useState } from "react";
import { stream, type Config, type Message } from "../api";
export function useChat() {
  const [messages, set] = useState<Message[]>([]);
  const [pending, busy] = useState(false);
  const [error, fail] = useState("");
  async function send(question: string, top_k: number, config: Config) {
    if (pending || !question.trim()) return;
    const next: Message[] = [...messages, { role: "user", content: question }];
    set([...next, { role: "assistant", content: "" }]);
    busy(true);
    fail("");
    try {
      await stream(
        config,
        {
          question,

          top_k,
          history: messages.slice(-4).map(({ role, content }) => ({
            role,
            content: content.slice(0, 500),
          })),
        },
        (m) => set([...next, m]),
      );
    } catch (e) {
      set(next);
      fail((e as Error).message);
    } finally {
      busy(false);
    }
  }
  return {
    messages,
    pending,
    error,
    send,
    clear: () => {
      set([]);
      fail("");
    },
  };
}
