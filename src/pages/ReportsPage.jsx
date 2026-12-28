
import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useOutletContext } from "react-router-dom";
import {
    Activity,
    ArrowDownRight,
    ArrowUpRight,
    BarChart3,
    Boxes,
    CalendarDays,
    Clock,
    Package,
    RefreshCw,
    ShoppingBag,
    TrendingDown,
    TrendingUp,
} from "lucide-react";
import {
    Bar,
    BarChart,
    CartesianGrid,
    Legend,
    ResponsiveContainer,
    Tooltip,
    XAxis,
    YAxis,
} from "recharts";

import { supabase } from "../lib/supabase";

const numberFormat = new Intl.NumberFormat("en-US");

const formatNumber = (value) => numberFormat.format(value || 0);

const getStartOfDay = (date = new Date()) => {
    const result = new Date(date);
    result.setHours(0, 0, 0, 0);
    return result;
};

const getStartOfMonth = (date = new Date()) => {
    return new Date(date.getFullYear(), date.getMonth(), 1);
};

const getStartOfYear = (date = new Date()) => {
    return new Date(date.getFullYear(), 0, 1);
};

const getNextDay = (date) => {
    const result = new Date(date);
    result.setDate(result.getDate() + 1);
    return result;
};

const getNextMonth = (date) => {
    return new Date(date.getFullYear(), date.getMonth() + 1, 1);
};

const getNextYear = (date) => {
    return new Date(date.getFullYear() + 1, 0, 1);
};

const isWithinRange = (dateValue, start, end) => {
    const date = new Date(dateValue);
    return date >= start && date < end;
};

const getMovementSummary = (transactions, start, end) => {
    const filtered = transactions.filter((transaction) =>
        isWithinRange(transaction.created_at, start, end)
    );

    const stockIn = filtered
        .filter((item) => item.movement_type === "stock_in")
        .reduce((total, item) => total + Number(item.quantity || 0), 0);

    const stockOut = filtered
        .filter((item) => item.movement_type === "stock_out")
        .reduce((total, item) => total + Number(item.quantity || 0), 0);

    return {
        transactionCount: filtered.length,
        stockIn,
        stockOut,
        totalUnits: stockIn + stockOut,
        netMovement: stockIn - stockOut,
    };
};

function StatCard({ title, value, subtitle, icon: Icon, color = "blue" }) {
    const colors = {
        blue: "bg-blue-500/10 text-blue-500",
        green: "bg-emerald-500/10 text-emerald-500",
        red: "bg-red-500/10 text-red-500",
        purple: "bg-purple-500/10 text-purple-500",
        orange: "bg-orange-500/10 text-orange-500",
    };

    return (
        <div className="rounded-2xl border p-5"
            style={{ background: "var(--surface)", borderColor: "var(--border)" }}>
            <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                    <p className="text-sm muted-text">{title}</p>
                    <h3 className="mt-3 text-2xl font-bold" style={{ color: "var(--text)" }}>
                        {formatNumber(value)}
                    </h3>
                    <p className="mt-2 text-xs muted-text">{subtitle}</p>
                </div>

                <div className={`rounded-xl p-3 ${colors[color] || colors.blue}`}>
                    <Icon size={21} />
                </div>
            </div>
        </div>
    );
}

function MovementSummaryCard({ title, summary, icon: Icon }) {
    return (
        <div className="rounded-2xl border p-5"
            style={{ background: "var(--surface)", borderColor: "var(--border)" }}>
            <div className="flex items-center justify-between gap-3">
                <div>
                    <p className="text-sm muted-text">{title}</p>
                    <h3 className="mt-2 text-2xl font-bold" style={{ color: "var(--text)" }}>
                        {formatNumber(summary.transactionCount)}
                    </h3>
                    <p className="mt-1 text-xs muted-text">Stock transactions</p>
                </div>

                <div className="rounded-xl bg-purple-500/10 p-3 text-purple-500">
                    <Icon size={21} />
                </div>
            </div>

            <div className="mt-5 grid grid-cols-2 gap-3">
                <div className="rounded-xl bg-emerald-500/10 p-3">
                    <div className="flex items-center gap-1 text-xs text-emerald-600">
                        <ArrowDownRight size={14} />
                        Stock In
                    </div>
                    <p className="mt-1 text-lg font-semibold text-emerald-600">
                        {formatNumber(summary.stockIn)}
                    </p>
                    <p className="text-xs text-emerald-600/80">Units</p>
                </div>

                <div className="rounded-xl bg-red-500/10 p-3">
                    <div className="flex items-center gap-1 text-xs text-red-500">
                        <ArrowUpRight size={14} />
                        Stock Out
                    </div>
                    <p className="mt-1 text-lg font-semibold text-red-500">
                        {formatNumber(summary.stockOut)}
                    </p>
                    <p className="text-xs text-red-500/80">Units</p>
                </div>
            </div>

            <div className="mt-3 flex items-center justify-between text-xs">
                <span className="muted-text">Total units moved</span>
                <strong style={{ color: "var(--text)" }}>
                    {formatNumber(summary.totalUnits)}
                </strong>
            </div>
        </div>
    );
}

