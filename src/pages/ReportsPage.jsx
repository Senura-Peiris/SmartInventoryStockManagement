
import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useOutletContext } from "react-router-dom";
import { jsPDF } from "jspdf";
import autoTable from "jspdf-autotable";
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
    Download,
    FileText,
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

const getProductStatus = (product) => {
    const quantity = Number(product.quantity || 0);
    const reorderLevel = Number(product.reorder_level || 0);

    if (quantity <= 0) return "Out of Stock";
    if (quantity <= reorderLevel) return "Low Stock";

    return "In Stock";
};

const formatReportDate = (date) =>
    new Intl.DateTimeFormat("en-GB", {
        day: "2-digit",
        month: "long",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
    }).format(date);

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
                <div className={`rounded-xl p-3 ${isOut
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
                <div className={`rounded-xl p-3 ${isHigh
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


    const downloadPDFReport = useCallback(() => {
        try {
            const doc = new jsPDF({
                orientation: "portrait",
                unit: "mm",
                format: "a4",
            });

            const pageWidth = doc.internal.pageSize.getWidth();
            const pageHeight = doc.internal.pageSize.getHeight();

            const margin = 14;
            const contentWidth = pageWidth - margin * 2;
            const generatedAt = new Date();

            const blue = [30, 64, 175];
            const dark = [30, 41, 59];
            const muted = [100, 116, 139];
            const border = [226, 232, 240];
            const light = [248, 250, 252];

            const totalStock = products.reduce(
                (total, product) =>
                    total + Number(product.quantity || 0),
                0
            );

            const lowStockProducts = products.filter(
                (product) =>
                    Number(product.quantity || 0) > 0 &&
                    Number(product.quantity || 0) <=
                    Number(product.reorder_level || 0)
            );

            const outOfStockProducts = products.filter(
                (product) => Number(product.quantity || 0) <= 0
            );

            const lowOrOutOfStock = products.filter(
                (product) =>
                    Number(product.quantity || 0) <=
                    Number(product.reorder_level || 0)
            );

            const inStockProducts = products.length - lowOrOutOfStock.length;

            const stockInTotal = transactions
                .filter((item) => item.movement_type === "stock_in")
                .reduce(
                    (total, item) => total + Number(item.quantity || 0),
                    0
                );

            const stockOutTotal = transactions
                .filter((item) => item.movement_type === "stock_out")
                .reduce(
                    (total, item) => total + Number(item.quantity || 0),
                    0
                );

            const number = (value) =>
                Number(value || 0).toLocaleString("en-US");

            const reportDate = generatedAt.toLocaleString("en-GB", {
                day: "2-digit",
                month: "long",
                year: "numeric",
                hour: "2-digit",
                minute: "2-digit",
            });

            const dateForFile = generatedAt.toISOString().slice(0, 10);

            const formatDate = (value) => {
                if (!value) return "N/A";

                return new Date(value).toLocaleDateString("en-GB", {
                    day: "2-digit",
                    month: "short",
                    year: "numeric",
                });
            };

            // ------------------------------------------------
            // REPEATED PAGE HEADER AND FOOTER
            // ------------------------------------------------

            const drawPageHeader = () => {
                doc.setFillColor(...blue);
                doc.rect(0, 0, pageWidth, 19, "F");

                doc.setFont("helvetica", "bold");
                doc.setFontSize(10);
                doc.setTextColor(255, 255, 255);

                doc.text(
                    "SMART INVENTORY MANAGEMENT SYSTEM",
                    margin,
                    12
                );

                doc.setFont("helvetica", "normal");
                doc.setFontSize(8);
                doc.setTextColor(219, 234, 254);

                doc.text(
                    "INVENTORY REPORT",
                    pageWidth - margin,
                    12,
                    { align: "right" }
                );
            };

            const drawPageFooter = (pageNumber, totalPages) => {
                doc.setDrawColor(...border);
                doc.setLineWidth(0.3);

                doc.line(
                    margin,
                    pageHeight - 15,
                    pageWidth - margin,
                    pageHeight - 15
                );

                doc.setFont("helvetica", "bold");
                doc.setFontSize(8);
                doc.setTextColor(...blue);

                doc.text("M&S TechVerse", margin, pageHeight - 9);

                doc.setFont("helvetica", "normal");
                doc.setTextColor(...muted);

                doc.text(
                    `Generated ${dateForFile}`,
                    pageWidth / 2,
                    pageHeight - 9,
                    { align: "center" }
                );

                doc.text(
                    `Page ${pageNumber} of ${totalPages}`,
                    pageWidth - margin,
                    pageHeight - 9,
                    { align: "right" }
                );
            };

            const drawPageDecorations = (data) => {
                drawPageHeader();
                drawPageFooter(
                    data.pageNumber,
                    doc.internal.getNumberOfPages()
                );
            };

            // ------------------------------------------------
            // SECTION HEADING
            // ------------------------------------------------

            let y = 28;

            const addSectionTitle = (title, subtitle = "") => {
                // Keep the heading with the beginning of its table.
                if (y > pageHeight - 47) {
                    doc.addPage();
                    y = 28;
                }

                doc.setFillColor(...blue);
                doc.roundedRect(margin, y - 4, 2, 8, 1, 1, "F");

                doc.setFont("helvetica", "bold");
                doc.setFontSize(11);
                doc.setTextColor(...dark);

                doc.text(title, margin + 6, y + 1);

                if (subtitle) {
                    doc.setFont("helvetica", "normal");
                    doc.setFontSize(7.5);
                    doc.setTextColor(...muted);

                    doc.text(subtitle, pageWidth - margin, y + 1, {
                        align: "right",
                    });
                }

                y += 9;
            };

            // ------------------------------------------------
            // PROFESSIONAL TABLE HELPER
            // ------------------------------------------------

            const addReportTable = (title, subtitle, head, body, options = {}) => {
                addSectionTitle(title, subtitle);

                autoTable(doc, {
                    startY: y,
                    head: [head],
                    body,
                    theme: "grid",
                    margin: {
                        left: margin,
                        right: margin,
                        top: 27,
                        bottom: 21,
                    },
                    showHead: "everyPage",
                    pageBreak: "avoid",
                    rowPageBreak: "avoid",
                    styles: {
                        font: "helvetica",
                        fontSize: 8,
                        cellPadding: 3.2,
                        overflow: "linebreak",
                        textColor: dark,
                        lineColor: border,
                        lineWidth: 0.2,
                        valign: "middle",
                    },
                    headStyles: {
                        fillColor: blue,
                        textColor: [255, 255, 255],
                        fontStyle: "bold",
                        fontSize: 8,
                        cellPadding: 3.5,
                    },
                    alternateRowStyles: {
                        fillColor: light,
                    },
                    ...options,
                    didDrawPage: (data) => {
                        drawPageDecorations(data);
                        options.didDrawPage?.(data);
                    },
                });

                y = doc.lastAutoTable.finalY + 10;
            };

            // ------------------------------------------------
            // PAGE ONE: REPORT INTRODUCTION
            // ------------------------------------------------

            doc.setFont("helvetica", "bold");
            doc.setFontSize(19);
            doc.setTextColor(...dark);

            doc.text("Inventory Report & Analytics", margin, y);

            y += 7;

            doc.setFont("helvetica", "normal");
            doc.setFontSize(9);
            doc.setTextColor(...muted);

            doc.text(
                "A comprehensive overview of your inventory performance and stock movements.",
                margin,
                y
            );

            y += 7;

            doc.setFontSize(8);
            doc.text(`Report generated: ${reportDate}`, margin, y);

            y += 12;

            // ------------------------------------------------
            // SUMMARY CARDS
            // ------------------------------------------------

            addSectionTitle(
                "Inventory Overview",
                "Current inventory position"
            );

            const cardGap = 3;
            const cardWidth = (contentWidth - cardGap * 3) / 4;
            const cardHeight = 25;

            const summaryCards = [
                {
                    title: "ACTIVE PRODUCTS",
                    value: products.length,
                    color: [37, 99, 235],
                },
                {
                    title: "AVAILABLE UNITS",
                    value: totalStock,
                    color: [5, 150, 105],
                },
                {
                    title: "LOW / OUT OF STOCK",
                    value: lowOrOutOfStock.length,
                    color: [217, 119, 6],
                },
                {
                    title: "TRANSACTIONS",
                    value: transactions.length,
                    color: [124, 58, 237],
                },
            ];

            summaryCards.forEach((card, index) => {
                const x = margin + index * (cardWidth + cardGap);

                doc.setFillColor(248, 250, 252);
                doc.setDrawColor(...border);

                doc.roundedRect(
                    x,
                    y,
                    cardWidth,
                    cardHeight,
                    2,
                    2,
                    "FD"
                );

                doc.setFillColor(...card.color);
                doc.roundedRect(x, y, 1.8, cardHeight, 0.8, 0.8, "F");

                doc.setFont("helvetica", "bold");
                doc.setFontSize(6.5);
                doc.setTextColor(...muted);

                doc.text(card.title, x + 5, y + 8);

                doc.setFontSize(15);
                doc.setTextColor(...dark);

                doc.text(
                    number(card.value),
                    x + 5,
                    y + 19
                );
            });

            y += cardHeight + 13;

            // ------------------------------------------------
            // STOCK STATUS
            // ------------------------------------------------

            addReportTable(
                "Stock Status Analysis",
                "Product availability",
                ["Stock Status", "Number of Products"],
                [
                    ["In Stock", number(inStockProducts)],
                    ["Low Stock", number(lowStockProducts.length)],
                    ["Out of Stock", number(outOfStockProducts.length)],
                    ["Total Products", number(products.length)],
                ]
            );

            // ------------------------------------------------
            // STOCK MOVEMENT SUMMARY
            // ------------------------------------------------

            addReportTable(
                "Stock Movement Summary",
                "Units and transactions by period",
                [
                    "Period",
                    "Transactions",
                    "Stock In",
                    "Stock Out",
                    "Net Movement",
                ],
                [
                    [
                        "Today",
                        number(analytics.today.transactionCount),
                        number(analytics.today.stockIn),
                        number(analytics.today.stockOut),
                        number(analytics.today.netMovement),
                    ],
                    [
                        "This Month",
                        number(analytics.month.transactionCount),
                        number(analytics.month.stockIn),
                        number(analytics.month.stockOut),
                        number(analytics.month.netMovement),
                    ],
                    [
                        "This Year",
                        number(analytics.year.transactionCount),
                        number(analytics.year.stockIn),
                        number(analytics.year.stockOut),
                        number(analytics.year.netMovement),
                    ],
                    [
                        "All Time",
                        number(transactions.length),
                        number(stockInTotal),
                        number(stockOutTotal),
                        number(stockInTotal - stockOutTotal),
                    ],
                ]
            );

            // ------------------------------------------------
            // BEST-SELLING PRODUCTS
            // ------------------------------------------------

            addReportTable(
                "Best-Selling Products",
                "Ranked by stock-out quantity",
                ["Rank", "Product Name", "SKU", "Units Sold"],
                analytics.bestSelling.length
                    ? analytics.bestSelling.map((product, index) => [
                        String(index + 1),
                        product.product_name || "Unnamed Product",
                        product.sku || "N/A",
                        number(product.movedQuantity),
                    ])
                    : [["-", "No stock-out records available", "-", "0"]]
            );

            // ------------------------------------------------
            // MOST PURCHASED PRODUCTS
            // ------------------------------------------------

            addReportTable(
                "Most Purchased Products",
                "Ranked by stock-in quantity",
                ["Rank", "Product Name", "SKU", "Units Purchased"],
                analytics.mostPurchased.length
                    ? analytics.mostPurchased.map((product, index) => [
                        String(index + 1),
                        product.product_name || "Unnamed Product",
                        product.sku || "N/A",
                        number(product.movedQuantity),
                    ])
                    : [["-", "No stock-in records available", "-", "0"]]
            );

            // ------------------------------------------------
            // STOCK LEVEL HIGHLIGHTS
            // ------------------------------------------------

            addReportTable(
                "Stock Level Highlights",
                "Highest and lowest current inventory",
                ["Analysis", "Product Name", "SKU", "Available Units"],
                [
                    [
                        "Highest Stock",
                        analytics.highestStock?.product_name || "N/A",
                        analytics.highestStock?.sku || "N/A",
                        number(analytics.highestStock?.quantity),
                    ],
                    [
                        "Lowest Stock",
                        analytics.lowestStock?.product_name || "N/A",
                        analytics.lowestStock?.sku || "N/A",
                        number(analytics.lowestStock?.quantity),
                    ],
                ]
            );

            // ------------------------------------------------
            // DAILY STOCK MOVEMENT
            // ------------------------------------------------

            addReportTable(
                "Daily Stock Movement",
                "Current month",
                [
                    "Day",
                    "Stock In (Units)",
                    "Stock Out (Units)",
                    "Total Movement",
                ],
                analytics.dailyChart.map((day) => [
                    `Day ${day.day}`,
                    number(day.stockIn),
                    number(day.stockOut),
                    number(day.stockIn + day.stockOut),
                ])
            );

            // ------------------------------------------------
            // COMPLETE PRODUCT INVENTORY
            // ------------------------------------------------

            addReportTable(
                "Complete Product Inventory",
                "Detailed stock information for all active products",
                [
                    "Product Name",
                    "SKU",
                    "Category",
                    "Quantity",
                    "Reorder Level",
                    "Status",
                ],
                products.length
                    ? products.map((product) => [
                        product.product_name || "Unnamed Product",
                        product.sku || "N/A",
                        product.category || "Uncategorized",
                        number(product.quantity),
                        number(product.reorder_level),
                        getProductStatus(product),
                    ])
                    : [["No products available", "-", "-", "0", "0", "-"]],
                {
                    styles: {
                        font: "helvetica",
                        fontSize: 7,
                        cellPadding: 2.8,
                        overflow: "linebreak",
                        textColor: dark,
                        lineColor: border,
                        lineWidth: 0.2,
                        valign: "middle",
                    },
                    columnStyles: {
                        0: { cellWidth: 43 },
                        1: { cellWidth: 27 },
                        2: { cellWidth: 31 },
                        3: { cellWidth: 22, halign: "right" },
                        4: { cellWidth: 25, halign: "right" },
                        5: { cellWidth: 29 },
                    },
                    didParseCell: (data) => {
                        if (
                            data.section === "body" &&
                            data.column.index === 5
                        ) {
                            const status = data.cell.raw;

                            if (status === "In Stock") {
                                data.cell.styles.textColor = [5, 150, 105];
                            } else if (status === "Low Stock") {
                                data.cell.styles.textColor = [217, 119, 6];
                            } else if (status === "Out of Stock") {
                                data.cell.styles.textColor = [220, 38, 38];
                            }

                            data.cell.styles.fontStyle = "bold";
                        }
                    },
                }
            );

            // ------------------------------------------------
            // APPLY HEADER AND FOOTER TO EVERY PAGE
            // ------------------------------------------------

            const totalPages = doc.internal.getNumberOfPages();

            for (let page = 1; page <= totalPages; page++) {
                doc.setPage(page);

                drawPageHeader();
                drawPageFooter(page, totalPages);
            }

            // ------------------------------------------------
            // DOWNLOAD
            // ------------------------------------------------

            doc.save(`Smart-Inventory-Report-${dateForFile}.pdf`);

        } catch (error) {
            console.error("PDF generation error:", error);

            window.alert(
                "Unable to generate the PDF report. Please try again."
            );
        }
    }, [products, transactions, analytics]);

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

                <div className="flex flex-col gap-2 sm:flex-row">
                    <button
                        onClick={downloadPDFReport}
                        className="inline-flex items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-blue-700"
                    >
                        <Download size={17} />
                        Download PDF
                    </button>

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
                        <RefreshCw
                            size={16}
                            className={refreshing ? "animate-spin" : ""}
                        />
                        {refreshing ? "Refreshing..." : "Refresh reports"}
                    </button>
                </div>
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
