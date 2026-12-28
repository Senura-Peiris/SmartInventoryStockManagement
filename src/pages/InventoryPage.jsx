
import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useOutletContext } from "react-router-dom";
import {
    Activity,
    ArrowDownToLine,
    ArrowUpFromLine,
    Boxes,
    CheckCircle2,
    ChevronLeft,
    ChevronRight,
    Clock,
    Filter,
    History,
    LoaderCircle,
    Package,
    PackageCheck,
    PackageX,
    RefreshCw,
    Search,
    TrendingDown,
    TrendingUp,
    X,
} from "lucide-react";

import { supabase } from "../lib/supabase";

const PAGE_SIZE = 8;

const formatNumber = (value) =>
    new Intl.NumberFormat("en-US").format(Number(value || 0));

const formatDate = (value) => {
    if (!value) return "—";

    return new Date(value).toLocaleString(undefined, {
        year: "numeric",
        month: "short",
        day: "numeric",
        hour: "2-digit",
        minute: "2-digit",
    });
};

function StatCard({ title, value, description, icon: Icon, color }) {
    const colors = {
        blue: "bg-blue-500/10 text-blue-500",
        green: "bg-emerald-500/10 text-emerald-500",
        orange: "bg-orange-500/10 text-orange-500",
        red: "bg-red-500/10 text-red-500",
    };

    return (
        <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5">
            <div className="flex items-start justify-between gap-3">
                <div>
                    <p className="text-sm font-medium text-[var(--muted)]">
                        {title}
                    </p>

                    <h3 className="mt-3 text-2xl font-bold text-[var(--text)]">
                        {formatNumber(value)}
                    </h3>

                    <p className="mt-2 text-xs text-[var(--muted)]">
                        {description}
                    </p>
                </div>

                <div className={`rounded-xl p-3 ${colors[color] || colors.blue}`}>
                    <Icon size={21} />
                </div>
            </div>
        </div>
    );
}

function StatusBadge({ quantity, reorderLevel }) {
    const current = Number(quantity || 0);
    const minimum = Number(reorderLevel || 0);

    if (current <= 0) {
        return (
            <span className="inline-flex items-center gap-1 rounded-full bg-red-500/10 px-3 py-1 text-xs font-semibold text-red-500">
                <PackageX size={13} />
                Out of stock
            </span>
        );
    }

    if (current <= minimum) {
        return (
            <span className="inline-flex items-center gap-1 rounded-full bg-orange-500/10 px-3 py-1 text-xs font-semibold text-orange-500">
                <Activity size={13} />
                Low stock
            </span>
        );
    }

    return (
        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/10 px-3 py-1 text-xs font-semibold text-emerald-500">
            <CheckCircle2 size={13} />
            In stock
        </span>
    );
}

