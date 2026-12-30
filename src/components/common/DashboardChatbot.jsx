import React, {
    useCallback,
    useEffect,
    useRef,
    useState,
} from "react";

import { supabase } from "../../lib/supabase";

import {
    Bot,
    Send,
    X,
    MessageCircle,
    Plus,
    LoaderCircle,
    Sparkles,
    User,
    AlertCircle,
    Minimize2,
    Trash2,
} from "lucide-react";

// ==========================================
// FORMAT AI MESSAGE
// Supports both old text responses and
// structured responses from the AI function.
// ==========================================

function parseAIMessage(content) {
    if (!content) {
        return {
            answer: "",
            summary: [],
            charts: [],
            tables: [],
        };
    }

    try {
        const parsed =
            typeof content === "string"
                ? JSON.parse(content)
                : content;

        if (
            parsed &&
            typeof parsed === "object" &&
            (
                parsed.answer !== undefined ||
                parsed.summary ||
                parsed.metrics ||
                parsed.charts ||
                parsed.tables
            )
        ) {
            return {
                answer: parsed.answer || "",
                summary: parsed.summary || parsed.metrics || [],
                charts: parsed.charts || [],
                tables: parsed.tables || [],
            };
        }
    } catch {
        // Existing text-only messages are supported.
    }

    return {
        answer: String(content),
        summary: [],
        charts: [],
        tables: [],
    };
}

// ==========================================
// FORMAT VALUES
// ==========================================

function formatValue(value) {
    if (value === null || value === undefined) {
        return "—";
    }

    if (typeof value === "number") {
        return new Intl.NumberFormat("en-US").format(value);
    }

    return String(value);
}

// ==========================================
// ASSISTANT MESSAGE
// ==========================================

