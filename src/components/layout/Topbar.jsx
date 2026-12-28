
import { useEffect, useRef, useState } from "react";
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
} from "lucide-react";

import { useTheme } from "../../app/providers/ThemeProvider";
import { supabase } from "../../lib/supabase";

function Topbar({ onMenuClick }) {
  const { theme, toggleTheme } = useTheme();
  const navigate = useNavigate();

  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [profile, setProfile] = useState(null);
  const [signingOut, setSigningOut] = useState(false);

  const dropdownRef = useRef(null);

  // Load logged-in user's profile
  useEffect(() => {
    let mounted = true;

    async function loadUserProfile() {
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

        if (mounted) {
          setProfile({
            ...data,
            email: user.email,
          });
        }
      } catch (error) {
        console.error("Unable to load topbar profile:", error);
      }
    }

    loadUserProfile();

    return () => {
      mounted = false;
    };
  }, []);

  // Close dropdown when clicking outside
  useEffect(() => {
    function handleOutsideClick(event) {
      if (
        dropdownRef.current &&
        !dropdownRef.current.contains(event.target)
      ) {
        setDropdownOpen(false);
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

  // Navigate to profile
  function handleProfileClick() {
    setDropdownOpen(false);
    navigate("/profile");
  }

  // Sign out
  async function handleSignOut() {
    setSigningOut(true);

    try {
      const { error } = await supabase.auth.signOut();

      if (error) throw error;

      setDropdownOpen(false);
      navigate("/", { replace: true });
    } catch (error) {
      console.error("Sign out error:", error);
      alert("Unable to sign out. Please try again.");
    } finally {
      setSigningOut(false);
    }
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
          title={`Switch to ${
            theme === "light" ? "dark" : "light"
          } mode`}
          aria-label="Toggle theme"
        >
          {theme === "light" ? (
            <Moon size={18} />
          ) : (
            <Sun size={18} />
          )}
        </button>

        {/* Notifications */}
        <button
          onClick={() => navigate("/notifications")}
          className="secondary-button !p-2.5 relative"
          aria-label="Notifications"
        >
          <Bell size={18} />

          <span className="absolute top-1.5 right-1.5 w-2 h-2 bg-red-500 rounded-full" />
        </button>

        {/* User profile dropdown */}
        <div
          className="relative hidden sm:block ml-2 pl-3 border-l border-[var(--border)]"
          ref={dropdownRef}
        >
          <button
            type="button"
            onClick={() => setDropdownOpen((previous) => !previous)}
            className="flex items-center gap-2 rounded-xl p-1.5 hover:bg-[var(--surface-secondary)] transition-colors"
            aria-expanded={dropdownOpen}
            aria-label="Open account menu"
          >
            {/* Profile image */}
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

            {/* User information */}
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
              className={`muted-text transition-transform ${
                dropdownOpen ? "rotate-180" : ""
              }`}
            />
          </button>

          {/* Dropdown menu */}
          {dropdownOpen && (
            <div className="absolute right-0 top-full mt-3 w-64 rounded-xl border border-[var(--border)] bg-[var(--surface)] shadow-xl z-50 overflow-hidden">

              {/* Account header */}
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

              {/* Menu items */}
              <div className="p-2">

                <button
                  type="button"
                  onClick={handleProfileClick}
                  className="w-full flex items-center gap-3 px-3 py-3 rounded-lg text-sm hover:bg-[var(--surface-secondary)] transition-colors text-left"
                >
                  <User size={17} className="text-blue-500" />

                  <span className="flex-1">
                    My Profile
                  </span>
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

                  <span className="flex-1">
                    Settings
                  </span>
                </button>

              </div>

              {/* Sign out */}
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
  );
}

export default Topbar;