function MovementBadge({ type }) {
    const isStockIn = type === "stock_in";

    return (
        <span
            className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-semibold ${
                isStockIn
                    ? "bg-emerald-500/10 text-emerald-500"
                    : "bg-orange-500/10 text-orange-500"
            }`}
        >
            {isStockIn ? (
                <ArrowDownToLine size={13} />
            ) : (
                <ArrowUpFromLine size={13} />
            )}

            {isStockIn ? "Stock received" : "Stock issued"}
        </span>
    );
}

function MovementModal({
    mode,
    products,
    onClose,
    onSubmit,
    submitting,
}) {
    const [productId, setProductId] = useState("");
    const [quantity, setQuantity] = useState("1");
    const [notes, setNotes] = useState("");
    const [error, setError] = useState("");

    const selectedProduct = products.find(
        (product) => product.id === productId
    );

    const isReceiving = mode === "stock_in";

    const handleSubmit = async (event) => {
        event.preventDefault();
        setError("");

        if (!productId) {
            setError("Please select a product.");
            return;
        }

        const parsedQuantity = Number(quantity);

        if (!Number.isInteger(parsedQuantity) || parsedQuantity <= 0) {
            setError("Enter a valid whole-number quantity.");
            return;
        }

        if (
            !isReceiving &&
            parsedQuantity > Number(selectedProduct?.quantity || 0)
        ) {
            setError(
                `Only ${selectedProduct?.quantity || 0} units are available.`
            );
            return;
        }

        const result = await onSubmit({
            productId,
            quantity: parsedQuantity,
            notes,
            movementType: mode,
        });

        if (!result?.success) {
            setError(result?.message || "Unable to save the transaction.");
        }
    };

    return (
        <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
            onMouseDown={(event) => {
                if (event.target === event.currentTarget && !submitting) {
                    onClose();
                }
            }}
        >
            <div className="w-full max-w-lg rounded-2xl border border-[var(--border)] bg-[var(--surface)] shadow-2xl">
                <div className="flex items-center justify-between border-b border-[var(--border)] p-5">
                    <div className="flex items-center gap-3">
                        <div
                            className={`rounded-xl p-3 ${
                                isReceiving
                                    ? "bg-emerald-500/10 text-emerald-500"
                                    : "bg-orange-500/10 text-orange-500"
                            }`}
                        >
                            {isReceiving ? (
                                <ArrowDownToLine size={22} />
                            ) : (
                                <ArrowUpFromLine size={22} />
                            )}
                        </div>

                        <div>
                            <h2 className="text-lg font-bold text-[var(--text)]">
                                {isReceiving
                                    ? "Receive Stock"
                                    : "Issue Stock"}
                            </h2>

                            <p className="text-sm text-[var(--muted)]">
                                {isReceiving
                                    ? "Add received units to inventory."
                                    : "Remove issued units from inventory."}
                            </p>
                        </div>
                    </div>

                    <button
                        type="button"
                        onClick={onClose}
                        disabled={submitting}
                        className="rounded-lg p-2 text-[var(--muted)] hover:bg-[var(--surface-secondary)]"
                    >
                        <X size={20} />
                    </button>
                </div>

                <form onSubmit={handleSubmit} className="space-y-5 p-5">
                    <div>
                        <label className="mb-2 block text-sm font-medium text-[var(--text)]">
                            Select product
                        </label>

                        <select
                            value={productId}
                            onChange={(event) => setProductId(event.target.value)}
                            className="form-input w-full"
                            required
                        >
                            <option value="">Choose a product</option>

                            {products.map((product) => (
                                <option key={product.id} value={product.id}>
                                    {product.product_name} ({product.sku}) — Available:{" "}
                                    {product.quantity}
                                </option>
                            ))}
                        </select>
                    </div>

                    {selectedProduct && (
                        <div className="rounded-xl border border-[var(--border)] bg-[var(--surface-secondary)] p-4">
                            <p className="text-sm font-semibold text-[var(--text)]">
                                {selectedProduct.product_name}
                            </p>

                            <div className="mt-2 flex justify-between text-sm">
                                <span className="text-[var(--muted)]">
                                    Current stock
                                </span>

                                <span className="font-bold text-[var(--text)]">
                                    {formatNumber(selectedProduct.quantity)} units
                                </span>
                            </div>

                            <div className="mt-1 flex justify-between text-sm">
                                <span className="text-[var(--muted)]">
                                    Reorder level
                                </span>

                                <span className="font-medium text-[var(--text)]">
                                    {formatNumber(selectedProduct.reorder_level)} units
                                </span>
                            </div>
                        </div>
                    )}

                    <div>
                        <label className="mb-2 block text-sm font-medium text-[var(--text)]">
                            Quantity
                        </label>

                        <input
                            type="number"
                            min="1"
                            step="1"
                            value={quantity}
                            onChange={(event) => setQuantity(event.target.value)}
                            className="form-input w-full"
                            required
                        />
                    </div>

                    <div>
                        <label className="mb-2 block text-sm font-medium text-[var(--text)]">
                            Notes (optional)
                        </label>

                        <textarea
                            value={notes}
                            onChange={(event) => setNotes(event.target.value)}
                            rows={3}
                            maxLength={500}
                            placeholder={
                                isReceiving
                                    ? "e.g. New supplier delivery"
                                    : "e.g. Issued for customer order"
                            }
                            className="form-input w-full resize-none"
                        />
                    </div>

                    {error && (
                        <div className="rounded-lg bg-red-500/10 p-3 text-sm text-red-500">
                            {error}
                        </div>
                    )}

                    <div className="flex justify-end gap-3 border-t border-[var(--border)] pt-4">
                        <button
                            type="button"
                            onClick={onClose}
                            disabled={submitting}
                            className="secondary-button"
                        >
                            Cancel
                        </button>

                        <button
                            type="submit"
                            disabled={submitting}
                            className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60"
                        >
                            {submitting && (
                                <LoaderCircle size={16} className="animate-spin" />
                            )}

                            {submitting
                                ? "Saving..."
                                : isReceiving
                                ? "Confirm Receiving"
                                : "Confirm Issue"}
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
}

export default function InventoryPage() {
    const outletContext = useOutletContext() || {};

    const businessId =
        outletContext.businessId ||
        outletContext.membership?.business_id;

    const role =
        outletContext.role ||
        outletContext.membership?.role ||
        "inventory_staff";

    const canManageStock = ["admin", "inventory_staff"].includes(role);

    const [products, setProducts] = useState([]);
    const [transactions, setTransactions] = useState([]);

    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const [submitting, setSubmitting] = useState(false);

    const [error, setError] = useState("");
    const [success, setSuccess] = useState("");

    const [search, setSearch] = useState("");
    const [statusFilter, setStatusFilter] = useState("all");
    const [activeTab, setActiveTab] = useState("stock");
    const [currentPage, setCurrentPage] = useState(1);

    const [movementMode, setMovementMode] = useState(null);

    const fetchInventory = useCallback(
        async (showRefresh = false) => {
            if (!businessId) {
                setError("Your account is not connected to a business.");
                setLoading(false);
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
                        .select(
                            "id, business_id, product_name, sku, barcode, category, supplier, purchase_price, selling_price, quantity, reorder_level, image_url, is_active, created_at, updated_at"
                        )
                        .eq("business_id", businessId)
                        .eq("is_active", true)
                        .order("product_name", { ascending: true }),

                    supabase
                        .from("inventory_transactions")
                        .select(
                            "id, business_id, product_id, movement_type, quantity, previous_quantity, new_quantity, notes, created_by, created_at"
                        )
                        .eq("business_id", businessId)
                        .order("created_at", { ascending: false })
                        .limit(100),
                ]);

                if (productsResult.error) {
                    throw productsResult.error;
                }

                if (transactionsResult.error) {
                    // The stock list can still be displayed if the history
                    // table has not been configured yet.
                    console.error(
                        "Inventory history loading error:",
                        transactionsResult.error
                    );

                    setTransactions([]);
                } else {
                    setTransactions(transactionsResult.data || []);
                }

                setProducts(productsResult.data || []);
            } catch (fetchError) {
                console.error("Inventory loading error:", fetchError);
                setError(fetchError.message || "Unable to load inventory.");
            } finally {
                setLoading(false);
                setRefreshing(false);
            }
        },
        [businessId]
    );

    useEffect(() => {
        fetchInventory();

        if (!businessId) return undefined;

        const channel = supabase
            .channel(`inventory-page-${businessId}`)
            .on(
                "postgres_changes",
                {
                    event: "*",
                    schema: "public",
                    table: "products",
                    filter: `business_id=eq.${businessId}`,
                },
                () => fetchInventory(true)
            )
            .on(
                "postgres_changes",
                {
                    event: "*",
                    schema: "public",
                    table: "inventory_transactions",
                    filter: `business_id=eq.${businessId}`,
                },
                () => fetchInventory(true)
            )
            .subscribe();

        return () => {
            supabase.removeChannel(channel);
        };
    }, [businessId, fetchInventory]);

    const stats = useMemo(() => {
        const totalProducts = products.length;

        const totalUnits = products.reduce(
            (sum, product) => sum + Number(product.quantity || 0),
            0
        );

        const lowStockProducts = products.filter((product) => {
            const quantity = Number(product.quantity || 0);
            const reorderLevel = Number(product.reorder_level || 0);

            return quantity > 0 && quantity <= reorderLevel;
        }).length;

        const outOfStockProducts = products.filter(
            (product) => Number(product.quantity || 0) <= 0
        ).length;

        return {
            totalProducts,
            totalUnits,
            lowStockProducts,
            outOfStockProducts,
        };
    }, [products]);

    const filteredProducts = useMemo(() => {
        const normalizedSearch = search.trim().toLowerCase();

        return products.filter((product) => {
            const matchesSearch =
                !normalizedSearch ||
                product.product_name?.toLowerCase().includes(normalizedSearch) ||
                product.sku?.toLowerCase().includes(normalizedSearch) ||
                product.barcode?.toLowerCase().includes(normalizedSearch) ||
                product.category?.toLowerCase().includes(normalizedSearch);

            const quantity = Number(product.quantity || 0);
            const reorderLevel = Number(product.reorder_level || 0);

            let matchesStatus = true;

            if (statusFilter === "in_stock") {
                matchesStatus = quantity > reorderLevel;
            } else if (statusFilter === "low_stock") {
                matchesStatus =
                    quantity > 0 && quantity <= reorderLevel;
            } else if (statusFilter === "out_of_stock") {
                matchesStatus = quantity <= 0;
            }

            return matchesSearch && matchesStatus;
        });
    }, [products, search, statusFilter]);

    const totalPages = Math.max(
        1,
        Math.ceil(filteredProducts.length / PAGE_SIZE)
    );

    const paginatedProducts = filteredProducts.slice(
        (currentPage - 1) * PAGE_SIZE,
        currentPage * PAGE_SIZE
    );

    useEffect(() => {
        setCurrentPage(1);
    }, [search, statusFilter]);

    const handleMovement = async ({
        productId,
        quantity,
        notes,
        movementType,
    }) => {
        if (!businessId) {
            return {
                success: false,
                message: "Business information is missing.",
            };
        }

        setSubmitting(true);
        setError("");
        setSuccess("");

        try {
            const { data, error: rpcError } = await supabase.rpc(
                "record_inventory_movement",
                {
                    p_business_id: businessId,
                    p_product_id: productId,
                    p_movement_type: movementType,
                    p_quantity: quantity,
                    p_notes: notes || null,
                }
            );

            if (rpcError) {
                throw rpcError;
            }

            if (!data?.success) {
                throw new Error("The inventory movement was not completed.");
            }

            const actionText =
                movementType === "stock_in"
                    ? "Stock received successfully."
                    : "Stock issued successfully.";

            setSuccess(actionText);
            setMovementMode(null);

            await fetchInventory(true);

            return { success: true };
        } catch (movementError) {
            console.error("Inventory movement error:", movementError);

            return {
                success: false,
                message:
                    movementError.message ||
                    "Unable to complete the inventory movement.",
            };
        } finally {
            setSubmitting(false);
        }
    };

    const tabs = [
        { id: "stock", label: "Stock Levels", icon: Boxes },
        { id: "history", label: "Movement History", icon: History },
    ];

    if (loading) {
        return (
            <div className="flex min-h-[55vh] items-center justify-center">
                <div className="text-center">
                    <LoaderCircle
                        size={34}
                        className="mx-auto animate-spin text-blue-500"
                    />

                    <p className="mt-3 text-sm text-[var(--muted)]">
                        Loading inventory...
                    </p>
                </div>
            </div>
        );
    }

    return (
        <div className="space-y-6 pb-8">
            {/* Page heading */}
            <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
                <div>
                    <div className="flex items-center gap-2">
                        <div className="rounded-xl bg-blue-500/10 p-2.5 text-blue-500">
                            <Boxes size={24} />
                        </div>

                        <h1 className="text-2xl font-bold text-[var(--text)]">
                            Inventory
                        </h1>
                    </div>

                    <p className="mt-2 text-sm text-[var(--muted)]">
                        Monitor stock levels, receive products, issue stock
                        and review inventory movements.
                    </p>
                </div>

                <button
                    type="button"
                    onClick={() => fetchInventory(true)}
                    disabled={refreshing}
                    className="secondary-button inline-flex items-center justify-center gap-2"
                >
                    <RefreshCw
                        size={16}
                        className={refreshing ? "animate-spin" : ""}
                    />
                    Refresh
                </button>
            </div>

            {/* Messages */}
            {error && (
                <div className="flex items-start justify-between gap-3 rounded-xl border border-red-500/20 bg-red-500/10 p-4 text-sm text-red-500">
                    <span>{error}</span>

                    <button
                        type="button"
                        onClick={() => setError("")}
                        aria-label="Dismiss error"
                    >
                        <X size={17} />
                    </button>
                </div>
            )}

            {success && (
                <div className="flex items-center justify-between gap-3 rounded-xl border border-emerald-500/20 bg-emerald-500/10 p-4 text-sm text-emerald-500">
                    <span className="flex items-center gap-2">
                        <CheckCircle2 size={17} />
                        {success}
                    </span>

                    <button
                        type="button"
                        onClick={() => setSuccess("")}
                        aria-label="Dismiss success message"
                    >
                        <X size={17} />
                    </button>
                </div>
            )}

            {/* Overview cards */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
                <StatCard
                    title="Total Products"
                    value={stats.totalProducts}
                    description="Active products in your catalogue"
                    icon={Package}
                    color="blue"
                />

                <StatCard
                    title="Total Stock Units"
                    value={stats.totalUnits}
                    description="Combined available product quantity"
                    icon={Boxes}
                    color="green"
                />

                <StatCard
                    title="Low Stock Products"
                    value={stats.lowStockProducts}
                    description="Products at or below reorder level"
                    icon={TrendingDown}
                    color="orange"
                />

                <StatCard
                    title="Out of Stock"
                    value={stats.outOfStockProducts}
                    description="Products with zero available units"
                    icon={PackageX}
                    color="red"
                />
            </div>

            {/* Quick actions */}
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                <button
                    type="button"
                    disabled={!canManageStock || products.length === 0}
                    onClick={() => setMovementMode("stock_in")}
                    className="group flex items-center justify-between rounded-2xl border border-emerald-500/20 bg-emerald-500/5 p-5 text-left transition hover:border-emerald-500/50 hover:bg-emerald-500/10 disabled:cursor-not-allowed disabled:opacity-50"
                >
                    <div className="flex items-center gap-4">
                        <div className="rounded-xl bg-emerald-500/10 p-3 text-emerald-500">
                            <ArrowDownToLine size={24} />
                        </div>

                        <div>
                            <h3 className="font-bold text-[var(--text)]">
                                Receive Stock
                            </h3>

                            <p className="mt-1 text-sm text-[var(--muted)]">
                                Add new deliveries to available inventory.
                            </p>
                        </div>
                    </div>

                    <TrendingUp
                        size={20}
                        className="text-emerald-500 transition group-hover:translate-x-1"
                    />
                </button>

                <button
                    type="button"
                    disabled={!canManageStock || products.length === 0}
                    onClick={() => setMovementMode("stock_out")}
                    className="group flex items-center justify-between rounded-2xl border border-orange-500/20 bg-orange-500/5 p-5 text-left transition hover:border-orange-500/50 hover:bg-orange-500/10 disabled:cursor-not-allowed disabled:opacity-50"
                >
                    <div className="flex items-center gap-4">
                        <div className="rounded-xl bg-orange-500/10 p-3 text-orange-500">
                            <ArrowUpFromLine size={24} />
                        </div>

                        <div>
                            <h3 className="font-bold text-[var(--text)]">
                                Issue Stock
                            </h3>

                            <p className="mt-1 text-sm text-[var(--muted)]">
                                Record stock issued from available inventory.
                            </p>
                        </div>
                    </div>

                    <TrendingDown
                        size={20}
                        className="text-orange-500 transition group-hover:translate-x-1"
                    />
                </button>
            </div>

            {!canManageStock && (
                <p className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4 text-sm text-[var(--muted)]">
                    You have view-only inventory access. Contact an
                    administrator if you need permission to receive or issue
                    stock.
                </p>
            )}

            {/* Tabs */}
            <div className="border-b border-[var(--border)]">
                <div className="flex flex-wrap gap-6">
                    {tabs.map((tab) => {
                        const Icon = tab.icon;
                        const active = activeTab === tab.id;

                        return (
                            <button
                                key={tab.id}
                                type="button"
                                onClick={() => setActiveTab(tab.id)}
                                className={`flex items-center gap-2 border-b-2 pb-3 text-sm font-semibold transition ${
                                    active
                                        ? "border-blue-500 text-blue-500"
                                        : "border-transparent text-[var(--muted)] hover:text-[var(--text)]"
                                }`}
                            >
                                <Icon size={17} />
                                {tab.label}
                            </button>
                        );
                    })}
                </div>
            </div>

            {/* Stock levels */}
            {activeTab === "stock" && (
                <section className="overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--surface)]">
                    <div className="flex flex-col justify-between gap-4 border-b border-[var(--border)] p-5 lg:flex-row lg:items-center">
                        <div>
                            <h2 className="text-lg font-bold text-[var(--text)]">
                                Current Stock Levels
                            </h2>

                            <p className="mt-1 text-sm text-[var(--muted)]">
                                {filteredProducts.length} products found
                            </p>
                        </div>

                        <div className="flex flex-col gap-3 sm:flex-row">
                            <div className="relative">
                                <Search
                                    size={17}
                                    className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--muted)]"
                                />

                                <input
                                    type="text"
                                    value={search}
                                    onChange={(event) =>
                                        setSearch(event.target.value)
                                    }
                                    placeholder="Search products..."
                                    className="form-input w-full pl-10 sm:w-64"
                                />
                            </div>

                            <div className="relative">
                                <Filter
                                    size={16}
                                    className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[var(--muted)]"
                                />

                                <select
                                    value={statusFilter}
                                    onChange={(event) =>
                                        setStatusFilter(event.target.value)
                                    }
                                    className="form-input w-full pl-9 sm:w-44"
                                >
                                    <option value="all">All statuses</option>
                                    <option value="in_stock">In stock</option>
                                    <option value="low_stock">Low stock</option>
                                    <option value="out_of_stock">
                                        Out of stock
                                    </option>
                                </select>
                            </div>
                        </div>
                    </div>

                    {products.length === 0 ? (
                        <div className="px-5 py-16 text-center">
                            <Package
                                size={40}
                                className="mx-auto text-[var(--muted)]"
                            />

                            <h3 className="mt-4 font-bold text-[var(--text)]">
                                No products available
                            </h3>

                            <p className="mt-2 text-sm text-[var(--muted)]">
                                Add products from the Products page before
                                managing inventory.
                            </p>
                        </div>
                    ) : filteredProducts.length === 0 ? (
                        <div className="px-5 py-16 text-center">
                            <Search
                                size={36}
                                className="mx-auto text-[var(--muted)]"
                            />

                            <p className="mt-3 font-semibold text-[var(--text)]">
                                No matching products
                            </p>

                            <p className="mt-1 text-sm text-[var(--muted)]">
                                Try changing your search or stock filter.
                            </p>
                        </div>
                    ) : (
                        <>
                            <div className="overflow-x-auto">
                                <table className="w-full min-w-[850px] text-left text-sm">
                                    <thead className="bg-[var(--surface-secondary)] text-xs uppercase text-[var(--muted)]">
                                        <tr>
                                            <th className="px-5 py-4 font-semibold">
                                                Product
                                            </th>
                                            <th className="px-5 py-4 font-semibold">
                                                SKU
                                            </th>
                                            <th className="px-5 py-4 font-semibold">
                                                Category
                                            </th>
                                            <th className="px-5 py-4 font-semibold">
                                                Available
                                            </th>
                                            <th className="px-5 py-4 font-semibold">
                                                Reorder Level
                                            </th>
                                            <th className="px-5 py-4 font-semibold">
                                                Stock Status
                                            </th>
                                            <th className="px-5 py-4 text-right font-semibold">
                                                Actions
                                            </th>
                                        </tr>
                                    </thead>

                                    <tbody className="divide-y divide-[var(--border)]">
                                        {paginatedProducts.map((product) => (
                                            <tr
                                                key={product.id}
                                                className="transition hover:bg-[var(--surface-secondary)]"
                                            >
                                                <td className="px-5 py-4">
                                                    <div className="flex items-center gap-3">
                                                        {product.image_url ? (
                                                            <img
                                                                src={product.image_url}
                                                                alt={product.product_name}
                                                                className="h-10 w-10 rounded-lg border border-[var(--border)] object-cover"
                                                            />
                                                        ) : (
                                                            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-blue-500/10 text-blue-500">
                                                                <Package size={19} />
                                                            </div>
                                                        )}

                                                        <div>
                                                            <p className="font-semibold text-[var(--text)]">
                                                                {product.product_name}
                                                            </p>

                                                            <p className="mt-1 text-xs text-[var(--muted)]">
                                                                {product.barcode || "No barcode"}
                                                            </p>
                                                        </div>
                                                    </div>
                                                </td>

                                                <td className="px-5 py-4 font-medium text-[var(--text)]">
                                                    {product.sku || "—"}
                                                </td>

                                                <td className="px-5 py-4 text-[var(--muted)]">
                                                    {product.category || "Uncategorized"}
                                                </td>

                                                <td className="px-5 py-4">
                                                    <span className="font-bold text-[var(--text)]">
                                                        {formatNumber(product.quantity)}
                                                    </span>
                                                    <span className="ml-1 text-xs text-[var(--muted)]">
                                                        units
                                                    </span>
                                                </td>

                                                <td className="px-5 py-4 text-[var(--muted)]">
                                                    {formatNumber(product.reorder_level)}
                                                </td>

                                                <td className="px-5 py-4">
                                                    <StatusBadge
                                                        quantity={product.quantity}
                                                        reorderLevel={product.reorder_level}
                                                    />
                                                </td>

                                                <td className="px-5 py-4">
                                                    <div className="flex justify-end gap-2">
                                                        <button
                                                            type="button"
                                                            disabled={!canManageStock}
                                                            onClick={() => {
                                                                setMovementMode("stock_in");
                                                            }}
                                                            className="rounded-lg p-2 text-emerald-500 hover:bg-emerald-500/10 disabled:cursor-not-allowed disabled:opacity-40"
                                                            title="Receive stock"
                                                            aria-label={`Receive stock for ${product.product_name}`}
                                                        >
                                                            <ArrowDownToLine size={17} />
                                                        </button>

                                                        <button
                                                            type="button"
                                                            disabled={
                                                                !canManageStock ||
                                                                Number(product.quantity) <= 0
                                                            }
                                                            onClick={() => {
                                                                setMovementMode("stock_out");
                                                            }}
                                                            className="rounded-lg p-2 text-orange-500 hover:bg-orange-500/10 disabled:cursor-not-allowed disabled:opacity-40"
                                                            title="Issue stock"
                                                            aria-label={`Issue stock for ${product.product_name}`}
                                                        >
                                                            <ArrowUpFromLine size={17} />
                                                        </button>
                                                    </div>
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>

                            <div className="flex flex-col items-center justify-between gap-3 border-t border-[var(--border)] p-4 sm:flex-row">
                                <p className="text-xs text-[var(--muted)]">
                                    Showing{" "}
                                    {filteredProducts.length === 0
                                        ? 0
                                        : (currentPage - 1) * PAGE_SIZE + 1}
                                    {" "}to{" "}
                                    {Math.min(
                                        currentPage * PAGE_SIZE,
                                        filteredProducts.length
                                    )}
                                    {" "}of {filteredProducts.length} products
                                </p>

                                <div className="flex items-center gap-2">
                                    <button
                                        type="button"
                                        disabled={currentPage <= 1}
                                        onClick={() =>
                                            setCurrentPage((page) => page - 1)
                                        }
                                        className="rounded-lg border border-[var(--border)] p-2 text-[var(--text)] hover:bg-[var(--surface-secondary)] disabled:opacity-40"
                                        aria-label="Previous page"
                                    >
                                        <ChevronLeft size={17} />
                                    </button>

                                    <span className="px-2 text-sm text-[var(--text)]">
                                        {currentPage} / {totalPages}
                                    </span>

                                    <button
                                        type="button"
                                        disabled={currentPage >= totalPages}
                                        onClick={() =>
                                            setCurrentPage((page) => page + 1)
                                        }
                                        className="rounded-lg border border-[var(--border)] p-2 text-[var(--text)] hover:bg-[var(--surface-secondary)] disabled:opacity-40"
                                        aria-label="Next page"
                                    >
                                        <ChevronRight size={17} />
                                    </button>
                                </div>
                            </div>
                        </>
                    )}
                </section>
            )}

            {/* Movement history */}
            {activeTab === "history" && (
                <section className="overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--surface)]">
                    <div className="flex flex-col justify-between gap-2 border-b border-[var(--border)] p-5 sm:flex-row sm:items-center">
                        <div>
                            <h2 className="text-lg font-bold text-[var(--text)]">
                                Inventory Movement History
                            </h2>

                            <p className="mt-1 text-sm text-[var(--muted)]">
                                Latest 100 stock receiving and issuing records.
                            </p>
                        </div>

                        <div className="flex items-center gap-2 text-xs text-[var(--muted)]">
                            <Clock size={15} />
                            Live inventory records
                        </div>
                    </div>

                    {transactions.length === 0 ? (
                        <div className="px-5 py-16 text-center">
                            <History
                                size={38}
                                className="mx-auto text-[var(--muted)]"
                            />

                            <h3 className="mt-4 font-bold text-[var(--text)]">
                                No inventory movements yet
                            </h3>

                            <p className="mt-2 text-sm text-[var(--muted)]">
                                Stock receiving and issuing records will appear
                                here after the first transaction.
                            </p>
                        </div>
                    ) : (
                        <div className="overflow-x-auto">
                            <table className="w-full min-w-[750px] text-left text-sm">
                                <thead className="bg-[var(--surface-secondary)] text-xs uppercase text-[var(--muted)]">
                                    <tr>
                                        <th className="px-5 py-4 font-semibold">
                                            Date
                                        </th>
                                        <th className="px-5 py-4 font-semibold">
                                            Product
                                        </th>
                                        <th className="px-5 py-4 font-semibold">
                                            Movement
                                        </th>
                                        <th className="px-5 py-4 font-semibold">
                                            Quantity
                                        </th>
                                        <th className="px-5 py-4 font-semibold">
                                            Previous
                                        </th>
                                        <th className="px-5 py-4 font-semibold">
                                            New Stock
                                        </th>
                                        <th className="px-5 py-4 font-semibold">
                                            Notes
                                        </th>
                                    </tr>
                                </thead>

                                <tbody className="divide-y divide-[var(--border)]">
                                    {transactions.map((transaction) => {
                                        const product = products.find(
                                            (item) =>
                                                item.id === transaction.product_id
                                        );

                                        return (
                                            <tr
                                                key={transaction.id}
                                                className="hover:bg-[var(--surface-secondary)]"
                                            >
                                                <td className="whitespace-nowrap px-5 py-4 text-[var(--muted)]">
                                                    {formatDate(transaction.created_at)}
                                                </td>

                                                <td className="px-5 py-4">
                                                    <p className="font-semibold text-[var(--text)]">
                                                        {product?.product_name ||
                                                            "Product"}
                                                    </p>

                                                    <p className="mt-1 text-xs text-[var(--muted)]">
                                                        {product?.sku || ""}
                                                    </p>
                                                </td>

                                                <td className="px-5 py-4">
                                                    <MovementBadge
                                                        type={transaction.movement_type}
                                                    />
                                                </td>

                                                <td className="px-5 py-4 font-bold text-[var(--text)]">
                                                    {transaction.movement_type === "stock_in"
                                                        ? "+"
                                                        : "-"}
                                                    {formatNumber(transaction.quantity)}
                                                </td>

                                                <td className="px-5 py-4 text-[var(--muted)]">
                                                    {formatNumber(transaction.previous_quantity)}
                                                </td>

                                                <td className="px-5 py-4 font-semibold text-[var(--text)]">
                                                    {formatNumber(transaction.new_quantity)}
                                                </td>

                                                <td className="max-w-[180px] truncate px-5 py-4 text-[var(--muted)]">
                                                    {transaction.notes || "—"}
                                                </td>
                                            </tr>
                                        );
                                    })}
                                </tbody>
                            </table>
                        </div>
                    )}
                </section>
            )}

            {/* Stock movement modal */}
            {movementMode && (
                <MovementModal
                    mode={movementMode}
                    products={products}
                    submitting={submitting}
                    onClose={() => {
                        if (!submitting) setMovementMode(null);
                    }}
                    onSubmit={handleMovement}
                />
            )}

            {/* Transfer information */}
            <section className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5">
                <div className="flex items-start gap-3">
                    <div className="rounded-xl bg-blue-500/10 p-3 text-blue-500">
                        <RefreshCw size={21} />
                    </div>

                    <div>
                        <h3 className="font-bold text-[var(--text)]">
                            Stock Transfers
                        </h3>

                        <p className="mt-1 text-sm leading-6 text-[var(--muted)]">
                            Warehouse-to-warehouse transfers are not enabled
                            yet. Your current product records contain one
                            business-wide quantity per product. To support
                            accurate transfers, the system needs warehouse
                            locations and separate stock balances for each
                            location.
                        </p>
                    </div>
                </div>
            </section>
        </div>
    );
}