function AssistantMessage({ content }) {
    const result = parseAIMessage(content);

    return (
        <div className="space-y-3">
            <div className="whitespace-pre-wrap break-words text-sm leading-6">
                {result.answer || "I couldn't generate a response."}
            </div>

            {/* SUMMARY CARDS */}

            {result.summary.length > 0 && (
                <div className="grid grid-cols-2 gap-2">
                    {result.summary.map((item, index) => (
                        <div
                            key={index}
                            className="rounded-xl border border-[var(--border)] bg-[var(--surface-secondary)] p-3"
                        >
                            <p className="text-[10px] muted-text">
                                {item.label || item.title || "Summary"}
                            </p>

                            <p className="mt-1 break-words text-base font-bold">
                                {formatValue(item.value)}
                            </p>

                            {item.detail && (
                                <p className="mt-1 text-[10px] muted-text">
                                    {item.detail}
                                </p>
                            )}
                        </div>
                    ))}
                </div>
            )}

            {/* CHART SUMMARIES */}

            {result.charts.map((chart, index) => {
                const chartData = (chart.data || [])
                    .map((item) => ({
                        label: item.label || item.name || "Item",
                        value: Number(item.value) || 0,
                    }))
                    .filter((item) => item.value >= 0);

                const maximum = Math.max(
                    ...chartData.map((item) => item.value),
                    1
                );

                return (
                    <div
                        key={index}
                        className="rounded-xl border border-[var(--border)] p-3"
                    >
                        <p className="mb-1 text-xs font-bold">
                            {chart.title || "Chart"}
                        </p>

                        {chart.description && (
                            <p className="mb-3 text-[10px] muted-text">
                                {chart.description}
                            </p>
                        )}

                        <div className="space-y-3">
                            {chartData.map((item, itemIndex) => (
                                <div key={itemIndex}>
                                    <div className="mb-1 flex justify-between gap-2 text-[10px]">
                                        <span className="truncate">
                                            {item.label}
                                        </span>

                                        <span className="font-semibold">
                                            {formatValue(item.value)}
                                        </span>
                                    </div>

                                    <div className="h-2 overflow-hidden rounded-full bg-[var(--surface-secondary)]">
                                        <div
                                            className="h-full rounded-full bg-blue-500"
                                            style={{
                                                width: `${(item.value / maximum) * 100
                                                    }%`,
                                            }}
                                        />
                                    </div>
                                </div>
                            ))}
                        </div>
                    </div>
                );
            })}

            {/* TABLES */}

            {result.tables.map((table, index) => (
                <div
                    key={index}
                    className="overflow-hidden rounded-xl border border-[var(--border)]"
                >
                    <div className="border-b border-[var(--border)] p-3">
                        <p className="text-xs font-bold">
                            {table.title || "Data Table"}
                        </p>
                    </div>

                    <div className="overflow-x-auto">
                        <table className="w-full min-w-[300px] text-left">
                            <thead className="bg-[var(--surface-secondary)]">
                                <tr>
                                    {(table.columns || []).map(
                                        (column, columnIndex) => (
                                            <th
                                                key={columnIndex}
                                                className="whitespace-nowrap px-3 py-2 text-[10px] font-semibold muted-text"
                                            >
                                                {column}
                                            </th>
                                        )
                                    )}
                                </tr>
                            </thead>

                            <tbody>
                                {(table.rows || []).map((row, rowIndex) => (
                                    <tr
                                        key={rowIndex}
                                        className="border-t border-[var(--border)]"
                                    >
                                        {(Array.isArray(row)
                                            ? row
                                            : Object.values(row || {})
                                        ).map((cell, cellIndex) => (
                                            <td
                                                key={cellIndex}
                                                className="px-3 py-2 text-[10px]"
                                            >
                                                {formatValue(cell)}
                                            </td>
                                        ))}
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </div>
            ))}
        </div>
    );
}

// ==========================================
// DASHBOARD CHATBOT
// ==========================================

export default function DashboardChatbot({
    businessId,
    role,
}) {
    const [isOpen, setIsOpen] = useState(false);
    const [conversationId, setConversationId] = useState(null);

    const [userName, setUserName] = useState("there");

    const [messages, setMessages] = useState([]);
    const [input, setInput] = useState("");

    const [loading, setLoading] = useState(false);
    const [initialLoading, setInitialLoading] = useState(false);
    const [error, setError] = useState("");

    const messagesEndRef = useRef(null);
    const inputRef = useRef(null);

    // ==========================================
    // LOAD MESSAGES
    // ==========================================

    const loadMessages = useCallback(async (id) => {
        if (!id) {
            setMessages([]);
            return;
        }

        const { data, error: fetchError } = await supabase
            .from("ai_messages")
            .select("id, role, content, created_at")
            .eq("conversation_id", id)
            .eq("business_id", businessId)
            .order("created_at", { ascending: true });

        if (fetchError) {
            throw fetchError;
        }

        setMessages(data || []);
    }, [businessId]);

    // ==========================================
    // LOAD MOST RECENT CONVERSATION
    // ==========================================

    const loadLatestConversation = useCallback(async () => {
        if (!businessId) {
            setInitialLoading(false);
            return;
        }

        setInitialLoading(true);
        setError("");

        try {
            const {
                data: { user },
                error: authError,
            } = await supabase.auth.getUser();

            if (authError) throw authError;

            if (!user) {
                throw new Error("Please sign in to use the AI assistant.");
            }
            const metadata = user.user_metadata || {};

            const name =
                metadata.full_name ||
                metadata.name ||
                metadata.first_name ||
                user.email?.split("@")[0] ||
                "there";

            setUserName(name);

            const { data, error: conversationError } = await supabase
                .from("ai_conversations")
                .select("id")
                .eq("business_id", businessId)
                .eq("user_id", user.id)
                .order("updated_at", { ascending: false })
                .limit(1)
                .maybeSingle();

            if (conversationError) {
                throw conversationError;
            }

            if (data?.id) {
                setConversationId(data.id);
                await loadMessages(data.id);
            } else {
                setConversationId(null);
                setMessages([]);
            }
        } catch (err) {
            console.error("Dashboard chatbot loading error:", err);
            setError(
                err.message || "Unable to load your chat history."
            );
        } finally {
            setInitialLoading(false);
        }
    }, [businessId, loadMessages]);

    const [chatbotPosition, setChatbotPosition] = useState(null);

    const dragRef = useRef({
        dragging: false,
        moved: false,
        offsetX: 0,
        offsetY: 0,
    });

    const suppressClickRef = useRef(false);

    useEffect(() => {
        loadLatestConversation();
    }, [loadLatestConversation]);

    // ==========================================
    // AUTO SCROLL
    // ==========================================

    useEffect(() => {
        messagesEndRef.current?.scrollIntoView({
            behavior: "smooth",
        });
    }, [messages, loading, isOpen]);

    // ==========================================
    // CREATE NEW CONVERSATION
    // ==========================================

    const createConversation = async (firstMessage) => {
        const {
            data: { user },
            error: authError,
        } = await supabase.auth.getUser();

        if (authError) throw authError;

        if (!user) {
            throw new Error("Your session has expired. Please sign in again.");
        }

        const title =
            firstMessage.trim().slice(0, 55) || "Dashboard Chat";

        const { data, error: insertError } = await supabase
            .from("ai_conversations")
            .insert({
                business_id: businessId,
                user_id: user.id,
                title,
            })
            .select("id")
            .single();

        if (insertError) throw insertError;

        setConversationId(data.id);

        return data.id;
    };

    // ==========================================
    // START NEW CHAT
    // ==========================================

    const handleNewChat = () => {
        if (loading) return;

        setConversationId(null);
        setMessages([]);
        setInput("");
        setError("");

        setTimeout(() => {
            inputRef.current?.focus();
        }, 100);
    };

    // ==========================================
    // CLEAR CURRENT CHAT
    // ==========================================

    const handleClearChat = async () => {
        if (loading || initialLoading) return;

        const confirmed = window.confirm(
            "Are you sure you want to clear this chat? This action cannot be undone."
        );

        if (!confirmed) return;

        try {
            setError("");
            setInitialLoading(true);

            if (conversationId) {
                const { error: deleteError } = await supabase
                    .from("ai_messages")
                    .delete()
                    .eq("conversation_id", conversationId)
                    .eq("business_id", businessId);

                if (deleteError) throw deleteError;
            }

            setMessages([]);
            setConversationId(null);
            setInput("");
        } catch (error) {
            console.error("Clear chat error:", error);

            setError(
                error.message || "Unable to clear the chat."
            );
        } finally {
            setInitialLoading(false);
        }
    };

    // ==========================================
    // SEND MESSAGE
    // ==========================================

    const handleSend = async (event) => {
        event?.preventDefault();

        const message = input.trim();

        if (!message || loading || !businessId) {
            return;
        }

        setInput("");
        setError("");
        setLoading(true);

        const temporaryMessage = {
            id: `temp-${Date.now()}`,
            role: "user",
            content: message,
            created_at: new Date().toISOString(),
        };

        setMessages((previous) => [
            ...previous,
            temporaryMessage,
        ]);

        try {
            let activeConversationId = conversationId;

            if (!activeConversationId) {
                activeConversationId =
                    await createConversation(message);
            }

            const { data, error: functionError } =
                await supabase.functions.invoke(
                    "inventory-assistant",
                    {
                        body: {
                            conversationId: activeConversationId,
                            businessId,
                            message,
                        },
                    }
                );

            if (functionError) {
                let errorMessage = functionError.message;

                try {
                    const response =
                        await functionError.context?.json();

                    errorMessage =
                        response?.error ||
                        response?.message ||
                        errorMessage;
                } catch {
                    // Use the original function error.
                }

                throw new Error(
                    errorMessage || "The AI assistant could not respond."
                );
            }

            if (data?.success === false) {
                throw new Error(
                    data.error ||
                    data.message ||
                    "The AI assistant could not process your request."
                );
            }

            await loadMessages(activeConversationId);
        } catch (err) {
            console.error("Dashboard chatbot error:", err);

            setError(
                err.message || "Something went wrong. Please try again."
            );

            // Keep the typed message available for another attempt.
            setInput(message);
        } finally {
            setLoading(false);
            inputRef.current?.focus();
        }
    };

    // ==========================================
    // KEYBOARD HANDLING
    // ==========================================

    const handleKeyDown = (event) => {
        if (event.key === "Enter" && !event.shiftKey) {
            event.preventDefault();
            handleSend(event);
        }
    };

    // ==========================================
    // DRAGGABLE CHATBOT
    // ==========================================

    const handleDragStart = (event) => {
        if (event.button !== 0 && event.pointerType === "mouse") return;

        const rect = event.currentTarget.getBoundingClientRect();

        dragRef.current = {
            dragging: true,
            moved: false,
            offsetX: event.clientX - rect.left,
            offsetY: event.clientY - rect.top,
        };

        suppressClickRef.current = false;

        event.currentTarget.setPointerCapture(event.pointerId);
    };

    const handleDragMove = (event) => {
        if (!dragRef.current.dragging) return;

        const buttonSize = 64;

        const x = Math.max(
            0,
            Math.min(
                event.clientX - dragRef.current.offsetX,
                window.innerWidth - buttonSize
            )
        );

        const y = Math.max(
            0,
            Math.min(
                event.clientY - dragRef.current.offsetY,
                window.innerHeight - buttonSize
            )
        );

        if (
            Math.abs(x - (chatbotPosition?.x ?? window.innerWidth - 88)) > 5 ||
            Math.abs(y - (chatbotPosition?.y ?? window.innerHeight - 88)) > 5
        ) {
            dragRef.current.moved = true;
        }

        if (dragRef.current.moved) {
            setChatbotPosition({ x, y });
        }
    };

    const handleDragEnd = (event) => {
        if (!dragRef.current.dragging) return;

        dragRef.current.dragging = false;

        if (dragRef.current.moved) {
            suppressClickRef.current = true;
        }

        if (event.currentTarget.hasPointerCapture(event.pointerId)) {
            event.currentTarget.releasePointerCapture(event.pointerId);
        }
    };

    const handleChatbotClick = () => {
        if (suppressClickRef.current) {
            suppressClickRef.current = false;
            return;
        }

        setIsOpen(true);
    };
    // ==========================================
    // CHATBOT UI
    // ==========================================

    return (
        <>


            {/* DRAGGABLE FLOATING CHATBOT */}

            {!isOpen && (
                <div
                    className="fixed z-[100] h-16 w-16"
                    style={
                        chatbotPosition
                            ? {
                                left: `${chatbotPosition.x}px`,
                                top: `${chatbotPosition.y}px`,
                            }
                            : {
                                right: "24px",
                                bottom: "24px",
                            }
                    }
                >
                    {/* RADIATING BLUE CIRCLES */}

                    <div className="pointer-events-none absolute inset-0">
                        <span className="chatbot-radiate" />
                        <span className="chatbot-radiate chatbot-radiate-delay" />
                    </div>

                    {/* CHATBOT BUTTON */}

                    <button
                        type="button"
                        onPointerDown={handleDragStart}
                        onPointerMove={handleDragMove}
                        onPointerUp={handleDragEnd}
                        onPointerCancel={handleDragEnd}
                        onClick={handleChatbotClick}
                        aria-label="Open or move AI chatbot"
                        title="Drag to move or click to chat"
                        className="chatbot-float relative flex h-16 w-16 cursor-grab touch-none items-center justify-center overflow-visible rounded-full border-2 border-blue-300 bg-white shadow-xl active:cursor-grabbing"
                    >
                        {/* ROBOT IMAGE */}

                        <span className="h-full w-full overflow-hidden rounded-full">
                            <img
                                src="/images/chatbot.png"
                                alt="WasteWise AI"
                                draggable="false"
                                className="pointer-events-none h-full w-full rounded-full object-cover"
                            />
                        </span>

                        {/* ONLINE INDICATOR */}

                        <span className="chatbot-online absolute -right-1 -top-1 h-4 w-4 rounded-full border-2 border-white bg-green-500" />
                    </button>
                </div>
            )}


            {/* CHAT WINDOW */}

            {isOpen && (
                <div className="fixed bottom-5 right-5 z-[100] flex h-[min(650px,calc(100vh-40px))] w-[min(410px,calc(100vw-40px))] flex-col overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--surface)] shadow-2xl">

                    {/* HEADER */}

                    <div className="flex shrink-0 items-center justify-between bg-blue-600 px-4 py-4 text-white">
                        <div className="flex min-w-0 items-center gap-3">
                            <div className="rounded-xl bg-white/15 p-2">
                                <Bot size={23} />
                            </div>

                            <div className="min-w-0">
                                <h3 className="text-sm font-bold">
                                    WasteWise AI
                                </h3>

                                <p className="mt-1 flex items-center gap-1 text-[10px] text-blue-100">
                                    <span className="h-1.5 w-1.5 rounded-full bg-green-400" />
                                    Inventory assistant
                                </p>
                            </div>
                        </div>

                        <div className="flex items-center gap-1">

                            {/* CLEAR CHAT */}

                            <button
                                type="button"
                                onClick={handleClearChat}
                                disabled={
                                    loading ||
                                    initialLoading ||
                                    messages.length === 0
                                }
                                title="Clear chat"
                                className="rounded-lg p-2 text-white transition hover:bg-red-500/30 disabled:cursor-not-allowed disabled:opacity-40"
                            >
                                <Trash2 size={18} />
                            </button>

                            {/* NEW CHAT */}

                            <button
                                type="button"
                                onClick={handleNewChat}
                                disabled={loading || initialLoading}
                                title="New chat"
                                className="rounded-lg p-2 transition hover:bg-white/15 disabled:opacity-40"
                            >
                                <Plus size={19} />
                            </button>

                            {/* MINIMIZE */}

                            <button
                                type="button"
                                onClick={() => setIsOpen(false)}
                                title="Minimize chat"
                                className="rounded-lg p-2 transition hover:bg-white/15"
                            >
                                <Minimize2 size={18} />
                            </button>

                            {/* CLOSE */}

                            <button
                                type="button"
                                onClick={() => setIsOpen(false)}
                                title="Close chat"
                                className="rounded-lg p-2 transition hover:bg-white/15"
                            >
                                <X size={19} />
                            </button>
                        </div>
                    </div>

                    {/* CHAT BODY */}

                    <div className="min-h-0 flex-1 space-y-4 overflow-y-auto bg-[var(--background)] p-4">

                        {initialLoading ? (
                            <div className="flex h-full items-center justify-center">
                                <LoaderCircle
                                    size={25}
                                    className="animate-spin text-blue-500"
                                />
                            </div>
                        ) : messages.length === 0 ? (
                            <div className="flex min-h-full flex-col items-center justify-center text-center">

                                <div className="h-20 w-20 overflow-hidden rounded-2xl bg-white shadow-md">
                                    <img
                                        src="/images/chatbot.png"
                                        alt="WasteWise AI"
                                        className="h-full w-full object-cover"
                                    />
                                </div>

                                <h3 className="mt-4 text-lg font-bold">
                                    Hi, {userName}! 👋
                                </h3>

                                <p className="mt-2 text-sm font-semibold">
                                    What can I do for you today?
                                </p>

                                <p className="mt-2 max-w-[270px] text-xs leading-6 muted-text">
                                    Ask me anything about your inventory, products,
                                    stock levels, stock movements, or business data.
                                    I'm here to help!
                                </p>

                                <div className="mt-5 w-full space-y-2">

                                    <p className="mb-2 text-left text-[10px] font-semibold muted-text">
                                        TRY ASKING ME
                                    </p>

                                    {[
                                        "Show my inventory summary",
                                        "Which products are low in stock?",
                                        "What stock movements happened recently?",
                                        "Which products are out of stock?",
                                    ].map((suggestion) => (
                                        <button
                                            key={suggestion}
                                            type="button"
                                            onClick={() => setInput(suggestion)}
                                            className="block w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 py-3 text-left text-xs transition hover:border-blue-500/50 hover:bg-blue-500/5"
                                        >
                                            {suggestion}
                                        </button>
                                    ))}
                                </div>
                            </div>
                        ) : (
                            messages.map((message) => {
                                const isUser =
                                    message.role === "user";

                                return (
                                    <div
                                        key={message.id}
                                        className={`flex items-start gap-2 ${isUser
                                            ? "justify-end"
                                            : "justify-start"
                                            }`}
                                    >
                                        {!isUser && (
                                            <div className="mt-1 shrink-0 rounded-lg bg-blue-500/10 p-2 text-blue-500">
                                                <Bot size={16} />
                                            </div>
                                        )}

                                        <div
                                            className={`max-w-[85%] rounded-2xl px-3 py-3 ${isUser
                                                ? "rounded-br-sm bg-blue-600 text-white"
                                                : "rounded-bl-sm border border-[var(--border)] bg-[var(--surface)]"
                                                }`}
                                        >
                                            {isUser ? (
                                                <p className="whitespace-pre-wrap break-words text-sm leading-6">
                                                    {message.content}
                                                </p>
                                            ) : (
                                                <AssistantMessage
                                                    content={message.content}
                                                />
                                            )}
                                        </div>

                                        {isUser && (
                                            <div className="mt-1 shrink-0 rounded-lg bg-blue-600/10 p-2 text-blue-500">
                                                <User size={16} />
                                            </div>
                                        )}
                                    </div>
                                );
                            })
                        )}

                        {/* TYPING INDICATOR */}

                        {loading && (
                            <div className="flex items-center gap-2">
                                <div className="rounded-lg bg-blue-500/10 p-2 text-blue-500">
                                    <Bot size={16} />
                                </div>

                                <div className="flex items-center gap-2 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-4 py-3">
                                    <LoaderCircle
                                        size={14}
                                        className="animate-spin text-blue-500"
                                    />

                                    <span className="text-xs muted-text">
                                        Thinking...
                                    </span>
                                </div>
                            </div>
                        )}

                        <div ref={messagesEndRef} />
                    </div>

                    {/* ERROR MESSAGE */}

                    {error && (
                        <div className="flex shrink-0 items-start gap-2 border-t border-red-500/20 bg-red-500/10 px-4 py-3 text-xs text-red-500">
                            <AlertCircle
                                size={15}
                                className="mt-0.5 shrink-0"
                            />

                            <span>{error}</span>
                        </div>
                    )}

                    {/* INPUT AREA */}

                    <form
                        onSubmit={handleSend}
                        className="shrink-0 border-t border-[var(--border)] bg-[var(--surface)] p-3"
                    >
                        <div className="flex items-end gap-2 rounded-xl border border-[var(--border)] bg-[var(--background)] p-2 focus-within:border-blue-500">
                            <textarea
                                ref={inputRef}
                                rows={1}
                                value={input}
                                onChange={(event) =>
                                    setInput(event.target.value)
                                }
                                onKeyDown={handleKeyDown}
                                placeholder="Ask about your inventory and Members..."
                                disabled={loading || initialLoading}
                                className="max-h-28 min-h-[38px] flex-1 resize-none bg-transparent px-2 py-2 text-sm outline-none placeholder:text-[var(--muted)]"
                            />

                            <button
                                type="submit"
                                disabled={
                                    !input.trim() ||
                                    loading ||
                                    initialLoading
                                }
                                aria-label="Send message"
                                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-blue-600 text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-40"
                            >
                                {loading ? (
                                    <LoaderCircle
                                        size={18}
                                        className="animate-spin"
                                    />
                                ) : (
                                    <Send size={17} />
                                )}
                            </button>
                        </div>

                        <p className="mt-2 text-center text-[9px] muted-text">
                            WasteWise AI can make mistakes. Verify important information.
                        </p>
                    </form>
                </div>
            )}
        </>
    );
}