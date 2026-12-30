
import React, {
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";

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
  Copy,
  Check,
  ChartPie,
  BarChart3,
  Table2,
  ChevronDown,
  Boxes,
  ArrowUpRight,
  ShieldCheck,
  Menu,
  X,
} from "lucide-react";

import { supabase } from "../lib/supabase";

// =====================================================
// CONSTANTS
// =====================================================

const ACCENT = "#635bff";

const suggestions = [
  {
    icon: AlertTriangle,
    title: "Low stock products",
    description: "Identify products that need replenishment.",
    prompt: "Show me all products that are running low on stock, including their current quantities and reorder levels. Present the results in a table.",
  },
  {
    icon: Package,
    title: "Inventory overview",
    description: "Get a complete inventory summary.",
    prompt: "Give me a complete summary of my current inventory, including total products, stock quantities, low stock and out-of-stock products. Include summary cards and a pie chart.",
  },
  {
    icon: TrendingUp,
    title: "Reorder recommendations",
    description: "Find products that should be reordered.",
    prompt: "Analyze my inventory and recommend which products I should reorder. Include a table with current stock, reorder level and supplier.",
  },
  {
    icon: Sparkles,
    title: "Inventory insights",
    description: "Discover useful business insights.",
    prompt: "Analyze my inventory and provide useful business insights, potential stock problems and practical recommendations. Include relevant charts where appropriate.",
  },
];

// =====================================================
// HELPERS
// =====================================================

function parseAssistantContent(content) {
  if (!content) {
    return {
      answer: "",
      metrics: [],
      charts: [],
      tables: [],
    };
  }

  try {
    const parsed = JSON.parse(content);

    if (
      parsed &&
      typeof parsed === "object" &&
      typeof parsed.answer === "string"
    ) {
      return {
        answer: parsed.answer,
        metrics: Array.isArray(parsed.metrics) ? parsed.metrics : [],
        charts: Array.isArray(parsed.charts) ? parsed.charts : [],
        tables: Array.isArray(parsed.tables) ? parsed.tables : [],
      };
    }
  } catch {
    // Existing plain-text messages are supported.
  }

  return {
    answer: content,
    metrics: [],
    charts: [],
    tables: [],
  };
}

function formatNumber(value) {
  return Number(value || 0).toLocaleString("en-LK", {
    maximumFractionDigits: 2,
  });
}