function ProductRanking({ title, subtitle, products, type }) {
    const isOut = type === "out";

    return (
        <div className="rounded-2xl border p-5"
            style={{ background: "var(--surface)", borderColor: "var(--border)" }}>
            <div className="mb-5 flex items-center gap-3">
                <div className={`rounded-xl p-3 ${
                    isOut
                        ? "bg-orange-500/10 text-orange-500"
                        : "bg-emerald-500/10 text-emerald-500"
                }`}>
                    {isOut ? <TrendingUp size={21} /> : <ShoppingBag size={21} />}
                </div>

                <div>
                    <h3 className="font-semibold" style={{ color: "var(--text)" }}>
                        {title}
                    </h3>
                    <p className="text-xs muted-text">{subtitle}</p>
                </div>
            </div>

            {products.length === 0 ? (
                <p className="py-8 text-center text-sm muted-text">
                    No stock movement data available yet.
                </p>
            ) : (
                <div className="space-y-4">
                    {products.map((product, index) => (
                        <div key={product.id} className="flex items-center gap-3">
                            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-sm font-semibold"
                                style={{
                                    background: "var(--surface-secondary)",
                                    color: "var(--text)",
                                }}>
                                {index + 1}
                            </div>

                            <div className="min-w-0 flex-1">
                                <p className="truncate text-sm font-medium"
                                    style={{ color: "var(--text)" }}>
                                    {product.product_name}
                                </p>
                                <p className="text-xs muted-text">
                                    {product.sku || "No SKU"}
                                </p>
                            </div>

                            <div className="text-right">
                                <p className="text-sm font-bold"
                                    style={{ color: "var(--text)" }}>
                                    {formatNumber(product.movedQuantity)}
                                </p>
                                <p className="text-xs muted-text">Units</p>
                            </div>
                        </div>
                    ))}
                </div>
            )}
        </div>
    );
}

function StockLevelCard({ title, product, type }) {
    const isHigh = type === "high";

    return (
        <div className="rounded-2xl border p-5"
            style={{ background: "var(--surface)", borderColor: "var(--border)" }}>
            <div className="flex items-center gap-3">
                <div className={`rounded-xl p-3 ${
                    isHigh
                        ? "bg-blue-500/10 text-blue-500"
                        : "bg-red-500/10 text-red-500"
                }`}>
                    {isHigh ? <TrendingUp size={21} /> : <TrendingDown size={21} />}
                </div>

                <div>
                    <h3 className="font-semibold" style={{ color: "var(--text)" }}>
                        {title}
                    </h3>
                    <p className="text-xs muted-text">Current inventory level</p>
                </div>
            </div>

            {product ? (
                <div className="mt-5">
                    <p className="truncate text-base font-semibold"
                        style={{ color: "var(--text)" }}>
                        {product.product_name}
                    </p>
                    <p className="mt-1 text-xs muted-text">
                        SKU: {product.sku || "Not available"}
                    </p>

                    <div className="mt-4 flex items-end justify-between">
                        <span className="text-xs muted-text">Available quantity</span>
                        <strong className="text-2xl" style={{ color: "var(--text)" }}>
                            {formatNumber(product.quantity)}
                        </strong>
                    </div>
                </div>
            ) : (
                <p className="mt-5 text-sm muted-text">No products available.</p>
            )}
        </div>
    );
}

