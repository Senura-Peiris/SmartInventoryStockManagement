
import React, { useEffect, useState } from "react";
import { Link, useOutletContext } from "react-router-dom";
import { supabase } from "../lib/supabase";

import {
    Package,
    Boxes,
    AlertTriangle,
    DollarSign,
    ArrowUpRight,
    ArrowDownRight,
    Activity,
    Users,
    ShoppingCart,
    ClipboardList,
    Truck,
    BarChart3,
    Plus,
    ArrowRight,
    Warehouse,
    PackageCheck,
    PackageMinus,
    ShieldCheck,
    BriefcaseBusiness,
} from "lucide-react";

import {
    ResponsiveContainer,
    BarChart,
    Bar,
    CartesianGrid,
    XAxis,
    YAxis,
    Tooltip,
    Legend,
} from "recharts";

import PageHeader from "../components/common/PageHeader";
import Card from "../components/common/Card";

// ==========================================
// DEMONSTRATION DATA
// Replace with Supabase data when connecting
// ==========================================

const movementData = [
    { month: "Jan", received: 420, issued: 280 },
    { month: "Feb", received: 350, issued: 310 },
    { month: "Mar", received: 520, issued: 390 },
    { month: "Apr", received: 450, issued: 340 },
    { month: "May", received: 620, issued: 430 },
    { month: "Jun", received: 570, issued: 460 },
    { month: "Jul", received: 690, issued: 510 },
];

const recentMovements = [
    {
        product: "Samsung Galaxy A55",
        sku: "SAM-A55-001",
        type: "Received",
        quantity: "+15",
        date: "Today, 10:30 AM",
    },
    {
        product: "HP Pavilion Laptop",
        sku: "HP-PAV-002",
        type: "Issued",
        quantity: "-3",
        date: "Today, 09:15 AM",
    },
    {
        product: "Logitech Wireless Mouse",
        sku: "LOG-MOU-003",
        type: "Received",
        quantity: "+30",
        date: "Yesterday",
    },
    {
        product: "Apple iPad",
        sku: "APL-IPD-004",
        type: "Issued",
        quantity: "-2",
        date: "Yesterday",
    },
];

const lowStock = [
    { name: "Samsung Galaxy A55", sku: "SAM-A55-001", stock: 4 },
    { name: "HP Pavilion Laptop", sku: "HP-PAV-002", stock: 3 },
    { name: "Logitech Wireless Mouse", sku: "LOG-MOU-003", stock: 2 },
];

// ==========================================
// ROLE CONFIGURATION
// ==========================================

const DASHBOARD_CONFIG = {
    admin: {
        title: "Business Dashboard",
        description:
            "Monitor your business, inventory performance and team activities.",
        welcome: "Business Overview",
        icon: ShieldCheck,
        stats: [
            {
                title: "Total Products",
                value: "1,284",
                change: "+12.5%",
                positive: true,
                icon: Package,
            },
            {
                title: "Inventory Value",
                value: "Rs. 2.45M",
                change: "+8.2%",
                positive: true,
                icon: DollarSign,
            },
            {
                title: "Low Stock Items",
                value: "24",
                change: "+4 items",
                positive: false,
                icon: AlertTriangle,
            },
            {
                title: "Out of Stock",
                value: "08",
                change: "-2 items",
                positive: true,
                icon: Boxes,
            },
        ],
        showFinancials: true,
        showChart: true,
        showTeam: true,
        movementTitle: "Recent Business Stock Movements",
    },

    manager: {
        title: "Manager Dashboard",
        description:
            "Monitor inventory operations, purchasing and business performance.",
        welcome: "Operations Overview",
        icon: BriefcaseBusiness,
        stats: [
            {
                title: "Total Products",
                value: "1,284",
                change: "+12.5%",
                positive: true,
                icon: Package,
            },
            {
                title: "Pending Purchases",
                value: "12",
                change: "+3 orders",
                positive: false,
                icon: ShoppingCart,
            },
            {
                title: "Low Stock Items",
                value: "24",
                change: "+4 items",
                positive: false,
                icon: AlertTriangle,
            },
            {
                title: "Stock Movements",
                value: "156",
                change: "+18.4%",
                positive: true,
                icon: Activity,
            },
        ],
        showFinancials: false,
        showChart: true,
        showTeam: false,
        movementTitle: "Recent Inventory Movements",
    },

    inventory_staff: {
        title: "Inventory Staff Dashboard",
        description:
            "Manage daily inventory activities and monitor product stock.",
        welcome: "Daily Inventory Overview",
        icon: Warehouse,
        stats: [
            {
                title: "Available Products",
                value: "1,284",
                change: "Current catalogue",
                positive: true,
                icon: Package,
            },
            {
                title: "Items Received",
                value: "18",
                change: "Today's activity",
                positive: true,
                icon: PackageCheck,
            },
            {
                title: "Items Issued",
                value: "32",
                change: "Today's activity",
                positive: true,
                icon: PackageMinus,
            },
            {
                title: "Low Stock Items",
                value: "24",
                change: "Require attention",
                positive: false,
                icon: AlertTriangle,
            },
        ],
        showFinancials: false,
        showChart: false,
        showTeam: false,
        movementTitle: "Recent Stock Activity",
    },
};

