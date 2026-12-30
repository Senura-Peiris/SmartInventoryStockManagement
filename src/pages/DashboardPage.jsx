
import React, {
    useCallback,
    useEffect,
    useMemo,
    useState,
} from "react";

import { Link, useOutletContext } from "react-router-dom";
import { supabase } from "../lib/supabase";
import DashboardChatbot from "../components/common/DashboardChatbot";

import {
    Package,
    Boxes,
    AlertTriangle,
    DollarSign,
    Activity,
    Users,
    ShoppingCart,
    Truck,
    BarChart3,
    Plus,
    ArrowRight,
    Warehouse,
    PackageCheck,
    PackageMinus,
    PackageX,
    ShieldCheck,
    BriefcaseBusiness,
    ArrowDownToLine,
    ArrowUpFromLine,
    Clock,
} from "lucide-react";

import {
    ResponsiveContainer,
    CartesianGrid,
    XAxis,
    YAxis,
    Tooltip,
    Legend,
    Area,
    AreaChart,
} from "recharts";

import PageHeader from "../components/common/PageHeader";
import Card from "../components/common/Card";

const TRANSACTION_FETCH_SIZE = 1000;
const LOW_STOCK_LIMIT = 10;

// ==========================================
// FORMATTING HELPERS
// ==========================================

const formatNumber = (value) =>
    new Intl.NumberFormat("en-US").format(Number(value || 0));

const formatCurrency = (value) => {
    const amount = Number(value || 0);

    return `Rs. ${new Intl.NumberFormat("en-US", {
        notation: "compact",
        maximumFractionDigits: 2,
    }).format(amount)}`;
};

const formatDate = (value) => {
    if (!value) return "—";

    return new Date(value).toLocaleString("en-LK", {
        year: "numeric",
        month: "short",
        day: "numeric",
        hour: "2-digit",
        minute: "2-digit",
    });
};

// ==========================================
// FETCH ALL INVENTORY TRANSACTIONS
// ==========================================

async function fetchAllTransactions(businessId, startDate) {
    let allTransactions = [];
    let offset = 0;

    while (true) {
        const { data, error } = await supabase
            .from("inventory_transactions")
            .select(`
                id,
                business_id,
                product_id,
                movement_type,
                quantity,
                previous_quantity,
                new_quantity,
                notes,
                created_by,
                created_at
            `)
            .eq("business_id", businessId)
            .gte("created_at", startDate.toISOString())
            .order("created_at", { ascending: true })
            .range(offset, offset + TRANSACTION_FETCH_SIZE - 1);

        if (error) throw error;

        const batch = data || [];

        allTransactions = allTransactions.concat(batch);

        if (batch.length < TRANSACTION_FETCH_SIZE) {
            break;
        }

        offset += TRANSACTION_FETCH_SIZE;
    }

    return allTransactions;
}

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
                <div className="min-w-0">
                    <p className="text-xs font-medium muted-text">
                        {item.title}
                    </p>

                    <h2 className="mt-3 text-2xl font-bold">
                        {item.value}
                    </h2>
                </div>

                <div className="shrink-0 rounded-xl bg-blue-500/10 p-3 text-blue-500">
                    <Icon size={21} />
                </div>
            </div>

            <p className="mt-4 text-xs muted-text">
                {item.description}
            </p>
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
                <div className={`rounded-xl p-3 ${iconColors[item.color]}`}>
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

