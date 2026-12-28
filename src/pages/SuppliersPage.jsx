
import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useOutletContext } from "react-router-dom";
import {
    AlertCircle,
    ArrowDownToLine,
    ArrowUpRight,
    Building2,
    CalendarDays,
    CheckCircle2,
    Clock,
    Eye,
    Mail,
    MapPin,
    Package,
    Phone,
    Plus,
    RefreshCw,
    Search,
    ShoppingCart,
    Truck,
    User,
    X,
} from "lucide-react";
import { supabase } from "../lib/supabase";

const currency = new Intl.NumberFormat("en-LK", {
    style: "currency",
    currency: "LKR",
    maximumFractionDigits: 2,
});

const numberFormat = new Intl.NumberFormat("en-US");

const money = (value) => currency.format(Number(value || 0));
const number = (value) => numberFormat.format(Number(value || 0));

const todayString = () => {
    const date = new Date();
    const localDate = new Date(date.getTime() - date.getTimezoneOffset() * 60000);
    return localDate.toISOString().slice(0, 10);
};

const getStatus = (order) => {
    if (order.status === "received") return "received";
    if (order.status === "cancelled") return "cancelled";

    if (
        order.expected_delivery_date &&
        order.expected_delivery_date < todayString()
    ) {
        return "delayed";
    }

    return order.status;
};

const statusStyles = {
    pending: "bg-slate-500/10 text-slate-500",
    ordered: "bg-blue-500/10 text-blue-500",
    partially_received: "bg-amber-500/10 text-amber-600",
    received: "bg-emerald-500/10 text-emerald-600",
    delayed: "bg-red-500/10 text-red-500",
    cancelled: "bg-slate-500/10 text-slate-500",
};

const statusLabels = {
    pending: "Pending",
    ordered: "Ordered",
    partially_received: "Partially Received",
    received: "Received",
    delayed: "Delayed",
    cancelled: "Cancelled",
};

function StatusBadge({ status }) {
    return (
        <span
            className={`inline-flex whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-medium ${
                statusStyles[status] || statusStyles.pending
            }`}
        >
            {statusLabels[status] || status}
        </span>
    );
}

function Modal({ title, subtitle, onClose, children, wide = false }) {
    return (
        <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-3 backdrop-blur-sm"
            onMouseDown={(event) => {
                if (event.target === event.currentTarget) onClose();
            }}
        >
            <div
                className={`max-h-[92vh] w-full ${
                    wide ? "max-w-3xl" : "max-w-xl"
                } overflow-y-auto rounded-2xl border p-5 shadow-2xl`}
                style={{
                    background: "var(--surface)",
                    borderColor: "var(--border)",
                }}
            >
                <div className="mb-5 flex items-start justify-between gap-3">
                    <div>
                        <h2
                            className="text-lg font-bold"
                            style={{ color: "var(--text)" }}
                        >
                            {title}
                        </h2>
                        {subtitle && (
                            <p className="mt-1 text-sm muted-text">{subtitle}</p>
                        )}
                    </div>

                    <button
                        type="button"
                        onClick={onClose}
                        className="rounded-lg p-2 muted-text hover:bg-black/5"
                        aria-label="Close modal"
                    >
                        <X size={19} />
                    </button>
                </div>

                {children}
            </div>
        </div>
    );
}

function Field({ label, children, required = false }) {
    return (
        <label className="block space-y-1.5">
            <span className="text-sm font-medium" style={{ color: "var(--text)" }}>
                {label} {required && <span className="text-red-500">*</span>}
            </span>
            {children}
        </label>
    );
}

const inputClass =
    "form-input w-full rounded-xl border px-3 py-2.5 text-sm outline-none";

function StatCard({ title, value, subtitle, icon: Icon, color = "blue" }) {
    const colors = {
        blue: "bg-blue-500/10 text-blue-500",
        green: "bg-emerald-500/10 text-emerald-500",
        orange: "bg-orange-500/10 text-orange-500",
        red: "bg-red-500/10 text-red-500",
        purple: "bg-purple-500/10 text-purple-500",
    };

    return (
        <div
            className="rounded-2xl border p-5"
            style={{
                background: "var(--surface)",
                borderColor: "var(--border)",
            }}
        >
            <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                    <p className="text-sm muted-text">{title}</p>
                    <h3
                        className="mt-3 text-2xl font-bold"
                        style={{ color: "var(--text)" }}
                    >
                        {value}
                    </h3>
                    <p className="mt-2 text-xs muted-text">{subtitle}</p>
                </div>

                <div className={`rounded-xl p-3 ${colors[color]}`}>
                    <Icon size={21} />
                </div>
            </div>
        </div>
    );
}

function EmptyState({ icon: Icon, title, description }) {
    return (
        <div className="flex flex-col items-center justify-center py-12 text-center">
            <div className="rounded-2xl bg-blue-500/10 p-4 text-blue-500">
                <Icon size={28} />
            </div>
            <h3
                className="mt-4 font-semibold"
                style={{ color: "var(--text)" }}
            >
                {title}
            </h3>
            <p className="mt-1 max-w-sm text-sm muted-text">{description}</p>
        </div>
    );
}