// ==========================================
// QUICK ACTIONS BY ROLE
// ==========================================

const QUICK_ACTIONS = {
    admin: [
        {
            title: "Add Product",
            description: "Add a new electronic device or accessory.",
            icon: Plus,
            path: "/products",
            color: "blue",
        },
        {
            title: "Manage Inventory",
            description: "Monitor and update your stock.",
            icon: Boxes,
            path: "/inventory",
            color: "green",
        },
        {
            title: "Manage Employees",
            description: "Create and manage staff accounts.",
            icon: Users,
            path: "/users",
            color: "purple",
        },
        {
            title: "View Reports",
            description: "Review business inventory reports.",
            icon: BarChart3,
            path: "/reports",
            color: "amber",
        },
    ],

    manager: [
        {
            title: "Inventory Overview",
            description: "Monitor available stock quantities.",
            icon: Boxes,
            path: "/inventory",
            color: "blue",
        },
        {
            title: "Purchase Management",
            description: "Review and monitor purchase orders.",
            icon: ShoppingCart,
            path: "/purchases",
            color: "green",
        },
        {
            title: "Supplier Management",
            description: "View supplier information.",
            icon: Truck,
            path: "/suppliers",
            color: "purple",
        },
        {
            title: "View Reports",
            description: "Analyze inventory performance.",
            icon: BarChart3,
            path: "/reports",
            color: "amber",
        },
    ],

    inventory_staff: [
        {
            title: "View Products",
            description: "Find electronic devices and accessories.",
            icon: Package,
            path: "/products",
            color: "blue",
        },
        {
            title: "Update Inventory",
            description: "Manage available stock quantities.",
            icon: Boxes,
            path: "/inventory",
            color: "green",
        },
        {
            title: "Stock Activity",
            description: "Review recent stock movements.",
            icon: Activity,
            path: "/inventory",
            color: "purple",
        },
    ],
};

// ==========================================
// STAT CARD
// ==========================================

function StatCard({ item }) {
    const Icon = item.icon;

    return (
        <Card>
            <div className="flex items-start justify-between">
                <div>
                    <p className="text-xs font-medium muted-text">
                        {item.title}
                    </p>

                    <h2 className="mt-3 text-2xl font-bold">
                        {item.value}
                    </h2>
                </div>

                <div className="rounded-xl bg-blue-500/10 p-3 text-blue-500">
                    <Icon size={21} />
                </div>
            </div>

            <div className="mt-4 flex items-center gap-1 text-xs">
                {item.positive ? (
                    <ArrowUpRight size={15} className="text-green-500" />
                ) : (
                    <ArrowDownRight size={15} className="text-red-500" />
                )}

                <span
                    className={
                        item.positive
                            ? "text-green-500"
                            : "text-red-500"
                    }
                >
                    {item.change}
                </span>
            </div>
        </Card>
    );
}