function LowStockSection({
    products = [],
    loading = false,
    error = "",
}) {
    return (
        <Card>
            <div className="mb-5 flex items-center justify-between">
                <div>
                    <h3 className="text-sm font-bold">
                        Low Stock Alerts
                    </h3>

                    <p className="mt-1 text-xs muted-text">
                        Products with 10 or fewer items remaining
                    </p>
                </div>

                <AlertTriangle
                    size={20}
                    className="text-amber-500"
                />
            </div>

            {loading ? (
                <div className="py-10 text-center">
                    <p className="text-xs muted-text">
                        Loading stock alerts...
                    </p>
                </div>
            ) : error ? (
                <div className="rounded-lg bg-red-500/10 p-4">
                    <p className="text-xs font-medium text-red-500">
                        Unable to load low-stock products.
                    </p>

                    <p className="mt-2 text-xs text-red-500">
                        {error}
                    </p>
                </div>
            ) : products.length === 0 ? (
                <div className="rounded-xl bg-green-500/10 p-6 text-center">
                    <PackageCheck
                        size={30}
                        className="mx-auto text-green-500"
                    />

                    <p className="mt-3 text-sm font-semibold text-green-600">
                        All stock levels are healthy!
                    </p>

                    <p className="mt-1 text-xs muted-text">
                        No products currently have 10 or fewer items.
                    </p>
                </div>
            ) : (
                <div className="space-y-5">
                    {products.map((item) => {
                        const quantity = Number(item.quantity) || 0;

                        return (
                            <div key={item.id}>
                                <div className="flex justify-between gap-3">
                                    <div className="min-w-0">
                                        <p className="truncate text-xs font-semibold">
                                            {item.product_name}
                                        </p>

                                        <p className="mt-1 text-[10px] muted-text">
                                            {item.sku || "No SKU"}
                                        </p>
                                    </div>

                                    <span className="shrink-0 text-xs font-bold text-amber-600">
                                        {quantity} left
                                    </span>
                                </div>

                                <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-[var(--surface-secondary)]">
                                    <div
                                        className="h-full rounded-full bg-amber-500"
                                        style={{
                                            width: `${Math.max(
                                                0,
                                                Math.min(
                                                    (quantity / LOW_STOCK_LIMIT) * 100,
                                                    100
                                                )
                                            )}%`,
                                        }}
                                    />
                                </div>
                            </div>
                        );
                    })}
                </div>
            )}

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

function StockMovementChart({
    data = [],
    loading = false,
    error = "",
}) {
    const hasMovement = data.some(
        (item) => item.received > 0 || item.issued > 0
    );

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
                    Last 7 months
                </span>
            </div>

            {loading ? (
                <div className="flex h-[270px] items-center justify-center">
                    <p className="text-xs muted-text">
                        Loading stock movement data...
                    </p>
                </div>
            ) : error ? (
                <div className="flex h-[270px] items-center justify-center">
                    <p className="max-w-sm text-center text-xs text-red-500">
                        Unable to load stock movements: {error}
                    </p>
                </div>
            ) : !hasMovement ? (
                <div className="flex h-[270px] flex-col items-center justify-center text-center">
                    <Activity
                        size={34}
                        className="text-[var(--muted)]"
                    />

                    <p className="mt-3 text-sm font-semibold">
                        No stock movements yet
                    </p>

                    <p className="mt-1 text-xs muted-text">
                        Stock receiving and issuing records will appear here.
                    </p>
                </div>
            ) : (
                <div className="h-[270px] w-full">
                    <ResponsiveContainer width="100%" height="100%">
                        <AreaChart data={data}>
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
                                allowDecimals={false}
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

                            <Legend />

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
            )}
        </Card>
    );
}

// ==========================================
// MOVEMENT BADGE
// ==========================================

function MovementBadge({ type }) {
    const isReceived = type === "stock_in";

    return (
        <span
            className={`inline-flex items-center gap-1 rounded-md px-2 py-1 text-[10px] font-semibold ${isReceived
                ? "bg-green-500/10 text-green-500"
                : "bg-blue-500/10 text-blue-500"
                }`}
        >
            {isReceived ? (
                <ArrowDownToLine size={12} />
            ) : (
                <ArrowUpFromLine size={12} />
            )}

            {isReceived ? "Received" : "Issued"}
        </span>
    );
}

// ==========================================
// RECENT MOVEMENTS
// ==========================================

function RecentMovements({
    title,
    transactions = [],
    products = [],
    loading = false,
    error = "",
}) {
    const productMap = useMemo(() => {
        return new Map(
            products.map((product) => [product.id, product])
        );
    }, [products]);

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

                <Activity
                    size={20}
                    className="text-blue-500"
                />
            </div>

            {loading ? (
                <div className="py-10 text-center">
                    <p className="text-xs muted-text">
                        Loading recent movements...
                    </p>
                </div>
            ) : error ? (
                <div className="rounded-lg bg-red-500/10 p-4">
                    <p className="text-xs text-red-500">
                        Unable to load recent movements: {error}
                    </p>
                </div>
            ) : transactions.length === 0 ? (
                <div className="py-10 text-center">
                    <Clock
                        size={30}
                        className="mx-auto text-[var(--muted)]"
                    />

                    <p className="mt-3 text-sm font-semibold">
                        No stock movements recorded
                    </p>

                    <p className="mt-1 text-xs muted-text">
                        Your recent stock activity will appear here.
                    </p>
                </div>
            ) : (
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
                            {transactions.map((transaction) => {
                                const product = productMap.get(
                                    transaction.product_id
                                );

                                const isReceived =
                                    transaction.movement_type === "stock_in";

                                return (
                                    <tr
                                        key={transaction.id}
                                        className="border-b border-[var(--border)] last:border-0"
                                    >
                                        <td className="px-3 py-4 text-xs font-semibold">
                                            {product?.product_name || "Product"}
                                        </td>

                                        <td className="px-3 py-4 text-xs muted-text">
                                            {product?.sku || "—"}
                                        </td>

                                        <td className="px-3 py-4">
                                            <MovementBadge
                                                type={transaction.movement_type}
                                            />
                                        </td>

                                        <td
                                            className={`px-3 py-4 text-xs font-semibold ${isReceived
                                                ? "text-green-500"
                                                : "text-blue-500"
                                                }`}
                                        >
                                            {isReceived ? "+" : "-"}
                                            {formatNumber(transaction.quantity)}
                                        </td>

                                        <td className="whitespace-nowrap px-3 py-4 text-xs muted-text">
                                            {formatDate(transaction.created_at)}
                                        </td>
                                    </tr>
                                );
                            })}
                        </tbody>
                    </table>
                </div>
            )}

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
    const outletContext = useOutletContext() || {};

    const businessId =
        outletContext.businessId ||
        outletContext.membership?.business_id;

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


    const [dashboardPreferences, setDashboardPreferences] = useState({
        showStock: true,
        showOrders: true,
        showSuppliers: true,
        showReports: true,
    });
    const visibleQuickActions = useMemo(() => {
        return quickActions.filter((item) => {
            if (
                item.path === "/inventory" ||
                item.path === "/products"
            ) {
                return dashboardPreferences.showStock;
            }

            if (item.path === "/purchases") {
                return dashboardPreferences.showOrders;
            }

            if (item.path === "/suppliers") {
                return dashboardPreferences.showSuppliers;
            }

            if (item.path === "/reports") {
                return dashboardPreferences.showReports;
            }

            return true;
        });
    }, [quickActions, dashboardPreferences]);

    const [products, setProducts] = useState([]);
    const [transactions, setTransactions] = useState([]);

    const [dashboardLoading, setDashboardLoading] = useState(true);
    const [movementLoading, setMovementLoading] = useState(true);

    const [dashboardError, setDashboardError] = useState("");
    const [movementError, setMovementError] = useState("");

    // ==========================================
    // LOAD DASHBOARD DATA
    // ==========================================

    const fetchDashboardData = useCallback(
        async (showLoading = false) => {
            if (!businessId) {
                setProducts([]);
                setTransactions([]);

                setDashboardError(
                    "Business information is unavailable. Please check your account membership."
                );

                setMovementError(
                    "Business information is unavailable."
                );

                setDashboardLoading(false);
                setMovementLoading(false);

                return;
            }

            if (showLoading) {
                setDashboardLoading(true);
                setMovementLoading(true);
            }

            setDashboardError("");
            setMovementError("");

            // Fetch active products.
            try {
                const { data, error } = await supabase
                    .from("products")
                    .select(`
                        id,
                        business_id,
                        product_name,
                        sku,
                        quantity,
                        purchase_price,
                        selling_price,
                        reorder_level,
                        is_active
                    `)
                    .eq("business_id", businessId)
                    .eq("is_active", true)
                    .order("product_name", { ascending: true });

                if (error) throw error;

                setProducts(data || []);
            } catch (error) {
                console.error("Dashboard products error:", error);

                setProducts([]);
                setDashboardError(
                    error.message || "Unable to load product information."
                );
            } finally {
                setDashboardLoading(false);
            }

            // Fetch inventory transactions for the last seven months.
            try {
                const now = new Date();

                const startDate = new Date(
                    now.getFullYear(),
                    now.getMonth() - 6,
                    1
                );

                const history = await fetchAllTransactions(
                    businessId,
                    startDate
                );

                setTransactions(history);
            } catch (error) {
                console.error("Dashboard transactions error:", error);

                setTransactions([]);

                setMovementError(
                    error.message || "Unable to load inventory transactions."
                );
            } finally {
                setMovementLoading(false);
            }
        },
        [businessId]
    );

    // ==========================================
    // INITIAL LOAD + REALTIME UPDATES
    // ==========================================

    useEffect(() => {
        fetchDashboardData(true);

        if (!businessId) return undefined;

        const channel = supabase
            .channel(`dashboard-live-${businessId}`)
            .on(
                "postgres_changes",
                {
                    event: "*",
                    schema: "public",
                    table: "products",
                    filter: `business_id=eq.${businessId}`,
                },
                () => {
                    fetchDashboardData(false);
                }
            )
            .on(
                "postgres_changes",
                {
                    event: "*",
                    schema: "public",
                    table: "inventory_transactions",
                    filter: `business_id=eq.${businessId}`,
                },
                () => {
                    fetchDashboardData(false);
                }
            )
            .subscribe();

        return () => {
            supabase.removeChannel(channel);
        };
    }, [businessId, fetchDashboardData]);

    useEffect(() => {
        function loadDashboardPreferences() {
            try {
                const saved = localStorage.getItem(
                    "inventory-dashboard-preferences"
                );

                if (saved) {
                    setDashboardPreferences({
                        showStock: true,
                        showOrders: true,
                        showSuppliers: true,
                        showReports: true,
                        ...JSON.parse(saved),
                    });
                }
            } catch (error) {
                console.error(
                    "Unable to load dashboard preferences:",
                    error
                );
            }
        }

        loadDashboardPreferences();

        window.addEventListener(
            "dashboard-preferences-updated",
            loadDashboardPreferences
        );

        return () => {
            window.removeEventListener(
                "dashboard-preferences-updated",
                loadDashboardPreferences
            );
        };
    }, []);

    useEffect(() => {
        function loadDashboardPreferences() {
            try {
                const saved = localStorage.getItem(
                    "inventory-dashboard-preferences"
                );

                if (saved) {
                    setDashboardPreferences({
                        showStock: true,
                        showOrders: true,
                        showSuppliers: true,
                        showReports: true,
                        ...JSON.parse(saved),
                    });
                }
            } catch (error) {
                console.error("Unable to load dashboard preferences:", error);
            }
        }

        loadDashboardPreferences();

        window.addEventListener(
            "dashboard-preferences-updated",
            loadDashboardPreferences
        );

        return () => {
            window.removeEventListener(
                "dashboard-preferences-updated",
                loadDashboardPreferences
            );
        };
    }, []);

    // ==========================================
    // PRODUCT STATISTICS
    // ==========================================

    const productStats = useMemo(() => {
        const totalProducts = products.length;

        const totalUnits = products.reduce(
            (sum, product) =>
                sum + Number(product.quantity || 0),
            0
        );

        const inventoryValue = products.reduce(
            (sum, product) => {
                const quantity = Number(product.quantity || 0);
                const purchasePrice = Number(product.purchase_price || 0);

                return sum + quantity * purchasePrice;
            },
            0
        );

        const lowStockProducts = products.filter((product) => {
            const quantity = Number(product.quantity || 0);

            return quantity > 0 && quantity <= LOW_STOCK_LIMIT;
        });

        const outOfStockProducts = products.filter(
            (product) => Number(product.quantity || 0) <= 0
        );

        return {
            totalProducts,
            totalUnits,
            inventoryValue,
            lowStockProducts,
            outOfStockProducts,
        };
    }, [products]);

    // ==========================================
    // TODAY'S MOVEMENT STATISTICS
    // ==========================================

    const todayStats = useMemo(() => {
        const now = new Date();

        const startOfToday = new Date(
            now.getFullYear(),
            now.getMonth(),
            now.getDate()
        );

        let received = 0;
        let issued = 0;

        transactions.forEach((transaction) => {
            if (!transaction.created_at) return;

            const transactionDate = new Date(transaction.created_at);

            if (transactionDate < startOfToday) return;

            const quantity = Number(transaction.quantity || 0);

            if (transaction.movement_type === "stock_in") {
                received += quantity;
            } else if (transaction.movement_type === "stock_out") {
                issued += quantity;
            }
        });

        return {
            received,
            issued,
        };
    }, [transactions]);

    // ==========================================
    // RECENT MOVEMENTS
    // ==========================================

    const recentTransactions = useMemo(() => {
        return [...transactions]
            .sort(
                (a, b) =>
                    new Date(b.created_at) - new Date(a.created_at)
            )
            .slice(0, 6);
    }, [transactions]);

    // ==========================================
    // MONTHLY CHART DATA
    // ==========================================

    const movementData = useMemo(() => {
        const now = new Date();
        const monthlyData = [];

        for (let i = 6; i >= 0; i--) {
            const date = new Date(
                now.getFullYear(),
                now.getMonth() - i,
                1
            );

            monthlyData.push({
                key: `${date.getFullYear()}-${String(
                    date.getMonth() + 1
                ).padStart(2, "0")}`,

                month: date.toLocaleString("en-US", {
                    month: "short",
                }),

                received: 0,
                issued: 0,
            });
        }

        const monthlyMap = new Map(
            monthlyData.map((item) => [item.key, item])
        );

        transactions.forEach((transaction) => {
            if (!transaction.created_at) return;

            const date = new Date(transaction.created_at);

            const key = `${date.getFullYear()}-${String(
                date.getMonth() + 1
            ).padStart(2, "0")}`;

            const month = monthlyMap.get(key);

            if (!month) return;

            const quantity = Number(transaction.quantity || 0);

            if (transaction.movement_type === "stock_in") {
                month.received += quantity;
            } else if (transaction.movement_type === "stock_out") {
                month.issued += quantity;
            }
        });

        return monthlyData.map(({ key, ...item }) => item);
    }, [transactions]);

    // ==========================================
    // MANAGER MOVEMENT COUNT
    // ==========================================

    const last30DayMovementCount = useMemo(() => {
        const startDate = new Date();

        startDate.setDate(startDate.getDate() - 30);

        return transactions.filter((transaction) => {
            return (
                transaction.created_at &&
                new Date(transaction.created_at) >= startDate
            );
        }).length;
    }, [transactions]);

    // ==========================================
    // ROLE-BASED DYNAMIC STATISTICS
    // ==========================================

    const stats = useMemo(() => {
        const loadingValue = dashboardLoading ? "..." : null;

        if (role === "admin") {
            return [
                {
                    title: "Total Products",
                    value:
                        loadingValue ?? formatNumber(productStats.totalProducts),
                    description: "Active products in your catalogue",
                    icon: Package,
                },
                {
                    title: "Inventory Value",
                    value:
                        loadingValue ?? formatCurrency(productStats.inventoryValue),
                    description: "Current stock value at purchase cost",
                    icon: DollarSign,
                },
                {
                    title: "Low Stock Items",
                    value:
                        loadingValue ??
                        formatNumber(productStats.lowStockProducts.length),
                    description: "Products with 1–10 units remaining",
                    icon: AlertTriangle,
                },
                {
                    title: "Out of Stock",
                    value:
                        loadingValue ??
                        formatNumber(productStats.outOfStockProducts.length),
                    description: "Products with no available units",
                    icon: Boxes,
                },
            ];
        }

        if (role === "manager") {
            return [
                {
                    title: "Total Products",
                    value:
                        loadingValue ?? formatNumber(productStats.totalProducts),
                    description: "Active products in your catalogue",
                    icon: Package,
                },
                {
                    title: "Low Stock Items",
                    value:
                        loadingValue ??
                        formatNumber(productStats.lowStockProducts.length),
                    description: "Products with 1–10 units remaining",
                    icon: AlertTriangle,
                },
                {
                    title: "Stock Movements",
                    value:
                        movementLoading
                            ? "..."
                            : formatNumber(last30DayMovementCount),
                    description: "Recorded transactions in the last 30 days",
                    icon: Activity,
                },
                {
                    title: "Out of Stock",
                    value:
                        loadingValue ??
                        formatNumber(productStats.outOfStockProducts.length),
                    description: "Products with no available units",
                    icon: PackageX,
                },
            ];
        }

        return [
            {
                title: "Available Products",
                value:
                    loadingValue ?? formatNumber(productStats.totalProducts),
                description: "Active products in your catalogue",
                icon: Package,
            },
            {
                title: "Items Received",
                value:
                    movementLoading
                        ? "..."
                        : formatNumber(todayStats.received),
                description: "Units received today",
                icon: PackageCheck,
            },
            {
                title: "Items Issued",
                value:
                    movementLoading
                        ? "..."
                        : formatNumber(todayStats.issued),
                description: "Units issued today",
                icon: PackageMinus,
            },
            {
                title: "Low Stock Items",
                value:
                    loadingValue ??
                    formatNumber(productStats.lowStockProducts.length),
                description: "Products with 1–10 units remaining",
                icon: AlertTriangle,
            },
        ];
    }, [
        role,
        dashboardLoading,
        movementLoading,
        productStats,
        todayStats,
        last30DayMovementCount,
    ]);

    // ==========================================
    // LOW STOCK PRODUCTS FOR DISPLAY
    // ==========================================

    const lowStockProducts = useMemo(() => {
        return [...productStats.lowStockProducts]
            .sort(
                (a, b) =>
                    Number(a.quantity || 0) - Number(b.quantity || 0)
            )
            .slice(0, 5);
    }, [productStats.lowStockProducts]);

    // ==========================================
    // PAGE
    // ==========================================

    return (
        <div className="min-h-screen rounded-2xl  p-4 sm:p-6">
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

            {/* DATA ERROR */}

            {dashboardError && (
                <div className="mb-5 rounded-xl border border-red-500/20 bg-red-500/10 p-4 text-sm text-red-500">
                    Unable to load product statistics: {dashboardError}
                </div>
            )}
            {/* STATISTICS */}

            {dashboardPreferences.showStock && (
                <div className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
                    {stats.map((item) => (
                        <StatCard
                            key={item.title}
                            item={item}
                        />
                    ))}
                </div>
            )}

            {/* QUICK ACTIONS */}

            {visibleQuickActions.length > 0 && (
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
                        {visibleQuickActions.map((item) => (
                            <QuickActionCard
                                key={item.title}
                                item={item}
                            />
                        ))}
                    </div>
                </div>
            )}

            {/* REPORTS OVERVIEW */}

            {config.showChart && dashboardPreferences.showReports && (
                <div className="mb-6">
                    <StockMovementChart
                        data={movementData}
                        loading={movementLoading}
                        error={movementError}
                    />
                </div>
            )}

            {/* STOCK OVERVIEW - LOW STOCK */}

            {dashboardPreferences.showStock && (
                <div className="mb-6">
                    <LowStockSection
                        products={lowStockProducts}
                        loading={dashboardLoading}
                        error={dashboardError}
                    />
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

            {dashboardPreferences.showStock && (
                <div className="mb-6">
                    <RecentMovements
                        title={config.movementTitle}
                        transactions={recentTransactions}
                        products={products}
                        loading={movementLoading}
                        error={movementError}
                    />
                </div>
            )}

            <DashboardChatbot
                businessId={businessId}
                role={role}
            />
        </div>
    );
}

export default DashboardPage;