export default function SuppliersPage() {
    const { businessId, user } = useOutletContext() || {};

    const [suppliers, setSuppliers] = useState([]);
    const [products, setProducts] = useState([]);
    const [orders, setOrders] = useState([]);
    const [orderItems, setOrderItems] = useState([]);

    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const [error, setError] = useState("");
    const [success, setSuccess] = useState("");

    const [activeTab, setActiveTab] = useState("suppliers");
    const [search, setSearch] = useState("");
    const [orderFilter, setOrderFilter] = useState("all");

    const [showSupplierModal, setShowSupplierModal] = useState(false);
    const [showOrderModal, setShowOrderModal] = useState(false);
    const [selectedSupplier, setSelectedSupplier] = useState(null);
    const [selectedOrder, setSelectedOrder] = useState(null);
    const [receivingItem, setReceivingItem] = useState(null);

    const [supplierForm, setSupplierForm] = useState({
        supplier_name: "",
        contact_person: "",
        email: "",
        phone: "",
        address: "",
        notes: "",
    });

    const [orderForm, setOrderForm] = useState({
        supplier_id: "",
        product_id: "",
        quantity: "1",
        unit_cost: "",
        order_date: todayString(),
        expected_delivery_date: "",
        notes: "",
    });

    const [receiveQuantity, setReceiveQuantity] = useState("");

    const loadData = useCallback(async (showRefresh = false) => {
        if (!businessId) {
            setLoading(false);
            setError("Business information is unavailable. Please log in again.");
            return;
        }

        if (showRefresh) setRefreshing(true);
        else setLoading(true);

        setError("");

        try {
            const [
                supplierResult,
                productResult,
                orderResult,
                itemResult,
            ] = await Promise.all([
                supabase
                    .from("suppliers")
                    .select("*")
                    .eq("business_id", businessId)
                    .order("supplier_name"),

                supabase
                    .from("products")
                    .select(
                        "id, product_name, sku, quantity, purchase_price, selling_price, supplier, supplier_id, is_active"
                    )
                    .eq("business_id", businessId)
                    .eq("is_active", true)
                    .order("product_name"),

                supabase
                    .from("purchase_orders")
                    .select("*")
                    .eq("business_id", businessId)
                    .order("created_at", { ascending: false }),

                supabase
                    .from("purchase_order_items")
                    .select("*")
                    .order("created_at", { ascending: false }),
            ]);

            if (supplierResult.error) throw supplierResult.error;
            if (productResult.error) throw productResult.error;
            if (orderResult.error) throw orderResult.error;
            if (itemResult.error) throw itemResult.error;

            setSuppliers(supplierResult.data || []);
            setProducts(productResult.data || []);
            setOrders(orderResult.data || []);
            setOrderItems(itemResult.data || []);
        } catch (err) {
            console.error("Supplier page error:", err);
            setError(err.message || "Unable to load supplier information.");
        } finally {
            setLoading(false);
            setRefreshing(false);
        }
    }, [businessId]);

    useEffect(() => {
        loadData();

        if (!businessId) return;

        const channel = supabase
            .channel(`supplier-page-${businessId}`)
            .on(
                "postgres_changes",
                {
                    event: "*",
                    schema: "public",
                    table: "suppliers",
                    filter: `business_id=eq.${businessId}`,
                },
                () => loadData(true)
            )
            .on(
                "postgres_changes",
                {
                    event: "*",
                    schema: "public",
                    table: "purchase_orders",
                    filter: `business_id=eq.${businessId}`,
                },
                () => loadData(true)
            )
            .on(
                "postgres_changes",
                {
                    event: "*",
                    schema: "public",
                    table: "purchase_order_items",
                },
                () => loadData(true)
            )
            .on(
                "postgres_changes",
                {
                    event: "*",
                    schema: "public",
                    table: "products",
                    filter: `business_id=eq.${businessId}`,
                },
                () => loadData(true)
            )
            .subscribe();

        return () => {
            supabase.removeChannel(channel);
        };
    }, [businessId, loadData]);

    const supplierMap = useMemo(
        () => new Map(suppliers.map((item) => [item.id, item])),
        [suppliers]
    );

    const productMap = useMemo(
        () => new Map(products.map((item) => [item.id, item])),
        [products]
    );

    const orderMap = useMemo(
        () => new Map(orders.map((item) => [item.id, item])),
        [orders]
    );

    const itemsByOrder = useMemo(() => {
        const result = new Map();

        orderItems.forEach((item) => {
            const existing = result.get(item.purchase_order_id) || [];
            existing.push(item);
            result.set(item.purchase_order_id, existing);
        });

        return result;
    }, [orderItems]);

    const supplierPerformance = useMemo(() => {
        const startOfYear = new Date(new Date().getFullYear(), 0, 1);

        return suppliers
            .map((supplier) => {
                const supplierOrders = orders.filter(
                    (order) =>
                        order.supplier_id === supplier.id &&
                        order.status !== "cancelled" &&
                        new Date(`${order.order_date}T00:00:00`) >= startOfYear
                );

                let receivedUnits = 0;
                let receivedValue = 0;
                let orderCount = 0;

                supplierOrders.forEach((order) => {
                    const items = itemsByOrder.get(order.id) || [];

                    let hasReceivedItems = false;

                    items.forEach((item) => {
                        const received = Number(item.received_quantity || 0);
                        receivedUnits += received;
                        receivedValue += received * Number(item.unit_cost || 0);

                        if (received > 0) hasReceivedItems = true;
                    });

                    if (hasReceivedItems) orderCount += 1;
                });

                return {
                    ...supplier,
                    receivedUnits,
                    receivedValue,
                    orderCount,
                };
            })
            .sort((a, b) => b.receivedValue - a.receivedValue);
    }, [suppliers, orders, itemsByOrder]);

    const bestSupplier = supplierPerformance.find(
        (supplier) => supplier.receivedValue > 0
    );

    const supplierStats = useMemo(() => {
        const activeOrders = orders.filter(
            (order) =>
                !["received", "cancelled"].includes(getStatus(order))
        );

        const delayedOrders = orders.filter(
            (order) => getStatus(order) === "delayed"
        );

        const awaitingDelivery = orders.filter((order) =>
            ["pending", "ordered", "partially_received"].includes(
                getStatus(order)
            )
        );

        return {
            totalSuppliers: suppliers.filter((item) => item.is_active).length,
            activeOrders: activeOrders.length,
            awaitingDelivery: awaitingDelivery.length,
            delayedOrders: delayedOrders.length,
        };
    }, [suppliers, orders]);

    const filteredSuppliers = suppliers.filter((supplier) => {
        const searchText = search.toLowerCase();

        return (
            supplier.supplier_name?.toLowerCase().includes(searchText) ||
            supplier.contact_person?.toLowerCase().includes(searchText) ||
            supplier.email?.toLowerCase().includes(searchText) ||
            supplier.phone?.toLowerCase().includes(searchText)
        );
    });

    const filteredOrders = orders.filter((order) => {
        const supplier = supplierMap.get(order.supplier_id);
        const items = itemsByOrder.get(order.id) || [];

        const matchesSearch =
            !search ||
            order.order_number?.toLowerCase().includes(search.toLowerCase()) ||
            supplier?.supplier_name?.toLowerCase().includes(search.toLowerCase()) ||
            items.some((item) =>
                productMap
                    .get(item.product_id)
                    ?.product_name?.toLowerCase()
                    .includes(search.toLowerCase())
            );

        const status = getStatus(order);
        const matchesFilter =
            orderFilter === "all" || status === orderFilter;

        return matchesSearch && matchesFilter;
    });

    const showMessage = (message) => {
        setSuccess(message);
        window.setTimeout(() => setSuccess(""), 3500);
    };

    const saveSupplier = async (event) => {
        event.preventDefault();

        if (!businessId) return;

        try {
            const payload = {
                ...supplierForm,
                business_id: businessId,
            };

            if (selectedSupplier) {
                const { error } = await supabase
                    .from("suppliers")
                    .update(payload)
                    .eq("id", selectedSupplier.id)
                    .eq("business_id", businessId);

                if (error) throw error;

                showMessage("Supplier updated successfully.");
            } else {
                const { error } = await supabase
                    .from("suppliers")
                    .insert(payload);

                if (error) throw error;

                showMessage("Supplier added successfully.");
            }

            setShowSupplierModal(false);
            setSelectedSupplier(null);
            setSupplierForm({
                supplier_name: "",
                contact_person: "",
                email: "",
                phone: "",
                address: "",
                notes: "",
            });

            await loadData(true);
        } catch (err) {
            setError(err.message || "Unable to save supplier.");
        }
    };

    const openEditSupplier = (supplier) => {
        setSelectedSupplier(supplier);
        setSupplierForm({
            supplier_name: supplier.supplier_name || "",
            contact_person: supplier.contact_person || "",
            email: supplier.email || "",
            phone: supplier.phone || "",
            address: supplier.address || "",
            notes: supplier.notes || "",
        });
        setShowSupplierModal(true);
    };

    const openNewSupplier = () => {
        setSelectedSupplier(null);
        setSupplierForm({
            supplier_name: "",
            contact_person: "",
            email: "",
            phone: "",
            address: "",
            notes: "",
        });
        setShowSupplierModal(true);
    };

    const createPurchaseOrder = async (event) => {
        event.preventDefault();

        if (!businessId || !user?.id) {
            setError("Your account information is unavailable.");
            return;
        }

        const quantity = Number(orderForm.quantity);
        const unitCost = Number(orderForm.unit_cost);

        if (!orderForm.supplier_id || !orderForm.product_id) {
            setError("Please select a supplier and product.");
            return;
        }

        if (!Number.isInteger(quantity) || quantity <= 0) {
            setError("Enter a valid order quantity.");
            return;
        }

        if (!Number.isFinite(unitCost) || unitCost < 0) {
            setError("Enter a valid purchase price.");
            return;
        }

        try {
            const { data: order, error: orderError } = await supabase
                .from("purchase_orders")
                .insert({
                    business_id: businessId,
                    supplier_id: orderForm.supplier_id,
                    status: "ordered",
                    order_date: orderForm.order_date,
                    expected_delivery_date:
                        orderForm.expected_delivery_date || null,
                    notes: orderForm.notes || null,
                    created_by: user.id,
                })
                .select()
                .single();

            if (orderError) throw orderError;

            const { error: itemError } = await supabase
                .from("purchase_order_items")
                .insert({
                    purchase_order_id: order.id,
                    product_id: orderForm.product_id,
                    quantity,
                    received_quantity: 0,
                    unit_cost: unitCost,
                });

            if (itemError) {
                await supabase
                    .from("purchase_orders")
                    .delete()
                    .eq("id", order.id)
                    .eq("business_id", businessId);

                throw itemError;
            }

            setShowOrderModal(false);
            setOrderForm({
                supplier_id: "",
                product_id: "",
                quantity: "1",
                unit_cost: "",
                order_date: todayString(),
                expected_delivery_date: "",
                notes: "",
            });

            showMessage("Purchase order created successfully.");
            await loadData(true);
        } catch (err) {
            setError(err.message || "Unable to create purchase order.");
        }
    };

    const receiveStock = async (event) => {
        event.preventDefault();

        if (!receivingItem) return;

        const quantity = Number(receiveQuantity);

        if (!Number.isInteger(quantity) || quantity <= 0) {
            setError("Enter a valid received quantity.");
            return;
        }

        try {
            const { error } = await supabase.rpc(
                "receive_purchase_order_stock",
                {
                    p_item_id: receivingItem.id,
                    p_receive_quantity: quantity,
                }
            );

            if (error) throw error;

            setReceivingItem(null);
            setReceiveQuantity("");
            showMessage("Stock received and inventory updated successfully.");
            await loadData(true);
        } catch (err) {
            setError(err.message || "Unable to receive stock.");
        }
    };

    const updateOrderStatus = async (order, status) => {
        try {
            const { error } = await supabase
                .from("purchase_orders")
                .update({ status })
                .eq("id", order.id)
                .eq("business_id", businessId);

            if (error) throw error;

            showMessage("Purchase order status updated.");
            await loadData(true);
        } catch (err) {
            setError(err.message || "Unable to update order status.");
        }
    };

    const getOrderTotals = (order) => {
        const items = itemsByOrder.get(order.id) || [];

        return items.reduce(
            (result, item) => ({
                ordered: result.ordered + Number(item.quantity || 0),
                received:
                    result.received + Number(item.received_quantity || 0),
                value:
                    result.value +
                    Number(item.quantity || 0) * Number(item.unit_cost || 0),
            }),
            { ordered: 0, received: 0, value: 0 }
        );
    };

    const openOrderDetails = (order) => {
        setSelectedOrder(order);
    };

    if (loading) {
        return (
            <div className="flex min-h-[400px] items-center justify-center">
                <div className="text-center">
                    <RefreshCw
                        className="mx-auto animate-spin text-blue-500"
                        size={30}
                    />
                    <p className="mt-3 text-sm muted-text">
                        Loading supplier information...
                    </p>
                </div>
            </div>
        );
    }

    return (
        <div className="space-y-7 pb-8">
            {/* Heading */}
            <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
                <div>
                    <div className="flex items-center gap-2">
                        <Building2 size={25} className="text-blue-500" />
                        <h1
                            className="text-2xl font-bold"
                            style={{ color: "var(--text)" }}
                        >
                            Suppliers & Procurement
                        </h1>
                    </div>

                    <p className="mt-2 text-sm muted-text">
                        Manage suppliers, purchase orders, and incoming stock deliveries.
                    </p>
                </div>

                <div className="flex flex-wrap gap-2">
                    <button
                        onClick={() => loadData(true)}
                        disabled={refreshing}
                        className="secondary-button inline-flex items-center gap-2 rounded-xl border px-4 py-2.5 text-sm"
                    >
                        <RefreshCw
                            size={16}
                            className={refreshing ? "animate-spin" : ""}
                        />
                        Refresh
                    </button>

                    <button
                        onClick={openNewSupplier}
                        className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-medium text-white hover:bg-blue-700"
                    >
                        <Plus size={17} />
                        Add Supplier
                    </button>
                </div>
            </div>

            {/* Messages */}
            {error && (
                <div className="flex items-start gap-3 rounded-xl border border-red-500/30 bg-red-500/5 p-4">
                    <AlertCircle className="mt-0.5 shrink-0 text-red-500" size={19} />
                    <div className="min-w-0 flex-1">
                        <p className="text-sm text-red-500">{error}</p>
                    </div>
                    <button
                        onClick={() => setError("")}
                        className="text-red-500"
                    >
                        <X size={17} />
                    </button>
                </div>
            )}

            {success && (
                <div className="flex items-center gap-3 rounded-xl border border-emerald-500/30 bg-emerald-500/5 p-4 text-sm text-emerald-600">
                    <CheckCircle2 size={19} />
                    {success}
                </div>
            )}

            {/* Statistics */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
                <StatCard
                    title="Total Suppliers"
                    value={number(supplierStats.totalSuppliers)}
                    subtitle="Active supplier records"
                    icon={Building2}
                    color="blue"
                />

                <StatCard
                    title="Active Orders"
                    value={number(supplierStats.activeOrders)}
                    subtitle="Orders not yet completed"
                    icon={ShoppingCart}
                    color="purple"
                />

                <StatCard
                    title="Awaiting Delivery"
                    value={number(supplierStats.awaitingDelivery)}
                    subtitle="Pending incoming deliveries"
                    icon={Truck}
                    color="orange"
                />

                <StatCard
                    title="Delayed Orders"
                    value={number(supplierStats.delayedOrders)}
                    subtitle="Past expected delivery date"
                    icon={Clock}
                    color="red"
                />
            </div>

            {/* Best supplier */}
            <section
                className="rounded-2xl border p-5"
                style={{
                    background: "var(--surface)",
                    borderColor: "var(--border)",
                }}
            >
                <div className="mb-4 flex items-center gap-2">
                    <span className="rounded-xl bg-amber-500/10 p-2 text-amber-500">
                        <ArrowUpRight size={19} />
                    </span>
                    <div>
                        <h2
                            className="font-semibold"
                            style={{ color: "var(--text)" }}
                        >
                            Best Supplier This Year
                        </h2>
                        <p className="text-xs muted-text">
                            Ranked by value of stock actually received this calendar year
                        </p>
                    </div>
                </div>

                {bestSupplier ? (
                    <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
                        <div className="md:col-span-1">
                            <p
                                className="text-xl font-bold"
                                style={{ color: "var(--text)" }}
                            >
                                {bestSupplier.supplier_name}
                            </p>
                            <p className="mt-1 text-sm muted-text">
                                {bestSupplier.contact_person || "Supplier"}
                            </p>
                            <span className="mt-3 inline-flex rounded-full bg-amber-500/10 px-3 py-1 text-xs font-medium text-amber-600">
                                <CheckCircle2 size={13} className="mr-1" />
                                Top supplier
                            </span>
                        </div>

                        <div>
                            <p className="text-xs muted-text">
                                Received purchase value
                            </p>
                            <p
                                className="mt-2 text-xl font-bold"
                                style={{ color: "var(--text)" }}
                            >
                                {money(bestSupplier.receivedValue)}
                            </p>
                        </div>

                        <div>
                            <p className="text-xs muted-text">
                                Units received
                            </p>
                            <p
                                className="mt-2 text-xl font-bold"
                                style={{ color: "var(--text)" }}
                            >
                                {number(bestSupplier.receivedUnits)}
                            </p>
                            <p className="mt-1 text-xs muted-text">
                                {bestSupplier.orderCount} orders with received stock
                            </p>
                        </div>
                    </div>
                ) : (
                    <p className="py-4 text-sm muted-text">
                        Supplier performance will appear after you record received purchase orders this year.
                    </p>
                )}
            </section>

            {/* Tabs and actions */}
            <section>
                <div className="flex flex-col justify-between gap-4 md:flex-row md:items-center">
                    <div className="flex flex-wrap gap-2">
                        <button
                            onClick={() => {
                                setActiveTab("suppliers");
                                setSearch("");
                            }}
                            className={`rounded-xl px-4 py-2.5 text-sm font-medium ${
                                activeTab === "suppliers"
                                    ? "bg-blue-600 text-white"
                                    : "border"
                            }`}
                            style={
                                activeTab !== "suppliers"
                                    ? {
                                          background: "var(--surface)",
                                          borderColor: "var(--border)",
                                          color: "var(--text)",
                                      }
                                    : {}
                            }
                        >
                            Suppliers ({suppliers.length})
                        </button>

                        <button
                            onClick={() => {
                                setActiveTab("orders");
                                setSearch("");
                            }}
                            className={`rounded-xl px-4 py-2.5 text-sm font-medium ${
                                activeTab === "orders"
                                    ? "bg-blue-600 text-white"
                                    : "border"
                            }`}
                            style={
                                activeTab !== "orders"
                                    ? {
                                          background: "var(--surface)",
                                          borderColor: "var(--border)",
                                          color: "var(--text)",
                                      }
                                    : {}
                            }
                        >
                            Purchase Orders ({orders.length})
                        </button>

                        <button
                            onClick={() => {
                                setActiveTab("performance");
                                setSearch("");
                            }}
                            className={`rounded-xl px-4 py-2.5 text-sm font-medium ${
                                activeTab === "performance"
                                    ? "bg-blue-600 text-white"
                                    : "border"
                            }`}
                            style={
                                activeTab !== "performance"
                                    ? {
                                          background: "var(--surface)",
                                          borderColor: "var(--border)",
                                          color: "var(--text)",
                                      }
                                    : {}
                            }
                        >
                            Performance
                        </button>
                    </div>

                    <button
                        onClick={() => setShowOrderModal(true)}
                        disabled={suppliers.filter((s) => s.is_active).length === 0 || products.length === 0}
                        className="inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-medium text-white hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-50"
                    >
                        <Plus size={17} />
                        Create Purchase Order
                    </button>
                </div>

                {/* Search */}
                {activeTab !== "performance" && (
                    <div className="relative mt-5">
                        <Search
                            size={17}
                            className="absolute left-3 top-1/2 -translate-y-1/2 muted-text"
                        />
                        <input
                            value={search}
                            onChange={(event) => setSearch(event.target.value)}
                            placeholder={
                                activeTab === "suppliers"
                                    ? "Search suppliers..."
                                    : "Search orders, suppliers or products..."
                            }
                            className={`${inputClass} pl-10`}
                        />
                    </div>
                )}

                {/* Supplier list */}
                {activeTab === "suppliers" && (
                    <div
                        className="mt-5 overflow-hidden rounded-2xl border"
                        style={{
                            background: "var(--surface)",
                            borderColor: "var(--border)",
                        }}
                    >
                        {filteredSuppliers.length === 0 ? (
                            <EmptyState
                                icon={Building2}
                                title="No suppliers found"
                                description="Add your suppliers to start tracking the products they provide."
                            />
                        ) : (
                            <div className="overflow-x-auto">
                                <table className="w-full min-w-[850px] text-left text-sm">
                                    <thead style={{ background: "var(--surface-secondary)" }}>
                                        <tr className="text-xs muted-text">
                                            <th className="px-5 py-4 font-medium">Supplier</th>
                                            <th className="px-5 py-4 font-medium">Contact</th>
                                            <th className="px-5 py-4 font-medium">Products</th>
                                            <th className="px-5 py-4 font-medium">Received Value This Year</th>
                                            <th className="px-5 py-4 font-medium">Status</th>
                                            <th className="px-5 py-4 text-right font-medium">Action</th>
                                        </tr>
                                    </thead>

                                    <tbody>
                                        {filteredSuppliers.map((supplier) => {
                                            const supplierProducts = products.filter(
                                                (product) =>
                                                    product.supplier_id === supplier.id
                                            );

                                            const performance =
                                                supplierPerformance.find(
                                                    (item) => item.id === supplier.id
                                                );

                                            return (
                                                <tr
                                                    key={supplier.id}
                                                    className="border-t"
                                                    style={{ borderColor: "var(--border)" }}
                                                >
                                                    <td className="px-5 py-4">
                                                        <p
                                                            className="font-semibold"
                                                            style={{ color: "var(--text)" }}
                                                        >
                                                            {supplier.supplier_name}
                                                        </p>
                                                        <p className="mt-1 text-xs muted-text">
                                                            {supplier.contact_person || "No contact person"}
                                                        </p>
                                                    </td>

                                                    <td className="px-5 py-4">
                                                        <p className="flex items-center gap-2 text-xs muted-text">
                                                            <Phone size={13} />
                                                            {supplier.phone || "Not provided"}
                                                        </p>
                                                        <p className="mt-2 flex items-center gap-2 text-xs muted-text">
                                                            <Mail size={13} />
                                                            {supplier.email || "Not provided"}
                                                        </p>
                                                    </td>

                                                    <td className="px-5 py-4">
                                                        <span
                                                            className="font-semibold"
                                                            style={{ color: "var(--text)" }}
                                                        >
                                                            {supplierProducts.length}
                                                        </span>
                                                        <span className="ml-1 text-xs muted-text">
                                                            products linked
                                                        </span>
                                                    </td>

                                                    <td className="px-5 py-4 font-medium" style={{ color: "var(--text)" }}>
                                                        {money(performance?.receivedValue)}
                                                    </td>

                                                    <td className="px-5 py-4">
                                                        <StatusBadge
                                                            status={supplier.is_active ? "received" : "cancelled"}
                                                        />
                                                    </td>

                                                    <td className="px-5 py-4 text-right">
                                                        <button
                                                            onClick={() => openEditSupplier(supplier)}
                                                            className="rounded-lg border px-3 py-2 text-xs font-medium"
                                                            style={{
                                                                borderColor: "var(--border)",
                                                                color: "var(--text)",
                                                            }}
                                                        >
                                                            Edit
                                                        </button>
                                                        <button
                                                            onClick={() => setSelectedSupplier(supplier)}
                                                            className="ml-2 rounded-lg p-2 text-blue-500 hover:bg-blue-500/10"
                                                            title="View supplier"
                                                        >
                                                            <Eye size={17} />
                                                        </button>
                                                    </td>
                                                </tr>
                                            );
                                        })}
                                    </tbody>
                                </table>
                            </div>
                        )}
                    </div>
                )}

                {/* Purchase orders */}
                {activeTab === "orders" && (
                    <div className="mt-5 space-y-3">
                        <div className="flex flex-wrap items-center gap-2">
                            <span className="text-xs muted-text">Filter status:</span>
                            <select
                                value={orderFilter}
                                onChange={(event) => setOrderFilter(event.target.value)}
                                className={`${inputClass} max-w-xs`}
                            >
                                <option value="all">All orders</option>
                                <option value="pending">Pending</option>
                                <option value="ordered">Ordered</option>
                                <option value="partially_received">Partially received</option>
                                <option value="delayed">Delayed</option>
                                <option value="received">Received</option>
                                <option value="cancelled">Cancelled</option>
                            </select>
                        </div>

                        {filteredOrders.length === 0 ? (
                            <div
                                className="rounded-2xl border"
                                style={{
                                    background: "var(--surface)",
                                    borderColor: "var(--border)",
                                }}
                            >
                                <EmptyState
                                    icon={ShoppingCart}
                                    title="No purchase orders found"
                                    description="Create a purchase order to track an incoming supplier delivery."
                                />
                            </div>
                        ) : (
                            filteredOrders.map((order) => {
                                const supplier = supplierMap.get(order.supplier_id);
                                const items = itemsByOrder.get(order.id) || [];
                                const totals = getOrderTotals(order);
                                const status = getStatus(order);

                                return (
                                    <div
                                        key={order.id}
                                        className="rounded-2xl border p-5"
                                        style={{
                                            background: "var(--surface)",
                                            borderColor: "var(--border)",
                                        }}
                                    >
                                        <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-start">
                                            <div className="min-w-0 flex-1">
                                                <div className="flex flex-wrap items-center gap-2">
                                                    <h3
                                                        className="font-bold"
                                                        style={{ color: "var(--text)" }}
                                                    >
                                                        {order.order_number}
                                                    </h3>
                                                    <StatusBadge status={status} />
                                                </div>

                                                <p className="mt-2 flex items-center gap-2 text-sm muted-text">
                                                    <Building2 size={15} />
                                                    {supplier?.supplier_name || "Unknown supplier"}
                                                </p>

                                                <div className="mt-3 space-y-2">
                                                    {items.map((item) => {
                                                        const product = productMap.get(item.product_id);

                                                        return (
                                                            <div
                                                                key={item.id}
                                                                className="flex flex-wrap items-center justify-between gap-2 rounded-xl p-3"
                                                                style={{
                                                                    background: "var(--surface-secondary)",
                                                                }}
                                                            >
                                                                <div>
                                                                    <p
                                                                        className="text-sm font-medium"
                                                                        style={{ color: "var(--text)" }}
                                                                    >
                                                                        {product?.product_name || "Product unavailable"}
                                                                    </p>
                                                                    <p className="text-xs muted-text">
                                                                        SKU: {product?.sku || "N/A"}
                                                                    </p>
                                                                </div>

                                                                <p className="text-xs muted-text">
                                                                    {number(item.received_quantity)} / {number(item.quantity)} received
                                                                </p>
                                                            </div>
                                                        );
                                                    })}
                                                </div>
                                            </div>

                                            <div className="min-w-[190px] space-y-3">
                                                <div>
                                                    <p className="text-xs muted-text">Order date</p>
                                                    <p className="mt-1 text-sm font-medium" style={{ color: "var(--text)" }}>
                                                        {order.order_date || "Not set"}
                                                    </p>
                                                </div>

                                                <div>
                                                    <p className="text-xs muted-text">Expected delivery</p>
                                                    <p className={`mt-1 text-sm font-semibold ${
                                                        status === "delayed" ? "text-red-500" : ""
                                                    }`} style={status !== "delayed" ? { color: "var(--text)" } : {}}>
                                                        {order.expected_delivery_date || "Not scheduled"}
                                                    </p>
                                                </div>

                                                <div>
                                                    <p className="text-xs muted-text">Order value</p>
                                                    <p className="mt-1 text-base font-bold" style={{ color: "var(--text)" }}>
                                                        {money(totals.value)}
                                                    </p>
                                                </div>

                                                <div className="flex flex-wrap gap-2">
                                                    <button
                                                        onClick={() => openOrderDetails(order)}
                                                        className="rounded-lg border px-3 py-2 text-xs font-medium"
                                                        style={{
                                                            borderColor: "var(--border)",
                                                            color: "var(--text)",
                                                        }}
                                                    >
                                                        Details
                                                    </button>

                                                    {!["received", "cancelled"].includes(status) && (
                                                        <button
                                                            onClick={() => {
                                                                const pendingItem = items.find(
                                                                    (item) =>
                                                                        Number(item.received_quantity) <
                                                                        Number(item.quantity)
                                                                );

                                                                if (pendingItem) {
                                                                    setReceivingItem(pendingItem);
                                                                    setReceiveQuantity(
                                                                        String(
                                                                            Number(pendingItem.quantity) -
                                                                            Number(pendingItem.received_quantity)
                                                                        )
                                                                    );
                                                                }
                                                            }}
                                                            disabled={!items.some(
                                                                (item) =>
                                                                    Number(item.received_quantity) <
                                                                    Number(item.quantity)
                                                            )}
                                                            className="rounded-lg bg-emerald-600 px-3 py-2 text-xs font-medium text-white disabled:opacity-50"
                                                        >
                                                            Receive stock
                                                        </button>
                                                    )}
                                                </div>
                                            </div>
                                        </div>
                                    </div>
                                );
                            })
                        )}
                    </div>
                )}

                {/* Supplier performance */}
                {activeTab === "performance" && (
                    <div
                        className="mt-5 overflow-hidden rounded-2xl border"
                        style={{
                            background: "var(--surface)",
                            borderColor: "var(--border)",
                        }}
                    >
                        {supplierPerformance.length === 0 ? (
                            <EmptyState
                                icon={Building2}
                                title="No supplier performance yet"
                                description="Add suppliers and record received purchase orders to calculate performance."
                            />
                        ) : (
                            <div className="overflow-x-auto">
                                <table className="w-full min-w-[700px] text-left text-sm">
                                    <thead style={{ background: "var(--surface-secondary)" }}>
                                        <tr className="text-xs muted-text">
                                            <th className="px-5 py-4">Rank</th>
                                            <th className="px-5 py-4">Supplier</th>
                                            <th className="px-5 py-4">Received Units</th>
                                            <th className="px-5 py-4">Received Value</th>
                                            <th className="px-5 py-4">Orders</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {supplierPerformance.map((supplier, index) => (
                                            <tr
                                                key={supplier.id}
                                                className="border-t"
                                                style={{ borderColor: "var(--border)" }}
                                            >
                                                <td className="px-5 py-4 font-semibold" style={{ color: "var(--text)" }}>
                                                    #{index + 1}
                                                </td>
                                                <td className="px-5 py-4 font-medium" style={{ color: "var(--text)" }}>
                                                    {supplier.supplier_name}
                                                </td>
                                                <td className="px-5 py-4">
                                                    {number(supplier.receivedUnits)}
                                                </td>
                                                <td className="px-5 py-4 font-semibold" style={{ color: "var(--text)" }}>
                                                    {money(supplier.receivedValue)}
                                                </td>
                                                <td className="px-5 py-4">
                                                    {number(supplier.orderCount)}
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        )}
                    </div>
                )}
            </section>

            {/* Supplier modal */}
            {showSupplierModal && (
                <Modal
                    title={selectedSupplier ? "Edit Supplier" : "Add New Supplier"}
                    subtitle="Enter the supplier's business and contact information."
                    onClose={() => setShowSupplierModal(false)}
                >
                    <form onSubmit={saveSupplier} className="space-y-4">
                        <Field label="Supplier Name" required>
                            <input
                                required
                                value={supplierForm.supplier_name}
                                onChange={(event) =>
                                    setSupplierForm({
                                        ...supplierForm,
                                        supplier_name: event.target.value,
                                    })
                                }
                                className={inputClass}
                                placeholder="Enter supplier name"
                            />
                        </Field>

                        <Field label="Contact Person">
                            <input
                                value={supplierForm.contact_person}
                                onChange={(event) =>
                                    setSupplierForm({
                                        ...supplierForm,
                                        contact_person: event.target.value,
                                    })
                                }
                                className={inputClass}
                                placeholder="Contact person's name"
                            />
                        </Field>

                        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                            <Field label="Email">
                                <input
                                    type="email"
                                    value={supplierForm.email}
                                    onChange={(event) =>
                                        setSupplierForm({
                                            ...supplierForm,
                                            email: event.target.value,
                                        })
                                    }
                                    className={inputClass}
                                    placeholder="supplier@example.com"
                                />
                            </Field>

                            <Field label="Phone">
                                <input
                                    value={supplierForm.phone}
                                    onChange={(event) =>
                                        setSupplierForm({
                                            ...supplierForm,
                                            phone: event.target.value,
                                        })
                                    }
                                    className={inputClass}
                                    placeholder="+94..."
                                />
                            </Field>
                        </div>

                        <Field label="Address">
                            <textarea
                                rows={2}
                                value={supplierForm.address}
                                onChange={(event) =>
                                    setSupplierForm({
                                        ...supplierForm,
                                        address: event.target.value,
                                    })
                                }
                                className={inputClass}
                                placeholder="Supplier address"
                            />
                        </Field>

                        <Field label="Notes">
                            <textarea
                                rows={2}
                                value={supplierForm.notes}
                                onChange={(event) =>
                                    setSupplierForm({
                                        ...supplierForm,
                                        notes: event.target.value,
                                    })
                                }
                                className={inputClass}
                                placeholder="Additional information"
                            />
                        </Field>

                        <div className="flex justify-end gap-2 pt-2">
                            <button
                                type="button"
                                onClick={() => setShowSupplierModal(false)}
                                className="secondary-button rounded-xl border px-4 py-2.5 text-sm"
                            >
                                Cancel
                            </button>
                            <button
                                type="submit"
                                className="rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-medium text-white"
                            >
                                {selectedSupplier ? "Save Changes" : "Add Supplier"}
                            </button>
                        </div>
                    </form>
                </Modal>
            )}

            {/* Purchase order modal */}
            {showOrderModal && (
                <Modal
                    title="Create Purchase Order"
                    subtitle="Create an order for products supplied by a registered supplier."
                    onClose={() => setShowOrderModal(false)}
                    wide
                >
                    <form onSubmit={createPurchaseOrder} className="space-y-4">
                        <Field label="Supplier" required>
                            <select
                                required
                                value={orderForm.supplier_id}
                                onChange={(event) =>
                                    setOrderForm({
                                        ...orderForm,
                                        supplier_id: event.target.value,
                                    })
                                }
                                className={inputClass}
                            >
                                <option value="">Select supplier</option>
                                {suppliers
                                    .filter((supplier) => supplier.is_active)
                                    .map((supplier) => (
                                        <option key={supplier.id} value={supplier.id}>
                                            {supplier.supplier_name}
                                        </option>
                                    ))}
                            </select>
                        </Field>

                        <Field label="Product" required>
                            <select
                                required
                                value={orderForm.product_id}
                                onChange={(event) => {
                                    const product = productMap.get(event.target.value);

                                    setOrderForm({
                                        ...orderForm,
                                        product_id: event.target.value,
                                        unit_cost: product
                                            ? String(product.purchase_price)
                                            : orderForm.unit_cost,
                                    });
                                }}
                                className={inputClass}
                            >
                                <option value="">Select product</option>
                                {products.map((product) => (
                                    <option key={product.id} value={product.id}>
                                        {product.product_name} ({product.sku})
                                    </option>
                                ))}
                            </select>
                        </Field>

                        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                            <Field label="Order Quantity" required>
                                <input
                                    type="number"
                                    min="1"
                                    step="1"
                                    required
                                    value={orderForm.quantity}
                                    onChange={(event) =>
                                        setOrderForm({
                                            ...orderForm,
                                            quantity: event.target.value,
                                        })
                                    }
                                    className={inputClass}
                                />
                            </Field>

                            <Field label="Unit Purchase Cost (LKR)" required>
                                <input
                                    type="number"
                                    min="0"
                                    step="0.01"
                                    required
                                    value={orderForm.unit_cost}
                                    onChange={(event) =>
                                        setOrderForm({
                                            ...orderForm,
                                            unit_cost: event.target.value,
                                        })
                                    }
                                    className={inputClass}
                                />
                            </Field>
                        </div>

                        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                            <Field label="Order Date" required>
                                <input
                                    type="date"
                                    required
                                    value={orderForm.order_date}
                                    onChange={(event) =>
                                        setOrderForm({
                                            ...orderForm,
                                            order_date: event.target.value,
                                        })
                                    }
                                    className={inputClass}
                                />
                            </Field>

                            <Field label="Expected Delivery Date">
                                <input
                                    type="date"
                                    min={orderForm.order_date}
                                    value={orderForm.expected_delivery_date}
                                    onChange={(event) =>
                                        setOrderForm({
                                            ...orderForm,
                                            expected_delivery_date: event.target.value,
                                        })
                                    }
                                    className={inputClass}
                                />
                            </Field>
                        </div>

                        <Field label="Order Notes">
                            <textarea
                                rows={3}
                                value={orderForm.notes}
                                onChange={(event) =>
                                    setOrderForm({
                                        ...orderForm,
                                        notes: event.target.value,
                                    })
                                }
                                className={inputClass}
                                placeholder="Delivery instructions or additional notes..."
                            />
                        </Field>

                        <div
                            className="rounded-xl p-4"
                            style={{ background: "var(--surface-secondary)" }}
                        >
                            <p className="text-xs muted-text">Estimated order value</p>
                            <p
                                className="mt-1 text-xl font-bold"
                                style={{ color: "var(--text)" }}
                            >
                                {money(
                                    Number(orderForm.quantity || 0) *
                                    Number(orderForm.unit_cost || 0)
                                )}
                            </p>
                        </div>

                        <div className="flex justify-end gap-2 pt-2">
                            <button
                                type="button"
                                onClick={() => setShowOrderModal(false)}
                                className="secondary-button rounded-xl border px-4 py-2.5 text-sm"
                            >
                                Cancel
                            </button>
                            <button
                                type="submit"
                                className="rounded-xl bg-emerald-600 px-5 py-2.5 text-sm font-medium text-white"
                            >
                                Create Order
                            </button>
                        </div>
                    </form>
                </Modal>
            )}

            {/* Supplier details */}
            {selectedSupplier && !showSupplierModal && (
                <Modal
                    title={selectedSupplier.supplier_name}
                    subtitle="Supplier information and supplied products"
                    onClose={() => setSelectedSupplier(null)}
                >
                    <div className="space-y-4">
                        <div className="space-y-3 text-sm">
                            <p className="flex items-center gap-2 muted-text">
                                <User size={16} />
                                {selectedSupplier.contact_person || "No contact person"}
                            </p>
                            <p className="flex items-center gap-2 muted-text">
                                <Phone size={16} />
                                {selectedSupplier.phone || "No phone number"}
                            </p>
                            <p className="flex items-center gap-2 muted-text">
                                <Mail size={16} />
                                {selectedSupplier.email || "No email"}
                            </p>
                            <p className="flex items-center gap-2 muted-text">
                                <MapPin size={16} />
                                {selectedSupplier.address || "No address"}
                            </p>
                        </div>

                        <div className="border-t pt-4" style={{ borderColor: "var(--border)" }}>
                            <h3 className="mb-3 font-semibold" style={{ color: "var(--text)" }}>
                                Supplied Products
                            </h3>

                            {products.filter(
                                (product) => product.supplier_id === selectedSupplier.id
                            ).length === 0 ? (
                                <p className="text-sm muted-text">
                                    No products are linked to this supplier yet.
                                </p>
                            ) : (
                                products
                                    .filter(
                                        (product) =>
                                            product.supplier_id === selectedSupplier.id
                                    )
                                    .map((product) => (
                                        <div
                                            key={product.id}
                                            className="mb-2 flex justify-between gap-3 rounded-xl p-3"
                                            style={{ background: "var(--surface-secondary)" }}
                                        >
                                            <div>
                                                <p className="text-sm font-medium" style={{ color: "var(--text)" }}>
                                                    {product.product_name}
                                                </p>
                                                <p className="text-xs muted-text">{product.sku}</p>
                                            </div>
                                            <p className="text-sm font-semibold" style={{ color: "var(--text)" }}>
                                                {number(product.quantity)} units
                                            </p>
                                        </div>
                                    ))
                            )}
                        </div>

                        <button
                            onClick={() => {
                                setSelectedSupplier(null);
                                openEditSupplier(selectedSupplier);
                            }}
                            className="w-full rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-medium text-white"
                        >
                            Edit Supplier
                        </button>
                    </div>
                </Modal>
            )}

            {/* Purchase order details */}
            {selectedOrder && (
                <Modal
                    title={`Purchase Order ${selectedOrder.order_number}`}
                    subtitle="Order and delivery information"
                    onClose={() => setSelectedOrder(null)}
                >
                    <div className="space-y-4">
                        <div className="flex items-center justify-between">
                            <span className="text-sm muted-text">Status</span>
                            <StatusBadge status={getStatus(selectedOrder)} />
                        </div>

                        <div className="grid grid-cols-2 gap-3">
                            <div className="rounded-xl p-3" style={{ background: "var(--surface-secondary)" }}>
                                <p className="text-xs muted-text">Order Date</p>
                                <p className="mt-1 text-sm font-semibold" style={{ color: "var(--text)" }}>
                                    {selectedOrder.order_date}
                                </p>
                            </div>
                            <div className="rounded-xl p-3" style={{ background: "var(--surface-secondary)" }}>
                                <p className="text-xs muted-text">Expected Delivery</p>
                                <p className="mt-1 text-sm font-semibold" style={{ color: "var(--text)" }}>
                                    {selectedOrder.expected_delivery_date || "Not scheduled"}
                                </p>
                            </div>
                        </div>

                        <div>
                            <p className="mb-2 text-sm font-semibold" style={{ color: "var(--text)" }}>
                                Order Items
                            </p>

                            {(itemsByOrder.get(selectedOrder.id) || []).map((item) => {
                                const product = productMap.get(item.product_id);

                                return (
                                    <div
                                        key={item.id}
                                        className="mb-2 rounded-xl border p-3"
                                        style={{ borderColor: "var(--border)" }}
                                    >
                                        <p className="text-sm font-medium" style={{ color: "var(--text)" }}>
                                            {product?.product_name || "Product unavailable"}
                                        </p>
                                        <div className="mt-2 flex justify-between text-xs muted-text">
                                            <span>Ordered: {number(item.quantity)}</span>
                                            <span>Received: {number(item.received_quantity)}</span>
                                        </div>
                                        <div className="mt-2 h-2 overflow-hidden rounded-full bg-black/10">
                                            <div
                                                className="h-full rounded-full bg-emerald-500"
                                                style={{
                                                    width: `${
                                                        item.quantity
                                                            ? Math.min(
                                                                  100,
                                                                  (item.received_quantity / item.quantity) * 100
                                                              )
                                                            : 0
                                                    }%`,
                                                }}
                                            />
                                        </div>
                                    </div>
                                );
                            })}
                        </div>

                        {selectedOrder.status !== "received" &&
                            selectedOrder.status !== "cancelled" && (
                                <div className="flex flex-wrap gap-2">
                                    {selectedOrder.status === "pending" && (
                                        <button
                                            onClick={() => updateOrderStatus(selectedOrder, "ordered")}
                                            className="rounded-xl bg-blue-600 px-4 py-2.5 text-sm text-white"
                                        >
                                            Mark as Ordered
                                        </button>
                                    )}

                                    <button
                                        onClick={() => {
                                            setSelectedOrder(null);
                                            updateOrderStatus(selectedOrder, "cancelled");
                                        }}
                                        className="rounded-xl border border-red-500/30 px-4 py-2.5 text-sm text-red-500"
                                    >
                                        Cancel Order
                                    </button>
                                </div>
                            )}
                    </div>
                </Modal>
            )}

            {/* Receive stock */}
            {receivingItem && (
                <Modal
                    title="Receive Stock"
                    subtitle="Record the quantity delivered by the supplier."
                    onClose={() => {
                        setReceivingItem(null);
                        setReceiveQuantity("");
                    }}
                >
                    <form onSubmit={receiveStock} className="space-y-4">
                        <div className="rounded-xl p-4" style={{ background: "var(--surface-secondary)" }}>
                            <p className="text-xs muted-text">Product</p>
                            <p className="mt-1 font-semibold" style={{ color: "var(--text)" }}>
                                {productMap.get(receivingItem.product_id)?.product_name || "Product"}
                            </p>
                            <p className="mt-2 text-xs muted-text">
                                Remaining quantity:
                                {" "}
                                {number(
                                    Number(receivingItem.quantity) -
                                    Number(receivingItem.received_quantity)
                                )}
                                {" "}units
                            </p>
                        </div>

                        <Field label="Quantity Received" required>
                            <input
                                type="number"
                                min="1"
                                max={
                                    Number(receivingItem.quantity) -
                                    Number(receivingItem.received_quantity)
                                }
                                step="1"
                                required
                                value={receiveQuantity}
                                onChange={(event) => setReceiveQuantity(event.target.value)}
                                className={inputClass}
                            />
                        </Field>

                        <p className="text-xs muted-text">
                            Receiving stock updates the product quantity and inventory transaction history together.
                        </p>

                        <div className="flex justify-end gap-2">
                            <button
                                type="button"
                                onClick={() => {
                                    setReceivingItem(null);
                                    setReceiveQuantity("");
                                }}
                                className="secondary-button rounded-xl border px-4 py-2.5 text-sm"
                            >
                                Cancel
                            </button>
                            <button
                                type="submit"
                                className="rounded-xl bg-emerald-600 px-5 py-2.5 text-sm font-medium text-white"
                            >
                                Confirm Received Stock
                            </button>
                        </div>
                    </form>
                </Modal>
            )}
        </div>
    );
}