// ==========================================
// QUICK ACTION CARD
// ==========================================

function QuickActionCard({ item }) {
    const Icon = item.icon;

    const iconColors = {
        blue: "bg-blue-500/10 text-blue-500",
        green: "bg-green-500/10 text-green-500",
        purple: "bg-purple-500/10 text-purple-500",
        amber: "bg-amber-500/10 text-amber-500",
    };

    return (
        <Link
            to={item.path}
            className="group block rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4 transition hover:-translate-y-1 hover:border-blue-500/50 hover:shadow-lg"
        >
            <div className="flex items-center justify-between">
                <div
                    className={`rounded-xl p-3 ${
                        iconColors[item.color]
                    }`}
                >
                    <Icon size={21} />
                </div>

                <ArrowRight
                    size={18}
                    className="text-[var(--muted)] transition group-hover:translate-x-1 group-hover:text-blue-500"
                />
            </div>

            <h3 className="mt-4 text-sm font-bold">
                {item.title}
            </h3>

            <p className="mt-2 text-xs leading-5 muted-text">
                {item.description}
            </p>
        </Link>
    );
}

// ==========================================
// LOW STOCK SECTION
// ==========================================

function LowStockSection() {
    return (
        <Card>
            <div className="mb-5 flex items-center justify-between">
                <div>
                    <h3 className="text-sm font-bold">
                        Low Stock Alerts
                    </h3>

                    <p className="mt-1 text-xs muted-text">
                        Products requiring attention
                    </p>
                </div>

                <AlertTriangle
                    size={20}
                    className="text-amber-500"
                />
            </div>

            <div className="space-y-5">
                {lowStock.map((item) => (
                    <div key={item.sku}>
                        <div className="flex justify-between gap-2">
                            <div>
                                <p className="text-xs font-semibold">
                                    {item.name}
                                </p>

                                <p className="mt-1 text-[10px] muted-text">
                                    {item.sku}
                                </p>
                            </div>

                            <span className="text-xs font-bold text-red-500">
                                {item.stock} left
                            </span>
                        </div>

                        <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-[var(--surface-secondary)]">
                            <div
                                className="h-full rounded-full bg-red-500"
                                style={{
                                    width: `${Math.min(
                                        item.stock * 10,
                                        100
                                    )}%`,
                                }}
                            />
                        </div>
                    </div>
                ))}
            </div>

            <Link
                to="/inventory"
                className="mt-6 flex items-center justify-center gap-2 rounded-lg bg-amber-500/10 p-3 text-xs font-semibold text-amber-600 transition hover:bg-amber-500/20"
            >
                Review Inventory
                <ArrowRight size={15} />
            </Link>
        </Card>
    );
}

// ==========================================
// STOCK MOVEMENT CHART
// ==========================================

