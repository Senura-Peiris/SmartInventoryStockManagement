import { useState, useEffect } from "react";
import { NavLink } from "react-router-dom";
import { supabase } from "../../lib/supabase";

import {
  LayoutDashboard,
  Package,
  ArrowLeftRight,
  Truck,
  ShoppingCart,
  ChartNoAxesCombined,
  Users,
  Bell,
  Bot,
  Settings,
  Boxes,
} from "lucide-react";


const navigation = [
  {
    title: "MAIN MENU",
    items: [
      {
        label: "Dashboard",
        path: "/dashboard",
        icon: LayoutDashboard,
      },
      {
        label: "Products",
        path: "/products",
        icon: Package,
      },
      {
        label: "Inventory",
        path: "/inventory",
        icon: Boxes,
      },
      {
        label: "Stock Movements",
        path: "/inventory?tab=movements",
        icon: ArrowLeftRight,
      },
    ],
  },
  {
    title: "MANAGEMENT",
    items: [
      {
        label: "Suppliers",
        path: "/suppliers",
        icon: Truck,
      },
      {
        label: "Purchase Orders",
        path: "/purchases",
        icon: ShoppingCart,
      },
      {
        label: "Reports",
        path: "/reports",
        icon: ChartNoAxesCombined,
      },
      {
        label: "User Management",
        path: "/users",
        icon: Users,
      },
    ],
  },
  {
    title: "INTELLIGENCE",
    items: [
      {
        label: "Notifications",
        path: "/notifications",
        icon: Bell,
      },
      {
        label: "AI Assistant",
        path: "/ai-assistant",
        icon: Bot,
      },
    ],
  },
];

function getInitials(name) {
  if (!name) return "U";

  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0])
    .join("")
    .toUpperCase();
}

function Sidebar({ open, onClose }) {

  const [profile, setProfile] = useState({
    full_name: "",
    role: "",
    avatar_url: null,
  });

  const [imageError, setImageError] = useState(false);

  useEffect(() => {
    let mounted = true;

    async function loadProfile() {
      const {
        data: { user },
        error: authError,
      } = await supabase.auth.getUser();

      if (authError) {
        console.error(authError);
        return;
      }

      if (!user) return;

      const { data, error } = await supabase
        .from("profiles")
        .select("full_name, role, avatar_url")
        .eq("id", user.id)
        .single();

      if (error) {
        console.error("Sidebar profile error:", error);
        return;
      }

      if (mounted) {
        setProfile({
          full_name: data.full_name || user.email || "User",
          role: data.role || "user",
          avatar_url: data.avatar_url || null,
        });

        setImageError(false);
      }
    }

    loadProfile();

    function handleProfileUpdated(event) {
      setProfile((previous) => ({
        ...previous,
        ...event.detail,
      }));

      setImageError(false);
    }

    window.addEventListener("profile-updated", handleProfileUpdated);

    return () => {
      mounted = false;
      window.removeEventListener("profile-updated", handleProfileUpdated);
    };
  }, []);

  return (
    <aside
      className={`sidebar ${open ? "sidebar-open" : ""}`}
    >
      <div className="brand">
        <div className="brand-logo">
          <Boxes size={23} />
        </div>

        <div>
          <div className="brand-name">
            Smart Inventory
          </div>
          <div className="brand-caption">
            Stock management
          </div>
        </div>
      </div>

      <nav className="flex-1 overflow-y-auto px-3 pb-4">
        {navigation.map((section) => (
          <div
            className="sidebar-section"
            key={section.title}
          >
            <p className="sidebar-heading">
              {section.title}
            </p>

            {section.items.map((item) => {
              const Icon = item.icon;

              return (
                <NavLink
                  key={item.label}
                  to={item.path}
                  end={item.path === "/dashboard"}
                  onClick={onClose}
                  className={({ isActive }) =>
                    `nav-link ${isActive ? "active" : ""}`
                  }
                >
                  <Icon size={18} strokeWidth={1.8} />
                  <span>{item.label}</span>
                </NavLink>
              );
            })}
          </div>
        ))}
      </nav>

      <div className="sidebar-bottom">
        <NavLink
          to="/settings"
          onClick={onClose}
          className={({ isActive }) =>
            `nav-link ${isActive ? "active" : ""}`
          }
        >
          <Settings size={18} />
          Settings
        </NavLink>

        <div className="flex items-center gap-3 px-3 py-3 mt-2">
          <div className="w-9 h-9 rounded-full overflow-hidden bg-blue-600 text-white flex items-center justify-center font-bold text-sm shrink-0">
            {profile.avatar_url && !imageError ? (
              <img
                src={profile.avatar_url}
                alt={profile.full_name}
                className="w-full h-full object-cover"
                onError={() => setImageError(true)}
              />
            ) : (
              getInitials(profile.full_name)
            )}
          </div>

          <div className="min-w-0">
            <p className="text-xs font-semibold truncate">
              {profile.full_name || "User"}
            </p>

            <p className="text-[10px] muted-text capitalize">
              {(profile.role || "user").replace(/_/g, " ")}
            </p>
          </div>
        </div>
      </div>
    </aside>
  );
}

export default Sidebar;
