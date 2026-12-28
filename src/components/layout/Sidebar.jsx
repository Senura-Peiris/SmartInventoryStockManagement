import { NavLink } from "react-router-dom";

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

function Sidebar({ open, onClose }) {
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
          <div className="w-9 h-9 rounded-full bg-blue-600 text-white flex items-center justify-center font-bold text-sm">
            SP
          </div>

          <div className="min-w-0">
            <p className="text-xs font-semibold truncate">
              System Administrator
            </p>
            <p className="text-[10px] muted-text">
              Administrator
            </p>
          </div>
        </div>
      </div>
    </aside>
  );
}

export default Sidebar;
