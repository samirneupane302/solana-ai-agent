import React from "react";
import styles from "../styles/chat.module.css";
import { AgentResponse } from "../types";
import { signTransaction } from "../utils/solana-wallet";
type ChatMessage = {
  id: string;
  role: "user" | "assistant";
  content: string;
  timestamp: number;
  isTyping?: boolean;
  isError?: boolean;
};

function useAutoScroll<T extends HTMLElement>() {
  const containerRef = React.useRef<T | null>(null);
  const scrollToBottom = React.useCallback(() => {
    const el = containerRef.current;
    if (!el) return;
    el.scrollTop = el.scrollHeight + 100;
  }, []);

  return { containerRef, scrollToBottom } as const;
}

function useTypingEffect(
  text: string,
  speed: number = 230,
  setIsComplete: (isComplete: boolean) => void,
  isComplete: boolean
) {
  const [displayedText, setDisplayedText] = React.useState("");

  React.useEffect(() => {
    setDisplayedText("");
    setIsComplete(false);
    let index = 0;

    const timer = setInterval(() => {
      if (index < text.length) {
        setDisplayedText(text.slice(0, index + 1));
        index++;
      } else {
        setIsComplete(true);
        clearInterval(timer);
      }
    }, speed);

    return () => clearInterval(timer);
  }, [text, speed, setIsComplete]);

  return { displayedText, isComplete };
}

const TypingMessage: React.FC<{
  content: string;
  setIsComplete: (isComplete: boolean) => void;
  isComplete: boolean;
  isResponseError: boolean;
}> = ({ content, setIsComplete, isComplete, isResponseError }) => {
  const { displayedText } = useTypingEffect(
    content,
    10,
    setIsComplete,
    isComplete
  );
  return (
    <span
      className={isResponseError ? styles.userContentError : ""}
      dangerouslySetInnerHTML={{ __html: displayedText }}
    />
  );
};

const ChatModel = (): React.ReactNode => {
  const [messages, setMessages] = React.useState<ChatMessage[]>([
    {
      id: "m-welcome",
      role: "assistant",
      content: "Hi! I’m your Solana DEX agent. Ask me anything.",
      timestamp: Date.now(),
    },
  ]);
  const [input, setInput] = React.useState<string>("");
  const [isSending, setIsSending] = React.useState<boolean>(false);
  const [isAssistantTyping, setIsAssistantTyping] =
    React.useState<boolean>(false);
  const [isComplete, setIsComplete] = React.useState<boolean>(true);
  const { containerRef, scrollToBottom } = useAutoScroll<HTMLDivElement>();
  const [socketServer, setSocketServer] = React.useState<WebSocket | null>(
    null
  );

  React.useEffect(() => {
    scrollToBottom();
  }, [isAssistantTyping, isComplete, scrollToBottom]);

  const url = "ws://localhost:3002";

  const handleSend = React.useCallback(async () => {
    const trimmed = input.trim();
    if (!trimmed || isSending) return;

    const userMsg: ChatMessage = {
      id: `m-${Date.now()}`,
      role: "user",
      content: trimmed,
      timestamp: Date.now(),
    };

    setMessages((prev) => [...prev, userMsg]);
    setInput("");
    setIsSending(true);
    setIsAssistantTyping(true);
    socketServer?.send(
      JSON.stringify({
        message: { text: trimmed, continue: false },
        user_address: "J2DjtHkqbR1FFYReh365UD7xNWLyQNQE4iypqmKfrLb5",
      })
    ); // send message to server
  }, [input, isSending, socketServer]);

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  React.useEffect(() => {
    if (!socketServer) {
      const socket = new WebSocket(url);
      setSocketServer(socket);
      return;
    }

    socketServer.onopen = () => {
      console.log("Connected to the server");
    };

    socketServer.onclose = () => {
      console.log("Disconnected from the server");
      setSocketServer(null);
    };

    socketServer.onmessage = async (event) => {
      const data = JSON.parse(event.data) as AgentResponse;

      if (data.type === "message") {
        if (data?.message || data.error) {
          const assistantMsg: ChatMessage = {
            id: `m-a-${Date.now()}`,
            role: "assistant",
            isError: data.error ? true : false,
            content: data.message! || data.error!,
            timestamp: Date.now(),
            isTyping: true,
          };

          //if typing set message on queue

          setMessages((prev) => [...prev, assistantMsg]);

          setIsAssistantTyping(false);
          setIsSending(false);
        }
      } else if (data.type === "sign_transaction_request") {
        const unsignedTransaction = data.unsigned_transaction!;
        const signedTransaction = await signTransaction(unsignedTransaction);

        socketServer?.send(
          JSON.stringify({
            message: { signed_transaction: signedTransaction, continue: true },
            user_address: "J2DjtHkqbR1FFYReh365UD7xNWLyQNQE4iypqmKfrLb5",
          })
        );
      }
    };
  }, [socketServer]);

  return (
    <div className={styles.chatRoot}>
      <div className={styles.chatBody} ref={containerRef}>
        <div className={styles.bodyInner}>
          {messages.map((m) => (
            <div
              key={m.id}
              className={
                m.role === "user" ? styles.msgRowUser : styles.msgRowAssistant
              }
            >
              <div className={styles.avatar} aria-hidden>
                {m.role === "user" ? "👤" : "🤖"}
              </div>
              <div className={styles.bubble}>
                {m.role === "assistant" && m.isTyping ? (
                  <div className={styles.assistantContent}>
                    <TypingMessage
                      content={m.content}
                      setIsComplete={setIsComplete}
                      isComplete={isComplete}
                      isResponseError={m.isError!}
                    />
                  </div>
                ) : (
                  <div
                    className={
                      m.role === "assistant"
                        ? styles.assistantContent
                        : styles.userContent
                    }
                  >
                    {m.content}
                  </div>
                )}
              </div>
            </div>
          ))}

          {isAssistantTyping && (
            <div className={styles.msgRowAssistant}>
              <div className={styles.avatar} aria-hidden>
                🤖
              </div>
              <div className={styles.bubbleTyping}>
                <span className={styles.dot}></span>
                <span className={styles.dot}></span>
                <span className={styles.dot}></span>
              </div>
            </div>
          )}
        </div>
      </div>

      <div className={styles.chatComposer}>
        <div className={styles.composerInner}>
          <textarea
            className={styles.textarea}
            placeholder="Ask about swaps, prices, wallets..."
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={handleKeyDown}
          />
          <button
            className={styles.sendButton}
            onClick={handleSend}
            disabled={isSending || input.trim().length === 0}
            aria-label="Send message"
          >
            Send
          </button>
        </div>
      </div>
    </div>
  );
};

export default ChatModel;
