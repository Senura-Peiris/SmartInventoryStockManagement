
import { useEffect, useState } from "react";
import {
  Sun,
  Moon,
  Bell,
  LayoutDashboard,
  Shield,
  Lock,
  Check,
  X,
} from "lucide-react";

import { useTheme } from "../app/providers/ThemeProvider";
import PageHeader from "../components/common/PageHeader";
import Card from "../components/common/Card";

export default function SettingsPage() {
  // Use the SAME theme provider as the Topbar.
  const { theme, toggleTheme } = useTheme();

  const [notifications, setNotifications] = useState({
    system: true,
    stock: true,
    orders: true,
    updates: false,
  });

  const [dashboard, setDashboard] = useState({
    showStock: true,
    showOrders: true,
    showSuppliers: true,
    showReports: true,
});

  

  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");

  const [toast, setToast] = useState(null);

  // Load saved preferences.
  useEffect(() => {
    try {
      const savedNotifications = localStorage.getItem(
        "inventory-notifications"
      );

      const savedDashboard = localStorage.getItem(
        "inventory-dashboard-preferences"
      );

      if (savedNotifications) {
        setNotifications(JSON.parse(savedNotifications));
      }

      if (savedDashboard) {
        setDashboard(JSON.parse(savedDashboard));
      }
    } catch (error) {
      console.error("Unable to load settings:", error);
    }
  }, []);

  function showToast(title, description, enabled) {
    setToast({
      title,
      description,
      enabled,
    });
  }

  useEffect(() => {
    if (!toast) return;

    const timer = setTimeout(() => {
      setToast(null);
    }, 5000);

    return () => clearTimeout(timer);
  }, [toast]);

  function updateNotification(key) {
    const updated = {
      ...notifications,
      [key]: !notifications[key],
    };

    const notificationDetails = {
      system: {
        enabledTitle: "System Notifications Enabled",
        disabledTitle: "System Notifications Disabled",
        enabledDescription: "You will now receive important system notifications.",
        disabledDescription: "You will no longer receive system notifications.",
      },
      stock: {
        enabledTitle: "Low Stock Alerts Enabled",
        disabledTitle: "Low Stock Alerts Disabled",
        enabledDescription: "You will now receive alerts when inventory levels are low.",
        disabledDescription: "Low stock alerts will no longer be displayed.",
      },
      orders: {
        enabledTitle: "Purchase Order Updates Enabled",
        disabledTitle: "Purchase Order Updates Disabled",
        enabledDescription: "You will now receive purchase order updates.",
        disabledDescription: "Purchase order update notifications are disabled.",
      },
      updates: {
        enabledTitle: "Application Updates Enabled",
        disabledTitle: "Application Updates Disabled",
        enabledDescription: "You will now receive application update notifications.",
        disabledDescription: "Application update notifications are disabled.",
      },
    };

    const details = notificationDetails[key];
    const enabled = updated[key];

    // Update React state outside a state updater callback.
    setNotifications(updated);

    // Display the confirmation toast.
    showToast(
      enabled ? details.enabledTitle : details.disabledTitle,
      enabled ? details.enabledDescription : details.disabledDescription,
      enabled
    );
  }

  function updateDashboard(key) {
    setDashboard((previous) => ({
      ...previous,
      [key]: !previous[key],
    }));
  }

  async function saveSettings() {
    setSaving(true);
    setMessage("");

    try {
      localStorage.setItem(
        "inventory-notifications",
        JSON.stringify(notifications)
      );

      localStorage.setItem(
        "inventory-dashboard-preferences",
        JSON.stringify(dashboard)
      );

      window.dispatchEvent(
        new CustomEvent("dashboard-preferences-updated")
      );
      window.dispatchEvent(
        new CustomEvent("notification-settings-updated", {
          detail: {
            notifications,
          },
        })
      );

      if (!notifications.system) {
        setMessage(
          "Settings saved. System notifications are disabled."
        );
      } else {
        setMessage(
          "Settings saved. System notifications are enabled."
        );
      }

    } catch (error) {
      console.error("Settings save error:", error);
      setMessage("Unable to save settings.");
    } finally {
      setSaving(false);
    }
  }

  function Toggle({ checked, onChange, label }) {
    return (
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-label={label}
        onClick={onChange}
        className={`relative inline-flex h-7 w-12 items-center rounded-full transition-all duration-300 ease-in-out shrink-0 focus:outline-none focus:ring-4 ${checked
          ? "bg-blue-600 focus:ring-blue-500/20"
          : "bg-gray-300 dark:bg-gray-600 focus:ring-gray-400/20"
          }`}
      >
        <span
          className={`inline-block h-5 w-5 rounded-full bg-white shadow-md transform transition-transform duration-300 ${checked ? "translate-x-6" : "translate-x-1"
            }`}
        />
      </button>
    );
  }
  function PreferenceRow({
    title,
    description,
    checked,
    onChange,
  }) {
    return (
      <div className="flex items-center justify-between gap-4 py-4 border-b border-gray-200 dark:border-gray-700 last:border-0">
        <div className="min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <p className="font-medium text-sm">
              {title}
            </p>

            <span
              className={`text-[10px] font-semibold px-2 py-1 rounded-full ${checked
                ? "bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400"
                : "bg-gray-100 text-gray-500 dark:bg-gray-800 dark:text-gray-400"
                }`}
            >
              {checked ? "Enabled" : "Disabled"}
            </span>
          </div>

          <p className="text-xs muted-text mt-1">
            {description}
          </p>
        </div>

        <Toggle
          checked={checked}
          onChange={onChange}
          label={title}
        />
      </div>
    );
  }
  return (
    <div className="space-y-6">

      {/* Notification preference toast */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed top-5 right-5 z-[300] w-[min(400px,calc(100vw-40px))] animate-in slide-in-from-right-5 fade-in duration-300"
        >
          <div className="flex items-start gap-3 p-4 rounded-xl bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-700 shadow-2xl">

            <div
              className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 ${toast.enabled
                ? "bg-green-100 text-green-600 dark:bg-green-900/30 dark:text-green-400"
                : "bg-red-100 text-red-600 dark:bg-red-900/30 dark:text-red-400"
                }`}
            >
              {toast.enabled ? (
                <Bell size={19} />
              ) : (
                <Bell size={19} />
              )}
            </div>

            <div className="flex-1 min-w-0">
              <p className={`text-sm font-semibold ${toast.enabled
                ? "text-green-600 dark:text-green-400"
                : "text-red-600 dark:text-red-400"
                }`}>
                {toast.title}
              </p>

              <p className="text-xs text-gray-600 dark:text-gray-400 mt-1 leading-5">
                {toast.description}
              </p>

              <p className="text-[10px] text-gray-400 mt-2">
                This message will close automatically.
              </p>
            </div>

            <button
              type="button"
              onClick={() => setToast(null)}
              aria-label="Close message"
              className="p-1 rounded-lg text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-800 transition"
            >
              <X size={18} />
            </button>
          </div>
        </div>
      )}
      <PageHeader
        title="Settings"
        description="Manage your application preferences and system configuration."
      />

      {/* APPEARANCE */}
      <Card>
        <div className="flex items-center gap-3 mb-5">
          <div className="p-2 rounded-lg bg-blue-100 text-blue-600">
            <Sun size={20} />
          </div>

          <div>
            <h2 className="font-semibold">Appearance</h2>
            <p className="text-xs muted-text">
              Customize your application theme.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {/* LIGHT MODE */}
          <button
            type="button"
            onClick={() => {
              if (theme !== "light") {
                toggleTheme();
              }
            }}
            className={`p-5 rounded-xl border flex items-center gap-4 transition ${theme === "light"
              ? "border-blue-600 bg-blue-50 dark:bg-blue-950"
              : "border-gray-200 dark:border-gray-700"
              }`}
          >
            <Sun size={25} className="text-yellow-500" />

            <div className="text-left flex-1">
              <p className="font-semibold text-sm">
                Light Mode
              </p>
              <p className="text-xs muted-text mt-1">
                Use the light application appearance.
              </p>
            </div>

            {theme === "light" && (
              <Check size={19} className="text-blue-600" />
            )}
          </button>

          {/* DARK MODE */}
          <button
            type="button"
            onClick={() => {
              if (theme !== "dark") {
                toggleTheme();
              }
            }}
            className={`p-5 rounded-xl border flex items-center gap-4 transition ${theme === "dark"
              ? "border-blue-600 bg-blue-50 dark:bg-blue-950"
              : "border-gray-200 dark:border-gray-700"
              }`}
          >
            <Moon size={25} className="text-indigo-500" />

            <div className="text-left flex-1">
              <p className="font-semibold text-sm">
                Dark Mode
              </p>
              <p className="text-xs muted-text mt-1">
                Use the dark application appearance.
              </p>
            </div>

            {theme === "dark" && (
              <Check size={19} className="text-blue-600" />
            )}
          </button>
        </div>

        <p className="text-xs muted-text mt-4">
          Your theme selection is shared with the Topbar theme button.
        </p>
      </Card>

      {/* NOTIFICATIONS */}
      <Card>
        <div className="flex items-center gap-3 mb-3">
          <div className="p-2 rounded-lg bg-purple-100 text-purple-600">
            <Bell size={20} />
          </div>

          <div>
            <h2 className="font-semibold">Notifications</h2>
            <p className="text-xs muted-text">
              Manage your notification preferences.
            </p>
          </div>
        </div>

        <PreferenceRow
          title="System Notifications"
          description="Receive important system notifications."
          checked={notifications.system}
          onChange={() => updateNotification("system")}
        />

        <PreferenceRow
          title="Low Stock Alerts"
          description="Receive low stock alerts."
          checked={notifications.stock}
          onChange={() => updateNotification("stock")}
        />

        <PreferenceRow
          title="Purchase Order Updates"
          description="Receive purchase order notifications."
          checked={notifications.orders}
          onChange={() => updateNotification("orders")}
        />

        <PreferenceRow
          title="Application Updates"
          description="Receive application update information."
          checked={notifications.updates}
          onChange={() => updateNotification("updates")}
        />
      </Card>

      {/* DASHBOARD PREFERENCES */}
      <Card>
        <div className="flex items-center gap-3 mb-3">
          <div className="p-2 rounded-lg bg-green-100 text-green-600">
            <LayoutDashboard size={20} />
          </div>

          <div>
            <h2 className="font-semibold">
              Dashboard Preferences
            </h2>
            <p className="text-xs muted-text">
              Customize your dashboard display preferences.
            </p>
          </div>
        </div>

        <PreferenceRow
          title="Stock Overview"
          description="Display stock summary information."
          checked={dashboard.showStock}
          onChange={() => updateDashboard("showStock")}
        />

        <PreferenceRow
          title="Purchase Orders"
          description="Display purchase order information."
          checked={dashboard.showOrders}
          onChange={() => updateDashboard("showOrders")}
        />

        <PreferenceRow
          title="Supplier Overview"
          description="Display supplier information."
          checked={dashboard.showSuppliers}
          onChange={() => updateDashboard("showSuppliers")}
        />

        <PreferenceRow
          title="Reports Overview"
          description="Display report information."
          checked={dashboard.showReports}
          onChange={() => updateDashboard("showReports")}
        />
      </Card>

      {/* SECURITY */}
      <Card>
        <div className="flex items-center gap-3 mb-4">
          <div className="p-2 rounded-lg bg-orange-100 text-orange-600">
            <Shield size={20} />
          </div>

          <div>
            <h2 className="font-semibold">Security</h2>
            <p className="text-xs muted-text">
              Manage your account security.
            </p>
          </div>
        </div>

        <div className="flex items-center justify-between gap-4 py-3">
          <div className="flex items-center gap-3">
            <Lock size={19} className="text-gray-500" />

            <div>
              <p className="font-medium text-sm">
                Account Password
              </p>
              <p className="text-xs muted-text">
                Manage your account password.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => window.location.assign("/forgot-password")}
            className="text-sm text-blue-600 font-medium hover:underline"
          >
            Change Password
          </button>
        </div>
      </Card>

      {/* SAVE SETTINGS */}
      <div className="flex flex-col sm:flex-row items-center justify-between gap-3">
        <p className="text-sm text-green-600">
          {message}
        </p>

        <button
          type="button"
          onClick={saveSettings}
          disabled={saving}
          className="px-6 py-2.5 rounded-lg bg-blue-600 text-white text-sm font-medium hover:bg-blue-700 disabled:opacity-50"
        >
          {saving ? "Saving..." : "Save Settings"}
        </button>
      </div>
    </div>
  );
}