function StockMovementChart() {
    return (
        <Card>
            <div className="mb-5 flex items-center justify-between">
                <div>
                    <h3 className="text-sm font-bold">
                        Stock Movement Overview
                    </h3>

                    <p className="mt-1 text-xs muted-text">
                        Monthly received and issued products
                    </p>
                </div>

                <span className="text-xs muted-text">
                    7 months
                </span>
            </div>

            <div className="h-[270px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={movementData}>
                        <defs>
                            <linearGradient
                                id="receivedGradient"
                                x1="0"
                                y1="0"
                                x2="0"
                                y2="1"
                            >
                                <stop
                                    offset="0%"
                                    stopColor="#2563eb"
                                    stopOpacity={0.3}
                                />
                                <stop
                                    offset="100%"
                                    stopColor="#2563eb"
                                    stopOpacity={0}
                                />
                            </linearGradient>

                            <linearGradient
                                id="issuedGradient"
                                x1="0"
                                y1="0"
                                x2="0"
                                y2="1"
                            >
                                <stop
                                    offset="0%"
                                    stopColor="#06b6d4"
                                    stopOpacity={0.25}
                                />
                                <stop
                                    offset="100%"
                                    stopColor="#06b6d4"
                                    stopOpacity={0}
                                />
                            </linearGradient>
                        </defs>

                        <CartesianGrid
                            stroke="var(--border)"
                            strokeDasharray="3 3"
                            vertical={false}
                        />

                        <XAxis
                            dataKey="month"
                            tick={{
                                fill: "var(--text-secondary)",
                                fontSize: 11,
                            }}
                            axisLine={false}
                            tickLine={false}
                        />

                        <YAxis
                            tick={{
                                fill: "var(--text-secondary)",
                                fontSize: 11,
                            }}
                            axisLine={false}
                            tickLine={false}
                        />

                        <Tooltip
                            contentStyle={{
                                background: "var(--surface)",
                                border: "1px solid var(--border)",
                                borderRadius: "10px",
                                color: "var(--text)",
                            }}
                        />

                        <Area
                            type="monotone"
                            dataKey="received"
                            name="Received"
                            stroke="#2563eb"
                            fill="url(#receivedGradient)"
                            strokeWidth={2}
                        />

                        <Area
                            type="monotone"
                            dataKey="issued"
                            name="Issued"
                            stroke="#06b6d4"
                            fill="url(#issuedGradient)"
                            strokeWidth={2}
                        />
                    </AreaChart>
                </ResponsiveContainer>
            </div>
        </Card>
    );
}

// ==========================================
// RECENT MOVEMENTS
// ==========================================

