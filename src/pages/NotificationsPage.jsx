
import { useCallback, useEffect, useState } from "react";
import {
  Bell,
  Users,
  CheckCheck,
  Check,
  Clock,
  RefreshCw,
  AlertCircle,
  LoaderCircle,
  Inbox,
} from "lucide-react";

import { supabase } from "../lib/supabase";

function formatRole(role) {
  return String(role || "")
    .replaceAll("_", " ")
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
}

function formatDate(date) {
  if (!date) return "";

  const value = new Date(date);

  if (Number.isNaN(value.getTime())) return "";

  return new Intl.DateTimeFormat("en-LK", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(value);
}

function getRelativeTime(date) {
  if (!date) return "";

  const timestamp = new Date(date).getTime();

  if (Number.isNaN(timestamp)) return "";

  const difference = Math.max(0, Date.now() - timestamp);

  const minutes = Math.floor(difference / 60000);
  const hours = Math.floor(difference / 3600000);
  const days = Math.floor(difference / 86400000);

  if (minutes < 1) return "Just now";
  if (minutes < 60) return `${minutes} min ago`;
  if (hours < 24) return `${hours} hr ago`;
  if (days < 7) return `${days} days ago`;

  return formatDate(date);
}

function NotificationIcon({ type }) {
  if (type === "employee_joined") {
    return (
      <div className="w-12 h-12 rounded-xl bg-blue-500/10 text-blue-500 flex items-center justify-center shrink-0">
        <Users size={22} />
      </div>
    );
  }

  return (
    <div className="w-12 h-12 rounded-xl bg-[var(--surface-secondary)] muted-text flex items-center justify-center shrink-0">
      <Bell size={22} />
    </div>
  );
}

export default function NotificationsPage() {
  const [user, setUser] = useState(null);
  const [isAdmin, setIsAdmin] = useState(false);

  const [notifications, setNotifications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [updatingId, setUpdatingId] = useState(null);
  const [markingAll, setMarkingAll] = useState(false);

  const unreadCount = notifications.filter(
    (notification) => !notification.is_read
  ).length;

  const loadNotifications = useCallback(async (userId) => {
    if (!userId) return;

    const { data, error: fetchError } = await supabase
      .from("notifications")
      .select(
        "id, business_id, recipient_id, actor_id, type, title, message, is_read, metadata, created_at"
      )
      .eq("recipient_id", userId)
      .order("created_at", { ascending: false })
      .limit(100);

    if (fetchError) throw fetchError;

    // Read notification preferences saved in Settings.
    const savedPreferences = localStorage.getItem(
      "inventory-notifications"
    );

    const preferences = savedPreferences
      ? JSON.parse(savedPreferences)
      : {
        system: true,
        stock: true,
        orders: true,
        updates: true,
      };

    // Hide all notifications when system notifications are disabled.
    if (!preferences.system) {
      setNotifications([]);
      return;
    }

    // Filter notifications according to their category.
    const filteredNotifications = (data || []).filter(
      (notification) => {
        const type = String(notification.type || "").toLowerCase();

        if (
          type.includes("stock") ||
          type.includes("inventory") ||
          type.includes("low_stock")
        ) {
          return preferences.stock;
        }

        if (
          type.includes("purchase") ||
          type.includes("order")
        ) {
          return preferences.orders;
        }

        if (
          type.includes("update")
        ) {
          return preferences.updates;
        }

        // Other notifications, including employee_joined.
        return true;
      }
    );

    setNotifications(filteredNotifications);
  }, []);

  useEffect(() => {
    let mounted = true;
    let channel = null;

    async function initialize() {
      try {
        setLoading(true);
        setError("");

        const {
          data: { user: currentUser },
          error: authError,
        } = await supabase.auth.getUser();

        if (authError) throw authError;

        if (!currentUser) {
          throw new Error("Please log in to view notifications.");
        }

        const { data: profile, error: profileError } = await supabase
          .from("profiles")
          .select("role")
          .eq("id", currentUser.id)
          .single();

        if (profileError) throw profileError;

        if (!mounted) return;

        setUser(currentUser);
        setIsAdmin(profile?.role === "admin");

        if (profile?.role !== "admin") {
          setNotifications([]);
          return;
        }

        await loadNotifications(currentUser.id);

        if (!mounted) return;

        channel = supabase
          .channel(`notifications-page-${currentUser.id}`)
          .on(
            "postgres_changes",
            {
              event: "*",
              schema: "public",
              table: "notifications",
              filter: `recipient_id=eq.${currentUser.id}`,
            },
            () => {
              loadNotifications(currentUser.id).catch((err) => {
                console.error("Notification refresh error:", err);
              });
            }
          )
          .subscribe();
      } catch (err) {
        console.error("Notifications initialization error:", err);

        if (mounted) {
          setError(err.message || "Unable to load notifications.");
        }
      } finally {
        if (mounted) setLoading(false);
      }
    }

    initialize();

    return () => {
      mounted = false;

      if (channel) {
        supabase.removeChannel(channel);
      }
    };
  }, [loadNotifications]);

  useEffect(() => {
    function handleSettingsUpdated() {
      if (user?.id) {
        loadNotifications(user.id).catch((error) => {
          console.error(
            "Unable to apply notification preferences:",
            error
          );
        });
      }
    }

    window.addEventListener(
      "notification-settings-updated",
      handleSettingsUpdated
    );

    return () => {
      window.removeEventListener(
        "notification-settings-updated",
        handleSettingsUpdated
      );
    };
  }, [user, loadNotifications]);

  async function markAsRead(notificationId) {
    if (!user || updatingId) return;

    setUpdatingId(notificationId);
    setError("");

    try {
      const { error: updateError } = await supabase
        .from("notifications")
        .update({ is_read: true })
        .eq("id", notificationId)
        .eq("recipient_id", user.id)
        .eq("is_read", false);

      if (updateError) throw updateError;

      setNotifications((previous) =>
        previous.map((notification) =>
          notification.id === notificationId
            ? { ...notification, is_read: true }
            : notification
        )
      );
    } catch (err) {
      console.error("Mark notification as read error:", err);
      setError(err.message || "Unable to update notification.");
    } finally {
      setUpdatingId(null);
    }
  }

  async function markAllAsRead() {
    if (!user || unreadCount === 0 || markingAll) return;

    setMarkingAll(true);
    setError("");

    try {
      const { error: updateError } = await supabase
        .from("notifications")
        .update({ is_read: true })
        .eq("recipient_id", user.id)
        .eq("is_read", false);

      if (updateError) throw updateError;

      setNotifications((previous) =>
        previous.map((notification) => ({
          ...notification,
          is_read: true,
        }))
      );
    } catch (err) {
      console.error("Mark all notifications as read error:", err);
      setError(err.message || "Unable to update notifications.");
    } finally {
      setMarkingAll(false);
    }
  }

  async function refreshNotifications() {
    if (!user) return;

    try {
      setError("");
      await loadNotifications(user.id);
    } catch (err) {
      setError(err.message || "Unable to refresh notifications.");
    }
  }

  return (
    <div className="space-y-6">
      {/* Page heading */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <div className="w-10 h-10 rounded-xl bg-blue-500/10 text-blue-500 flex items-center justify-center">
              <Bell size={21} />
            </div>

            <div>
              <h1 className="text-2xl font-bold">
                Notifications
              </h1>

              <p className="text-sm muted-text mt-0.5">
                Stay updated with your business activities.
              </p>
            </div>
          </div>
        </div>

        {isAdmin && (
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={refreshNotifications}
              disabled={loading}
              className="secondary-button flex items-center gap-2"
            >
              <RefreshCw
                size={16}
                className={loading ? "animate-spin" : ""}
              />
              Refresh
            </button>

            <button
              type="button"
              onClick={markAllAsRead}
              disabled={unreadCount === 0 || markingAll}
              className="primary-button flex items-center gap-2 disabled:opacity-50"
            >
              {markingAll ? (
                <LoaderCircle size={16} className="animate-spin" />
              ) : (
                <CheckCheck size={16} />
              )}

              Mark all as read
            </button>
          </div>
        )}
      </div>

      {/* Error */}
      {error && (
        <div className="flex items-start gap-3 rounded-xl border border-red-500/30 bg-red-500/10 p-4 text-red-500">
          <AlertCircle size={19} className="mt-0.5 shrink-0" />

          <p className="text-sm">{error}</p>
        </div>
      )}

      {/* Loading */}
      {loading ? (
        <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-12 flex flex-col items-center justify-center">
          <LoaderCircle
            size={32}
            className="animate-spin text-blue-500"
          />

          <p className="text-sm muted-text mt-3">
            Loading notifications...
          </p>
        </div>
      ) : !isAdmin ? (
        <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-10 text-center">
          <div className="w-14 h-14 mx-auto rounded-2xl bg-[var(--surface-secondary)] flex items-center justify-center muted-text">
            <Bell size={26} />
          </div>

          <h2 className="font-semibold mt-4">
            No notifications available
          </h2>

          <p className="text-sm muted-text mt-1">
            Employee-joining notifications are available to your business Admin.
          </p>
        </div>
      ) : (
        <>
          {/* Summary cards */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5">
              <p className="text-sm muted-text">
                Total notifications
              </p>

              <p className="text-2xl font-bold mt-2">
                {notifications.length}
              </p>
            </div>

            <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5">
              <p className="text-sm muted-text">
                Unread notifications
              </p>

              <p className="text-2xl font-bold text-blue-500 mt-2">
                {unreadCount}
              </p>
            </div>

            <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5">
              <p className="text-sm muted-text">
                Read notifications
              </p>

              <p className="text-2xl font-bold mt-2">
                {notifications.length - unreadCount}
              </p>
            </div>
          </div>

          {/* Notification list */}
          <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] overflow-hidden">
            <div className="p-5 border-b border-[var(--border)] flex items-center justify-between gap-3">
              <div>
                <h2 className="font-semibold">
                  Recent activity
                </h2>

                <p className="text-xs muted-text mt-1">
                  Your latest business notifications
                </p>
              </div>

              <span className="text-xs muted-text">
                {notifications.length} notifications
              </span>
            </div>

            {notifications.length === 0 ? (
              <div className="p-12 text-center">
                <div className="w-16 h-16 mx-auto rounded-2xl bg-[var(--surface-secondary)] flex items-center justify-center muted-text">
                  <Inbox size={30} />
                </div>

                <h3 className="font-semibold mt-4">
                  You're all caught up!
                </h3>

                <p className="text-sm muted-text mt-1">
                  New business notifications will appear here.
                </p>
              </div>
            ) : (
              <div className="divide-y divide-[var(--border)]">
                {notifications.map((notification) => {
                  const employeeName =
                    notification.metadata?.employee_name;

                  const employeeRole =
                    notification.metadata?.employee_role;

                  return (
                    <div
                      key={notification.id}
                      className={`p-5 flex flex-col sm:flex-row sm:items-start gap-4 transition-colors ${notification.is_read
                        ? "bg-[var(--surface)]"
                        : "bg-blue-500/[0.045]"
                        }`}
                    >
                      <NotificationIcon type={notification.type} />

                      <div className="flex-1 min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="font-semibold text-sm">
                            {notification.title}
                          </h3>

                          {!notification.is_read && (
                            <span className="text-[10px] font-semibold px-2 py-1 rounded-full bg-blue-500/10 text-blue-500">
                              UNREAD
                            </span>
                          )}
                        </div>

                        <p className="text-sm muted-text mt-1 leading-6">
                          {notification.message}
                        </p>

                        {notification.type === "employee_joined" && (
                          <div className="mt-3 flex flex-wrap items-center gap-2">
                            {employeeName && (
                              <span className="text-xs px-2.5 py-1 rounded-lg bg-[var(--surface-secondary)] font-medium">
                                {employeeName}
                              </span>
                            )}

                            {employeeRole && (
                              <span className="text-xs px-2.5 py-1 rounded-lg bg-blue-500/10 text-blue-500 font-medium">
                                {formatRole(employeeRole)}
                              </span>
                            )}
                          </div>
                        )}

                        <div className="flex flex-wrap items-center gap-3 mt-3 text-xs muted-text">
                          <span className="flex items-center gap-1">
                            <Clock size={13} />
                            {getRelativeTime(notification.created_at)}
                          </span>

                          <span>
                            {formatDate(notification.created_at)}
                          </span>
                        </div>
                      </div>

                      {!notification.is_read && (
                        <button
                          type="button"
                          onClick={() => markAsRead(notification.id)}
                          disabled={updatingId === notification.id}
                          className="secondary-button flex items-center justify-center gap-2 text-xs shrink-0 disabled:opacity-50"
                          title="Mark as read"
                        >
                          {updatingId === notification.id ? (
                            <LoaderCircle
                              size={15}
                              className="animate-spin"
                            />
                          ) : (
                            <Check size={15} />
                          )}

                          Mark as read
                        </button>
                      )}

                      {notification.is_read && (
                        <span className="text-xs muted-text flex items-center gap-1 shrink-0">
                          <CheckCheck size={15} />
                          Read
                        </span>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}
