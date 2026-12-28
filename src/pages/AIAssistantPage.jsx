
import React, { useCallback, useEffect, useRef, useState } from "react";
import { useOutletContext } from "react-router-dom";
import {
  Bot,
  Send,
  Plus,
  MessageSquare,
  Trash2,
  Sparkles,
  Package,
  AlertTriangle,
  TrendingUp,
  LoaderCircle,
  User,
  PanelLeftClose,
  PanelLeftOpen,
  RefreshCw,
} from "lucide-react";

import { supabase } from "../lib/supabase";

const suggestions = [
  {
    icon: AlertTriangle,
    title: "Low stock products",
    prompt: "Show me all products that are running low on stock.",
  },
  {
    icon: Package,
    title: "Inventory overview",
    prompt: "Give me a summary of my current inventory.",
  },
  {
    icon: TrendingUp,
    title: "Reorder recommendations",
    prompt: "Which products should I reorder and why?",
  },
  {
    icon: Sparkles,
    title: "Inventory insights",
    prompt: "Analyze my inventory and give me useful recommendations.",
  },
];

export default function AIAssistantPage() {
  const { businessId } = useOutletContext();
  console.log("AI Assistant businessId:", businessId);

  const [conversations, setConversations] = useState([]);
  const [activeConversation, setActiveConversation] = useState(null);
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [initialLoading, setInitialLoading] = useState(true);
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [error, setError] = useState("");

  const bottomRef = useRef(null);
  const inputRef = useRef(null);

  const loadConversations = useCallback(async () => {
    if (!businessId) return;

    try {
      const {
        data: { user },
        error: authError,
      } = await supabase.auth.getUser();

      if (authError) throw authError;
      if (!user) throw new Error("Please sign in again.");

      const { data, error: queryError } = await supabase
        .from("ai_conversations")
        .select("*")
        .eq("business_id", businessId)
        .eq("user_id", user.id)
        .order("updated_at", { ascending: false });

      if (queryError) throw queryError;

      setConversations(data || []);
    } catch (err) {
      setError(err.message || "Unable to load conversations.");
    } finally {
      setInitialLoading(false);
    }
  }, [businessId]);

  const loadMessages = useCallback(async (conversationId) => {
    if (!conversationId) {
      setMessages([]);
      return;
    }

    try {
      const { data, error: queryError } = await supabase
        .from("ai_messages")
        .select("*")
        .eq("conversation_id", conversationId)
        .order("created_at", { ascending: true });

      if (queryError) throw queryError;

      setMessages(data || []);
    } catch (err) {
      setError(err.message || "Unable to load messages.");
    }
  }, []);

  useEffect(() => {
    loadConversations();
  }, [loadConversations]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, loading]);

  async function createConversation() {
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError) throw authError;
    if (!user) throw new Error("Please sign in again.");

    const { data, error: insertError } = await supabase
      .from("ai_conversations")
      .insert({
        business_id: businessId,
        user_id: user.id,
        title: "New conversation",
      })
      .select()
      .single();

    if (insertError) throw insertError;

    setConversations((previous) => [data, ...previous]);
    setActiveConversation(data);
    setMessages([]);

    return data;
  }

  async function openConversation(conversation) {
    setError("");
    setActiveConversation(conversation);
    await loadMessages(conversation.id);
  }

  function startNewConversation() {
    setActiveConversation(null);
    setMessages([]);
    setInput("");
    setError("");
    inputRef.current?.focus();
  }

  async function deleteConversation(conversationId) {
    const confirmed = window.confirm(
      "Are you sure you want to delete this conversation?"
    );

    if (!confirmed) return;

    try {
      const { error: deleteError } = await supabase
        .from("ai_conversations")
        .delete()
        .eq("id", conversationId)
        .eq("business_id", businessId);

      if (deleteError) throw deleteError;

      setConversations((previous) =>
        previous.filter((item) => item.id !== conversationId)
      );

      if (activeConversation?.id === conversationId) {
        startNewConversation();
      }
    } catch (err) {
      setError(err.message || "Unable to delete conversation.");
    }
  }

  async function sendMessage(event) {
    event?.preventDefault();

    const message = input.trim();

    if (!message || loading || !businessId) return;

    setInput("");
    setError("");
    setLoading(true);

    let conversation = activeConversation;

    try {
      if (!conversation) {
        conversation = await createConversation();
      }

      const { data, error: functionError } =
        await supabase.functions.invoke("inventory-assistant", {
          body: {
            conversationId: conversation.id,
            businessId,
            message,
          },
        });

      if (functionError) {
        let details = functionError.message;

        try {
          const response = await functionError.context?.json();
          if (response?.error) details = response.error;
        } catch {
          // Keep the original error message.
        }

        throw new Error(details || "Unable to contact the AI assistant.");
      }

      if (!data?.success) {
        throw new Error(data?.error || "The AI assistant could not respond.");
      }

      await loadMessages(conversation.id);
      await loadConversations();
    } catch (err) {
      setError(err.message || "Something went wrong. Please try again.");
      setInput(message);
    } finally {
      setLoading(false);
    }
  }

  const activeTitle = activeConversation?.title || "New conversation";

  if (initialLoading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <LoaderCircle className="animate-spin" size={30} />
      </div>
    );
  }

  return (
    <div
      className="flex overflow-hidden rounded-2xl border"
      style={{
        height: "calc(100vh - 145px)",
        minHeight: "550px",
        background: "var(--surface)",
        borderColor: "var(--border)",
        color: "var(--text)",
      }}
    >
      {/* Conversation sidebar */}
      {sidebarOpen && (
        <aside
          className="flex w-72 shrink-0 flex-col border-r"
          style={{
            background: "var(--surface-secondary)",
            borderColor: "var(--border)",
          }}
        >
          <div className="border-b p-4" style={{ borderColor: "var(--border)" }}>
            <button
              onClick={startNewConversation}
              className="flex w-full items-center justify-center gap-2 rounded-xl px-4 py-3 text-sm font-semibold text-white transition hover:opacity-90"
              style={{ background: "#635bff" }}
            >
              <Plus size={18} />
              New conversation
            </button>
          </div>

          <div className="flex-1 overflow-y-auto p-3">
            <p className="mb-3 px-2 text-xs font-semibold uppercase tracking-wider muted-text">
              Recent conversations
            </p>

            {conversations.length === 0 ? (
              <div className="px-3 py-8 text-center text-sm muted-text">
                No conversations yet.
              </div>
            ) : (
              <div className="space-y-1">
                {conversations.map((conversation) => (
                  <div
                    key={conversation.id}
                    className="group flex items-center gap-1 rounded-lg transition"
                    style={{
                      background:
                        activeConversation?.id === conversation.id
                          ? "var(--surface)"
                          : "transparent",
                    }}
                  >
                    <button
                      onClick={() => openConversation(conversation)}
                      className="flex min-w-0 flex-1 items-center gap-2 px-3 py-3 text-left text-sm"
                    >
                      <MessageSquare
                        size={16}
                        className="shrink-0 muted-text"
                      />
                      <span className="truncate">
                        {conversation.title}
                      </span>
                    </button>

                    <button
                      onClick={() => deleteConversation(conversation.id)}
                      title="Delete conversation"
                      className="mr-2 rounded p-1 opacity-0 transition hover:text-red-500 group-hover:opacity-100"
                    >
                      <Trash2 size={15} />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div
            className="border-t p-4 text-xs muted-text"
            style={{ borderColor: "var(--border)" }}
          >
            <div className="flex items-center gap-2">
              <Sparkles size={15} />
              Powered by Google Gemini
            </div>
          </div>
        </aside>
      )}

      {/* Main chat */}
      <section className="flex min-w-0 flex-1 flex-col">
        <header
          className="flex items-center justify-between gap-3 border-b px-5 py-4"
          style={{ borderColor: "var(--border)" }}
        >
          <div className="flex min-w-0 items-center gap-3">
            <button
              onClick={() => setSidebarOpen((previous) => !previous)}
              className="rounded-lg p-2 transition hover:bg-black/5"
              title={sidebarOpen ? "Hide sidebar" : "Show sidebar"}
            >
              {sidebarOpen ? (
                <PanelLeftClose size={19} />
              ) : (
                <PanelLeftOpen size={19} />
              )}
            </button>

            <div
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-white"
              style={{ background: "#635bff" }}
            >
              <Bot size={22} />
            </div>

            <div className="min-w-0">
              <h2 className="truncate font-semibold">AI Inventory Assistant</h2>
              <p className="text-xs muted-text">
                Google Gemini · Inventory intelligence
              </p>
            </div>
          </div>

          <button
            onClick={() => {
              if (activeConversation) {
                loadMessages(activeConversation.id);
              } else {
                loadConversations();
              }
            }}
            className="rounded-lg p-2 transition hover:bg-black/5"
            title="Refresh"
          >
            <RefreshCw size={17} />
          </button>
        </header>

        <div className="flex-1 overflow-y-auto px-4 py-6 sm:px-8">
          {messages.length === 0 && (
            <div className="mx-auto flex min-h-full max-w-3xl flex-col justify-center">
              <div className="mb-6 text-center">
                <div
                  className="mx-auto mb-5 flex h-16 w-16 items-center justify-center rounded-2xl text-white"
                  style={{ background: "#635bff" }}
                >
                  <Sparkles size={30} />
                </div>

                <h1 className="mb-2 text-2xl font-bold sm:text-3xl">
                  Your AI Inventory Assistant
                </h1>

                <p className="mx-auto max-w-lg text-sm leading-6 muted-text">
                  Ask questions about your products, stock levels, inventory
                  movements and reorder recommendations. I'll use your
                  business's inventory data to answer.
                </p>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                {suggestions.map((item) => {
                  const Icon = item.icon;

                  return (
                    <button
                      key={item.title}
                      onClick={() => {
                        setInput(item.prompt);
                        inputRef.current?.focus();
                      }}
                      className="rounded-xl border p-4 text-left transition hover:border-indigo-400 hover:shadow-sm"
                      style={{
                        background: "var(--surface)",
                        borderColor: "var(--border)",
                      }}
                    >
                      <Icon size={19} className="mb-3 text-indigo-500" />
                      <p className="mb-1 text-sm font-semibold">
                        {item.title}
                      </p>
                      <p className="text-xs leading-5 muted-text">
                        {item.prompt}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {messages.length > 0 && (
            <div className="mx-auto max-w-3xl space-y-6">
              {messages.map((message) => (
                <div
                  key={message.id}
                  className={`flex gap-3 ${
                    message.role === "user" ? "justify-end" : "justify-start"
                  }`}
                >
                  {message.role === "assistant" && (
                    <div
                      className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-white"
                      style={{ background: "#635bff" }}
                    >
                      <Bot size={19} />
                    </div>
                  )}

                  <div
                    className="max-w-[85%] rounded-2xl px-4 py-3 text-sm leading-7"
                    style={{
                      background:
                        message.role === "user"
                          ? "#635bff"
                          : "var(--surface-secondary)",
                      color: message.role === "user" ? "white" : "var(--text)",
                    }}
                  >
                    <div className="mb-1 text-xs font-semibold opacity-70">
                      {message.role === "user" ? "You" : "Gemini"}
                    </div>
                    <div className="whitespace-pre-wrap break-words">
                      {message.content}
                    </div>
                  </div>

                  {message.role === "user" && (
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border"
                      style={{ borderColor: "var(--border)" }}>
                      <User size={18} />
                    </div>
                  )}
                </div>
              ))}

              {loading && (
                <div className="flex items-center gap-3">
                  <div
                    className="flex h-9 w-9 items-center justify-center rounded-xl text-white"
                    style={{ background: "#635bff" }}
                  >
                    <Bot size={19} />
                  </div>
                  <div
                    className="flex items-center gap-2 rounded-xl px-4 py-3 text-sm muted-text"
                    style={{ background: "var(--surface-secondary)" }}
                  >
                    <LoaderCircle size={16} className="animate-spin" />
                    Analyzing your inventory...
                  </div>
                </div>
              )}
            </div>
          )}

          {error && (
            <div className="mx-auto mt-4 max-w-3xl rounded-xl border border-red-300 bg-red-50 p-3 text-sm text-red-700">
              {error}
            </div>
          )}

          <div ref={bottomRef} />
        </div>

        {/* Message input */}
        <div
          className="border-t p-4 sm:px-8"
          style={{ borderColor: "var(--border)" }}
        >
          <form
            onSubmit={sendMessage}
            className="mx-auto flex max-w-3xl items-end gap-3 rounded-2xl border p-2"
            style={{
              background: "var(--surface)",
              borderColor: "var(--border)",
            }}
          >
            <textarea
              ref={inputRef}
              value={input}
              onChange={(event) => setInput(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Enter" && !event.shiftKey) {
                  event.preventDefault();
                  sendMessage(event);
                }
              }}
              placeholder="Ask anything about your inventory..."
              rows={1}
              className="max-h-32 min-h-11 flex-1 resize-y bg-transparent px-3 py-3 text-sm outline-none"
              disabled={loading}
            />

            <button
              type="submit"
              disabled={!input.trim() || loading}
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-white transition disabled:cursor-not-allowed disabled:opacity-40"
              style={{ background: "#635bff" }}
              title="Send message"
            >
              {loading ? (
                <LoaderCircle size={19} className="animate-spin" />
              ) : (
                <Send size={19} />
              )}
            </button>
          </form>

          <p className="mt-2 text-center text-xs muted-text">
            AI responses can contain mistakes. Verify important inventory
            decisions before acting.
          </p>
        </div>
      </section>
    </div>
  );
}
