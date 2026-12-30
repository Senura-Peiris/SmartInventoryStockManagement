
import { useCallback, useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";

import {
  Search,
  Sun,
  Moon,
  Bell,
  Menu,
  User,
  Settings,
  LogOut,
  ChevronDown,
  LoaderCircle,
  Users,
  CheckCheck,
  Check,
  Clock,
  Inbox,
  ExternalLink,
  X,
} from "lucide-react";

import { useTheme } from "../../app/providers/ThemeProvider";
import { supabase } from "../../lib/supabase";

function formatRole(role) {
  return String(role || "")
    .replaceAll("_", " ")
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
}

function relativeTime(date) {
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

  return new Intl.DateTimeFormat("en-LK", {
    dateStyle: "medium",
  }).format(new Date(date));
}

function Topbar({ onMenuClick }) {
  const { theme, toggleTheme } = useTheme();
  const navigate = useNavigate();

  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [notificationOpen, setNotificationOpen] = useState(false);

  const [profile, setProfile] = useState(null);
  const [signingOut, setSigningOut] = useState(false);

  const [notifications, setNotifications] = useState([]);
  const [notificationLoading, setNotificationLoading] = useState(false);
  const [markingAll, setMarkingAll] = useState(false);

  const dropdownRef = useRef(null);
  const notificationRef = useRef(null);

  const unreadCount = notifications.filter(
    (notification) => !notification.is_read
  ).length;

  const [notificationStatus, setNotificationStatus] = useState(() => {
    try {
      const saved = JSON.parse(
        localStorage.getItem("inventory-notifications")
      );

      return saved?.system === false;
    } catch {
      return false;
    }
  });
  const [showNotificationAlert, setShowNotificationAlert] =
    useState(() => {
      try {
        const saved = JSON.parse(
          localStorage.getItem("inventory-notifications")
        );

        return saved?.system === false;
      } catch {
        return false;
      }
    });

  // Load notifications for the logged-in user.
  const loadNotifications = useCallback(async (userId) => {
    if (!userId) return;

    let preferences = {
      system: true,
      stock: true,
      orders: true,
      updates: false,
    };

    try {
      const saved = localStorage.getItem("inventory-notifications");

      if (saved) {
        preferences = {
          ...preferences,
          ...JSON.parse(saved),
        };
      }
    } catch (error) {
      console.error("Unable to read notification preferences:", error);
    }

    if (!preferences.system) {
      setNotifications([]);
      return;
    }

    const { data, error } = await supabase
      .from("notifications")
      .select("id, title, message, type, is_read, metadata, created_at")
      .eq("recipient_id", userId)
      .order("created_at", { ascending: false })
      .limit(8);

    if (error) throw error;

    const filteredNotifications = (data || []).filter((notification) => {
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

      if (type.includes("update")) {
        return preferences.updates;
      }

      return true;
    });

    setNotifications(filteredNotifications);
  }, []);

  // Load profile and subscribe to notification changes.
  useEffect(() => {
    let mounted = true;
    let notificationChannel = null;

    async function initializeTopbar() {
      try {
        const {
          data: { user },
          error: authError,
        } = await supabase.auth.getUser();

        if (authError) throw authError;
        if (!user) return;

        const { data, error } = await supabase
          .from("profiles")
          .select("full_name, company_name, role, avatar_url")
          .eq("id", user.id)
          .single();

        if (error) throw error;

        if (!mounted) return;

        setProfile({
          ...data,
          email: user.email,
          id: user.id,
        });

        // Notifications are created for Admin recipients.
        if (data.role === "admin") {
          setNotificationLoading(true);

          try {
            await loadNotifications(user.id);
          } finally {
            if (mounted) setNotificationLoading(false);
          }

          if (!mounted) return;

          notificationChannel = supabase
            .channel(`topbar-notifications-${user.id}`)
            .on(
              "postgres_changes",
              {
                event: "*",
                schema: "public",
                table: "notifications",
                filter: `recipient_id=eq.${user.id}`,
              },
              () => {
                loadNotifications(user.id).catch((err) => {
                  console.error(
                    "Topbar notification refresh error:",
                    err
                  );
                });
              }
            )
            .subscribe();
        } else {
          setNotifications([]);
        }
      } catch (error) {
        console.error("Unable to initialize topbar:", error);
      }
    }

    initializeTopbar();

    return () => {
      mounted = false;

      if (notificationChannel) {
        supabase.removeChannel(notificationChannel);
      }
    };
  }, [loadNotifications]);

  // Handle notification preference changes.
  useEffect(() => {
    function handleNotificationSettingsUpdated(event) {
      const preferences = event.detail?.notifications || {};

      const disabled = preferences.system === false;

      setNotificationStatus(disabled);
      if (!disabled && profile?.id) {
        loadNotifications(profile.id).catch(console.error);
      }

      if (disabled) {
        setShowNotificationAlert(true);
        setNotifications([]);
      } else {
        setShowNotificationAlert(false);

        if (profile?.id) {
          loadNotifications(profile.id).catch((error) => {
            console.error("Unable to refresh notifications:", error);
          });
        }
      }
    }

    function handleStorageChange(event) {
      if (event.key === "inventory-notifications") {
        try {
          const preferences = JSON.parse(event.newValue || "{}");
          const disabled = preferences.system === false;

          setNotificationStatus(disabled);
          if (!disabled && profile?.id) {
            loadNotifications(profile.id).catch(console.error);
          }
          setShowNotificationAlert(disabled);
        } catch {
          setNotificationStatus(false);
          setShowNotificationAlert(false);
        }
      }
    }

    window.addEventListener(
      "notification-settings-updated",
      handleNotificationSettingsUpdated
    );

    window.addEventListener("storage", handleStorageChange);

    return () => {
      window.removeEventListener(
        "notification-settings-updated",
        handleNotificationSettingsUpdated
      );

      window.removeEventListener("storage", handleStorageChange);
    };
  }, []);

  // Automatically dismiss the notification alert after 5 seconds.
  useEffect(() => {
    if (!showNotificationAlert) return;

    const timer = setTimeout(() => {
      setShowNotificationAlert(false);
    }, 5000);

    return () => clearTimeout(timer);
  }, [showNotificationAlert]);


  // Refresh the Topbar when the Profile page saves changes.
  useEffect(() => {
    function handleProfileUpdated(event) {
      setProfile((previous) => ({
        ...previous,
        ...event.detail,
      }));
    }

    window.addEventListener("profile-updated", handleProfileUpdated);

    return () => {
      window.removeEventListener(
        "profile-updated",
        handleProfileUpdated
      );
    };
  }, []);


  // Close dropdowns when clicking outside.
  useEffect(() => {
    function handleOutsideClick(event) {
      if (
        dropdownRef.current &&
        !dropdownRef.current.contains(event.target)
      ) {
        setDropdownOpen(false);
      }

      if (
        notificationRef.current &&
        !notificationRef.current.contains(event.target)
      ) {
        setNotificationOpen(false);
      }
    }

    document.addEventListener("mousedown", handleOutsideClick);

    return () => {
      document.removeEventListener(
        "mousedown",
        handleOutsideClick
      );
    };
  }, []);

  function handleProfileClick() {
    setDropdownOpen(false);
    navigate("/profile");
  }

  async function handleSignOut() {
    setSigningOut(true);

    try {
      const { error } = await supabase.auth.signOut();

      if (error) throw error;

      setDropdownOpen(false);
      setNotificationOpen(false);
      setNotifications([]);

      navigate("/", { replace: true });
    } catch (error) {
      console.error("Sign out error:", error);
      alert("Unable to sign out. Please try again.");
    } finally {
      setSigningOut(false);
    }
  }

  async function markNotificationAsRead(notificationId) {
    if (!profile?.id) return;

    try {
      const { error } = await supabase
        .from("notifications")
        .update({ is_read: true })
        .eq("id", notificationId)
        .eq("recipient_id", profile.id)
        .eq("is_read", false);

      if (error) throw error;

      setNotifications((previous) =>
        previous.map((notification) =>
          notification.id === notificationId
            ? { ...notification, is_read: true }
            : notification
        )
      );
    } catch (error) {
      console.error("Unable to mark notification as read:", error);
    }
  }

  async function handleMarkAllAsRead() {
    if (!profile?.id || unreadCount === 0 || markingAll) return;

    setMarkingAll(true);

    try {
      const { error } = await supabase
        .from("notifications")
        .update({ is_read: true })
        .eq("recipient_id", profile.id)
        .eq("is_read", false);

      if (error) throw error;

      setNotifications((previous) =>
        previous.map((notification) => ({
          ...notification,
          is_read: true,
        }))
      );
    } catch (error) {
      console.error("Unable to mark all notifications as read:", error);
    } finally {
      setMarkingAll(false);
    }
  }

  async function handleNotificationClick(notification) {
    if (!notification.is_read) {
      await markNotificationAsRead(notification.id);
    }

    setNotificationOpen(false);
    navigate("/notifications");
  }

  function openAllNotifications() {
    setNotificationOpen(false);
    navigate("/notifications");
  }

  const fullName = profile?.full_name || "My Account";

  const initials = fullName
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((word) => word[0]?.toUpperCase())
    .join("") || "U";

  const role = (profile?.role || "inventory_staff")
    .replaceAll("_", " ");

  return (
    <>
      {/* Notification status toast */}
      {notificationStatus && showNotificationAlert && (
        <div
          role="alert"
          className="fixed top-20 right-6 z-[200] w-[min(400px,calc(100vw-32px))] animate-in slide-in-from-right-5 fade-in duration-300"
        >
          <div className="relative flex items-start gap-3 p-4 rounded-xl border border-red-200 bg-white text-gray-800 shadow-2xl dark:bg-gray-900 dark:border-red-900 dark:text-gray-100">

            <div className="w-10 h-10 rounded-full bg-red-100 text-red-600 dark:bg-red-950 dark:text-red-400 flex items-center justify-center shrink-0">
              <Bell size={20} />
            </div>

            <div className="flex-1 min-w-0">
              <p className="text-sm font-semibold text-red-600 dark:text-red-400">
                System Notifications Disabled
              </p>

              <p className="text-xs text-gray-600 dark:text-gray-400 mt-1 leading-5">
                You will not receive system notifications.
                Enable them again in Settings to receive notifications.
              </p>

              <p className="text-[10px] text-gray-400 mt-2">
                This message will close automatically.
              </p>
            </div>

            <button
              type="button"
              onClick={() => setShowNotificationAlert(false)}
              className="p-1 rounded-lg text-gray-400 hover:text-gray-700 hover:bg-gray-100 dark:hover:bg-gray-800 dark:hover:text-white transition-colors"
              aria-label="Close notification alert"
              title="Dismiss"
            >
              <X size={18} />
            </button>

          </div>
        </div>
      )}

      <header className="topbar">
        <div className="flex items-center gap-3 min-w-0">
          <button
            onClick={onMenuClick}
            className="secondary-button lg:hidden !p-2"
            aria-label="Open navigation"
          >
            <Menu size={19} />
          </button>

          <div className="relative hidden sm:block w-64 lg:w-80">
            <Search
              size={17}
              className="absolute left-3 top-1/2 -translate-y-1/2 muted-text"
            />

            <input
              type="search"
              placeholder="Search inventory..."
              className="form-input !pl-10"
            />
          </div>

          <span className="text-xs muted-text hidden xl:block">
            Inventory Management
          </span>
        </div>

        <div className="flex items-center gap-2">
          {/* Theme toggle */}
          <button
            onClick={toggleTheme}
            className="secondary-button !p-2.5"
            title={`Switch to ${theme === "light" ? "dark" : "light"
              } mode`}
            aria-label="Toggle theme"
          >
            {theme === "light" ? (
              <Moon size={18} />
            ) : (
              <Sun size={18} />
            )}
          </button>

          {/* Notification bell and dropdown */}
          <div className="relative" ref={notificationRef}>
            <button
              type="button"
              onClick={() => {
                setNotificationOpen((previous) => !previous);
                setDropdownOpen(false);
              }}
              className="secondary-button !p-2.5 relative"
              aria-label={`Notifications, ${unreadCount} unread`}
              aria-expanded={notificationOpen}
            >
              <Bell size={18} />

              {unreadCount > 0 && (
                <>
                  <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-red-500 text-white text-[10px] font-bold flex items-center justify-center border-2 border-[var(--surface)]">
                    {unreadCount > 99 ? "99+" : unreadCount}
                  </span>

                  <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-red-500 animate-ping opacity-50" />
                </>
              )}
            </button>

            {notificationOpen && (
              <div className="absolute right-0 top-full mt-3 w-[min(380px,calc(100vw-24px))] rounded-2xl border border-[var(--border)] bg-[var(--surface)] shadow-2xl z-[100] overflow-hidden">
                {/* Header */}
                <div className="p-4 border-b border-[var(--border)] flex items-center justify-between gap-3">
                  <div>
                    <h3 className="font-semibold text-sm">
                      Notifications
                    </h3>

                    <p className="text-xs muted-text mt-1">
                      {unreadCount > 0
                        ? `${unreadCount} unread notification${unreadCount === 1 ? "" : "s"}`
                        : "You're all caught up"}
                    </p>
                  </div>

                  {unreadCount > 0 && (
                    <button
                      type="button"
                      onClick={handleMarkAllAsRead}
                      disabled={markingAll}
                      className="text-xs font-medium text-blue-500 hover:text-blue-600 disabled:opacity-50 flex items-center gap-1"
                    >
                      {markingAll ? (
                        <LoaderCircle
                          size={14}
                          className="animate-spin"
                        />
                      ) : (
                        <CheckCheck size={14} />
                      )}

                      Mark all read
                    </button>
                  )}
                </div>

                {/* Notification items */}
                <div className="max-h-[390px] overflow-y-auto">
                  {notificationLoading ? (
                    <div className="p-8 flex flex-col items-center justify-center">
                      <LoaderCircle
                        size={25}
                        className="animate-spin text-blue-500"
                      />

                      <p className="text-xs muted-text mt-3">
                        Loading notifications...
                      </p>
                    </div>
                  ) : notifications.length === 0 ? (
                    <div className="p-8 text-center">
                      <div className="w-12 h-12 rounded-xl bg-[var(--surface-secondary)] flex items-center justify-center mx-auto muted-text">
                        <Inbox size={23} />
                      </div>

                      <p className="text-sm font-medium mt-3">
                        No notifications yet
                      </p>

                      <p className="text-xs muted-text mt-1">
                        New business updates will appear here.
                      </p>
                    </div>
                  ) : (
                    notifications.map((notification) => (
                      <button
                        type="button"
                        key={notification.id}
                        onClick={() =>
                          handleNotificationClick(notification)
                        }
                        className={`w-full p-4 flex items-start gap-3 text-left border-b border-[var(--border)] last:border-b-0 hover:bg-[var(--surface-secondary)] transition-colors ${!notification.is_read
                          ? "bg-blue-500/[0.045]"
                          : ""
                          }`}
                      >
                        <div className="w-10 h-10 rounded-xl bg-blue-500/10 text-blue-500 flex items-center justify-center shrink-0">
                          {notification.type === "employee_joined" ? (
                            <Users size={19} />
                          ) : (
                            <Bell size={19} />
                          )}
                        </div>

                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2">
                            <p className="text-sm font-semibold truncate">
                              {notification.title}
                            </p>

                            {!notification.is_read && (
                              <span className="w-2 h-2 rounded-full bg-blue-500 shrink-0" />
                            )}
                          </div>

                          <p className="text-xs muted-text mt-1 leading-5 line-clamp-2">
                            {notification.message}
                          </p>

                          {notification.metadata?.employee_role && (
                            <span className="inline-block mt-2 text-[10px] px-2 py-1 rounded-md bg-blue-500/10 text-blue-500 font-medium">
                              {formatRole(
                                notification.metadata.employee_role
                              )}
                            </span>
                          )}

                          <p className="text-[10px] muted-text mt-2 flex items-center gap-1">
                            <Clock size={11} />
                            {relativeTime(notification.created_at)}
                          </p>
                        </div>
                      </button>
                    ))
                  )}
                </div>

                {/* Footer */}
                <div className="p-3 border-t border-[var(--border)]">
                  <button
                    type="button"
                    onClick={openAllNotifications}
                    className="w-full flex items-center justify-center gap-2 text-sm font-semibold text-blue-500 hover:text-blue-600 py-2"
                  >
                    View all notifications
                    <ExternalLink size={15} />
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* User profile dropdown */}
          <div
            className="relative hidden sm:block ml-2 pl-3 border-l border-[var(--border)]"
            ref={dropdownRef}
          >
            <button
              type="button"
              onClick={() => {
                setDropdownOpen((previous) => !previous);
                setNotificationOpen(false);
              }}
              className="flex items-center gap-2 rounded-xl p-1.5 hover:bg-[var(--surface-secondary)] transition-colors"
              aria-expanded={dropdownOpen}
              aria-label="Open account menu"
            >
              <div className="w-9 h-9 rounded-full overflow-hidden bg-blue-600 text-white flex items-center justify-center text-sm font-bold shrink-0">
                {profile?.avatar_url ? (
                  <img
                    src={profile.avatar_url}
                    alt="Profile"
                    className="w-full h-full object-cover"
                  />
                ) : (
                  initials
                )}
              </div>

              <div className="hidden md:block text-left max-w-36">
                <p className="text-xs font-semibold truncate">
                  {fullName}
                </p>

                <p className="text-[10px] muted-text capitalize truncate">
                  {role}
                </p>
              </div>

              <ChevronDown
                size={15}
                className={`muted-text transition-transform ${dropdownOpen ? "rotate-180" : ""
                  }`}
              />
            </button>

            {dropdownOpen && (
              <div className="absolute right-0 top-full mt-3 w-64 rounded-xl border border-[var(--border)] bg-[var(--surface)] shadow-xl z-50 overflow-hidden">
                <div className="p-4 border-b border-[var(--border)]">
                  <div className="flex items-center gap-3">
                    <div className="w-11 h-11 rounded-full overflow-hidden bg-blue-600 text-white flex items-center justify-center font-bold shrink-0">
                      {profile?.avatar_url ? (
                        <img
                          src={profile.avatar_url}
                          alt="Profile"
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        initials
                      )}
                    </div>

                    <div className="min-w-0">
                      <p className="text-sm font-semibold truncate">
                        {fullName}
                      </p>

                      <p className="text-xs muted-text truncate">
                        {profile?.email || "Loading account..."}
                      </p>
                    </div>
                  </div>

                  <div className="mt-3">
                    <span className="text-[10px] px-2.5 py-1 rounded-full bg-blue-500/10 text-blue-500 font-semibold capitalize">
                      {role}
                    </span>
                  </div>
                </div>

                <div className="p-2">
                  <button
                    type="button"
                    onClick={() => {
                      setDropdownOpen(false);
                      navigate("/profile");
                    }}
                    className="w-full flex items-center gap-3 px-3 py-3 rounded-lg text-sm hover:bg-[var(--surface-secondary)] transition-colors text-left"
                  >
                    <User size={17} className="text-blue-500" />
                    <span className="flex-1">My Profile</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setDropdownOpen(false);
                      navigate("/settings");
                    }}
                    className="w-full flex items-center gap-3 px-3 py-3 rounded-lg text-sm hover:bg-[var(--surface-secondary)] transition-colors text-left"
                  >
                    <Settings size={17} className="muted-text" />
                    <span className="flex-1">Settings</span>
                  </button>
                </div>

                <div className="p-2 border-t border-[var(--border)]">
                  <button
                    type="button"
                    onClick={handleSignOut}
                    disabled={signingOut}
                    className="w-full flex items-center gap-3 px-3 py-3 rounded-lg text-sm text-red-500 hover:bg-red-500/10 transition-colors disabled:opacity-50"
                  >
                    {signingOut ? (
                      <LoaderCircle
                        size={17}
                        className="animate-spin"
                      />
                    ) : (
                      <LogOut size={17} />
                    )}

                    <span>
                      {signingOut ? "Signing out..." : "Sign Out"}
                    </span>
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </header>
    </>
  );
}

export default Topbar;
