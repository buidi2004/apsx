"use client";

/* eslint-disable @next/next/no-img-element */
import Link from "next/link";
import * as React from "react";
import { useEffect, useRef, useState } from "react";
import { RogApi } from "@/lib/api-client";
import OptimizedImage from "@/components/common/OptimizedImage";
import "./RogChatWidget.css";

interface MatchedProduct {
  slug: string;
  name: string;
  categorySlug: string;
  price: number | null;
  oldPrice: number | null;
  discountLabel: string | null;
  stockStatus: string;
  stockQuantity: number;
  thumbnailUrl: string;
  basePath: string;
  highlights: string[];
}

interface ChatTurn {
  id: string;
  role: "user" | "model";
  text: string;
  matchedProducts?: MatchedProduct[];
  suggestedReplies?: string[];
  isError?: boolean;
}

interface RagChatDonePayload {
  reply: string;
  matchedProducts?: MatchedProduct[];
  suggestedReplies?: string[];
}

const STARTER_PROMPTS = [
  "Giới thiệu về SENDINO Đồng Tháp",
  "Tư vấn giúp mình chọn laptop phù hợp",
  "Điện thoại tầm 15–20tr chụp đẹp, pin trâu",
  "So sánh Strix SCAR 18 và Zephyrus G16",
];

function formatVnd(price: number | null): string {
  if (price == null || price <= 0) return "Liên hệ";
  return `${Math.round(price).toLocaleString("vi-VN")} ₫`;
}

function renderInline(text: string): React.ReactNode[] {
  const parts: React.ReactNode[] = [];
  const tokenRe = /(\[[^\]]+\]\([^)]+\)|\*\*[^*]+\*\*|`[^`]+`)/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let idx = 0;

  while ((match = tokenRe.exec(text)) !== null) {
    if (match.index > lastIndex) {
      parts.push(text.slice(lastIndex, match.index));
    }
    const raw = match[0];
    if (raw.startsWith("[")) {
      const m = /^\[([^\]]+)\]\(([^)]+)\)$/.exec(raw);
      if (m) {
        const label = m[1];
        const href = m[2];
        if (href.startsWith("/")) {
          parts.push(
            <Link key={`lnk-${idx++}`} href={href} className="rog-chat-md-link">
              {label}
            </Link>
          );
        } else {
          parts.push(
            <a
              key={`ext-${idx++}`}
              href={href}
              target="_blank"
              rel="noreferrer"
              className="rog-chat-md-link"
            >
              {label}
            </a>
          );
        }
      } else {
        parts.push(raw);
      }
    } else if (raw.startsWith("**")) {
      parts.push(<strong key={`b-${idx++}`}>{raw.slice(2, -2)}</strong>);
    } else if (raw.startsWith("`")) {
      parts.push(
        <code key={`c-${idx++}`} className="rog-chat-md-code">
          {raw.slice(1, -1)}
        </code>
      );
    }
    lastIndex = match.index + raw.length;
  }

  if (lastIndex < text.length) {
    parts.push(text.slice(lastIndex));
  }
  return parts;
}