function formatDate(date) {
  if (!date) return "";

  return new Date(date).toLocaleString("en-LK", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function copyText(text) {
  return navigator.clipboard.writeText(text);
}

// =====================================================
// MARKDOWN-LIKE TEXT RENDERER
// Supports headings, bold, lists and paragraphs.
// =====================================================

function renderInline(text) {
  const parts = String(text).split(/(\*\*.*?\*\*|`.*?`)/g);

  return parts.map((part, index) => {
    if (part.startsWith("**") && part.endsWith("**")) {
      return (
        <strong key={index} className="font-semibold">
          {part.slice(2, -2)}
        </strong>
      );
    }

    if (part.startsWith("`") && part.endsWith("`")) {
      return (
        <code
          key={index}
          className="rounded-md bg-black/5 px-1.5 py-0.5 text-xs"
        >
          {part.slice(1, -1)}
        </code>
      );
    }

    return part;
  });
}

function FormattedAnswer({ content }) {
  const lines = String(content || "").split("\n");

  return (
    <div className="space-y-2.5 text-[13.5px] leading-7 sm:text-sm">
      {lines.map((line, index) => {
        const trimmed = line.trim();

        if (!trimmed) {
          return <div key={index} className="h-1" />;
        }

        if (/^#{1,3}\s/.test(trimmed)) {
          return (
            <h3
              key={index}
              className="pt-2 text-sm font-bold tracking-tight"
            >
              {renderInline(trimmed.replace(/^#{1,3}\s/, ""))}
            </h3>
          );
        }

        if (/^[-*]\s/.test(trimmed)) {
          return (
            <div key={index} className="flex items-start gap-2">
              <span
                className="mt-3 h-1.5 w-1.5 shrink-0 rounded-full"
                style={{ background: ACCENT }}
              />
              <p className="min-w-0 flex-1">
                {renderInline(trimmed.replace(/^[-*]\s/, ""))}
              </p>
            </div>
          );
        }

        if (/^\d+[.)]\s/.test(trimmed)) {
          const number = trimmed.match(/^\d+/)?.[0];

          return (
            <div key={index} className="flex items-start gap-2">
              <span
                className="flex h-5 w-5 shrink-0 items-center justify-center rounded-md text-[10px] font-bold"
                style={{
                  background: "rgba(99,91,255,0.10)",
                  color: ACCENT,
                }}
              >
                {number}
              </span>
              <p className="min-w-0 flex-1">
                {renderInline(trimmed.replace(/^\d+[.)]\s/, ""))}
              </p>
            </div>
          );
        }

        return (
          <p key={index}>
            {renderInline(trimmed)}
          </p>
        );
      })}
    </div>
  );
}

// =====================================================
// SUMMARY METRIC CARDS
// =====================================================

const metricStyles = {
  normal: {
    background: "rgba(99,91,255,0.09)",
    color: "#635bff",
  },
  success: {
    background: "rgba(22,163,74,0.10)",
    color: "#16a34a",
  },
  warning: {
    background: "rgba(217,119,6,0.11)",
    color: "#d97706",
  },
  danger: {
    background: "rgba(220,38,38,0.10)",
    color: "#dc2626",
  },
};

function MetricCards({ metrics }) {
  if (!metrics?.length) return null;

  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-2 lg:grid-cols-4">
      {metrics.map((metric, index) => {
        const style =
          metricStyles[metric.status] || metricStyles.normal;

        return (
          <div
            key={index}
            className="min-w-0 rounded-xl border p-3.5 sm:p-4"
            style={{
              background: "var(--surface)",
              borderColor: "var(--border)",
            }}
          >
            <div className="mb-3 flex items-center justify-between gap-2">
              <span className="truncate text-[11px] font-medium muted-text sm:text-xs">
                {metric.label}
              </span>

              <span
                className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg"
                style={{
                  background: style.background,
                  color: style.color,
                }}
              >
                <TrendingUp size={14} />
              </span>
            </div>

            <p className="break-words text-xl font-bold tracking-tight sm:text-2xl">
              {typeof metric.value === "number"
                ? formatNumber(metric.value)
                : metric.value}
            </p>

            {metric.description && (
              <p className="mt-1 text-[10px] leading-4 muted-text sm:text-xs">
                {metric.description}
              </p>
            )}
          </div>
        );
      })}
    </div>
  );
}

// =====================================================
// PIE CHART
// No external chart library required.
// =====================================================

const chartColors = [
  "#635bff",
  "#16a34a",
  "#f59e0b",
  "#ef4444",
  "#06b6d4",
  "#a855f7",
  "#ec4899",
  "#64748b",
  "#84cc16",
  "#f97316",
];

function PieChartView({ chart }) {
  const data = chart.data || [];

  const total = data.reduce(
    (sum, item) => sum + Math.max(0, Number(item.value) || 0),
    0,
  );

  let currentAngle = 0;

  const segments = data.map((item, index) => {
    const value = Math.max(0, Number(item.value) || 0);

    const percentage = total > 0 ? (value / total) * 100 : 0;

    const start = currentAngle;

    currentAngle += percentage * 3.6;

    return {
      ...item,
      value,
      percentage,
      start,
      end: currentAngle,
      color: chartColors[index % chartColors.length],
    };
  });

  const gradient = segments.length
    ? `conic-gradient(${segments
        .map(
          (item) =>
            `${item.color} ${item.start}deg ${item.end}deg`,
        )
        .join(", ")})`
    : "conic-gradient(#e5e7eb 0deg 360deg)";

  return (
    <div
      className="rounded-xl border p-4 sm:p-5"
      style={{
        background: "var(--surface)",
        borderColor: "var(--border)",
      }}
    >
      <div className="mb-5 flex items-center gap-2">
        <div
          className="flex h-8 w-8 items-center justify-center rounded-lg"
          style={{
            background: "rgba(99,91,255,0.10)",
            color: ACCENT,
          }}
        >
          <ChartPie size={17} />
        </div>

        <div className="min-w-0">
          <h4 className="truncate text-sm font-bold">
            {chart.title}
          </h4>

          {chart.description && (
            <p className="text-xs muted-text">
              {chart.description}
            </p>
          )}
        </div>
      </div>

      {total > 0 ? (
        <div className="flex flex-col items-center gap-6 sm:flex-row sm:justify-around">
          <div
            className="relative h-44 w-44 shrink-0 rounded-full"
            style={{ background: gradient }}
            role="img"
            aria-label={chart.title}
          >
            <div
              className="absolute inset-[28%] flex flex-col items-center justify-center rounded-full"
              style={{ background: "var(--surface)" }}
            >
              <span className="text-xl font-bold">
                {formatNumber(total)}
              </span>
              <span className="text-[10px] muted-text">
                Total
              </span>
            </div>
          </div>

          <div className="w-full space-y-3 sm:max-w-[220px]">
            {segments.map((item, index) => (
              <div key={index} className="flex items-center gap-2">
                <span
                  className="h-3 w-3 shrink-0 rounded-sm"
                  style={{ background: item.color }}
                />

                <div className="min-w-0 flex-1">
                  <div className="flex justify-between gap-2 text-xs">
                    <span className="truncate">
                      {item.label}
                    </span>
                    <strong className="shrink-0">
                      {item.percentage.toFixed(1)}%
                    </strong>
                  </div>

                  <p className="mt-0.5 text-[10px] muted-text">
                    {formatNumber(item.value)}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>
      ) : (
        <p className="py-8 text-center text-sm muted-text">
          No chart data available.
        </p>
      )}
    </div>
  );
}

// =====================================================
// BAR CHART
// =====================================================

function BarChartView({ chart }) {
  const data = chart.data || [];

  const maxValue = Math.max(
    ...data.map((item) => Math.max(0, Number(item.value) || 0)),
    1,
  );

  return (
    <div
      className="rounded-xl border p-4 sm:p-5"
      style={{
        background: "var(--surface)",
        borderColor: "var(--border)",
      }}
    >
      <div className="mb-5 flex items-center gap-2">
        <div
          className="flex h-8 w-8 items-center justify-center rounded-lg"
          style={{
            background: "rgba(99,91,255,0.10)",
            color: ACCENT,
          }}
        >
          <BarChart3 size={17} />
        </div>

        <div className="min-w-0">
          <h4 className="truncate text-sm font-bold">
            {chart.title}
          </h4>

          {chart.description && (
            <p className="text-xs muted-text">
              {chart.description}
            </p>
          )}
        </div>
      </div>

      <div className="space-y-4">
        {data.map((item, index) => {
          const value = Math.max(0, Number(item.value) || 0);

          const percentage = (value / maxValue) * 100;

          return (
            <div key={index}>
              <div className="mb-1.5 flex items-center justify-between gap-3 text-xs">
                <span className="min-w-0 truncate font-medium">
                  {item.label}
                </span>

                <strong className="shrink-0 tabular-nums">
                  {formatNumber(value)}
                </strong>
              </div>

              <div
                className="h-3 overflow-hidden rounded-full"
                style={{
                  background: "var(--surface-secondary)",
                }}
              >
                <div
                  className="h-full rounded-full transition-all duration-700"
                  style={{
                    width: `${percentage}%`,
                    background: chartColors[index % chartColors.length],
                    minWidth: value > 0 ? "3px" : "0",
                  }}
                />
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

// =====================================================
// DATA TABLE
// =====================================================

function DataTable({ table }) {
  const [expanded, setExpanded] = useState(false);

  const columns = table.columns || [];
  const rows = table.rows || [];

  const visibleRows = expanded ? rows : rows.slice(0, 8);

  return (
    <div
      className="overflow-hidden rounded-xl border"
      style={{
        background: "var(--surface)",
        borderColor: "var(--border)",
      }}
    >
      <div className="flex items-center justify-between gap-3 border-b px-4 py-3.5"
        style={{ borderColor: "var(--border)" }}>
        <div className="flex min-w-0 items-center gap-2">
          <div
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg"
            style={{
              background: "rgba(99,91,255,0.10)",
              color: ACCENT,
            }}
          >
            <Table2 size={16} />
          </div>

          <h4 className="truncate text-sm font-bold">
            {table.title}
          </h4>
        </div>

        <span className="shrink-0 text-[10px] muted-text">
          {rows.length} records
        </span>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full min-w-[450px] border-collapse text-left text-xs">
          <thead>
            <tr style={{ background: "var(--surface-secondary)" }}>
              {columns.map((column, index) => (
                <th
                  key={index}
                  className="whitespace-nowrap px-4 py-3 font-semibold muted-text"
                >
                  {column}
                </th>
              ))}
            </tr>
          </thead>

          <tbody>
            {visibleRows.map((row, rowIndex) => (
              <tr
                key={rowIndex}
                className="border-t transition hover:bg-black/[0.02]"
                style={{ borderColor: "var(--border)" }}
              >
                {columns.map((_, colIndex) => (
                  <td
                    key={colIndex}
                    className="max-w-[220px] break-words px-4 py-3"
                  >
                    {row[colIndex] ?? "—"}
                  </td>
                ))}
              </tr>
            ))}

            {rows.length === 0 && (
              <tr>
                <td
                  colSpan={Math.max(columns.length, 1)}
                  className="px-4 py-8 text-center muted-text"
                >
                  No records available.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {rows.length > 8 && (
        <button
          onClick={() => setExpanded((previous) => !previous)}
          className="flex w-full items-center justify-center gap-2 border-t px-4 py-3 text-xs font-semibold transition hover:bg-black/[0.03]"
          style={{ borderColor: "var(--border)", color: ACCENT }}
        >
          {expanded ? "Show less" : `Show all ${rows.length} records`}
          <ChevronDown
            size={14}
            className={expanded ? "rotate-180" : ""}
          />
        </button>
      )}
    </div>
  );
}

// =====================================================
// COMPLETE ASSISTANT RESPONSE
// =====================================================

function AssistantContent({ content }) {
  const response = parseAssistantContent(content);

  return (
    <div className="min-w-0 space-y-4">
      <FormattedAnswer content={response.answer} />

      {response.metrics.length > 0 && (
        <MetricCards metrics={response.metrics} />
      )}

      {response.charts.map((chart, index) => (
        <React.Fragment key={index}>
          {chart.type === "pie" && (
            <PieChartView chart={chart} />
          )}

          {chart.type === "bar" && (
            <BarChartView chart={chart} />
          )}
        </React.Fragment>
      ))}

      {response.tables.map((table, index) => (
        <DataTable key={index} table={table} />
      ))}
    </div>
  );
}

// =====================================================
// MESSAGE ACTIONS
// =====================================================

function MessageActions({ content }) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      const response = parseAssistantContent(content);

      let text = response.answer;

      if (response.metrics.length) {
        text += "\n\nSUMMARY\n";

        response.metrics.forEach((metric) => {
          text += `${metric.label}: ${metric.value}\n`;
        });
      }

      response.tables.forEach((table) => {
        text += `\n${table.title}\n`;
        text += table.columns.join(" | ") + "\n";

        table.rows.forEach((row) => {
          text += row.join(" | ") + "\n";
        });
      });

      await copyText(text);

      setCopied(true);

      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard may be unavailable in some browsers.
    }
  };

  return (
    <button
      onClick={handleCopy}
      title="Copy response"
      className="rounded-lg p-1.5 transition hover:bg-black/5"
    >
      {copied ? (
        <Check size={14} className="text-green-600" />
      ) : (
        <Copy size={14} className="muted-text" />
      )}
    </button>
  );
}

// =====================================================
// MAIN COMPONENT
// =====================================================

export default function AIAssistantPage() {
  const { businessId } = useOutletContext();

  const [conversations, setConversations] = useState([]);
  const [activeConversation, setActiveConversation] = useState(null);
  const [messages, setMessages] = useState([]);

  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [initialLoading, setInitialLoading] = useState(true);

  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);

  const [error, setError] = useState("");

  const bottomRef = useRef(null);
  const inputRef = useRef(null);

  // ---------------------------------------------------
  // LOAD CONVERSATIONS
  // ---------------------------------------------------

  const loadConversations = useCallback(async () => {
    if (!businessId) {
      setInitialLoading(false);
      return;
    }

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

  // ---------------------------------------------------
  // LOAD MESSAGES
  // ---------------------------------------------------

  const loadMessages = useCallback(async (conversationId) => {
    if (!conversationId) {
      setMessages([]);
      return;
    }

    try {
      const { data, error: queryError } = await supabase
        .from("ai_messages")
        .select("id, role, content, created_at")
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
    bottomRef.current?.scrollIntoView({
      behavior: "smooth",
    });
  }, [messages, loading]);

  // ---------------------------------------------------
  // CREATE CONVERSATION
  // ---------------------------------------------------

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

  // ---------------------------------------------------
  // OPEN CONVERSATION
  // ---------------------------------------------------

  async function openConversation(conversation) {
    setError("");
    setActiveConversation(conversation);
    setMobileSidebarOpen(false);

    await loadMessages(conversation.id);
  }

  // ---------------------------------------------------
  // NEW CONVERSATION
  // ---------------------------------------------------

  function startNewConversation() {
    setActiveConversation(null);
    setMessages([]);
    setInput("");
    setError("");
    setMobileSidebarOpen(false);

    inputRef.current?.focus();
  }

  // ---------------------------------------------------
  // DELETE CONVERSATION
  // ---------------------------------------------------

  async function deleteConversation(conversationId) {
    const confirmed = window.confirm(
      "Are you sure you want to delete this conversation?",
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
        previous.filter((item) => item.id !== conversationId),
      );

      if (activeConversation?.id === conversationId) {
        startNewConversation();
      }
    } catch (err) {
      setError(err.message || "Unable to delete conversation.");
    }
  }

  // ---------------------------------------------------
  // SEND MESSAGE
  // ---------------------------------------------------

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

          if (response?.error) {
            details = response.error;
          }
        } catch {
          // Keep original error.
        }

        throw new Error(
          details || "Unable to contact the AI assistant.",
        );
      }

      if (!data?.success) {
        throw new Error(
          data?.error || "The AI assistant could not respond.",
        );
      }

      // The Edge Function saves the structured response.
      await loadMessages(conversation.id);
      await loadConversations();

    } catch (err) {
      setError(
        err.message || "Something went wrong. Please try again.",
      );

      setInput(message);
    } finally {
      setLoading(false);
      inputRef.current?.focus();
    }
  }

  // ---------------------------------------------------
  // REFRESH
  // ---------------------------------------------------

  async function refreshChat() {
    setError("");

    if (activeConversation) {
      await loadMessages(activeConversation.id);
    } else {
      await loadConversations();
    }
  }

  // ---------------------------------------------------
  // SIDEBAR CONTENT
  // ---------------------------------------------------

  const conversationSidebar = (
    <aside
      className="flex h-full w-full flex-col border-r"
      style={{
        background: "var(--surface-secondary)",
        borderColor: "var(--border)",
      }}
    >
      <div
        className="flex items-center justify-between border-b p-4"
        style={{ borderColor: "var(--border)" }}
      >
        <div className="flex items-center gap-2">
          <div
            className="flex h-9 w-9 items-center justify-center rounded-xl text-white"
            style={{ background: ACCENT }}
          >
            <Sparkles size={18} />
          </div>

          <div>
            <p className="text-sm font-bold">WasteWise AI</p>
            <p className="text-[10px] muted-text">
              Inventory intelligence
            </p>
          </div>
        </div>

        <button
          onClick={() => setMobileSidebarOpen(false)}
          className="rounded-lg p-2 lg:hidden"
        >
          <X size={18} />
        </button>
      </div>

      <div className="border-b p-4" style={{ borderColor: "var(--border)" }}>
        <button
          onClick={startNewConversation}
          className="flex w-full items-center justify-center gap-2 rounded-xl px-4 py-3 text-sm font-semibold text-white transition hover:opacity-90"
          style={{
            background: ACCENT,
            boxShadow: "0 4px 12px rgba(99,91,255,0.18)",
          }}
        >
          <Plus size={18} />
          New conversation
        </button>
      </div>

      <div className="flex-1 overflow-y-auto p-3">
        <p className="mb-3 px-2 text-[10px] font-bold uppercase tracking-widest muted-text">
          Recent conversations
        </p>

        {conversations.length === 0 ? (
          <div className="px-3 py-8 text-center">
            <MessageSquare
              size={25}
              className="mx-auto mb-2 opacity-30"
            />

            <p className="text-xs muted-text">
              No conversations yet.
            </p>
          </div>
        ) : (
          <div className="space-y-1">
            {conversations.map((conversation) => (
              <div
                key={conversation.id}
                className="group flex items-center gap-1 rounded-xl transition"
                style={{
                  background:
                    activeConversation?.id === conversation.id
                      ? "var(--surface)"
                      : "transparent",
                }}
              >
                <button
                  onClick={() => openConversation(conversation)}
                  className="flex min-w-0 flex-1 items-center gap-2.5 px-3 py-3 text-left text-xs"
                >
                  <MessageSquare
                    size={15}
                    className="shrink-0 muted-text"
                  />

                  <span className="truncate font-medium">
                    {conversation.title}
                  </span>
                </button>

                <button
                  onClick={() => deleteConversation(conversation.id)}
                  title="Delete conversation"
                  className="mr-2 rounded-lg p-1.5 opacity-0 transition hover:bg-red-50 hover:text-red-500 group-hover:opacity-100"
                >
                  <Trash2 size={14} />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      <div
        className="border-t p-4"
        style={{ borderColor: "var(--border)" }}
      >
        <div className="flex items-center gap-2">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg"
            style={{
              background: "rgba(99,91,255,0.10)",
              color: ACCENT,
            }}>
            <ShieldCheck size={16} />
          </div>

          <div>
            <p className="text-xs font-semibold">
              Business protected
            </p>
            <p className="text-[10px] muted-text">
              Secure inventory access
            </p>
          </div>
        </div>

        <div className="mt-4 flex items-center gap-2 text-[10px] muted-text">
          <Sparkles size={13} />
          Powered by Google Gemini
        </div>
      </div>
    </aside>
  );

  // ---------------------------------------------------
  // INITIAL LOADING
  // ---------------------------------------------------

  if (initialLoading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <div className="text-center">
          <LoaderCircle
            size={30}
            className="mx-auto mb-3 animate-spin"
            style={{ color: ACCENT }}
          />

          <p className="text-sm muted-text">
            Preparing your AI assistant...
          </p>
        </div>
      </div>
    );
  }

  // ---------------------------------------------------
  // MAIN UI
  // ---------------------------------------------------

  return (
    <div
      className="relative flex overflow-hidden rounded-2xl border"
      style={{
        height: "calc(100dvh - 145px)",
        minHeight: "550px",
        background: "var(--surface)",
        borderColor: "var(--border)",
        color: "var(--text)",
      }}
    >
      {/* DESKTOP SIDEBAR */}

      {sidebarOpen && (
        <div className="hidden w-72 shrink-0 lg:block">
          {conversationSidebar}
        </div>
      )}

      {/* MOBILE SIDEBAR */}

      {mobileSidebarOpen && (
        <div className="absolute inset-0 z-30 lg:hidden">
          <button
            onClick={() => setMobileSidebarOpen(false)}
            className="absolute inset-0 bg-black/40"
            aria-label="Close conversation menu"
          />

          <div
            className="absolute inset-y-0 left-0 w-[min(85%,320px)] shadow-2xl"
            style={{ background: "var(--surface-secondary)" }}
          >
            {conversationSidebar}
          </div>
        </div>
      )}

      {/* MAIN CHAT */}

      <section className="flex min-w-0 flex-1 flex-col">
        {/* HEADER */}

        <header
          className="flex shrink-0 items-center justify-between gap-3 border-b px-3 py-3.5 sm:px-5"
          style={{ borderColor: "var(--border)" }}
        >
          <div className="flex min-w-0 items-center gap-2.5 sm:gap-3">
            <button
              onClick={() => {
                if (window.innerWidth < 1024) {
                  setMobileSidebarOpen(true);
                } else {
                  setSidebarOpen((previous) => !previous);
                }
              }}
              className="rounded-lg p-2 transition hover:bg-black/5"
              title="Toggle sidebar"
            >
              {sidebarOpen ? (
                <PanelLeftClose size={19} className="hidden lg:block" />
              ) : (
                <PanelLeftOpen size={19} className="hidden lg:block" />
              )}

              <Menu size={19} className="lg:hidden" />
            </button>

            <div
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-white"
              style={{
                background: ACCENT,
                boxShadow: "0 3px 10px rgba(99,91,255,0.20)",
              }}
            >
              <Bot size={22} />
            </div>

            <div className="min-w-0">
              <h2 className="truncate text-sm font-bold sm:text-base">
                AI Inventory Assistant
              </h2>

              <div className="flex items-center gap-1.5 text-[10px] muted-text sm:text-xs">
                <span className="h-1.5 w-1.5 rounded-full bg-green-500" />
                Gemini · Inventory intelligence
              </div>
            </div>
          </div>

          <button
            onClick={refreshChat}
            className="rounded-lg p-2 transition hover:bg-black/5"
            title="Refresh conversation"
          >
            <RefreshCw size={17} />
          </button>
        </header>

        {/* CHAT BODY */}

        <div className="flex-1 overflow-y-auto px-3 py-5 sm:px-6 sm:py-7">
          {messages.length === 0 && (
            <div className="mx-auto flex min-h-full max-w-3xl flex-col justify-center">
              <div className="mb-7 text-center">
                <div
                  className="mx-auto mb-5 flex h-16 w-16 items-center justify-center rounded-2xl text-white"
                  style={{
                    background: ACCENT,
                    boxShadow: "0 8px 24px rgba(99,91,255,0.20)",
                  }}
                >
                  <Sparkles size={29} />
                </div>

                <div className="mb-2 flex items-center justify-center gap-2">
                  <span
                    className="rounded-full px-2.5 py-1 text-[10px] font-semibold"
                    style={{
                      background: "rgba(99,91,255,0.10)",
                      color: ACCENT,
                    }}
                  >
                    SMART INVENTORY INTELLIGENCE
                  </span>
                </div>

                <h1 className="mb-3 text-2xl font-bold tracking-tight sm:text-3xl">
                  Your business, understood.
                </h1>

                <p className="mx-auto max-w-lg text-sm leading-7 muted-text">
                  Ask questions about your products, stock levels,
                  inventory movements and business performance.
                  Get clear insights, professional reports and
                  visual summaries powered by your real inventory data.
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
                      className="group rounded-xl border p-4 text-left transition duration-200 hover:-translate-y-0.5 hover:shadow-md"
                      style={{
                        background: "var(--surface)",
                        borderColor: "var(--border)",
                      }}
                    >
                      <div
                        className="mb-3 flex h-9 w-9 items-center justify-center rounded-xl transition group-hover:scale-105"
                        style={{
                          background: "rgba(99,91,255,0.10)",
                          color: ACCENT,
                        }}
                      >
                        <Icon size={18} />
                      </div>

                      <p className="mb-1 text-sm font-bold">
                        {item.title}
                      </p>

                      <p className="text-xs leading-5 muted-text">
                        {item.description}
                      </p>

                      <div
                        className="mt-3 flex items-center gap-1 text-[11px] font-semibold"
                        style={{ color: ACCENT }}
                      >
                        Ask AI
                        <ArrowUpRight size={13} />
                      </div>
                    </button>
                  );
                })}
              </div>

              <div
                className="mt-6 flex flex-wrap items-center justify-center gap-4 text-[10px] muted-text"
              >
                <span className="flex items-center gap-1.5">
                  <ChartPie size={13} />
                  Visual reports
                </span>

                <span className="flex items-center gap-1.5">
                  <BarChart3 size={13} />
                  Data analysis
                </span>

                <span className="flex items-center gap-1.5">
                  <Table2 size={13} />
                  Smart tables
                </span>
              </div>
            </div>
          )}

          {/* MESSAGE LIST */}

          {messages.length > 0 && (
            <div className="mx-auto max-w-4xl space-y-7">
              {messages.map((message) => {
                const isUser = message.role === "user";

                return (
                  <div
                    key={message.id}
                    className={`flex min-w-0 gap-3 ${
                      isUser ? "justify-end" : "justify-start"
                    }`}
                  >
                    {!isUser && (
                      <div
                        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-white"
                        style={{ background: ACCENT }}
                      >
                        <Bot size={19} />
                      </div>
                    )}

                    <div
                      className={`min-w-0 ${
                        isUser
                          ? "max-w-[88%] sm:max-w-[75%]"
                          : "w-full max-w-[calc(100%-48px)]"
                      }`}
                    >
                      <div
                        className={`mb-1.5 flex items-center gap-2 ${
                          isUser ? "justify-end" : "justify-between"
                        }`}
                      >
                        <div className="flex items-center gap-1.5">
                          {!isUser && (
                            <>
                              <span className="text-xs font-bold">
                                WasteWise AI
                              </span>

                              <span
                                className="rounded-full px-1.5 py-0.5 text-[9px] font-semibold"
                                style={{
                                  background: "rgba(99,91,255,0.10)",
                                  color: ACCENT,
                                }}
                              >
                                ASSISTANT
                              </span>
                            </>
                          )}

                          {isUser && (
                            <span className="text-xs font-semibold muted-text">
                              You
                            </span>
                          )}
                        </div>

                        {!isUser && (
                          <MessageActions content={message.content} />
                        )}
                      </div>

                      <div
                        className="min-w-0 rounded-2xl p-3.5 sm:p-4"
                        style={{
                          background: isUser
                            ? ACCENT
                            : "var(--surface-secondary)",

                          color: isUser
                            ? "#ffffff"
                            : "var(--text)",

                          border: isUser
                            ? "none"
                            : "1px solid var(--border)",

                          borderTopRightRadius: isUser ? "5px" : undefined,
                          borderTopLeftRadius: isUser ? undefined : "5px",
                        }}
                      >
                        {isUser ? (
                          <div className="whitespace-pre-wrap break-words text-sm leading-6">
                            {message.content}
                          </div>
                        ) : (
                          <AssistantContent content={message.content} />
                        )}
                      </div>

                      <p
                        className={`mt-1.5 text-[10px] muted-text ${
                          isUser ? "text-right" : "text-left"
                        }`}
                      >
                        {formatDate(message.created_at)}
                      </p>
                    </div>

                    {isUser && (
                      <div
                        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border"
                        style={{
                          borderColor: "var(--border)",
                          background: "var(--surface-secondary)",
                        }}
                      >
                        <User size={18} />
                      </div>
                    )}
                  </div>
                );
              })}

              {/* LOADING INDICATOR */}

              {loading && (
                <div className="flex items-start gap-3">
                  <div
                    className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-white"
                    style={{ background: ACCENT }}
                  >
                    <Bot size={19} />
                  </div>

                  <div>
                    <p className="mb-2 text-xs font-bold">
                      WasteWise AI
                    </p>

                    <div
                      className="flex items-center gap-3 rounded-xl border px-4 py-3"
                      style={{
                        background: "var(--surface-secondary)",
                        borderColor: "var(--border)",
                      }}
                    >
                      <LoaderCircle
                        size={17}
                        className="animate-spin"
                        style={{ color: ACCENT }}
                      />

                      <div>
                        <p className="text-xs font-semibold">
                          Analyzing your inventory
                        </p>
                        <p className="mt-0.5 text-[10px] muted-text">
                          Preparing insights and reports...
                        </p>
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* ERROR MESSAGE */}

          {error && (
            <div
              className="mx-auto mt-4 flex max-w-3xl items-start gap-2 rounded-xl border p-3 text-sm"
              style={{
                background: "rgba(220,38,38,0.07)",
                borderColor: "rgba(220,38,38,0.25)",
                color: "#dc2626",
              }}
            >
              <AlertTriangle size={17} className="mt-0.5 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <div ref={bottomRef} />
        </div>

        {/* MESSAGE INPUT */}

        <div
          className="shrink-0 border-t p-3 sm:px-6 sm:py-4"
          style={{
            borderColor: "var(--border)",
            background: "var(--surface)",
          }}
        >
          <form
            onSubmit={sendMessage}
            className="mx-auto flex max-w-4xl items-end gap-2 rounded-2xl border p-2 transition focus-within:border-indigo-400 focus-within:shadow-sm"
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
                if (
                  event.key === "Enter" &&
                  !event.shiftKey &&
                  !event.nativeEvent.isComposing
                ) {
                  event.preventDefault();
                  sendMessage(event);
                }
              }}
              placeholder="Ask anything about your inventory..."
              rows={1}
              maxLength={4000}
              className="max-h-32 min-h-11 flex-1 resize-y bg-transparent px-3 py-3 text-sm outline-none"
              disabled={loading}
            />

            <button
              type="submit"
              disabled={!input.trim() || loading || !businessId}
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-white transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-40"
              style={{
                background: ACCENT,
              }}
              title="Send message"
            >
              {loading ? (
                <LoaderCircle size={19} className="animate-spin" />
              ) : (
                <Send size={19} />
              )}
            </button>
          </form>

          <div className="mx-auto mt-2 flex max-w-4xl items-center justify-between gap-2">
            <p className="text-[10px] muted-text">
              Enter to send · Shift + Enter for a new line
            </p>

            <p className="text-[10px] muted-text">
              {input.length}/4000
            </p>
          </div>

          <p className="mt-2 text-center text-[10px] muted-text">
            <ShieldCheck size={11} className="mr-1 inline" />
            AI-generated insights may contain errors. Verify important
            inventory decisions before acting.
          </p>
        </div>
      </section>
    </div>
  );
}
