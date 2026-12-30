
import { useCallback, useEffect, useMemo, useState } from "react";
import { useOutletContext } from "react-router-dom";
import {
    Plus,
    Search,
    RefreshCw,
    ShoppingCart,
    Truck,
    Package,
    Clock,
    CheckCircle2,
    XCircle,
    Eye,
    X,
    Trash2,
    CalendarDays,
    FileText,
    AlertCircle,
    LoaderCircle,
    ChevronDown,
    ArrowDownToLine,
} from "lucide-react";

import { supabase } from "../lib/supabase";

const currency = new Intl.NumberFormat("en-LK", {
    style: "currency",
    currency: "LKR",
    maximumFractionDigits: 2,
});

const formatMoney = (value) => currency.format(Number(value || 0));

const formatDate = (value) => {
    if (!value) return "Not specified";

    return new Date(`${value}T00:00:00`).toLocaleDateString("en-LK", {
        year: "numeric",
        month: "short",
        day: "numeric",
    });
};

const statusConfig = {
    pending: {
        label: "Pending",
        className: "bg-amber-500/10 text-amber-600",
    },
    ordered: {
        label: "Ordered",
        className: "bg-blue-500/10 text-blue-600",
    },
    partially_received: {
        label: "Partially Received",
        className: "bg-purple-500/10 text-purple-600",
    },
    received: {
        label: "Received",
        className: "bg-emerald-500/10 text-emerald-600",
    },
    cancelled: {
        label: "Cancelled",
        className: "bg-red-500/10 text-red-600",
    },
};

const emptyItem = () => ({
    product_id: "",
    quantity: 1,
    unit_cost: 0,
});

function StatusBadge({ status }) {
    const config = statusConfig[status] || {
        label: status || "Unknown",
        className: "bg-gray-500/10 text-gray-500",
    };

    return (
        <span
            className={`inline-flex rounded-full px-3 py-1 text-xs font-semibold ${config.className}`}
        >
            {config.label}
        </span>
    );
}

function StatCard({ title, value, subtitle, icon: Icon, color }) {
    return (
        <div
            className="rounded-2xl border p-5"
            style={{
                background: "var(--surface)",
                borderColor: "var(--border)",
            }}
        >
            <div className="flex items-center justify-between gap-3">
                <div>
                    <p className="text-sm" style={{ color: "var(--muted)" }}>
                        {title}
                    </p>

                    <h3
                        className="mt-2 text-2xl font-bold"
                        style={{ color: "var(--text)" }}
                    >
                        {value}
                    </h3>

                    <p className="mt-1 text-xs" style={{ color: "var(--muted)" }}>
                        {subtitle}
                    </p>
                </div>

                <div
                    className="rounded-xl p-3"
                    style={{
                        background: `${color}18`,
                        color,
                    }}
                >
                    <Icon size={23} />
                </div>
            </div>
        </div>
    );
}

function Modal({ title, subtitle, onClose, children, wide = false }) {
    return (
        <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-3 sm:p-5"
            onMouseDown={(event) => {
                if (event.target === event.currentTarget) onClose();
            }}
        >
            <div
                className={`max-h-[92vh] w-full ${
                    wide ? "max-w-4xl" : "max-w-2xl"
                } overflow-y-auto rounded-2xl border shadow-2xl`}
                style={{
                    background: "var(--surface)",
                    borderColor: "var(--border)",
                }}
            >
                <div
                    className="sticky top-0 z-10 flex items-start justify-between gap-4 border-b p-5"
                    style={{
                        background: "var(--surface)",
                        borderColor: "var(--border)",
                    }}
                >
                    <div>
                        <h2
                            className="text-lg font-bold"
                            style={{ color: "var(--text)" }}
                        >
                            {title}
                        </h2>

                        {subtitle && (
                            <p
                                className="mt-1 text-sm"
                                style={{ color: "var(--muted)" }}
                            >
                                {subtitle}
                            </p>
                        )}
                    </div>

                    <button
                        type="button"
                        onClick={onClose}
                        className="rounded-lg p-2 hover:bg-black/5"
                        aria-label="Close modal"
                    >
                        <X size={20} />
                    </button>
                </div>

                <div className="p-5">{children}</div>
            </div>
        </div>
    );
}