function RecentMovements({ title }) {
    return (
        <Card>
            <div className="mb-5 flex items-center justify-between">
                <div>
                    <h3 className="text-sm font-bold">
                        {title}
                    </h3>

                    <p className="mt-1 text-xs muted-text">
                        Latest inventory transactions
                    </p>
                </div>

                <Activity size={20} className="text-blue-500" />
            </div>

            <div className="overflow-x-auto">
                <table className="w-full min-w-[600px] text-left">
                    <thead>
                        <tr className="border-b border-[var(--border)]">
                            {[
                                "Product",
                                "SKU",
                                "Movement",
                                "Quantity",
                                "Date",
                            ].map((heading) => (
                                <th
                                    key={heading}
                                    className="px-3 py-3 text-xs font-semibold muted-text"
                                >
                                    {heading}
                                </th>
                            ))}
                        </tr>
                    </thead>

                    <tbody>
                        {recentMovements.map((movement, index) => (
                            <tr
                                key={`${movement.sku}-${index}`}
                                className="border-b border-[var(--border)] last:border-0"
                            >
                                <td className="px-3 py-4 text-xs font-semibold">
                                    {movement.product}
                                </td>

                                <td className="px-3 py-4 text-xs muted-text">
                                    {movement.sku}
                                </td>

                                <td className="px-3 py-4">
                                    <span
                                        className={`rounded-md px-2 py-1 text-[10px] font-semibold ${
                                            movement.type === "Received"
                                                ? "bg-green-500/10 text-green-500"
                                                : "bg-blue-500/10 text-blue-500"
                                        }`}
                                    >
                                        {movement.type}
                                    </span>
                                </td>

                                <td className="px-3 py-4 text-xs font-semibold">
                                    {movement.quantity}
                                </td>

                                <td className="px-3 py-4 text-xs muted-text">
                                    {movement.date}
                                </td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>

            <Link
                to="/inventory"
                className="mt-4 flex items-center justify-end gap-2 text-xs font-semibold text-blue-500 hover:text-blue-600"
            >
                View all movements
                <ArrowRight size={15} />
            </Link>
        </Card>
    );
}

// ==========================================
// DASHBOARD PAGE
// ==========================================

function DashboardPage() {
    // Role is provided by your existing ProtectedRoute.
    const outletContext = useOutletContext() || {};

    const role =
        outletContext.role ||
        outletContext.membership?.role ||
        "inventory_staff";

    const config =
        DASHBOARD_CONFIG[role] ||
        DASHBOARD_CONFIG.inventory_staff;

    const RoleIcon = config.icon;

    const quickActions =
        QUICK_ACTIONS[role] ||
        QUICK_ACTIONS.inventory_staff;

    return (
        <>
            <PageHeader
                title={config.title}
                description={config.description}
            />

            {/* ROLE WELCOME SECTION */}

            <Card className="mb-6">
                <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
                    <div className="flex items-center gap-3">
                        <div className="rounded-xl bg-blue-500/10 p-3 text-blue-500">
                            <RoleIcon size={25} />
                        </div>

                        <div>
                            <p className="text-xs muted-text">
                                Your workspace
                            </p>

                            <h2 className="mt-1 text-lg font-bold">
                                {config.welcome}
                            </h2>

                            <p className="mt-1 text-xs muted-text">
                                Role: {role.replaceAll("_", " ")}
                            </p>
                        </div>
                    </div>

                    <Link
                        to="/inventory"
                        className="inline-flex items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 py-3 text-xs font-semibold text-white transition hover:bg-blue-700"
                    >
                        Open Inventory
                        <ArrowRight size={16} />
                    </Link>
                </div>
            </Card>

            {/* STATISTICS */}

            <div className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
                {config.stats.map((item) => (
                    <StatCard
                        key={item.title}
                        item={item}
                    />
                ))}
            </div>

            {/* QUICK ACTIONS */}

            <div className="mb-6">
                <div className="mb-4">
                    <h3 className="text-sm font-bold">
                        Quick Actions
                    </h3>

                    <p className="mt-1 text-xs muted-text">
                        Common activities available in your workspace.
                    </p>
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
                    {quickActions.map((item) => (
                        <QuickActionCard
                            key={item.title}
                            item={item}
                        />
                    ))}
                </div>
            </div>

            {/* CHART AND LOW STOCK */}

            {config.showChart && (
                <div className="mb-6 grid grid-cols-1 gap-5 xl:grid-cols-3">
                    <div className="xl:col-span-2">
                        <StockMovementChart />
                    </div>

                    <LowStockSection />
                </div>
            )}

            {/* STAFF DASHBOARD */}

            {!config.showChart && (
                <div className="mb-6">
                    <LowStockSection />
                </div>
            )}

            {/* ADMIN TEAM MANAGEMENT */}

            {config.showTeam && (
                <Card className="mb-6">
                    <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
                        <div className="flex items-center gap-3">
                            <div className="rounded-xl bg-purple-500/10 p-3 text-purple-500">
                                <Users size={22} />
                            </div>

                            <div>
                                <h3 className="text-sm font-bold">
                                    Employee Management
                                </h3>

                                <p className="mt-1 text-xs muted-text">
                                    Create staff and manager accounts and manage business access.
                                </p>
                            </div>
                        </div>

                        <Link
                            to="/users"
                            className="inline-flex items-center justify-center gap-2 rounded-xl border border-[var(--border)] px-4 py-3 text-xs font-semibold transition hover:border-blue-500 hover:text-blue-500"
                        >
                            Manage Employees
                            <ArrowRight size={15} />
                        </Link>
                    </div>
                </Card>
            )}

            {/* RECENT MOVEMENTS */}

            <div className="mb-6">
                <RecentMovements title={config.movementTitle} />
            </div>

            {/* DEMO DATA NOTICE */}

            <p className="mt-4 text-[10px] muted-text">
                Demonstration figures only. Connect these sections to your
                Supabase inventory tables to display actual business data.
            </p>
        </>
    );
}

export default DashboardPage;