function ChatMarkdown({ text }: { text: string }) {
  const lines = text.split(/\r?\n/);
  const blocks: React.ReactNode[] = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i].trimEnd();

    if (
      line.trim().startsWith("|") &&
      i + 1 < lines.length &&
      /^\s*\|[\s:-]+\|/.test(lines[i + 1])
    ) {
      const parseRow = (r: string) =>
        r
          .trim()
          .replace(/^\|/, "")
          .replace(/\|$/, "")
          .split("|")
          .map((c) => c.trim());

      const headers = parseRow(line);
      i += 2;
      const rows: string[][] = [];
      while (i < lines.length && lines[i].trim().startsWith("|")) {
        rows.push(parseRow(lines[i]));
        i++;
      }

      blocks.push(
        <div key={`tbl-${i}`} className="rog-chat-table-wrap">
          <table className="rog-chat-table">
            <thead>
              <tr>
                {headers.map((h, hi) => (
                  <th key={hi}>{renderInline(h)}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((r, ri) => (
                <tr key={ri}>
                  {headers.map((_, ci) => (
                    <td key={ci}>{renderInline(r[ci] ?? "")}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      );
      continue;
    }

    if (/^\s*[-*•]\s+/.test(line)) {
      const items: string[] = [];
      while (i < lines.length && /^\s*[-*•]\s+/.test(lines[i])) {
        items.push(lines[i].replace(/^\s*[-*•]\s+/, ""));
        i++;
      }
      blocks.push(
        <ul key={`ul-${i}`} className="rog-chat-md-list">
          {items.map((it, li) => (
            <li key={li}>{renderInline(it)}</li>
          ))}
        </ul>
      );
      continue;
    }

    if (/^#{1,4}\s+/.test(line)) {
      blocks.push(
        <div key={`h-${i}`} className="rog-chat-md-heading">
          {renderInline(line.replace(/^#{1,4}\s+/, ""))}
        </div>
      );
      i++;
      continue;
    }

    if (!line.trim()) {
      i++;
      continue;
    }

    blocks.push(
      <p key={`p-${i}`} className="rog-chat-md-p">
        {renderInline(line)}
      </p>
    );
    i++;
  }

  return <div className="rog-chat-md">{blocks}</div>;
}

export default function RogChatWidgetClient({
  variant = "search",
}: {
  variant?: "search" | "greeting";
}) {
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const [pillVisible, setPillVisible] = useState(true);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const [greetingText, setGreetingText] = useState(
    "Xin chào! Nhắn AI SENDINO tư vấn chọn máy & so sánh cấu hình nhé!"
  );
  const [messages, setMessages] = useState<ChatTurn[]>([
    {
      id: "welcome",
      role: "model",
      text: "Chào bạn! Mình là **AI SENDINO** của **SENDINO Đồng Tháp**. Bạn đang tìm máy dùng cho việc gì *(Gaming, Đồ họa/AI, Học tập/Văn phòng, Quay chụp)* và tầm giá khoảng bao nhiêu để mình lọc chuẩn nhất giúp bạn nhé?",
    },
  ]);

  const scrollRef = useRef<HTMLDivElement | null>(null);
  const latestTurnRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    RogApi.getSiteConfig()
      .then((cfg) => {
        const configRecord = cfg as Record<string, unknown> | undefined;
        if (
          configRecord &&
          typeof configRecord.chatGreeting === "string" &&
          configRecord.chatGreeting.trim()
        ) {
          const cleaned = configRecord.chatGreeting
            .replace(/\b(ASUS\s+ROG|Republic\s+of\s+Gamers|ROG|ASUS|Azure)\b/gi, "SENDINO")
            .replace(/\s{2,}/g, " ")
            .trim();
          if (cleaned) setGreetingText(cleaned);
        }
      })
      .catch(() => {});
  }, []);

  const lastMessageId = messages[messages.length - 1]?.id;
  useEffect(() => {
    const container = scrollRef.current;
    if (!drawerOpen || !container) return;

    const lastMsg = messages[messages.length - 1];
    if (!lastMsg || lastMsg.role === "user") {
      container.scrollTo({ top: container.scrollHeight, behavior: "smooth" });
      return;
    }

    if (messages.length > 1 && latestTurnRef.current) {
      const targetTop = Math.max(
        0,
        latestTurnRef.current.offsetTop - container.offsetTop - 12
      );
      container.scrollTo({ top: targetTop, behavior: "smooth" });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lastMessageId, drawerOpen]);

  const openChatDrawer = () => {
    setDrawerOpen(true);
    setPillVisible(false);
    fetch("/api/be/health").catch(() => {});
    setTimeout(() => inputRef.current?.focus(), 80);
  };

  const tryStreamChat = async (
    query: string,
    historyPayload: { role: "user" | "model"; text: string }[],
    modelTurnId: string
  ): Promise<boolean> => {
    const apiBase = process.env.NEXT_PUBLIC_API_URL || "/api/be";
    const resp = await fetch(`${apiBase}/public/chat/stream`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "text/event-stream",
      },
      body: JSON.stringify({ message: query, history: historyPayload }),
    });

    const contentType = resp.headers.get("content-type") || "";
    if (!resp.ok || !resp.body || !contentType.includes("text/event-stream")) {
      return false;
    }

    const reader = resp.body.getReader();
    const decoder = new TextDecoder();
    let buffer = "";
    let addedTurn = false;
    let accumulatedText = "";

    const ensureTurn = (text: string, doneData?: RagChatDonePayload) => {
      if (!addedTurn) {
        addedTurn = true;
        setMessages((prev) => [
          ...prev,
          {
            id: modelTurnId,
            role: "model",
            text,
            matchedProducts: doneData?.matchedProducts ?? [],
            suggestedReplies: doneData?.suggestedReplies ?? [],
          },
        ]);
      } else {
        setMessages((prev) =>
          prev.map((m) =>
            m.id === modelTurnId
              ? {
                  ...m,
                  text,
                  matchedProducts: doneData?.matchedProducts ?? m.matchedProducts,
                  suggestedReplies: doneData?.suggestedReplies ?? m.suggestedReplies,
                }
              : m
          )
        );
      }
    };

    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });

      const frames = buffer.split(/\r?\n\r?\n/);
      buffer = frames.pop() ?? "";

      for (const frame of frames) {
        let evName = "message";
        let dataLine = "";
        for (const rawLine of frame.split(/\r?\n/)) {
          if (rawLine.startsWith("event:")) {
            evName = rawLine.slice(6).trim();
          } else if (rawLine.startsWith("data:")) {
            dataLine += rawLine.slice(5).trim();
          }
        }
        if (!dataLine) continue;

        try {
          const parsed = JSON.parse(dataLine);
          if (evName === "chunk" && typeof parsed.delta === "string") {
            accumulatedText += parsed.delta;
            ensureTurn(accumulatedText);
          } else if (evName === "done") {
            const donePayload = parsed as RagChatDonePayload;
            ensureTurn(donePayload.reply || accumulatedText, donePayload);
            return true;
          } else if (evName === "error") {
            throw new Error(parsed.message || "Không thể kết nối AI SENDINO.");
          }
        } catch (parseErr) {
          if (evName === "error") throw parseErr;
        }
      }
    }

    return addedTurn;
  };

  const sendMessage = async (textOverride?: string) => {
    const query = (textOverride ?? input).trim();
    if (!query || sending) return;

    const userMsg: ChatTurn = {
      id: `u-${Date.now()}`,
      role: "user",
      text: query,
    };

    const historyPayload = messages
      .filter((m) => m.id !== "welcome" && !m.isError)
      .slice(-8)
      .map((m) => ({ role: m.role, text: m.text }));

    setMessages((prev) => [...prev, userMsg]);
    if (!textOverride) setInput("");
    setSending(true);
    if (!drawerOpen) setDrawerOpen(true);

    const modelTurnId = `m-${Date.now()}`;

    try {
      const streamed = await tryStreamChat(query, historyPayload, modelTurnId);
      if (!streamed) {
        const res = await RogApi.ragChat(query, historyPayload);
        setMessages((prev) => [
          ...prev,
          {
            id: modelTurnId,
            role: "model",
            text: res.reply,
            matchedProducts: res.matchedProducts ?? [],
            suggestedReplies: res.suggestedReplies ?? [],
          },
        ]);
      }
    } catch (err) {
      const errMsg =
        err instanceof Error
          ? err.message
          : "Không thể kết nối máy chủ AI lúc này. Vui lòng thử lại sau vài giây.";
      setMessages((prev) => [
        ...prev,
        {
          id: `e-${Date.now()}`,
          role: "model",
          text: errMsg,
          isError: true,
        },
      ]);
    } finally {
      setSending(false);
    }
  };

  const resetChat = () => {
    setMessages([
      {
        id: "welcome",
        role: "model",
        text: "Cuộc trò chuyện đã được làm mới! Bạn muốn tìm máy cho nhu cầu gì *(Gaming, Đồ họa/AI, Văn phòng, Chụp ảnh)* và tầm giá bao nhiêu?",
      },
    ]);
  };

  return (
    <div className="rog-chat">
      {drawerOpen && (
        <div
          className={`rog-chat-drawer${expanded ? " rog-chat-drawer-expanded" : ""}`}
          role="dialog"
          aria-label="AI SENDINO - Trợ lý công nghệ SENDINO Đồng Tháp"
          data-lenis-prevent
        >
          <div className="rog-chat-header">
            <div className="rog-chat-header-title">
              <img
                src="/sites/rog-asus/img/sendino-ai-icon.svg"
                alt="AI SENDINO"
                className="rog-chat-header-avatar"
              />
              <div>
                <div className="rog-chat-title-text">AI SENDINO</div>
                <div className="rog-chat-subtitle">
                  Tư vấn công nghệ SENDINO Đồng Tháp
                </div>
              </div>
            </div>
            <div className="rog-chat-header-actions">
              <button
                type="button"
                className="rog-chat-icon-btn rog-chat-expand-btn"
                onClick={() => setExpanded((v) => !v)}
                title={expanded ? "Thu nhỏ khung chat" : "Mở rộng khung chat để xem bảng dễ hơn"}
              >
                {expanded ? "Thu nhỏ" : "Mở rộng"}
              </button>
              <button
                type="button"
                className="rog-chat-icon-btn"
                onClick={resetChat}
                title="Tạo hội thoại mới"
              >
                Làm mới
              </button>
              <button
                type="button"
                className="rog-chat-icon-btn"
                onClick={() => setDrawerOpen(false)}
                aria-label="Đóng khung chat"
                title="Đóng"
              >
                ✕
              </button>
            </div>
          </div>

          <div
            ref={scrollRef}
            className="rog-chat-messages"
            data-lenis-prevent
          >
            {messages.map((m, msgIdx) => (
              <div
                key={m.id}
                ref={msgIdx === messages.length - 1 ? latestTurnRef : undefined}
                className={`rog-chat-turn ${
                  m.role === "user" ? "rog-chat-turn-user" : "rog-chat-turn-model"
                }`}
              >
                <div
                  className={`rog-chat-bubble ${
                    m.role === "user"
                      ? "rog-chat-bubble-user"
                      : m.isError
                      ? "rog-chat-bubble-error"
                      : "rog-chat-bubble-model"
                  }`}
                >
                  {m.role === "user" ? m.text : <ChatMarkdown text={m.text} />}
                </div>

                {m.matchedProducts && m.matchedProducts.length > 0 && (
                  <div className="rog-chat-cards">
                    {m.matchedProducts.slice(0, 4).map((p) => (
                      <Link
                        key={p.slug}
                        href={p.basePath}
                        className="rog-chat-card"
                      >
                        <OptimizedImage
                          src={p.thumbnailUrl || "/sites/rog-asus/img/hero/gamescom.webp"}
                          alt={p.name}
                          width={72}
                          height={54}
                          sizes="72px"
                          className="rog-chat-card-img"
                        />
                        <div className="rog-chat-card-info">
                          <div className="rog-chat-card-name">{p.name}</div>
                          <div className="rog-chat-card-price-row">
                            <span className="rog-chat-card-prices">
                              <span className="rog-chat-card-price">
                                {formatVnd(p.price)}
                              </span>
                              {p.oldPrice && p.price && p.oldPrice > p.price && (
                                <span className="rog-chat-card-oldprice">
                                  {formatVnd(p.oldPrice)}
                                </span>
                              )}
                            </span>
                            <span className="rog-chat-card-stock">
                              {p.stockStatus}
                            </span>
                          </div>
                          {p.highlights && p.highlights.length > 0 && (
                            <div className="rog-chat-card-spec">
                              {p.highlights[0]}
                            </div>
                          )}
                        </div>
                      </Link>
                    ))}
                  </div>
                )}

                {msgIdx === messages.length - 1 &&
                  !sending &&
                  m.suggestedReplies &&
                  m.suggestedReplies.length > 0 && (
                    <div className="rog-chat-starters">
                      {m.suggestedReplies.map((qr) => (
                        <button
                          key={qr}
                          type="button"
                          className="rog-chat-starter-chip"
                          onClick={() => sendMessage(qr)}
                        >
                          {qr}
                        </button>
                      ))}
                    </div>
                  )}
              </div>
            ))}

            {messages.length === 1 && !sending && (
              <div className="rog-chat-starters">
                {STARTER_PROMPTS.map((q) => (
                  <button
                    key={q}
                    type="button"
                    className="rog-chat-starter-chip"
                    onClick={() => sendMessage(q)}
                  >
                    {q}
                  </button>
                ))}
              </div>
            )}

            {sending && messages[messages.length - 1]?.role === "user" && (
              <div className="rog-chat-turn rog-chat-turn-model">
                <div className="rog-chat-bubble rog-chat-bubble-model rog-chat-typing">
                  <span>AI SENDINO đang kiểm tra cấu hình</span>
                  <span className="rog-chat-dots" aria-hidden="true">
                    <i />
                    <i />
                    <i />
                  </span>
                </div>
              </div>
            )}
          </div>

          <form
            className="rog-chat-input-bar"
            onSubmit={(e) => {
              e.preventDefault();
              sendMessage();
            }}
          >
            <input
              ref={inputRef}
              type="text"
              placeholder="Hỏi giá, cấu hình, so sánh CPU/GPU..."
              value={input}
              onChange={(e) => setInput(e.target.value)}
              disabled={sending}
              maxLength={1500}
            />
            <button
              type="submit"
              disabled={sending || !input.trim()}
              className="rog-chat-send-btn"
            >
              Gửi
            </button>
          </form>
        </div>
      )}

      {!drawerOpen && (
        <div className="rog-chat-launcher-row">
          {pillVisible && (
            <div className="rog-chat-pill">
              <button
                type="button"
                className="rog-chat-pill-trigger"
                onClick={openChatDrawer}
              >
                <span className="rog-chat-greeting">
                  {variant === "greeting"
                    ? greetingText
                    : "Hỏi AI tư vấn & so sánh cấu hình..."}
                </span>
              </button>
              <button
                type="button"
                className="rog-chat-close"
                aria-label="Đóng"
                onClick={() => setPillVisible(false)}
              >
                ✕
              </button>
            </div>
          )}
          <button
            type="button"
            className="rog-chat-avatar"
            aria-label="Mở AI SENDINO"
            onClick={openChatDrawer}
          >
            <img
              src="/sites/rog-asus/img/sendino-ai-icon.svg"
              alt="AI SENDINO"
              className="rog-chat-omni-img"
            />
            <span className="rog-chat-online-dot" aria-hidden="true" />
          </button>
        </div>
      )}
    </div>
  );
}