export default function PurchasesPage() {
    const outletContext = useOutletContext() || {};

    const { businessId, user } = outletContext;

    const [orders, setOrders] = useState([]);
    const [suppliers, setSuppliers] = useState([]);
    const [products, setProducts] = useState([]);

    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const [saving, setSaving] = useState(false);

    const [error, setError] = useState("");
    const [success, setSuccess] = useState("");

    const [search, setSearch] = useState("");
    const [statusFilter, setStatusFilter] = useState("all");

    const [showCreate, setShowCreate] = useState(false);
    const [selectedOrderId, setSelectedOrderId] = useState(null);

    const [receiveQuantities, setReceiveQuantities] = useState({});

    const [form, setForm] = useState({
        supplier_id: "",
        order_date: new Date().toISOString().slice(0, 10),
        expected_delivery_date: "",
        notes: "",
        items: [emptyItem()],
    });

    const selectedOrder = useMemo(
        () => orders.find((order) => order.id === selectedOrderId) || null,
        [orders, selectedOrderId]
    );

    // --------------------------------------------------
    // LOAD REAL DATABASE DATA
    // --------------------------------------------------

    const loadData = useCallback(async (showLoader = false) => {
        if (!businessId) {
            setLoading(false);
            setError("Business information is missing. Please log in again.");
            return;
        }

        if (showLoader) {
            setRefreshing(true);
        } else {
            setLoading(true);
        }

        setError("");

        try {
            const [
                ordersResult,
                suppliersResult,
                productsResult,
            ] = await Promise.all([
                supabase
                    .from("purchase_orders")
                    .select("*")
                    .eq("business_id", businessId)
                    .order("created_at", { ascending: false }),

                supabase
                    .from("suppliers")
                    .select("*")
                    .eq("business_id", businessId)
                    .eq("is_active", true)
                    .order("supplier_name"),

                supabase
                    .from("products")
                    .select("*")
                    .eq("business_id", businessId)
                    .eq("is_active", true)
                    .order("product_name"),
            ]);

            if (ordersResult.error) throw ordersResult.error;
            if (suppliersResult.error) throw suppliersResult.error;
            if (productsResult.error) throw productsResult.error;

            const orderData = ordersResult.data || [];

            let itemsData = [];

            if (orderData.length > 0) {
                const orderIds = orderData.map((order) => order.id);

                const itemsResult = await supabase
                    .from("purchase_order_items")
                    .select("*")
                    .in("purchase_order_id", orderIds);

                if (itemsResult.error) throw itemsResult.error;

                itemsData = itemsResult.data || [];
            }

            const enrichedOrders = orderData.map((order) => {
                const orderItems = itemsData.filter(
                    (item) => item.purchase_order_id === order.id
                );

                const supplier = (suppliersResult.data || []).find(
                    (item) => item.id === order.supplier_id
                );

                const total = orderItems.reduce(
                    (sum, item) =>
                        sum + Number(item.quantity) * Number(item.unit_cost),
                    0
                );

                const totalItems = orderItems.reduce(
                    (sum, item) => sum + Number(item.quantity),
                    0
                );

                const receivedItems = orderItems.reduce(
                    (sum, item) => sum + Number(item.received_quantity || 0),
                    0
                );

                return {
                    ...order,
                    supplier_name: supplier?.supplier_name || "Supplier unavailable",
                    supplier_phone: supplier?.phone || "",
                    supplier_email: supplier?.email || "",
                    items: orderItems,
                    total,
                    totalItems,
                    receivedItems,
                };
            });

            setOrders(enrichedOrders);
            setSuppliers(suppliersResult.data || []);
            setProducts(productsResult.data || []);
        } catch (err) {
            console.error("Purchase loading error:", err);

            setError(
                err.message ||
                "Unable to load purchasing information."
            );
        } finally {
            setLoading(false);
            setRefreshing(false);
        }
    }, [businessId]);

    // --------------------------------------------------
    // INITIAL LOAD + SUPABASE REALTIME
    // --------------------------------------------------

    useEffect(() => {
        loadData();

        if (!businessId) return undefined;

        const channel = supabase
            .channel(`purchase-management-${businessId}`)
            .on(
                "postgres_changes",
                {
                    event: "*",
                    schema: "public",
                    table: "purchase_orders",
                    filter: `business_id=eq.${businessId}`,
                },
                () => loadData()
            )
            .on(
                "postgres_changes",
                {
                    event: "*",
                    schema: "public",
                    table: "purchase_order_items",
                },
                () => loadData()
            )
            .on(
                "postgres_changes",
                {
                    event: "*",
                    schema: "public",
                    table: "suppliers",
                    filter: `business_id=eq.${businessId}`,
                },
                () => loadData()
            )
            .on(
                "postgres_changes",
                {
                    event: "*",
                    schema: "public",
                    table: "products",
                    filter: `business_id=eq.${businessId}`,
                },
                () => loadData()
            )
            .subscribe();

        return () => {
            supabase.removeChannel(channel);
        };
    }, [businessId, loadData]);

    // --------------------------------------------------
    // SUMMARY CARDS
    // --------------------------------------------------

    const stats = useMemo(() => {
        const activeOrders = orders.filter(
            (order) => !["received", "cancelled"].includes(order.status)
        );

        return {
            total: orders.length,

            pending: orders.filter(
                (order) => order.status === "pending"
            ).length,

            ordered: orders.filter(
                (order) =>
                    ["ordered", "partially_received"].includes(order.status)
            ).length,

            received: orders.filter(
                (order) => order.status === "received"
            ).length,

            outstandingValue: activeOrders.reduce((sum, order) => {
                const outstanding = order.items.reduce(
                    (itemSum, item) =>
                        itemSum +
                        (Number(item.quantity) -
                            Number(item.received_quantity || 0)) *
                            Number(item.unit_cost),
                    0
                );

                return sum + outstanding;
            }, 0),
        };
    }, [orders]);

    // --------------------------------------------------
    // SEARCH + FILTER
    // --------------------------------------------------

    const filteredOrders = useMemo(() => {
        return orders.filter((order) => {
            const matchesStatus =
                statusFilter === "all" ||
                order.status === statusFilter;

            const searchValue = search.toLowerCase();

            const matchesSearch =
                !searchValue ||
                order.order_number?.toLowerCase().includes(searchValue) ||
                order.supplier_name?.toLowerCase().includes(searchValue);

            return matchesStatus && matchesSearch;
        });
    }, [orders, search, statusFilter]);

    // --------------------------------------------------
    // CREATE ORDER FORM
    // --------------------------------------------------

    const updateItem = (index, field, value) => {
        setForm((previous) => ({
            ...previous,
            items: previous.items.map((item, itemIndex) =>
                itemIndex === index
                    ? { ...item, [field]: value }
                    : item
            ),
        }));
    };

    const selectProduct = (index, productId) => {
        const product = products.find(
            (item) => item.id === productId
        );

        setForm((previous) => ({
            ...previous,
            items: previous.items.map((item, itemIndex) =>
                itemIndex === index
                    ? {
                        ...item,
                        product_id: productId,
                        unit_cost: Number(product?.purchase_price || 0),
                    }
                    : item
            ),
        }));
    };

    const addItemRow = () => {
        setForm((previous) => ({
            ...previous,
            items: [...previous.items, emptyItem()],
        }));
    };

    const removeItemRow = (index) => {
        setForm((previous) => ({
            ...previous,
            items: previous.items.filter(
                (_, itemIndex) => itemIndex !== index
            ),
        }));
    };

    const orderTotal = useMemo(
        () =>
            form.items.reduce(
                (sum, item) =>
                    sum +
                    Number(item.quantity || 0) *
                    Number(item.unit_cost || 0),
                0
            ),
        [form.items]
    );

    const resetForm = () => {
        setForm({
            supplier_id: "",
            order_date: new Date().toISOString().slice(0, 10),
            expected_delivery_date: "",
            notes: "",
            items: [emptyItem()],
        });
    };

    const createPurchaseOrder = async (event) => {
        event.preventDefault();

        if (!businessId || !user?.id) {
            setError("Your login or business information is unavailable.");
            return;
        }

        if (!form.supplier_id) {
            setError("Please select a supplier.");
            return;
        }

        const validItems = form.items.filter(
            (item) =>
                item.product_id &&
                Number(item.quantity) > 0 &&
                Number(item.unit_cost) >= 0
        );

        if (validItems.length === 0) {
            setError("Please add at least one valid product.");
            return;
        }

        const productIds = validItems.map((item) => item.product_id);

        if (new Set(productIds).size !== productIds.length) {
            setError("Please remove duplicate products from this order.");
            return;
        }

        setSaving(true);
        setError("");
        setSuccess("");

        let createdOrderId = null;

        try {
            // Create the purchase order.
            const orderResult = await supabase
                .from("purchase_orders")
                .insert({
                    business_id: businessId,
                    supplier_id: form.supplier_id,
                    order_date: form.order_date,
                    expected_delivery_date:
                        form.expected_delivery_date || null,
                    notes: form.notes.trim() || null,
                    created_by: user.id,
                    status: "pending",
                })
                .select()
                .single();

            if (orderResult.error) throw orderResult.error;

            createdOrderId = orderResult.data.id;

            // Add the products to the purchase order.
            const itemRows = validItems.map((item) => ({
                purchase_order_id: createdOrderId,
                product_id: item.product_id,
                quantity: Number(item.quantity),
                received_quantity: 0,
                unit_cost: Number(item.unit_cost),
            }));

            const itemsResult = await supabase
                .from("purchase_order_items")
                .insert(itemRows);

            if (itemsResult.error) {
                throw itemsResult.error;
            }

            setSuccess("Purchase order created successfully.");

            setShowCreate(false);
            resetForm();

            await loadData(true);
        } catch (err) {
            console.error("Create purchase order error:", err);

            // Attempt to clean up an order if its items could not be inserted.
            if (createdOrderId) {
                const cleanup = await supabase
                    .from("purchase_orders")
                    .delete()
                    .eq("id", createdOrderId)
                    .eq("business_id", businessId);

                if (cleanup.error) {
                    console.error("Purchase order cleanup failed:", cleanup.error);
                }
            }

            setError(
                err.message ||
                "Unable to create the purchase order."
            );
        } finally {
            setSaving(false);
        }
    };

    // --------------------------------------------------
    // RECEIVE STOCK
    // --------------------------------------------------

    const receiveStock = async (item) => {
        const quantity = Number(receiveQuantities[item.id]);

        const outstanding =
            Number(item.quantity) -
            Number(item.received_quantity || 0);

        if (!Number.isInteger(quantity) || quantity <= 0) {
            setError("Enter a valid whole received quantity.");
            return;
        }

        if (quantity > outstanding) {
            setError(`Only ${outstanding} units remain outstanding.`);
            return;
        }

        const confirmed = window.confirm(
            `Receive ${quantity} unit(s) into inventory? Your product stock and inventory movements will be updated.`
        );

        if (!confirmed) return;

        setSaving(true);
        setError("");
        setSuccess("");

        try {
            const { data, error: rpcError } = await supabase.rpc(
                "receive_purchase_order_stock",
                {
                    p_item_id: item.id,
                    p_receive_quantity: quantity,
                }
            );

            if (rpcError) throw rpcError;

            if (!data?.success) {
                throw new Error("Stock receiving was not completed.");
            }

            setReceiveQuantities((previous) => ({
                ...previous,
                [item.id]: "",
            }));

            setSuccess(
                `${quantity} unit(s) received successfully. Product stock is now ${data.product_quantity}.`
            );

            await loadData(true);
        } catch (err) {
            console.error("Receive stock error:", err);

            setError(
                err.message ||
                "Unable to receive stock."
            );
        } finally {
            setSaving(false);
        }
    };

    // --------------------------------------------------
    // CANCEL ORDER
    // --------------------------------------------------

    const cancelOrder = async (order) => {
        if (
            !window.confirm(
                `Cancel purchase order ${order.order_number}?`
            )
        ) {
            return;
        }

        setSaving(true);
        setError("");
        setSuccess("");

        try {
            const { error: updateError } = await supabase
                .from("purchase_orders")
                .update({
                    status: "cancelled",
                })
                .eq("id", order.id)
                .eq("business_id", businessId);

            if (updateError) throw updateError;

            setSuccess(`${order.order_number} has been cancelled.`);

            setSelectedOrderId(null);

            await loadData(true);
        } catch (err) {
            console.error("Cancel order error:", err);
            setError(err.message || "Unable to cancel purchase order.");
        } finally {
            setSaving(false);
        }
    };

    // --------------------------------------------------
    // UI
    // --------------------------------------------------

    if (loading) {
        return (
            <div
                className="flex min-h-[400px] items-center justify-center gap-3"
                style={{ color: "var(--muted)" }}
            >
                <LoaderCircle className="animate-spin" size={25} />
                Loading purchasing information...
            </div>
        );
    }

    return (
        <div className="space-y-6 pb-10">

            {/* HEADER */}

            <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
                <div>
                    <div className="flex items-center gap-2">
                        <ShoppingCart size={25} className="text-blue-500" />

                        <h1
                            className="text-2xl font-bold"
                            style={{ color: "var(--text)" }}
                        >
                            Purchase Orders
                        </h1>
                    </div>

                    <p
                        className="mt-2 text-sm"
                        style={{ color: "var(--muted)" }}
                    >
                        Create purchase orders, monitor deliveries and receive stock.
                    </p>
                </div>

                <div className="flex flex-wrap gap-2">
                    <button
                        type="button"
                        onClick={() => loadData(true)}
                        disabled={refreshing}
                        className="secondary-button inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm"
                    >
                        <RefreshCw
                            size={17}
                            className={refreshing ? "animate-spin" : ""}
                        />
                        Refresh
                    </button>

                    <button
                        type="button"
                        onClick={() => {
                            setError("");
                            resetForm();
                            setShowCreate(true);
                        }}
                        className="inline-flex items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-700"
                    >
                        <Plus size={18} />
                        Create Purchase Order
                    </button>
                </div>
            </div>

            {/* ALERTS */}

            {error && (
                <div className="flex items-start gap-3 rounded-xl border border-red-500/30 bg-red-500/10 p-4 text-sm text-red-600">
                    <AlertCircle size={19} className="mt-0.5 shrink-0" />
                    <span>{error}</span>
                    <button
                        type="button"
                        onClick={() => setError("")}
                        className="ml-auto"
                    >
                        <X size={17} />
                    </button>
                </div>
            )}

            {success && (
                <div className="flex items-start gap-3 rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-4 text-sm text-emerald-600">
                    <CheckCircle2 size={19} className="shrink-0" />
                    <span>{success}</span>
                    <button
                        type="button"
                        onClick={() => setSuccess("")}
                        className="ml-auto"
                    >
                        <X size={17} />
                    </button>
                </div>
            )}

            {/* STATISTICS */}

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
                <StatCard
                    title="Total Orders"
                    value={stats.total}
                    subtitle="All purchase orders"
                    icon={ShoppingCart}
                    color="#3B82F6"
                />

                <StatCard
                    title="Pending Orders"
                    value={stats.pending}
                    subtitle="Awaiting processing"
                    icon={Clock}
                    color="#F59E0B"
                />

                <StatCard
                    title="In Progress"
                    value={stats.ordered}
                    subtitle="Ordered or partially received"
                    icon={Truck}
                    color="#8B5CF6"
                />

                <StatCard
                    title="Received Orders"
                    value={stats.received}
                    subtitle="Fully received"
                    icon={CheckCircle2}
                    color="#10B981"
                />
            </div>

            {/* OUTSTANDING VALUE */}

            <div
                className="flex flex-col justify-between gap-3 rounded-2xl border p-5 sm:flex-row sm:items-center"
                style={{
                    background: "var(--surface)",
                    borderColor: "var(--border)",
                }}
            >
                <div className="flex items-center gap-3">
                    <div className="rounded-xl bg-orange-500/10 p-3 text-orange-500">
                        <Package size={22} />
                    </div>

                    <div>
                        <p
                            className="text-sm"
                            style={{ color: "var(--muted)" }}
                        >
                            Outstanding Purchase Value
                        </p>

                        <h2
                            className="mt-1 text-xl font-bold"
                            style={{ color: "var(--text)" }}
                        >
                            {formatMoney(stats.outstandingValue)}
                        </h2>
                    </div>
                </div>

                <p
                    className="text-xs"
                    style={{ color: "var(--muted)" }}
                >
                    Value of quantities not yet received, excluding cancelled and completed orders.
                </p>
            </div>

            {/* ORDER TABLE */}

            <section
                className="overflow-hidden rounded-2xl border"
                style={{
                    background: "var(--surface)",
                    borderColor: "var(--border)",
                }}
            >
                <div className="flex flex-col justify-between gap-4 border-b p-5 lg:flex-row lg:items-center"
                    style={{ borderColor: "var(--border)" }}
                >
                    <div>
                        <h2
                            className="font-bold"
                            style={{ color: "var(--text)" }}
                        >
                            All Purchase Orders
                        </h2>

                        <p
                            className="mt-1 text-xs"
                            style={{ color: "var(--muted)" }}
                        >
                            {filteredOrders.length} order(s) found
                        </p>
                    </div>

                    <div className="flex flex-col gap-2 sm:flex-row">
                        <div className="relative">
                            <Search
                                size={17}
                                className="absolute left-3 top-1/2 -translate-y-1/2"
                                style={{ color: "var(--muted)" }}
                            />

                            <input
                                value={search}
                                onChange={(event) => setSearch(event.target.value)}
                                placeholder="Search order or supplier..."
                                className="form-input w-full rounded-xl py-2.5 pl-10 pr-3 text-sm sm:w-64"
                            />
                        </div>

                        <div className="relative">
                            <select
                                value={statusFilter}
                                onChange={(event) => setStatusFilter(event.target.value)}
                                className="form-input w-full appearance-none rounded-xl py-2.5 pl-3 pr-9 text-sm sm:w-48"
                            >
                                <option value="all">All Statuses</option>
                                <option value="pending">Pending</option>
                                <option value="ordered">Ordered</option>
                                <option value="partially_received">
                                    Partially Received
                                </option>
                                <option value="received">Received</option>
                                <option value="cancelled">Cancelled</option>
                            </select>

                            <ChevronDown
                                size={16}
                                className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2"
                                style={{ color: "var(--muted)" }}
                            />
                        </div>
                    </div>
                </div>

                {filteredOrders.length === 0 ? (
                    <div className="px-5 py-16 text-center">
                        <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-blue-500/10 text-blue-500">
                            <ShoppingCart size={26} />
                        </div>

                        <h3
                            className="font-semibold"
                            style={{ color: "var(--text)" }}
                        >
                            {orders.length === 0
                                ? "No purchase orders yet"
                                : "No matching purchase orders"}
                        </h3>

                        <p
                            className="mx-auto mt-2 max-w-sm text-sm"
                            style={{ color: "var(--muted)" }}
                        >
                            {orders.length === 0
                                ? "Create your first purchase order to start tracking supplier purchases and deliveries."
                                : "Try changing your search or status filter."}
                        </p>

                        {orders.length === 0 && (
                            <button
                                type="button"
                                onClick={() => setShowCreate(true)}
                                className="mt-5 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white"
                            >
                                <Plus size={16} className="mr-2 inline" />
                                Create Purchase Order
                            </button>
                        )}
                    </div>
                ) : (
                    <div className="overflow-x-auto">
                        <table className="w-full min-w-[850px] text-left text-sm">
                            <thead
                                className="border-b"
                                style={{
                                    background: "var(--surface-secondary)",
                                    borderColor: "var(--border)",
                                }}
                            >
                                <tr>
                                    {[
                                        "Order Number",
                                        "Supplier",
                                        "Order Date",
                                        "Expected Delivery",
                                        "Total",
                                        "Status",
                                        "Action",
                                    ].map((heading) => (
                                        <th
                                            key={heading}
                                            className="px-5 py-4 text-xs font-semibold uppercase tracking-wide"
                                            style={{ color: "var(--muted)" }}
                                        >
                                            {heading}
                                        </th>
                                    ))}
                                </tr>
                            </thead>

                            <tbody>
                                {filteredOrders.map((order) => (
                                    <tr
                                        key={order.id}
                                        className="border-b last:border-0 hover:bg-black/[0.02]"
                                        style={{ borderColor: "var(--border)" }}
                                    >
                                        <td className="px-5 py-4">
                                            <span
                                                className="font-semibold"
                                                style={{ color: "var(--text)" }}
                                            >
                                                {order.order_number}
                                            </span>

                                            <p
                                                className="mt-1 text-xs"
                                                style={{ color: "var(--muted)" }}
                                            >
                                                {order.items.length} product(s)
                                            </p>
                                        </td>

                                        <td className="px-5 py-4">
                                            <p
                                                className="font-medium"
                                                style={{ color: "var(--text)" }}
                                            >
                                                {order.supplier_name}
                                            </p>
                                        </td>

                                        <td
                                            className="px-5 py-4"
                                            style={{ color: "var(--muted)" }}
                                        >
                                            {formatDate(order.order_date)}
                                        </td>

                                        <td
                                            className="px-5 py-4"
                                            style={{ color: "var(--muted)" }}
                                        >
                                            {formatDate(order.expected_delivery_date)}
                                        </td>

                                        <td
                                            className="px-5 py-4 font-semibold"
                                            style={{ color: "var(--text)" }}
                                        >
                                            {formatMoney(order.total)}
                                        </td>

                                        <td className="px-5 py-4">
                                            <StatusBadge status={order.status} />
                                        </td>

                                        <td className="px-5 py-4">
                                            <button
                                                type="button"
                                                onClick={() => {
                                                    setError("");
                                                    setSelectedOrderId(order.id);
                                                }}
                                                className="inline-flex items-center gap-2 rounded-lg border px-3 py-2 text-xs font-semibold hover:bg-blue-500/10"
                                                style={{
                                                    borderColor: "var(--border)",
                                                    color: "var(--text)",
                                                }}
                                            >
                                                <Eye size={15} />
                                                View
                                            </button>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}
            </section>

            {/* CREATE PURCHASE ORDER MODAL */}

            {showCreate && (
                <Modal
                    title="Create Purchase Order"
                    subtitle="Select a supplier and add the products you want to purchase."
                    onClose={() => {
                        if (!saving) setShowCreate(false);
                    }}
                    wide
                >
                    <form onSubmit={createPurchaseOrder} className="space-y-6">

                        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                            <div>
                                <label className="mb-2 block text-sm font-semibold">
                                    Supplier *
                                </label>

                                <select
                                    required
                                    value={form.supplier_id}
                                    onChange={(event) =>
                                        setForm({
                                            ...form,
                                            supplier_id: event.target.value,
                                        })
                                    }
                                    className="form-input w-full rounded-xl p-3 text-sm"
                                >
                                    <option value="">Select supplier</option>

                                    {suppliers.map((supplier) => (
                                        <option
                                            key={supplier.id}
                                            value={supplier.id}
                                        >
                                            {supplier.supplier_name}
                                        </option>
                                    ))}
                                </select>

                                {suppliers.length === 0 && (
                                    <p className="mt-2 text-xs text-red-500">
                                        No active suppliers found. Add a supplier first.
                                    </p>
                                )}
                            </div>

                            <div>
                                <label className="mb-2 block text-sm font-semibold">
                                    Order Date *
                                </label>

                                <input
                                    type="date"
                                    required
                                    value={form.order_date}
                                    onChange={(event) =>
                                        setForm({
                                            ...form,
                                            order_date: event.target.value,
                                        })
                                    }
                                    className="form-input w-full rounded-xl p-3 text-sm"
                                />
                            </div>

                            <div>
                                <label className="mb-2 block text-sm font-semibold">
                                    Expected Delivery Date
                                </label>

                                <input
                                    type="date"
                                    min={form.order_date}
                                    value={form.expected_delivery_date}
                                    onChange={(event) =>
                                        setForm({
                                            ...form,
                                            expected_delivery_date: event.target.value,
                                        })
                                    }
                                    className="form-input w-full rounded-xl p-3 text-sm"
                                />
                            </div>
                        </div>

                        <div
                            className="rounded-xl border p-4"
                            style={{ borderColor: "var(--border)" }}
                        >
                            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                                <div>
                                    <h3 className="font-semibold">
                                        Products to Purchase
                                    </h3>

                                    <p
                                        className="mt-1 text-xs"
                                        style={{ color: "var(--muted)" }}
                                    >
                                        Add each product and its ordered quantity.
                                    </p>
                                </div>

                                <button
                                    type="button"
                                    onClick={addItemRow}
                                    className="rounded-lg bg-blue-500/10 px-3 py-2 text-xs font-semibold text-blue-600"
                                >
                                    <Plus size={15} className="mr-1 inline" />
                                    Add Product
                                </button>
                            </div>

                            {form.items.map((item, index) => {
                                const product = products.find(
                                    (p) => p.id === item.product_id
                                );

                                return (
                                    <div
                                        key={index}
                                        className="mb-3 grid grid-cols-1 gap-3 rounded-xl border p-3 md:grid-cols-12"
                                        style={{ borderColor: "var(--border)" }}
                                    >
                                        <div className="md:col-span-5">
                                            <label className="mb-1 block text-xs font-semibold">
                                                Product
                                            </label>

                                            <select
                                                required
                                                value={item.product_id}
                                                onChange={(event) =>
                                                    selectProduct(index, event.target.value)
                                                }
                                                className="form-input w-full rounded-lg p-2.5 text-sm"
                                            >
                                                <option value="">Select product</option>

                                                {products
                                                    .filter(
                                                        (p) =>
                                                            !form.items.some(
                                                                (other, otherIndex) =>
                                                                    otherIndex !== index &&
                                                                    other.product_id === p.id
                                                            )
                                                    )
                                                    .map((p) => (
                                                        <option key={p.id} value={p.id}>
                                                            {p.product_name} ({p.sku})
                                                        </option>
                                                    ))}
                                            </select>

                                            {product && (
                                                <p
                                                    className="mt-1 text-xs"
                                                    style={{ color: "var(--muted)" }}
                                                >
                                                    Current stock: {product.quantity}
                                                </p>
                                            )}
                                        </div>

                                        <div className="md:col-span-2">
                                            <label className="mb-1 block text-xs font-semibold">
                                                Quantity
                                            </label>

                                            <input
                                                type="number"
                                                min="1"
                                                step="1"
                                                required
                                                value={item.quantity}
                                                onChange={(event) =>
                                                    updateItem(
                                                        index,
                                                        "quantity",
                                                        event.target.value
                                                    )
                                                }
                                                className="form-input w-full rounded-lg p-2.5 text-sm"
                                            />
                                        </div>

                                        <div className="md:col-span-3">
                                            <label className="mb-1 block text-xs font-semibold">
                                                Unit Cost (LKR)
                                            </label>

                                            <input
                                                type="number"
                                                min="0"
                                                step="0.01"
                                                required
                                                value={item.unit_cost}
                                                onChange={(event) =>
                                                    updateItem(
                                                        index,
                                                        "unit_cost",
                                                        event.target.value
                                                    )
                                                }
                                                className="form-input w-full rounded-lg p-2.5 text-sm"
                                            />
                                        </div>

                                        <div className="flex items-end justify-between md:col-span-2">
                                            <div>
                                                <p
                                                    className="text-xs"
                                                    style={{ color: "var(--muted)" }}
                                                >
                                                    Subtotal
                                                </p>

                                                <p className="mt-1 text-sm font-bold">
                                                    {formatMoney(
                                                        Number(item.quantity || 0) *
                                                        Number(item.unit_cost || 0)
                                                    )}
                                                </p>
                                            </div>

                                            <button
                                                type="button"
                                                disabled={form.items.length === 1}
                                                onClick={() => removeItemRow(index)}
                                                className="rounded-lg p-2 text-red-500 hover:bg-red-500/10 disabled:opacity-30"
                                                aria-label="Remove product"
                                            >
                                                <Trash2 size={17} />
                                            </button>
                                        </div>
                                    </div>
                                );
                            })}
                        </div>

                        <div>
                            <label className="mb-2 block text-sm font-semibold">
                                Order Notes
                            </label>

                            <textarea
                                rows={3}
                                value={form.notes}
                                onChange={(event) =>
                                    setForm({
                                        ...form,
                                        notes: event.target.value,
                                    })
                                }
                                placeholder="Additional delivery instructions or notes..."
                                className="form-input w-full resize-none rounded-xl p-3 text-sm"
                            />
                        </div>

                        <div
                            className="flex flex-col justify-between gap-3 rounded-xl bg-blue-500/10 p-4 sm:flex-row sm:items-center"
                        >
                            <div>
                                <p className="text-sm text-blue-600">
                                    Estimated Purchase Total
                                </p>

                                <h3 className="mt-1 text-2xl font-bold text-blue-600">
                                    {formatMoney(orderTotal)}
                                </h3>
                            </div>

                            <button
                                type="submit"
                                disabled={
                                    saving ||
                                    suppliers.length === 0 ||
                                    products.length === 0
                                }
                                className="rounded-xl bg-blue-600 px-6 py-3 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
                            >
                                {saving ? (
                                    <>
                                        <LoaderCircle className="mr-2 inline animate-spin" size={17} />
                                        Creating...
                                    </>
                                ) : (
                                    <>
                                        <Plus className="mr-2 inline" size={17} />
                                        Create Purchase Order
                                    </>
                                )}
                            </button>
                        </div>
                    </form>
                </Modal>
            )}

            {/* ORDER DETAILS MODAL */}

            {selectedOrder && (
                <Modal
                    title={`Purchase Order ${selectedOrder.order_number}`}
                    subtitle="Review order information and receive purchased products."
                    onClose={() => setSelectedOrderId(null)}
                    wide
                >
                    <div className="space-y-5">

                        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                            <div className="rounded-xl bg-blue-500/10 p-3">
                                <p className="text-xs text-blue-600">Supplier</p>

                                <p className="mt-1 font-semibold text-blue-700">
                                    {selectedOrder.supplier_name}
                                </p>
                            </div>

                            <div className="rounded-xl bg-gray-500/10 p-3">
                                <p className="text-xs" style={{ color: "var(--muted)" }}>
                                    Order Date
                                </p>

                                <p className="mt-1 font-semibold">
                                    {formatDate(selectedOrder.order_date)}
                                </p>
                            </div>

                            <div className="rounded-xl bg-amber-500/10 p-3">
                                <p className="text-xs text-amber-600">
                                    Expected Delivery
                                </p>

                                <p className="mt-1 font-semibold text-amber-700">
                                    {formatDate(selectedOrder.expected_delivery_date)}
                                </p>
                            </div>

                            <div className="rounded-xl bg-emerald-500/10 p-3">
                                <p className="text-xs text-emerald-600">
                                    Order Total
                                </p>

                                <p className="mt-1 font-bold text-emerald-700">
                                    {formatMoney(selectedOrder.total)}
                                </p>
                            </div>
                        </div>

                        <div className="flex flex-wrap items-center justify-between gap-3">
                            <div>
                                <h3 className="font-bold">Order Status</h3>

                                <div className="mt-2">
                                    <StatusBadge status={selectedOrder.status} />
                                </div>
                            </div>

                            {selectedOrder.actual_delivery_date && (
                                <div className="text-right">
                                    <p
                                        className="text-xs"
                                        style={{ color: "var(--muted)" }}
                                    >
                                        Actual Delivery Date
                                    </p>

                                    <p className="mt-1 text-sm font-semibold">
                                        {formatDate(selectedOrder.actual_delivery_date)}
                                    </p>
                                </div>
                            )}
                        </div>

                        <div>
                            <h3 className="mb-3 font-bold">
                                Products in this Order
                            </h3>

                            {selectedOrder.items.length === 0 ? (
                                <p
                                    className="rounded-xl border p-4 text-sm"
                                    style={{ borderColor: "var(--border)" }}
                                >
                                    No products found in this order.
                                </p>
                            ) : (
                                <div className="space-y-3">
                                    {selectedOrder.items.map((item) => {
                                        const product = products.find(
                                            (p) => p.id === item.product_id
                                        );

                                        const outstanding =
                                            Number(item.quantity) -
                                            Number(item.received_quantity || 0);

                                        const canReceive =
                                            outstanding > 0 &&
                                            !["received", "cancelled"].includes(
                                                selectedOrder.status
                                            );

                                        const progress =
                                            Number(item.quantity) > 0
                                                ? Math.min(
                                                    100,
                                                    (Number(item.received_quantity || 0) /
                                                        Number(item.quantity)) *
                                                        100
                                                )
                                                : 0;

                                        return (
                                            <div
                                                key={item.id}
                                                className="rounded-xl border p-4"
                                                style={{ borderColor: "var(--border)" }}
                                            >
                                                <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-start">
                                                    <div>
                                                        <p className="font-semibold">
                                                            {product?.product_name || "Product unavailable"}
                                                        </p>

                                                        <p
                                                            className="mt-1 text-xs"
                                                            style={{ color: "var(--muted)" }}
                                                        >
                                                            {product?.sku || "No  SKU (Stock Keeping Unit)"}
                                                        </p>

                                                        <p className="mt-2 text-sm">
                                                            Ordered: <strong>{item.quantity}</strong>
                                                            {" · "}
                                                            Received: <strong>{item.received_quantity}</strong>
                                                            {" · "}
                                                            Remaining: <strong>{outstanding}</strong>
                                                        </p>
                                                    </div>

                                                    <div className="text-left sm:text-right">
                                                        <p className="text-xs" style={{ color: "var(--muted)" }}>
                                                            Unit Cost
                                                        </p>

                                                        <p className="font-bold">
                                                            {formatMoney(item.unit_cost)}
                                                        </p>
                                                    </div>
                                                </div>

                                                <div className="mt-4">
                                                    <div className="mb-2 flex justify-between text-xs">
                                                        <span style={{ color: "var(--muted)" }}>
                                                            Receiving Progress
                                                        </span>

                                                        <strong>{Math.round(progress)}%</strong>
                                                    </div>

                                                    <div className="h-2 overflow-hidden rounded-full bg-gray-200">
                                                        <div
                                                            className="h-full rounded-full bg-emerald-500 transition-all"
                                                            style={{ width: `${progress}%` }}
                                                        />
                                                    </div>
                                                </div>

                                                {canReceive && (
                                                    <div className="mt-4 flex flex-col gap-2 sm:flex-row">
                                                        <input
                                                            type="number"
                                                            min="1"
                                                            max={outstanding}
                                                            step="1"
                                                            placeholder={`Quantity to receive (max ${outstanding})`}
                                                            value={receiveQuantities[item.id] ?? ""}
                                                            onChange={(event) =>
                                                                setReceiveQuantities((previous) => ({
                                                                    ...previous,
                                                                    [item.id]: event.target.value,
                                                                }))
                                                            }
                                                            className="form-input min-w-0 flex-1 rounded-lg p-2.5 text-sm"
                                                        />

                                                        <button
                                                            type="button"
                                                            disabled={saving}
                                                            onClick={() => receiveStock(item)}
                                                            className="rounded-lg bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
                                                        >
                                                            <ArrowDownToLine size={16} className="mr-2 inline" />
                                                            Receive Stock
                                                        </button>
                                                    </div>
                                                )}
                                            </div>
                                        );
                                    })}
                                </div>
                            )}
                        </div>

                        {selectedOrder.notes && (
                            <div
                                className="rounded-xl border p-4"
                                style={{ borderColor: "var(--border)" }}
                            >
                                <p className="mb-1 text-xs font-semibold">
                                    Order Notes
                                </p>

                                <p
                                    className="whitespace-pre-wrap text-sm"
                                    style={{ color: "var(--muted)" }}
                                >
                                    {selectedOrder.notes}
                                </p>
                            </div>
                        )}

                        {selectedOrder.status !== "received" &&
                            selectedOrder.status !== "cancelled" && (
                                <div className="flex justify-end border-t pt-4"
                                    style={{ borderColor: "var(--border)" }}
                                >
                                    <button
                                        type="button"
                                        disabled={saving}
                                        onClick={() => cancelOrder(selectedOrder)}
                                        className="rounded-xl border border-red-500/30 px-4 py-2.5 text-sm font-semibold text-red-600 hover:bg-red-500/10 disabled:opacity-50"
                                    >
                                        <XCircle size={16} className="mr-2 inline" />
                                        Cancel Purchase Order
                                    </button>
                                </div>
                            )}
                    </div>
                </Modal>
            )}
        </div>
    );
}