export default function ReportsPage() {
    const outlet = useOutletContext() || {};
    const businessId = outlet.businessId;

    const [products, setProducts] = useState([]);
    const [transactions, setTransactions] = useState([]);
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const [error, setError] = useState("");

    const fetchReports = useCallback(async (showRefresh = false) => {
        if (!businessId) {
            setLoading(false);
            setError("Business information is not available. Please log in again.");
            return;
        }

        if (showRefresh) {
            setRefreshing(true);
        } else {
            setLoading(true);
        }

        setError("");

        try {
            const [productsResult, transactionsResult] = await Promise.all([
                supabase
                    .from("products")
                    .select("id, product_name, sku, quantity, reorder_level, category")
                    .eq("business_id", businessId)
                    .eq("is_active", true),

                supabase
                    .from("inventory_transactions")
                    .select("id, business_id, product_id, movement_type, quantity, previous_quantity, new_quantity, notes, created_at")
                    .eq("business_id", businessId)
                    .order("created_at", { ascending: false }),
            ]);

            if (productsResult.error) throw productsResult.error;
            if (transactionsResult.error) throw transactionsResult.error;

            setProducts(productsResult.data || []);
            setTransactions(transactionsResult.data || []);
        } catch (err) {
            console.error("Reports loading error:", err);
            setError(err.message || "Unable to load reports.");
        } finally {
            setLoading(false);
            setRefreshing(false);
        }
    }, [businessId]);

    useEffect(() => {
        fetchReports();

        if (!businessId) return;

        const channel = supabase
            .channel(`reports-${businessId}`)
            .on(
                "postgres_changes",
                {
                    event: "*",
                    schema: "public",
                    table: "products",
                    filter: `business_id=eq.${businessId}`,
                },
                () => fetchReports(true)
            )
            .on(
                "postgres_changes",
                {
                    event: "*",
                    schema: "public",
                    table: "inventory_transactions",
                    filter: `business_id=eq.${businessId}`,
                },
                () => fetchReports(true)
            )
            .subscribe();

        return () => {
            supabase.removeChannel(channel);
        };
    }, [businessId, fetchReports]);

    const analytics = useMemo(() => {
        const now = new Date();

        const todayStart = getStartOfDay(now);
        const tomorrowStart = getNextDay(todayStart);

        const monthStart = getStartOfMonth(now);
        const nextMonthStart = getNextMonth(now);

        const yearStart = getStartOfYear(now);
        const nextYearStart = getNextYear(now);

        const today = getMovementSummary(
            transactions,
            todayStart,
            tomorrowStart
        );

        const month = getMovementSummary(
            transactions,
            monthStart,
            nextMonthStart
        );

        const year = getMovementSummary(
            transactions,
            yearStart,
            nextYearStart
        );

        const productMap = new Map(
            products.map((product) => [
                product.id,
                {
                    ...product,
                    movedQuantity: 0,
                },
            ])
        );

        const stockInMap = new Map();
        const stockOutMap = new Map();

        transactions.forEach((transaction) => {
            const product = productMap.get(transaction.product_id);
            if (!product) return;

            const quantity = Number(transaction.quantity || 0);

            if (transaction.movement_type === "stock_in") {
                stockInMap.set(
                    product.id,
                    (stockInMap.get(product.id) || 0) + quantity
                );
            }

            if (transaction.movement_type === "stock_out") {
                stockOutMap.set(
                    product.id,
                    (stockOutMap.get(product.id) || 0) + quantity
                );
            }
        });

        const mostPurchased = products
            .map((product) => ({
                ...product,
                movedQuantity: stockInMap.get(product.id) || 0,
            }))
            .filter((product) => product.movedQuantity > 0)
            .sort((a, b) => b.movedQuantity - a.movedQuantity)
            .slice(0, 5);

        const bestSelling = products
            .map((product) => ({
                ...product,
                movedQuantity: stockOutMap.get(product.id) || 0,
            }))
            .filter((product) => product.movedQuantity > 0)
            .sort((a, b) => b.movedQuantity - a.movedQuantity)
            .slice(0, 5);

        const highestStock = [...products].sort(
            (a, b) => Number(b.quantity || 0) - Number(a.quantity || 0)
        )[0] || null;

        const lowestStock = [...products].sort(
            (a, b) => Number(a.quantity || 0) - Number(b.quantity || 0)
        )[0] || null;

        const daysInMonth = new Date(
            now.getFullYear(),
            now.getMonth() + 1,
            0
        ).getDate();

        const dailyChart = Array.from(
            { length: daysInMonth },
            (_, index) => ({
                day: String(index + 1),
                stockIn: 0,
                stockOut: 0,
            })
        );

        transactions.forEach((transaction) => {
            const date = new Date(transaction.created_at);

            if (
                date.getFullYear() !== now.getFullYear() ||
                date.getMonth() !== now.getMonth()
            ) {
                return;
            }

            const dayIndex = date.getDate() - 1;
            const quantity = Number(transaction.quantity || 0);

            if (transaction.movement_type === "stock_in") {
                dailyChart[dayIndex].stockIn += quantity;
            } else if (transaction.movement_type === "stock_out") {
                dailyChart[dayIndex].stockOut += quantity;
            }
        });

        return {
            today,
            month,
            year,
            mostPurchased,
            bestSelling,
            highestStock,
            lowestStock,
            dailyChart,
        };
    }, [products, transactions]);

    if (loading) {
        return (
            <div className="flex min-h-[400px] items-center justify-center">
                <div className="text-center">
                    <RefreshCw className="mx-auto animate-spin text-blue-500" size={30} />
                    <p className="mt-3 text-sm muted-text">Loading inventory analytics...</p>
                </div>
            </div>
        );
    }

    if (error) {
        return (
            <div className="rounded-2xl border border-red-500/30 bg-red-500/5 p-6">
                <h2 className="font-semibold text-red-500">Unable to load reports</h2>
                <p className="mt-2 text-sm muted-text">{error}</p>
                <button
                    onClick={() => fetchReports()}
                    className="mt-4 rounded-xl bg-blue-600 px-4 py-2 text-sm font-medium text-white"
                >
                    Try again
                </button>
            </div>
        );
    }

    return (
        <div className="space-y-7 pb-8">
            {/* Page heading */}
            <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
                <div>
                    <div className="flex items-center gap-2">
                        <BarChart3 className="text-blue-500" size={25} />
                        <h1 className="text-2xl font-bold" style={{ color: "var(--text)" }}>
                            Reports & Analytics
                        </h1>
                    </div>
                    <p className="mt-2 text-sm muted-text">
                        Monitor stock performance and inventory movements.
                    </p>
                </div>

                <button
                    onClick={() => fetchReports(true)}
                    disabled={refreshing}
                    className="inline-flex items-center justify-center gap-2 rounded-xl border px-4 py-2.5 text-sm font-medium disabled:opacity-60"
                    style={{
                        background: "var(--surface)",
                        borderColor: "var(--border)",
                        color: "var(--text)",
                    }}
                >
                    <RefreshCw size={16} className={refreshing ? "animate-spin" : ""} />
                    {refreshing ? "Refreshing..." : "Refresh reports"}
                </button>
            </div>

            {/* Inventory overview */}
            <section>
                <div className="mb-4 flex items-center gap-2">
                    <Boxes size={19} className="text-blue-500" />
                    <h2 className="font-semibold" style={{ color: "var(--text)" }}>
                        Inventory Overview
                    </h2>
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
                    <StatCard
                        title="Total Active Products"
                        value={products.length}
                        subtitle="Products in your inventory"
                        icon={Package}
                        color="blue"
                    />

                    <StatCard
                        title="Total Available Stock"
                        value={products.reduce(
                            (total, product) => total + Number(product.quantity || 0),
                            0
                        )}
                        subtitle="Units currently available"
                        icon={Boxes}
                        color="green"
                    />

                    <StatCard
                        title="Low Stock Products"
                        value={products.filter(
                            (product) =>
                                Number(product.quantity || 0) <=
                                Number(product.reorder_level || 0)
                        ).length}
                        subtitle="At or below reorder level"
                        icon={TrendingDown}
                        color="orange"
                    />

                    <StatCard
                        title="Total Stock Transactions"
                        value={transactions.length}
                        subtitle="Recorded inventory movements"
                        icon={Activity}
                        color="purple"
                    />
                </div>
            </section>

            {/* Product performance */}
            <section>
                <div className="mb-4 flex items-center gap-2">
                    <TrendingUp size={19} className="text-blue-500" />
                    <h2 className="font-semibold" style={{ color: "var(--text)" }}>
                        Product Performance
                    </h2>
                </div>

                <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
                    <ProductRanking
                        title="Best-Selling Products"
                        subtitle="Ranked by stock-out quantity"
                        products={analytics.bestSelling}
                        type="out"
                    />

                    <ProductRanking
                        title="Most Purchased Products"
                        subtitle="Ranked by stock-in quantity"
                        products={analytics.mostPurchased}
                        type="in"
                    />
                </div>
            </section>

            {/* Highest and lowest stock */}
            <section>
                <div className="mb-4 flex items-center gap-2">
                    <Package size={19} className="text-blue-500" />
                    <h2 className="font-semibold" style={{ color: "var(--text)" }}>
                        Stock Level Analysis
                    </h2>
                </div>

                <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                    <StockLevelCard
                        title="Product with Highest Stock"
                        product={analytics.highestStock}
                        type="high"
                    />

                    <StockLevelCard
                        title="Product with Lowest Stock"
                        product={analytics.lowestStock}
                        type="low"
                    />
                </div>
            </section>

            {/* Daily, monthly and yearly movement */}
            <section>
                <div className="mb-4 flex items-center gap-2">
                    <CalendarDays size={19} className="text-blue-500" />
                    <h2 className="font-semibold" style={{ color: "var(--text)" }}>
                        Stock Movement Summary
                    </h2>
                </div>

                <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
                    <MovementSummaryCard
                        title="Today"
                        summary={analytics.today}
                        icon={Clock}
                    />

                    <MovementSummaryCard
                        title="This Month"
                        summary={analytics.month}
                        icon={CalendarDays}
                    />

                    <MovementSummaryCard
                        title="This Year"
                        summary={analytics.year}
                        icon={BarChart3}
                    />
                </div>
            </section>

            {/* Current month chart */}
            <section className="rounded-2xl border p-5"
                style={{ background: "var(--surface)", borderColor: "var(--border)" }}>
                <div className="mb-6">
                    <h2 className="font-semibold" style={{ color: "var(--text)" }}>
                        Monthly Stock Movement
                    </h2>
                    <p className="mt-1 text-sm muted-text">
                        Daily stock-in and stock-out quantities for the current month.
                    </p>
                </div>

                <div className="h-[320px] w-full">
                    <ResponsiveContainer width="100%" height="100%">
                        <BarChart
                            data={analytics.dailyChart}
                            margin={{ top: 10, right: 10, left: 0, bottom: 5 }}
                        >
                            <CartesianGrid
                                strokeDasharray="3 3"
                                vertical={false}
                                stroke="var(--border)"
                            />
                            <XAxis
                                dataKey="day"
                                tick={{ fill: "var(--muted)", fontSize: 11 }}
                                axisLine={{ stroke: "var(--border)" }}
                                tickLine={false}
                            />
                            <YAxis
                                allowDecimals={false}
                                tick={{ fill: "var(--muted)", fontSize: 11 }}
                                axisLine={false}
                                tickLine={false}
                            />
                            <Tooltip
                                contentStyle={{
                                    background: "var(--surface)",
                                    border: "1px solid var(--border)",
                                    borderRadius: "12px",
                                    color: "var(--text)",
                                }}
                                formatter={(value, name) => [
                                    `${formatNumber(value)} units`,
                                    name === "stockIn" ? "Stock In" : "Stock Out",
                                ]}
                                labelFormatter={(label) => `Day ${label}`}
                            />
                            <Legend
                                formatter={(value) =>
                                    value === "stockIn" ? "Stock In" : "Stock Out"
                                }
                            />
                            <Bar
                                dataKey="stockIn"
                                name="stockIn"
                                fill="#10b981"
                                radius={[4, 4, 0, 0]}
                            />
                            <Bar
                                dataKey="stockOut"
                                name="stockOut"
                                fill="#f97316"
                                radius={[4, 4, 0, 0]}
                            />
                        </BarChart>
                    </ResponsiveContainer>
                </div>
            </section>

            {/* Explanation */}
            <div className="rounded-xl border p-4 text-xs muted-text"
                style={{
                    background: "var(--surface-secondary)",
                    borderColor: "var(--border)",
                }}>
                <strong style={{ color: "var(--text)" }}>How these reports are calculated:</strong>
                <ul className="mt-2 list-disc space-y-1 pl-5">
                    <li>Best-selling products are ranked using total stock-out quantities.</li>
                    <li>Most purchased products are ranked using total stock-in quantities.</li>
                    <li>Highest and lowest stock use each product's current quantity.</li>
                    <li>Stock movement totals show both the number of transactions and the number of units moved.</li>
                    <li>Daily, monthly and yearly summaries use the dates of recorded transactions.</li>
                </ul>
            </div>
        </div>
    );
}
