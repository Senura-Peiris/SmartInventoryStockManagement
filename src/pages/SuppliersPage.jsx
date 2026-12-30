import React, {
    useCallback,
    useEffect,
    useMemo,
    useState,
} from "react";
import { useOutletContext } from "react-router-dom";
import {
    AlertCircle,
    ArrowUpRight,
    Building2,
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
    Edit,
    Power,
    ClipboardList,
} from "lucide-react";
import { supabase } from "../lib/supabase";

/* -------------------------------------------------------
   Formatting helpers
------------------------------------------------------- */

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
    const localDate = new Date(
        date.getTime() - date.getTimezoneOffset() * 60000
    );
    return localDate.toISOString().slice(0, 10);
};

const emptySupplierForm = {
    supplier_name: "",
    contact_person: "",
    email: "",
    phone: "",
    address: "",
    notes: "",
};

const emptyOrderForm = {
    supplier_id: "",
    order_date: todayString(),
    expected_delivery_date: "",
    notes: "",
    items: [
        {
            product_id: "",
            quantity: "1",
            unit_cost: "",
        },
    ],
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

    return order.status || "pending";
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
    partially_received: "Partially received",
    received: "Received",
    delayed: "Overdue",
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

function SupplierStatus({ active }) {
    return (
        <span
            className={`inline-flex rounded-full px-2.5 py-1 text-xs font-medium ${
                active
                    ? "bg-emerald-500/10 text-emerald-600"
                    : "bg-slate-500/10 text-slate-500"
            }`}
        >
            {active ? "Active" : "Inactive"}
        </span>
    );
}

/* -------------------------------------------------------
   Reusable UI components
------------------------------------------------------- */

function Modal({
    title,
    subtitle,
    onClose,
    children,
    wide = false,
}) {
    return (
        <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-3 backdrop-blur-sm"
            onMouseDown={(event) => {
                if (event.target === event.currentTarget) onClose();
            }}
        >
            <div
                className={`max-h-[92vh] w-full ${
                    wide ? "max-w-4xl" : "max-w-xl"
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
                            <p className="mt-1 text-sm muted-text">
                                {subtitle}
                            </p>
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
            <span
                className="text-sm font-medium"
                style={{ color: "var(--text)" }}
            >
                {label}{" "}
                {required && <span className="text-red-500">*</span>}
            </span>
            {children}
        </label>
    );
}

const inputClass =
    "form-input w-full rounded-xl border px-3 py-2.5 text-sm outline-none";

function StatCard({
    title,
    value,
    subtitle,
    icon: Icon,
    color = "blue",
}) {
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

                    <p className="mt-2 text-xs muted-text">
                        {subtitle}
                    </p>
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

            <p className="mt-1 max-w-sm text-sm muted-text">
                {description}
            </p>
        </div>
    );
}

/* -------------------------------------------------------
   Main page
------------------------------------------------------- */

export default function SuppliersPage() {
    const { businessId, user } = useOutletContext() || {};

    const [suppliers, setSuppliers] = useState([]);
    const [products, setProducts] = useState([]);
    const [orders, setOrders] = useState([]);
    const [orderItems, setOrderItems] = useState([]);

    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const [saving, setSaving] = useState(false);

    const [error, setError] = useState("");
    const [success, setSuccess] = useState("");

    const [activeTab, setActiveTab] = useState("suppliers");
    const [search, setSearch] = useState("");
    const [orderFilter, setOrderFilter] = useState("all");
    const [supplierFilter, setSupplierFilter] = useState("all");
    const [supplierStatusFilter, setSupplierStatusFilter] =
        useState("active");

    const [showSupplierModal, setShowSupplierModal] = useState(false);
    const [showOrderModal, setShowOrderModal] = useState(false);

    const [selectedSupplier, setSelectedSupplier] = useState(null);
    const [selectedOrder, setSelectedOrder] = useState(null);
    const [receivingItem, setReceivingItem] = useState(null);

    const [supplierForm, setSupplierForm] = useState(emptySupplierForm);
    const [orderForm, setOrderForm] = useState(emptyOrderForm);
    const [receiveQuantity, setReceiveQuantity] = useState("");

    /* ---------------------------------------------------
       Load business data

       Purchase order items are loaded only for this
       business's purchase orders. RLS must also enforce
       business-level access in Supabase.
    --------------------------------------------------- */

    const loadData = useCallback(
        async (showRefresh = false) => {
            if (!businessId) {
                setLoading(false);
                setError(
                    "Business information is unavailable. Please log in again."
                );
                return;
            }

            if (showRefresh) {
                setRefreshing(true);
            } else {
                setLoading(true);
            }

            setError("");

            try {
                const [
                    supplierResult,
                    productResult,
                    orderResult,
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
                        .order("created_at", {
                            ascending: false,
                        }),
                ]);

                if (supplierResult.error) throw supplierResult.error;
                if (productResult.error) throw productResult.error;
                if (orderResult.error) throw orderResult.error;

                const businessOrders = orderResult.data || [];
                const orderIds = businessOrders.map(
                    (order) => order.id
                );

                let businessOrderItems = [];

                if (orderIds.length > 0) {
                    const { data, error: itemError } = await supabase
                        .from("purchase_order_items")
                        .select("*")
                        .in("purchase_order_id", orderIds)
                        .order("created_at", {
                            ascending: false,
                        });

                    if (itemError) throw itemError;

                    businessOrderItems = data || [];
                }

                setSuppliers(supplierResult.data || []);
                setProducts(productResult.data || []);
                setOrders(businessOrders);
                setOrderItems(businessOrderItems);
            } catch (err) {
                console.error("Supplier page error:", err);
                setError(
                    err.message ||
                        "Unable to load supplier information."
                );
            } finally {
                setLoading(false);
                setRefreshing(false);
            }
        },
        [businessId]
    );

    useEffect(() => {
        loadData();

        if (!businessId) return undefined;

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

    /* ---------------------------------------------------
       Lookup maps and derived data
    --------------------------------------------------- */

    const supplierMap = useMemo(
        () =>
            new Map(
                suppliers.map((supplier) => [
                    supplier.id,
                    supplier,
                ])
            ),
        [suppliers]
    );

    const productMap = useMemo(
        () =>
            new Map(
                products.map((product) => [
                    product.id,
                    product,
                ])
            ),
        [products]
    );

    const itemsByOrder = useMemo(() => {
        const result = new Map();

        orderItems.forEach((item) => {
            const existing =
                result.get(item.purchase_order_id) || [];

            existing.push(item);
            result.set(item.purchase_order_id, existing);
        });

        return result;
    }, [orderItems]);

    const getOrderTotals = useCallback(
        (order) => {
            const items =
                itemsByOrder.get(order.id) || [];

            return items.reduce(
                (result, item) => ({
                    ordered:
                        result.ordered +
                        Number(item.quantity || 0),

                    received:
                        result.received +
                        Number(item.received_quantity || 0),

                    value:
                        result.value +
                        Number(item.quantity || 0) *
                            Number(item.unit_cost || 0),

                    receivedValue:
                        result.receivedValue +
                        Number(item.received_quantity || 0) *
                            Number(item.unit_cost || 0),
                }),
                {
                    ordered: 0,
                    received: 0,
                    value: 0,
                    receivedValue: 0,
                }
            );
        },
        [itemsByOrder]
    );

    /*
     * Lifetime supplier performance.
     *
     * The current schema has received_quantity but does
     * not have a reliable received_at field. Therefore
     * these are lifetime totals, not calendar-year totals.
     */

    const supplierPerformance = useMemo(() => {
        return suppliers
            .map((supplier) => {
                const supplierOrders = orders.filter(
                    (order) =>
                        order.supplier_id === supplier.id &&
                        order.status !== "cancelled"
                );

                let receivedUnits = 0;
                let receivedValue = 0;
                let orderedValue = 0;
                let orderCount = 0;
                let completedOrders = 0;

                supplierOrders.forEach((order) => {
                    const items =
                        itemsByOrder.get(order.id) || [];

                    let hasReceivedItems = false;

                    items.forEach((item) => {
                        const received = Number(
                            item.received_quantity || 0
                        );

                        const quantity = Number(
                            item.quantity || 0
                        );

                        const unitCost = Number(
                            item.unit_cost || 0
                        );

                        receivedUnits += received;
                        receivedValue += received * unitCost;
                        orderedValue += quantity * unitCost;

                        if (received > 0) {
                            hasReceivedItems = true;
                        }
                    });

                    if (hasReceivedItems) {
                        orderCount += 1;
                    }

                    if (order.status === "received") {
                        completedOrders += 1;
                    }
                });

                return {
                    ...supplier,
                    receivedUnits,
                    receivedValue,
                    orderedValue,
                    orderCount,
                    completedOrders,
                    totalOrders: supplierOrders.length,
                };
            })
            .sort(
                (a, b) =>
                    b.receivedValue - a.receivedValue
            );
    }, [suppliers, orders, itemsByOrder]);

    const bestSupplier = supplierPerformance.find(
        (supplier) => supplier.receivedValue > 0
    );

    const supplierStats = useMemo(() => {
        const activeOrders = orders.filter((order) =>
            ["pending", "ordered", "partially_received"].includes(
                getStatus(order)
            )
        );

        const delayedOrders = orders.filter(
            (order) => getStatus(order) === "delayed"
        );

        const awaitingDelivery = orders.filter((order) => {
            const status = getStatus(order);

            return [
                "pending",
                "ordered",
                "partially_received",
                "delayed",
            ].includes(status);
        });

        const totalReceivedValue = orderItems.reduce(
            (total, item) =>
                total +
                Number(item.received_quantity || 0) *
                    Number(item.unit_cost || 0),
            0
        );

        return {
            totalSuppliers: suppliers.length,
            activeSuppliers: suppliers.filter(
                (supplier) => supplier.is_active
            ).length,
            inactiveSuppliers: suppliers.filter(
                (supplier) => !supplier.is_active
            ).length,
            activeOrders: activeOrders.length,
            awaitingDelivery: awaitingDelivery.length,
            delayedOrders: delayedOrders.length,
            totalReceivedValue,
        };
    }, [suppliers, orders, orderItems]);

    const filteredSuppliers = useMemo(() => {
        const searchText = search.trim().toLowerCase();

        return suppliers.filter((supplier) => {
            const matchesSearch =
                !searchText ||
                supplier.supplier_name
                    ?.toLowerCase()
                    .includes(searchText) ||
                supplier.contact_person
                    ?.toLowerCase()
                    .includes(searchText) ||
                supplier.email
                    ?.toLowerCase()
                    .includes(searchText) ||
                supplier.phone
                    ?.toLowerCase()
                    .includes(searchText);

            const matchesStatus =
                supplierStatusFilter === "all" ||
                (supplierStatusFilter === "active" &&
                    supplier.is_active) ||
                (supplierStatusFilter === "inactive" &&
                    !supplier.is_active);

            return matchesSearch && matchesStatus;
        });
    }, [suppliers, search, supplierStatusFilter]);

    const filteredOrders = useMemo(() => {
        const searchText = search.trim().toLowerCase();

        return orders.filter((order) => {
            const supplier = supplierMap.get(order.supplier_id);
            const items = itemsByOrder.get(order.id) || [];

            const matchesSearch =
                !searchText ||
                order.order_number
                    ?.toLowerCase()
                    .includes(searchText) ||
                supplier?.supplier_name
                    ?.toLowerCase()
                    .includes(searchText) ||
                items.some((item) =>
                    productMap
                        .get(item.product_id)
                        ?.product_name?.toLowerCase()
                        .includes(searchText)
                );

            const status = getStatus(order);

            const matchesStatus =
                orderFilter === "all" ||
                status === orderFilter;

            const matchesSupplier =
                supplierFilter === "all" ||
                order.supplier_id === supplierFilter;

            return (
                matchesSearch &&
                matchesStatus &&
                matchesSupplier
            );
        });
    }, [
        orders,
        supplierMap,
        itemsByOrder,
        productMap,
        search,
        orderFilter,
        supplierFilter,
    ]);

    /* ---------------------------------------------------
       Messages
    --------------------------------------------------- */

    const showMessage = (message) => {
        setSuccess(message);

        window.setTimeout(() => {
            setSuccess("");
        }, 3500);
    };

    /* ---------------------------------------------------
       Supplier actions
    --------------------------------------------------- */

    const openNewSupplier = () => {
        setSelectedSupplier(null);
        setSupplierForm({ ...emptySupplierForm });
        setShowSupplierModal(true);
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

    const saveSupplier = async (event) => {
        event.preventDefault();

        if (!businessId) return;

        const supplierName =
            supplierForm.supplier_name.trim();

        if (!supplierName) {
            setError("Supplier name is required.");
            return;
        }

        setSaving(true);
        setError("");

        try {
            const payload = {
                supplier_name: supplierName,
                contact_person:
                    supplierForm.contact_person.trim() || null,
                email: supplierForm.email.trim() || null,
                phone: supplierForm.phone.trim() || null,
                address: supplierForm.address.trim() || null,
                notes: supplierForm.notes.trim() || null,
                business_id: businessId,
            };

            if (selectedSupplier) {
                const { error: updateError } = await supabase
                    .from("suppliers")
                    .update(payload)
                    .eq("id", selectedSupplier.id)
                    .eq("business_id", businessId);

                if (updateError) throw updateError;

                showMessage("Supplier updated successfully.");
            } else {
                const { error: insertError } = await supabase
                    .from("suppliers")
                    .insert(payload);

                if (insertError) throw insertError;

                showMessage("Supplier added successfully.");
            }

            setShowSupplierModal(false);
            setSelectedSupplier(null);
            setSupplierForm({ ...emptySupplierForm });

            await loadData(true);
        } catch (err) {
            setError(
                err.message || "Unable to save supplier."
            );
        } finally {
            setSaving(false);
        }
    };

    const toggleSupplierStatus = async (supplier) => {
        const nextStatus = !supplier.is_active;

        const confirmed = window.confirm(
            nextStatus
                ? `Activate ${supplier.supplier_name}?`
                : `Deactivate ${supplier.supplier_name}? Existing purchase orders will be preserved.`
        );

        if (!confirmed) return;

        setError("");

        try {
            const { error: updateError } = await supabase
                .from("suppliers")
                .update({ is_active: nextStatus })
                .eq("id", supplier.id)
                .eq("business_id", businessId);

            if (updateError) throw updateError;

            if (
                selectedSupplier &&
                selectedSupplier.id === supplier.id
            ) {
                setSelectedSupplier({
                    ...selectedSupplier,
                    is_active: nextStatus,
                });
            }

            showMessage(
                nextStatus
                    ? "Supplier activated successfully."
                    : "Supplier deactivated successfully."
            );

            await loadData(true);
        } catch (err) {
            setError(
                err.message ||
                    "Unable to update supplier status."
            );
        }
    };

    /* ---------------------------------------------------
       Purchase order form
    --------------------------------------------------- */

    const openNewOrder = () => {
        setOrderForm({
            ...emptyOrderForm,
            items: [
                {
                    product_id: "",
                    quantity: "1",
                    unit_cost: "",
                },
            ],
        });

        setShowOrderModal(true);
    };

    const updateOrderItem = (index, field, value) => {
        setOrderForm((previous) => ({
            ...previous,
            items: previous.items.map((item, itemIndex) =>
                itemIndex === index
                    ? { ...item, [field]: value }
                    : item
            ),
        }));
    };

    const addOrderItem = () => {
        setOrderForm((previous) => ({
            ...previous,
            items: [
                ...previous.items,
                {
                    product_id: "",
                    quantity: "1",
                    unit_cost: "",
                },
            ],
        }));
    };

    const removeOrderItem = (index) => {
        setOrderForm((previous) => ({
            ...previous,
            items: previous.items.filter(
                (_, itemIndex) => itemIndex !== index
            ),
        }));
    };

    const availableProducts = useMemo(() => {
        if (!orderForm.supplier_id) return products;

        return products.filter(
            (product) =>
                !product.supplier_id ||
                product.supplier_id === orderForm.supplier_id
        );
    }, [products, orderForm.supplier_id]);

    const estimatedOrderValue = orderForm.items.reduce(
        (total, item) =>
            total +
            Number(item.quantity || 0) *
                Number(item.unit_cost || 0),
        0
    );

    const createPurchaseOrder = async (event) => {
        event.preventDefault();

        if (!businessId || !user?.id) {
            setError(
                "Your account information is unavailable. Please log in again."
            );
            return;
        }

        const supplier = supplierMap.get(
            orderForm.supplier_id
        );

        if (!supplier || !supplier.is_active) {
            setError("Please select an active supplier.");
            return;
        }

        if (!orderForm.items.length) {
            setError("Add at least one product to the order.");
            return;
        }

        const validatedItems = [];

        for (const item of orderForm.items) {
            const product = productMap.get(item.product_id);
            const quantity = Number(item.quantity);
            const unitCost = Number(item.unit_cost);

            if (!product) {
                setError("Please select a valid product for every order line.");
                return;
            }

            if (
                product.supplier_id &&
                product.supplier_id !== orderForm.supplier_id
            ) {
                setError(
                    `${product.product_name} is linked to another supplier.`
                );
                return;
            }

            if (
                !Number.isInteger(quantity) ||
                quantity <= 0
            ) {
                setError(
                    "Every product must have a valid whole-number quantity."
                );
                return;
            }

            if (
                !Number.isFinite(unitCost) ||
                unitCost < 0
            ) {
                setError(
                    "Every product must have a valid unit purchase cost."
                );
                return;
            }

            validatedItems.push({
                product_id: product.id,
                quantity,
                received_quantity: 0,
                unit_cost: unitCost,
            });
        }

        const selectedProductIds = validatedItems.map(
            (item) => item.product_id
        );

        if (
            new Set(selectedProductIds).size !==
            selectedProductIds.length
        ) {
            setError(
                "The same product cannot appear more than once. Combine its quantity into one line."
            );
            return;
        }

        if (
            orderForm.expected_delivery_date &&
            orderForm.expected_delivery_date < orderForm.order_date
        ) {
            setError(
                "Expected delivery date cannot be earlier than the order date."
            );
            return;
        }

        setSaving(true);
        setError("");

        let createdOrderId = null;

        try {
            const { data: order, error: orderError } =
                await supabase
                    .from("purchase_orders")
                    .insert({
                        business_id: businessId,
                        supplier_id: orderForm.supplier_id,
                        status: "ordered",
                        order_date: orderForm.order_date,
                        expected_delivery_date:
                            orderForm.expected_delivery_date || null,
                        notes: orderForm.notes.trim() || null,
                        created_by: user.id,
                    })
                    .select()
                    .single();

            if (orderError) throw orderError;

            createdOrderId = order.id;

            const { error: itemError } = await supabase
                .from("purchase_order_items")
                .insert(
                    validatedItems.map((item) => ({
                        ...item,
                        purchase_order_id: order.id,
                    }))
                );

            if (itemError) {
                throw itemError;
            }

            setShowOrderModal(false);
            setOrderForm({ ...emptyOrderForm });

            showMessage(
                "Purchase order created successfully."
            );

            await loadData(true);
        } catch (err) {
            /*
             * If inserting order items fails, remove the
             * newly created empty order. This cleanup is
             * best-effort; database RLS must permit it.
             */
            if (createdOrderId) {
                const { error: cleanupError } = await supabase
                    .from("purchase_orders")
                    .delete()
                    .eq("id", createdOrderId)
                    .eq("business_id", businessId);

                if (cleanupError) {
                    console.error(
                        "Purchase order cleanup failed:",
                        cleanupError
                    );
                }
            }

            setError(
                err.message ||
                    "Unable to create purchase order."
            );
        } finally {
            setSaving(false);
        }
    };

    /* ---------------------------------------------------
       Receive stock
    --------------------------------------------------- */

    const openReceiveStock = (item) => {
        const remaining =
            Number(item.quantity || 0) -
            Number(item.received_quantity || 0);

        if (remaining <= 0) return;

        setReceivingItem(item);
        setReceiveQuantity(String(remaining));
    };

    const receiveStock = async (event) => {
        event.preventDefault();

        if (!receivingItem) return;

        const quantity = Number(receiveQuantity);

        const remaining =
            Number(receivingItem.quantity || 0) -
            Number(receivingItem.received_quantity || 0);

        if (
            !Number.isInteger(quantity) ||
            quantity <= 0 ||
            quantity > remaining
        ) {
            setError(
                `Enter a whole number between 1 and ${remaining}.`
            );
            return;
        }

        setSaving(true);
        setError("");

        try {
            const { error: rpcError } = await supabase.rpc(
                "receive_purchase_order_stock",
                {
                    p_item_id: receivingItem.id,
                    p_receive_quantity: quantity,
                }
            );

            if (rpcError) throw rpcError;

            setReceivingItem(null);
            setReceiveQuantity("");

            showMessage(
                "Stock received and inventory updated successfully."
            );

            await loadData(true);
        } catch (err) {
            setError(
                err.message ||
                    "Unable to receive stock. Please check the purchase order and try again."
            );
        } finally {
            setSaving(false);
        }
    };

    /* ---------------------------------------------------
       Purchase order status
    --------------------------------------------------- */

    const updateOrderStatus = async (order, status) => {
        if (!businessId) return;

        if (status === "cancelled") {
            const confirmed = window.confirm(
                "Are you sure you want to cancel this purchase order?"
            );

            if (!confirmed) return;
        }

        setError("");

        try {
            const { error: updateError } = await supabase
                .from("purchase_orders")
                .update({ status })
                .eq("id", order.id)
                .eq("business_id", businessId);

            if (updateError) throw updateError;

            setSelectedOrder((current) =>
                current?.id === order.id
                    ? { ...current, status }
                    : current
            );

            showMessage("Purchase order status updated.");

            await loadData(true);
        } catch (err) {
            setError(
                err.message ||
                    "Unable to update purchase order status."
            );
        }
    };

    /* ---------------------------------------------------
       Open supplier/order details
    --------------------------------------------------- */

    const openSupplierDetails = (supplier) => {
        setSelectedSupplier(supplier);
    };

    const openOrderDetails = (order) => {
        setSelectedOrder(order);
    };

    const closeSupplierModal = () => {
        setShowSupplierModal(false);
        setSelectedSupplier(null);
    };

    const closeOrderModal = () => {
        setShowOrderModal(false);
    };

    /* ---------------------------------------------------
       Loading state
    --------------------------------------------------- */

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

    /* ---------------------------------------------------
       Main page UI
    --------------------------------------------------- */

    return (
        <div className="space-y-7 pb-8">
            {/* Page heading */}
            <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
                <div>
                    <div className="flex items-center gap-2">
                        <Building2
                            size={25}
                            className="text-blue-500"
                        />

                        <h1
                            className="text-2xl font-bold"
                            style={{ color: "var(--text)" }}
                        >
                            Suppliers & Procurement
                        </h1>
                    </div>

                    <p className="mt-2 text-sm muted-text">
                        Manage supplier relationships, purchase orders,
                        incoming deliveries and supplier performance.
                    </p>
                </div>

                <div className="flex flex-wrap gap-2">
                    <button
                        type="button"
                        onClick={() => loadData(true)}
                        disabled={refreshing}
                        className="secondary-button inline-flex items-center gap-2 rounded-xl border px-4 py-2.5 text-sm"
                    >
                        <RefreshCw
                            size={16}
                            className={
                                refreshing ? "animate-spin" : ""
                            }
                        />
                        Refresh
                    </button>

                    <button
                        type="button"
                        onClick={openNewSupplier}
                        className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-medium text-white hover:bg-blue-700"
                    >
                        <Plus size={17} />
                        Add Supplier
                    </button>
                </div>
            </div>

            {/* Error message */}
            {error && (
                <div className="flex items-start gap-3 rounded-xl border border-red-500/30 bg-red-500/5 p-4">
                    <AlertCircle
                        className="mt-0.5 shrink-0 text-red-500"
                        size={19}
                    />

                    <div className="min-w-0 flex-1">
                        <p className="text-sm text-red-500">
                            {error}
                        </p>
                    </div>

                    <button
                        type="button"
                        onClick={() => setError("")}
                        className="text-red-500"
                    >
                        <X size={17} />
                    </button>
                </div>
            )}

            {/* Success message */}
            {success && (
                <div className="flex items-center gap-3 rounded-xl border border-emerald-500/30 bg-emerald-500/5 p-4 text-sm text-emerald-600">
                    <CheckCircle2 size={19} />
                    {success}
                </div>
            )}

            {/* Dashboard statistics */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
                <StatCard
                    title="Active Suppliers"
                    value={number(supplierStats.activeSuppliers)}
                    subtitle={`${number(
                        supplierStats.inactiveSuppliers
                    )} inactive suppliers`}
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
                    subtitle="Orders with outstanding quantities"
                    icon={Truck}
                    color="orange"
                />

                <StatCard
                    title="Overdue Orders"
                    value={number(supplierStats.delayedOrders)}
                    subtitle="Past expected delivery date"
                    icon={Clock}
                    color="red"
                />
            </div>

            {/* Received value summary */}
            <div
                className="rounded-2xl border p-5"
                style={{
                    background: "var(--surface)",
                    borderColor: "var(--border)",
                }}
            >
                <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
                    <div>
                        <p className="text-sm muted-text">
                            Total value of stock received
                        </p>

                        <h2
                            className="mt-2 text-2xl font-bold"
                            style={{ color: "var(--text)" }}
                        >
                            {money(supplierStats.totalReceivedValue)}
                        </h2>

                        <p className="mt-1 text-xs muted-text">
                            Calculated from received quantities multiplied
                            by purchase unit cost. Lifetime total.
                        </p>
                    </div>

                    <div className="rounded-xl bg-emerald-500/10 p-3 text-emerald-500">
                        <Package size={25} />
                    </div>
                </div>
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
                            Top Supplier
                        </h2>

                        <p className="text-xs muted-text">
                            Ranked by the total value of stock actually
                            received across recorded orders.
                        </p>
                    </div>
                </div>

                {bestSupplier ? (
                    <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
                        <div>
                            <p
                                className="text-xl font-bold"
                                style={{ color: "var(--text)" }}
                            >
                                {bestSupplier.supplier_name}
                            </p>

                            <p className="mt-1 text-sm muted-text">
                                {bestSupplier.contact_person ||
                                    "No contact person recorded"}
                            </p>

                            <span className="mt-3 inline-flex items-center rounded-full bg-amber-500/10 px-3 py-1 text-xs font-medium text-amber-600">
                                <CheckCircle2
                                    size={13}
                                    className="mr-1"
                                />
                                Highest received value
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
                                {number(bestSupplier.orderCount)} orders
                                containing received stock
                            </p>
                        </div>
                    </div>
                ) : (
                    <p className="py-4 text-sm muted-text">
                        No received stock has been recorded yet.
                        Supplier performance will appear after you
                        receive your first purchase order.
                    </p>
                )}
            </section>

            {/* Tabs */}
            <section>
                <div className="flex flex-col justify-between gap-4 md:flex-row md:items-center">
                    <div className="flex flex-wrap gap-2">
                        <button
                            type="button"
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
                            type="button"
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
                            type="button"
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
                        type="button"
                        onClick={openNewOrder}
                        disabled={
                            suppliers.filter(
                                (supplier) => supplier.is_active
                            ).length === 0 ||
                            products.length === 0
                        }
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
                            onChange={(event) =>
                                setSearch(event.target.value)
                            }
                            placeholder={
                                activeTab === "suppliers"
                                    ? "Search suppliers by name, contact, email or phone..."
                                    : "Search order number, supplier or product..."
                            }
                            className={`${inputClass} pl-10`}
                        />
                    </div>
                )}

                {/* -----------------------------------------
                    SUPPLIERS TAB
                ----------------------------------------- */}

                {activeTab === "suppliers" && (
                    <div className="mt-5 space-y-4">
                        <div className="flex flex-wrap items-center justify-between gap-3">
                            <p className="text-sm muted-text">
                                Showing {filteredSuppliers.length} of{" "}
                                {suppliers.length} suppliers
                            </p>

                            <select
                                value={supplierStatusFilter}
                                onChange={(event) =>
                                    setSupplierStatusFilter(
                                        event.target.value
                                    )
                                }
                                className={`${inputClass} max-w-xs`}
                            >
                                <option value="active">
                                    Active suppliers
                                </option>
                                <option value="inactive">
                                    Inactive suppliers
                                </option>
                                <option value="all">
                                    All suppliers
                                </option>
                            </select>
                        </div>

                        <div
                            className="overflow-hidden rounded-2xl border"
                            style={{
                                background: "var(--surface)",
                                borderColor: "var(--border)",
                            }}
                        >
                            {filteredSuppliers.length === 0 ? (
                                <EmptyState
                                    icon={Building2}
                                    title="No suppliers found"
                                    description="Add suppliers or change your search and status filters."
                                />
                            ) : (
                                <div className="overflow-x-auto">
                                    <table className="w-full min-w-[950px] text-left text-sm">
                                        <thead
                                            style={{
                                                background:
                                                    "var(--surface-secondary)",
                                            }}
                                        >
                                            <tr className="text-xs muted-text">
                                                <th className="px-5 py-4 font-medium">
                                                    Supplier
                                                </th>
                                                <th className="px-5 py-4 font-medium">
                                                    Contact details
                                                </th>
                                                <th className="px-5 py-4 font-medium">
                                                    Products
                                                </th>
                                                <th className="px-5 py-4 font-medium">
                                                    Received value
                                                </th>
                                                <th className="px-5 py-4 font-medium">
                                                    Status
                                                </th>
                                                <th className="px-5 py-4 text-right font-medium">
                                                    Actions
                                                </th>
                                            </tr>
                                        </thead>

                                        <tbody>
                                            {filteredSuppliers.map(
                                                (supplier) => {
                                                    const supplierProducts =
                                                        products.filter(
                                                            (product) =>
                                                                product.supplier_id ===
                                                                supplier.id
                                                        );

                                                    const performance =
                                                        supplierPerformance.find(
                                                            (item) =>
                                                                item.id ===
                                                                supplier.id
                                                        );

                                                    return (
                                                        <tr
                                                            key={supplier.id}
                                                            className="border-t"
                                                            style={{
                                                                borderColor:
                                                                    "var(--border)",
                                                            }}
                                                        >
                                                            <td className="px-5 py-4">
                                                                <p
                                                                    className="font-semibold"
                                                                    style={{
                                                                        color: "var(--text)",
                                                                    }}
                                                                >
                                                                    {supplier.supplier_name}
                                                                </p>

                                                                <p className="mt-1 text-xs muted-text">
                                                                    {supplier.contact_person ||
                                                                        "No contact person"}
                                                                </p>
                                                            </td>

                                                            <td className="px-5 py-4">
                                                                <p className="flex items-center gap-2 text-xs muted-text">
                                                                    <Phone
                                                                        size={
                                                                            13
                                                                        }
                                                                    />
                                                                    {supplier.phone ||
                                                                        "Not provided"}
                                                                </p>

                                                                <p className="mt-2 flex items-center gap-2 text-xs muted-text">
                                                                    <Mail
                                                                        size={
                                                                            13
                                                                        }
                                                                    />
                                                                    {supplier.email ||
                                                                        "Not provided"}
                                                                </p>
                                                            </td>

                                                            <td className="px-5 py-4">
                                                                <span
                                                                    className="font-semibold"
                                                                    style={{
                                                                        color: "var(--text)",
                                                                    }}
                                                                >
                                                                    {number(
                                                                        supplierProducts.length
                                                                    )}
                                                                </span>

                                                                <span className="ml-1 text-xs muted-text">
                                                                    linked
                                                                </span>
                                                            </td>

                                                            <td
                                                                className="px-5 py-4 font-medium"
                                                                style={{
                                                                    color: "var(--text)",
                                                                }}
                                                            >
                                                                {money(
                                                                    performance?.receivedValue
                                                                )}
                                                            </td>

                                                            <td className="px-5 py-4">
                                                                <SupplierStatus
                                                                    active={
                                                                        supplier.is_active
                                                                    }
                                                                />
                                                            </td>

                                                            <td className="px-5 py-4 text-right">
                                                                <button
                                                                    type="button"
                                                                    onClick={() =>
                                                                        openSupplierDetails(
                                                                            supplier
                                                                        )
                                                                    }
                                                                    className="rounded-lg p-2 text-blue-500 hover:bg-blue-500/10"
                                                                    title="View supplier"
                                                                >
                                                                    <Eye
                                                                        size={
                                                                            17
                                                                        }
                                                                    />
                                                                </button>

                                                                <button
                                                                    type="button"
                                                                    onClick={() =>
                                                                        openEditSupplier(
                                                                            supplier
                                                                        )
                                                                    }
                                                                    className="rounded-lg p-2 muted-text hover:bg-black/5"
                                                                    title="Edit supplier"
                                                                >
                                                                    <Edit
                                                                        size={
                                                                            16
                                                                        }
                                                                    />
                                                                </button>

                                                                <button
                                                                    type="button"
                                                                    onClick={() =>
                                                                        toggleSupplierStatus(
                                                                            supplier
                                                                        )
                                                                    }
                                                                    className={`rounded-lg p-2 ${
                                                                        supplier.is_active
                                                                            ? "text-red-500 hover:bg-red-500/10"
                                                                            : "text-emerald-600 hover:bg-emerald-500/10"
                                                                    }`}
                                                                    title={
                                                                        supplier.is_active
                                                                            ? "Deactivate supplier"
                                                                            : "Activate supplier"
                                                                    }
                                                                >
                                                                    <Power
                                                                        size={
                                                                            16
                                                                        }
                                                                    />
                                                                </button>
                                                            </td>
                                                        </tr>
                                                    );
                                                }
                                            )}
                                        </tbody>
                                    </table>
                                </div>
                            )}
                        </div>
                    </div>
                )}

                {/* -----------------------------------------
                    PURCHASE ORDERS TAB
                ----------------------------------------- */}

                {activeTab === "orders" && (
                    <div className="mt-5 space-y-4">
                        <div className="flex flex-wrap items-center gap-2">
                            <span className="text-xs muted-text">
                                Status:
                            </span>

                            <select
                                value={orderFilter}
                                onChange={(event) =>
                                    setOrderFilter(event.target.value)
                                }
                                className={`${inputClass} max-w-xs`}
                            >
                                <option value="all">All orders</option>
                                <option value="pending">Pending</option>
                                <option value="ordered">Ordered</option>
                                <option value="partially_received">
                                    Partially received
                                </option>
                                <option value="delayed">Overdue</option>
                                <option value="received">Received</option>
                                <option value="cancelled">Cancelled</option>
                            </select>

                            <select
                                value={supplierFilter}
                                onChange={(event) =>
                                    setSupplierFilter(event.target.value)
                                }
                                className={`${inputClass} max-w-xs`}
                            >
                                <option value="all">
                                    All suppliers
                                </option>

                                {suppliers.map((supplier) => (
                                    <option
                                        key={supplier.id}
                                        value={supplier.id}
                                    >
                                        {supplier.supplier_name}
                                    </option>
                                ))}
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
                                    description="Create a purchase order to track incoming supplier deliveries."
                                />
                            </div>
                        ) : (
                            filteredOrders.map((order) => {
                                const supplier = supplierMap.get(
                                    order.supplier_id
                                );

                                const items =
                                    itemsByOrder.get(order.id) || [];

                                const totals =
                                    getOrderTotals(order);

                                const status = getStatus(order);

                                const progress =
                                    totals.ordered > 0
                                        ? Math.min(
                                              100,
                                              (totals.received /
                                                  totals.ordered) *
                                                  100
                                          )
                                        : 0;

                                const hasPendingItems = items.some(
                                    (item) =>
                                        Number(
                                            item.received_quantity || 0
                                        ) <
                                        Number(item.quantity || 0)
                                );

                                return (
                                    <div
                                        key={order.id}
                                        className="rounded-2xl border p-5"
                                        style={{
                                            background: "var(--surface)",
                                            borderColor: "var(--border)",
                                        }}
                                    >
                                        <div className="flex flex-col justify-between gap-5 lg:flex-row lg:items-start">
                                            <div className="min-w-0 flex-1">
                                                <div className="flex flex-wrap items-center gap-2">
                                                    <h3
                                                        className="font-bold"
                                                        style={{
                                                            color: "var(--text)",
                                                        }}
                                                    >
                                                        {order.order_number ||
                                                            `Order ${String(
                                                                order.id
                                                            ).slice(0, 8)}`}
                                                    </h3>

                                                    <StatusBadge
                                                        status={status}
                                                    />
                                                </div>

                                                <p className="mt-2 flex items-center gap-2 text-sm muted-text">
                                                    <Building2 size={15} />
                                                    {supplier?.supplier_name ||
                                                        "Unknown supplier"}
                                                </p>

                                                <div className="mt-4 space-y-2">
                                                    {items.map((item) => {
                                                        const product =
                                                            productMap.get(
                                                                item.product_id
                                                            );

                                                        const itemProgress =
                                                            Number(
                                                                item.quantity
                                                            ) > 0
                                                                ? Math.min(
                                                                      100,
                                                                      (Number(
                                                                          item.received_quantity ||
                                                                              0
                                                                      ) /
                                                                          Number(
                                                                              item.quantity
                                                                          )) *
                                                                          100
                                                                  )
                                                                : 0;

                                                        return (
                                                            <div
                                                                key={item.id}
                                                                className="rounded-xl p-3"
                                                                style={{
                                                                    background:
                                                                        "var(--surface-secondary)",
                                                                }}
                                                            >
                                                                <div className="flex flex-wrap items-center justify-between gap-2">
                                                                    <div>
                                                                        <p
                                                                            className="text-sm font-medium"
                                                                            style={{
                                                                                color: "var(--text)",
                                                                            }}
                                                                        >
                                                                            {product?.product_name ||
                                                                                "Product unavailable"}
                                                                        </p>

                                                                        <p className="text-xs muted-text">
                                                                            SKU:{" "}
                                                                            {product?.sku ||
                                                                                "N/A"}
                                                                        </p>
                                                                    </div>

                                                                    <p className="text-xs muted-text">
                                                                        {number(
                                                                            item.received_quantity
                                                                        )}{" "}
                                                                        /{" "}
                                                                        {number(
                                                                            item.quantity
                                                                        )}{" "}
                                                                        received
                                                                    </p>
                                                                </div>

                                                                <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-black/10">
                                                                    <div
                                                                        className="h-full rounded-full bg-emerald-500"
                                                                        style={{
                                                                            width: `${itemProgress}%`,
                                                                        }}
                                                                    />
                                                                </div>
                                                            </div>
                                                        );
                                                    })}
                                                </div>

                                                <div className="mt-4">
                                                    <div className="mb-1 flex justify-between text-xs muted-text">
                                                        <span>
                                                            Overall receiving
                                                            progress
                                                        </span>
                                                        <span>
                                                            {Math.round(
                                                                progress
                                                            )}
                                                            %
                                                        </span>
                                                    </div>

                                                    <div className="h-2 overflow-hidden rounded-full bg-black/10">
                                                        <div
                                                            className="h-full rounded-full bg-emerald-500"
                                                            style={{
                                                                width: `${progress}%`,
                                                            }}
                                                        />
                                                    </div>
                                                </div>
                                            </div>

                                            <div className="min-w-[190px] space-y-3">
                                                <div>
                                                    <p className="text-xs muted-text">
                                                        Order date
                                                    </p>

                                                    <p
                                                        className="mt-1 text-sm font-medium"
                                                        style={{
                                                            color: "var(--text)",
                                                        }}
                                                    >
                                                        {order.order_date ||
                                                            "Not set"}
                                                    </p>
                                                </div>

                                                <div>
                                                    <p className="text-xs muted-text">
                                                        Expected delivery
                                                    </p>

                                                    <p
                                                        className={`mt-1 text-sm font-semibold ${
                                                            status === "delayed"
                                                                ? "text-red-500"
                                                                : ""
                                                        }`}
                                                        style={
                                                            status !== "delayed"
                                                                ? {
                                                                      color: "var(--text)",
                                                                  }
                                                                : {}
                                                        }
                                                    >
                                                        {order.expected_delivery_date ||
                                                            "Not scheduled"}
                                                    </p>
                                                </div>

                                                <div>
                                                    <p className="text-xs muted-text">
                                                        Order value
                                                    </p>

                                                    <p
                                                        className="mt-1 text-base font-bold"
                                                        style={{
                                                            color: "var(--text)",
                                                        }}
                                                    >
                                                        {money(totals.value)}
                                                    </p>
                                                </div>

                                                <div className="flex flex-wrap gap-2">
                                                    <button
                                                        type="button"
                                                        onClick={() =>
                                                            openOrderDetails(
                                                                order
                                                            )
                                                        }
                                                        className="rounded-lg border px-3 py-2 text-xs font-medium"
                                                        style={{
                                                            borderColor:
                                                                "var(--border)",
                                                            color: "var(--text)",
                                                        }}
                                                    >
                                                        Details
                                                    </button>

                                                    {![
                                                        "received",
                                                        "cancelled",
                                                    ].includes(status) && (
                                                        <button
                                                            type="button"
                                                            onClick={() => {
                                                                const pendingItem =
                                                                    items.find(
                                                                        (item) =>
                                                                            Number(
                                                                                item.received_quantity ||
                                                                                    0
                                                                            ) <
                                                                            Number(
                                                                                item.quantity ||
                                                                                    0
                                                                            )
                                                                    );

                                                                if (
                                                                    pendingItem
                                                                ) {
                                                                    openReceiveStock(
                                                                        pendingItem
                                                                    );
                                                                }
                                                            }}
                                                            disabled={
                                                                !hasPendingItems
                                                            }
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

                {/* -----------------------------------------
                    PERFORMANCE TAB
                ----------------------------------------- */}

                {activeTab === "performance" && (
                    <div className="mt-5 space-y-4">
                        <div
                            className="rounded-2xl border p-4"
                            style={{
                                background: "var(--surface)",
                                borderColor: "var(--border)",
                            }}
                        >
                            <p className="text-sm muted-text">
                                Supplier ranking is based on the total
                                value of stock recorded as received.
                                Cancelled orders are excluded. Figures
                                are lifetime totals.
                            </p>
                        </div>

                        <div
                            className="overflow-hidden rounded-2xl border"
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
                                    <table className="w-full min-w-[850px] text-left text-sm">
                                        <thead
                                            style={{
                                                background:
                                                    "var(--surface-secondary)",
                                            }}
                                        >
                                            <tr className="text-xs muted-text">
                                                <th className="px-5 py-4">
                                                    Rank
                                                </th>
                                                <th className="px-5 py-4">
                                                    Supplier
                                                </th>
                                                <th className="px-5 py-4">
                                                    Received units
                                                </th>
                                                <th className="px-5 py-4">
                                                    Received value
                                                </th>
                                                <th className="px-5 py-4">
                                                    Orders
                                                </th>
                                                <th className="px-5 py-4">
                                                    Completed
                                                </th>
                                            </tr>
                                        </thead>

                                        <tbody>
                                            {supplierPerformance.map(
                                                (supplier, index) => (
                                                    <tr
                                                        key={supplier.id}
                                                        className="border-t"
                                                        style={{
                                                            borderColor:
                                                                "var(--border)",
                                                        }}
                                                    >
                                                        <td
                                                            className="px-5 py-4 font-semibold"
                                                            style={{
                                                                color: "var(--text)",
                                                            }}
                                                        >
                                                            #{index + 1}
                                                        </td>

                                                        <td className="px-5 py-4">
                                                            <p
                                                                className="font-medium"
                                                                style={{
                                                                    color: "var(--text)",
                                                                }}
                                                            >
                                                                {supplier.supplier_name}
                                                            </p>

                                                            <SupplierStatus
                                                                active={
                                                                    supplier.is_active
                                                                }
                                                            />
                                                        </td>

                                                        <td className="px-5 py-4">
                                                            {number(
                                                                supplier.receivedUnits
                                                            )}
                                                        </td>

                                                        <td
                                                            className="px-5 py-4 font-semibold"
                                                            style={{
                                                                color: "var(--text)",
                                                            }}
                                                        >
                                                            {money(
                                                                supplier.receivedValue
                                                            )}
                                                        </td>

                                                        <td className="px-5 py-4">
                                                            {number(
                                                                supplier.orderCount
                                                            )}
                                                        </td>

                                                        <td className="px-5 py-4">
                                                            {number(
                                                                supplier.completedOrders
                                                            )}
                                                        </td>
                                                    </tr>
                                                )
                                            )}
                                        </tbody>
                                    </table>
                                </div>
                            )}
                        </div>
                    </div>
                )}
            </section>

            {/* =============================================
                ADD / EDIT SUPPLIER MODAL
            ============================================= */}

            {showSupplierModal && (
                <Modal
                    title={
                        selectedSupplier
                            ? "Edit Supplier"
                            : "Add New Supplier"
                    }
                    subtitle="Enter the supplier's business and contact information."
                    onClose={closeSupplierModal}
                >
                    <form
                        onSubmit={saveSupplier}
                        className="space-y-4"
                    >
                        <Field
                            label="Supplier Name"
                            required
                        >
                            <input
                                required
                                maxLength={150}
                                value={supplierForm.supplier_name}
                                onChange={(event) =>
                                    setSupplierForm((previous) => ({
                                        ...previous,
                                        supplier_name:
                                            event.target.value,
                                    }))
                                }
                                className={inputClass}
                                placeholder="Enter supplier name"
                            />
                        </Field>

                        <Field label="Contact Person">
                            <input
                                maxLength={150}
                                value={supplierForm.contact_person}
                                onChange={(event) =>
                                    setSupplierForm((previous) => ({
                                        ...previous,
                                        contact_person:
                                            event.target.value,
                                    }))
                                }
                                className={inputClass}
                                placeholder="Contact person's name"
                            />
                        </Field>

                        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                            <Field label="Email">
                                <input
                                    type="email"
                                    maxLength={254}
                                    value={supplierForm.email}
                                    onChange={(event) =>
                                        setSupplierForm((previous) => ({
                                            ...previous,
                                            email: event.target.value,
                                        }))
                                    }
                                    className={inputClass}
                                    placeholder="supplier@example.com"
                                />
                            </Field>

                            <Field label="Phone">
                                <input
                                    type="tel"
                                    maxLength={40}
                                    value={supplierForm.phone}
                                    onChange={(event) =>
                                        setSupplierForm((previous) => ({
                                            ...previous,
                                            phone: event.target.value,
                                        }))
                                    }
                                    className={inputClass}
                                    placeholder="+94..."
                                />
                            </Field>
                        </div>

                        <Field label="Business Address">
                            <textarea
                                rows={2}
                                maxLength={1000}
                                value={supplierForm.address}
                                onChange={(event) =>
                                    setSupplierForm((previous) => ({
                                        ...previous,
                                        address: event.target.value,
                                    }))
                                }
                                className={inputClass}
                                placeholder="Supplier business address"
                            />
                        </Field>

                        <Field label="Internal Notes">
                            <textarea
                                rows={3}
                                maxLength={2000}
                                value={supplierForm.notes}
                                onChange={(event) =>
                                    setSupplierForm((previous) => ({
                                        ...previous,
                                        notes: event.target.value,
                                    }))
                                }
                                className={inputClass}
                                placeholder="Payment terms, delivery instructions or other notes..."
                            />
                        </Field>

                        <div className="flex justify-end gap-2 pt-2">
                            <button
                                type="button"
                                onClick={closeSupplierModal}
                                disabled={saving}
                                className="secondary-button rounded-xl border px-4 py-2.5 text-sm"
                            >
                                Cancel
                            </button>

                            <button
                                type="submit"
                                disabled={saving}
                                className="rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-medium text-white disabled:opacity-60"
                            >
                                {saving
                                    ? "Saving..."
                                    : selectedSupplier
                                      ? "Save Changes"
                                      : "Add Supplier"}
                            </button>
                        </div>
                    </form>
                </Modal>
            )}

            {/* =============================================
                CREATE PURCHASE ORDER MODAL
            ============================================= */}

            {showOrderModal && (
                <Modal
                    title="Create Purchase Order"
                    subtitle="Create one purchase order with one or more products."
                    onClose={closeOrderModal}
                    wide
                >
                    <form
                        onSubmit={createPurchaseOrder}
                        className="space-y-5"
                    >
                        <Field label="Supplier" required>
                            <select
                                required
                                value={orderForm.supplier_id}
                                onChange={(event) =>
                                    setOrderForm((previous) => ({
                                        ...previous,
                                        supplier_id:
                                            event.target.value,
                                        items: previous.items.map(
                                            () => ({
                                                product_id: "",
                                                quantity: "1",
                                                unit_cost: "",
                                            })
                                        ),
                                    }))
                                }
                                className={inputClass}
                            >
                                <option value="">
                                    Select supplier
                                </option>

                                {suppliers
                                    .filter(
                                        (supplier) =>
                                            supplier.is_active
                                    )
                                    .map((supplier) => (
                                        <option
                                            key={supplier.id}
                                            value={supplier.id}
                                        >
                                            {supplier.supplier_name}
                                        </option>
                                    ))}
                            </select>
                        </Field>

                        <div
                            className="rounded-xl border p-4"
                            style={{
                                borderColor: "var(--border)",
                            }}
                        >
                            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                                <div>
                                    <h3
                                        className="font-semibold"
                                        style={{
                                            color: "var(--text)",
                                        }}
                                    >
                                        Order Items
                                    </h3>

                                    <p className="mt-1 text-xs muted-text">
                                        Add every product included in
                                        this supplier order.
                                    </p>
                                </div>

                                <button
                                    type="button"
                                    onClick={addOrderItem}
                                    disabled={
                                        !orderForm.supplier_id ||
                                        availableProducts.length === 0
                                    }
                                    className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-3 py-2 text-xs font-medium text-white disabled:opacity-50"
                                >
                                    <Plus size={15} />
                                    Add product
                                </button>
                            </div>

                            {!orderForm.supplier_id ? (
                                <p className="text-sm muted-text">
                                    Select a supplier first to choose
                                    products.
                                </p>
                            ) : availableProducts.length === 0 ? (
                                <p className="text-sm muted-text">
                                    No active products are available
                                    for this supplier.
                                </p>
                            ) : (
                                <div className="space-y-4">
                                    {orderForm.items.map(
                                        (item, index) => {
                                            const selectedProduct =
                                                productMap.get(
                                                    item.product_id
                                                );

                                            return (
                                                <div
                                                    key={index}
                                                    className="rounded-xl p-3"
                                                    style={{
                                                        background:
                                                            "var(--surface-secondary)",
                                                    }}
                                                >
                                                    <div className="mb-3 flex items-center justify-between">
                                                        <p
                                                            className="text-sm font-semibold"
                                                            style={{
                                                                color: "var(--text)",
                                                            }}
                                                        >
                                                            Product{" "}
                                                            {index + 1}
                                                        </p>

                                                        {orderForm.items
                                                            .length > 1 && (
                                                            <button
                                                                type="button"
                                                                onClick={() =>
                                                                    removeOrderItem(
                                                                        index
                                                                    )
                                                                }
                                                                className="rounded-lg p-2 text-red-500 hover:bg-red-500/10"
                                                                title="Remove product"
                                                            >
                                                                <X
                                                                    size={
                                                                        16
                                                                    }
                                                                />
                                                            </button>
                                                        )}
                                                    </div>

                                                    <div className="space-y-3">
                                                        <Field
                                                            label="Product"
                                                            required
                                                        >
                                                            <select
                                                                required
                                                                value={
                                                                    item.product_id
                                                                }
                                                                onChange={(
                                                                    event
                                                                ) => {
                                                                    const product =
                                                                        productMap.get(
                                                                            event
                                                                                .target
                                                                                .value
                                                                        );

                                                                    updateOrderItem(
                                                                        index,
                                                                        "product_id",
                                                                        event
                                                                            .target
                                                                            .value
                                                                    );

                                                                    if (
                                                                        product
                                                                    ) {
                                                                        updateOrderItem(
                                                                            index,
                                                                            "unit_cost",
                                                                            String(
                                                                                product.purchase_price ??
                                                                                    ""
                                                                            )
                                                                        );
                                                                    }
                                                                }}
                                                                className={
                                                                    inputClass
                                                                }
                                                            >
                                                                <option value="">
                                                                    Select product
                                                                </option>

                                                                {availableProducts.map(
                                                                    (
                                                                        product
                                                                    ) => (
                                                                        <option
                                                                            key={
                                                                                product.id
                                                                            }
                                                                            value={
                                                                                product.id
                                                                            }
                                                                        >
                                                                            {
                                                                                product.product_name
                                                                            }{" "}
                                                                            (
                                                                            {
                                                                                product.sku ||
                                                                                "No SKU"
                                                                            }
                                                                            )
                                                                        </option>
                                                                    )
                                                                )}
                                                            </select>
                                                        </Field>

                                                        {selectedProduct && (
                                                            <p className="text-xs muted-text">
                                                                Current stock:{" "}
                                                                {number(
                                                                    selectedProduct.quantity
                                                                )}{" "}
                                                                units
                                                            </p>
                                                        )}

                                                        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                                                            <Field
                                                                label="Order Quantity"
                                                                required
                                                            >
                                                                <input
                                                                    type="number"
                                                                    min="1"
                                                                    step="1"
                                                                    required
                                                                    value={
                                                                        item.quantity
                                                                    }
                                                                    onChange={(
                                                                        event
                                                                    ) =>
                                                                        updateOrderItem(
                                                                            index,
                                                                            "quantity",
                                                                            event
                                                                                .target
                                                                                .value
                                                                        )
                                                                    }
                                                                    className={
                                                                        inputClass
                                                                    }
                                                                />
                                                            </Field>

                                                            <Field
                                                                label="Unit Cost (LKR)"
                                                                required
                                                            >
                                                                <input
                                                                    type="number"
                                                                    min="0"
                                                                    step="0.01"
                                                                    required
                                                                    value={
                                                                        item.unit_cost
                                                                    }
                                                                    onChange={(
                                                                        event
                                                                    ) =>
                                                                        updateOrderItem(
                                                                            index,
                                                                            "unit_cost",
                                                                            event
                                                                                .target
                                                                                .value
                                                                        )
                                                                    }
                                                                    className={
                                                                        inputClass
                                                                    }
                                                                />
                                                            </Field>
                                                        </div>

                                                        <div className="flex justify-between text-xs muted-text">
                                                            <span>
                                                                Line total
                                                            </span>

                                                            <span
                                                                className="font-semibold"
                                                                style={{
                                                                    color: "var(--text)",
                                                                }}
                                                            >
                                                                {money(
                                                                    Number(
                                                                        item.quantity ||
                                                                            0
                                                                    ) *
                                                                        Number(
                                                                            item.unit_cost ||
                                                                                0
                                                                        )
                                                                )}
                                                            </span>
                                                        </div>
                                                    </div>
                                                </div>
                                            );
                                        }
                                    )}
                                </div>
                            )}
                        </div>

                        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                            <Field label="Order Date" required>
                                <input
                                    type="date"
                                    required
                                    value={orderForm.order_date}
                                    onChange={(event) =>
                                        setOrderForm((previous) => ({
                                            ...previous,
                                            order_date:
                                                event.target.value,
                                        }))
                                    }
                                    className={inputClass}
                                />
                            </Field>

                            <Field label="Expected Delivery Date">
                                <input
                                    type="date"
                                    min={orderForm.order_date}
                                    value={
                                        orderForm.expected_delivery_date
                                    }
                                    onChange={(event) =>
                                        setOrderForm((previous) => ({
                                            ...previous,
                                            expected_delivery_date:
                                                event.target.value,
                                        }))
                                    }
                                    className={inputClass}
                                />
                            </Field>
                        </div>

                        <Field label="Order Notes">
                            <textarea
                                rows={3}
                                maxLength={2000}
                                value={orderForm.notes}
                                onChange={(event) =>
                                    setOrderForm((previous) => ({
                                        ...previous,
                                        notes: event.target.value,
                                    }))
                                }
                                className={inputClass}
                                placeholder="Delivery instructions, payment terms or additional notes..."
                            />
                        </Field>

                        <div
                            className="rounded-xl p-4"
                            style={{
                                background: "var(--surface-secondary)",
                            }}
                        >
                            <p className="text-xs muted-text">
                                Estimated purchase order value
                            </p>

                            <p
                                className="mt-1 text-xl font-bold"
                                style={{ color: "var(--text)" }}
                            >
                                {money(estimatedOrderValue)}
                            </p>

                            <p className="mt-1 text-xs muted-text">
                                {orderForm.items.length} product line(s)
                            </p>
                        </div>

                        <div className="flex justify-end gap-2 pt-2">
                            <button
                                type="button"
                                onClick={closeOrderModal}
                                disabled={saving}
                                className="secondary-button rounded-xl border px-4 py-2.5 text-sm"
                            >
                                Cancel
                            </button>

                            <button
                                type="submit"
                                disabled={saving}
                                className="rounded-xl bg-emerald-600 px-5 py-2.5 text-sm font-medium text-white disabled:opacity-60"
                            >
                                {saving
                                    ? "Creating..."
                                    : "Create Purchase Order"}
                            </button>
                        </div>
                    </form>
                </Modal>
            )}

            {/* =============================================
                SUPPLIER DETAILS MODAL
            ============================================= */}

            {selectedSupplier && !showSupplierModal && (
                <Modal
                    title={selectedSupplier.supplier_name}
                    subtitle="Supplier profile, products and purchase history"
                    onClose={() => setSelectedSupplier(null)}
                    wide
                >
                    {(() => {
                        const supplier = supplierMap.get(
                            selectedSupplier.id
                        ) || selectedSupplier;

                        const performance =
                            supplierPerformance.find(
                                (item) => item.id === supplier.id
                            );

                        const supplierProducts = products.filter(
                            (product) =>
                                product.supplier_id === supplier.id
                        );

                        const supplierOrders = orders.filter(
                            (order) =>
                                order.supplier_id === supplier.id
                        );

                        return (
                            <div className="space-y-5">
                                <div className="flex flex-wrap items-center justify-between gap-3">
                                    <SupplierStatus
                                        active={supplier.is_active}
                                    />

                                    <div className="flex gap-2">
                                        <button
                                            type="button"
                                            onClick={() =>
                                                openEditSupplier(supplier)
                                            }
                                            className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-3 py-2 text-xs font-medium text-white"
                                        >
                                            <Edit size={14} />
                                            Edit supplier
                                        </button>

                                        <button
                                            type="button"
                                            onClick={() =>
                                                toggleSupplierStatus(
                                                    supplier
                                                )
                                            }
                                            className="inline-flex items-center gap-2 rounded-lg border px-3 py-2 text-xs font-medium"
                                            style={{
                                                borderColor:
                                                    "var(--border)",
                                                color: "var(--text)",
                                            }}
                                        >
                                            <Power size={14} />
                                            {supplier.is_active
                                                ? "Deactivate"
                                                : "Activate"}
                                        </button>
                                    </div>
                                </div>

                                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                                    <div
                                        className="rounded-xl p-4"
                                        style={{
                                            background:
                                                "var(--surface-secondary)",
                                        }}
                                    >
                                        <p className="text-xs muted-text">
                                            Received purchase value
                                        </p>

                                        <p
                                            className="mt-2 text-lg font-bold"
                                            style={{
                                                color: "var(--text)",
                                            }}
                                        >
                                            {money(
                                                performance?.receivedValue
                                            )}
                                        </p>
                                    </div>

                                    <div
                                        className="rounded-xl p-4"
                                        style={{
                                            background:
                                                "var(--surface-secondary)",
                                        }}
                                    >
                                        <p className="text-xs muted-text">
                                            Units received
                                        </p>

                                        <p
                                            className="mt-2 text-lg font-bold"
                                            style={{
                                                color: "var(--text)",
                                            }}
                                        >
                                            {number(
                                                performance?.receivedUnits
                                            )}
                                        </p>
                                    </div>
                                </div>

                                <div className="space-y-3 text-sm">
                                    <p className="flex items-center gap-2 muted-text">
                                        <User size={16} />
                                        {supplier.contact_person ||
                                            "No contact person"}
                                    </p>

                                    <p className="flex items-center gap-2 muted-text">
                                        <Phone size={16} />
                                        {supplier.phone ||
                                            "No phone number"}
                                    </p>

                                    <p className="flex items-center gap-2 muted-text">
                                        <Mail size={16} />
                                        {supplier.email || "No email"}
                                    </p>

                                    <p className="flex items-start gap-2 muted-text">
                                        <MapPin
                                            size={16}
                                            className="mt-0.5 shrink-0"
                                        />
                                        {supplier.address || "No address"}
                                    </p>
                                </div>

                                {supplier.notes && (
                                    <div
                                        className="rounded-xl p-4"
                                        style={{
                                            background:
                                                "var(--surface-secondary)",
                                        }}
                                    >
                                        <p className="text-xs font-semibold muted-text">
                                            Internal notes
                                        </p>

                                        <p className="mt-2 whitespace-pre-wrap text-sm">
                                            {supplier.notes}
                                        </p>
                                    </div>
                                )}

                                <div
                                    className="border-t pt-4"
                                    style={{
                                        borderColor: "var(--border)",
                                    }}
                                >
                                    <h3
                                        className="mb-3 font-semibold"
                                        style={{
                                            color: "var(--text)",
                                        }}
                                    >
                                        Linked Products (
                                        {supplierProducts.length})
                                    </h3>

                                    {supplierProducts.length === 0 ? (
                                        <p className="text-sm muted-text">
                                            No active products are linked
                                            to this supplier.
                                        </p>
                                    ) : (
                                        <div className="space-y-2">
                                            {supplierProducts.map(
                                                (product) => (
                                                    <div
                                                        key={product.id}
                                                        className="flex justify-between gap-3 rounded-xl p-3"
                                                        style={{
                                                            background:
                                                                "var(--surface-secondary)",
                                                        }}
                                                    >
                                                        <div>
                                                            <p
                                                                className="text-sm font-medium"
                                                                style={{
                                                                    color: "var(--text)",
                                                                }}
                                                            >
                                                                {product.product_name}
                                                            </p>

                                                            <p className="text-xs muted-text">
                                                                SKU:{" "}
                                                                {product.sku ||
                                                                    "N/A"}
                                                            </p>
                                                        </div>

                                                        <p
                                                            className="text-sm font-semibold"
                                                            style={{
                                                                color: "var(--text)",
                                                            }}
                                                        >
                                                            {number(
                                                                product.quantity
                                                            )}{" "}
                                                            units
                                                        </p>
                                                    </div>
                                                )
                                            )}
                                        </div>
                                    )}
                                </div>

                                <div
                                    className="border-t pt-4"
                                    style={{
                                        borderColor: "var(--border)",
                                    }}
                                >
                                    <h3
                                        className="mb-3 font-semibold"
                                        style={{
                                            color: "var(--text)",
                                        }}
                                    >
                                        Purchase History (
                                        {supplierOrders.length})
                                    </h3>

                                    {supplierOrders.length === 0 ? (
                                        <p className="text-sm muted-text">
                                            No purchase orders have been
                                            created for this supplier.
                                        </p>
                                    ) : (
                                        <div className="space-y-2">
                                            {supplierOrders.map(
                                                (order) => {
                                                    const totals =
                                                        getOrderTotals(
                                                            order
                                                        );

                                                    return (
                                                        <button
                                                            type="button"
                                                            key={order.id}
                                                            onClick={() => {
                                                                setSelectedSupplier(
                                                                    null
                                                                );
                                                                setSelectedOrder(
                                                                    order
                                                                );
                                                            }}
                                                            className="flex w-full flex-wrap items-center justify-between gap-3 rounded-xl p-3 text-left hover:opacity-80"
                                                            style={{
                                                                background:
                                                                    "var(--surface-secondary)",
                                                            }}
                                                        >
                                                            <div>
                                                                <p
                                                                    className="text-sm font-semibold"
                                                                    style={{
                                                                        color: "var(--text)",
                                                                    }}
                                                                >
                                                                    {order.order_number ||
                                                                        `Order ${String(
                                                                            order.id
                                                                        ).slice(
                                                                            0,
                                                                            8
                                                                        )}`}
                                                                </p>

                                                                <p className="mt-1 text-xs muted-text">
                                                                    {order.order_date ||
                                                                        "Date unavailable"}
                                                                </p>
                                                            </div>

                                                            <div className="text-right">
                                                                <p
                                                                    className="text-sm font-semibold"
                                                                    style={{
                                                                        color: "var(--text)",
                                                                    }}
                                                                >
                                                                    {money(
                                                                        totals.value
                                                                    )}
                                                                </p>

                                                                <StatusBadge
                                                                    status={getStatus(
                                                                        order
                                                                    )}
                                                                />
                                                            </div>
                                                        </button>
                                                    );
                                                }
                                            )}
                                        </div>
                                    )}
                                </div>
                            </div>
                        );
                    })()}
                </Modal>
            )}

            {/* =============================================
                PURCHASE ORDER DETAILS MODAL
            ============================================= */}

            {selectedOrder && (
                <Modal
                    title={`Purchase Order ${
                        selectedOrder.order_number ||
                        String(selectedOrder.id).slice(0, 8)
                    }`}
                    subtitle="Order details and delivery progress"
                    onClose={() => setSelectedOrder(null)}
                    wide
                >
                    {(() => {
                        const order = orders.find(
                            (item) => item.id === selectedOrder.id
                        ) || selectedOrder;

                        const supplier = supplierMap.get(
                            order.supplier_id
                        );

                        const items =
                            itemsByOrder.get(order.id) || [];

                        const totals = getOrderTotals(order);

                        return (
                            <div className="space-y-5">
                                <div className="flex flex-wrap items-center justify-between gap-3">
                                    <div>
                                        <p className="text-xs muted-text">
                                            Supplier
                                        </p>

                                        <p
                                            className="mt-1 font-semibold"
                                            style={{
                                                color: "var(--text)",
                                            }}
                                        >
                                            {supplier?.supplier_name ||
                                                "Unknown supplier"}
                                        </p>
                                    </div>

                                    <StatusBadge
                                        status={getStatus(order)}
                                    />
                                </div>

                                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                                    <div
                                        className="rounded-xl p-3"
                                        style={{
                                            background:
                                                "var(--surface-secondary)",
                                        }}
                                    >
                                        <p className="text-xs muted-text">
                                            Order date
                                        </p>

                                        <p
                                            className="mt-1 text-sm font-semibold"
                                            style={{
                                                color: "var(--text)",
                                            }}
                                        >
                                            {order.order_date ||
                                                "Not available"}
                                        </p>
                                    </div>

                                    <div
                                        className="rounded-xl p-3"
                                        style={{
                                            background:
                                                "var(--surface-secondary)",
                                        }}
                                    >
                                        <p className="text-xs muted-text">
                                            Expected delivery
                                        </p>

                                        <p
                                            className="mt-1 text-sm font-semibold"
                                            style={{
                                                color: "var(--text)",
                                            }}
                                        >
                                            {order.expected_delivery_date ||
                                                "Not scheduled"}
                                        </p>
                                    </div>

                                    <div
                                        className="rounded-xl p-3"
                                        style={{
                                            background:
                                                "var(--surface-secondary)",
                                        }}
                                    >
                                        <p className="text-xs muted-text">
                                            Order value
                                        </p>

                                        <p
                                            className="mt-1 text-sm font-semibold"
                                            style={{
                                                color: "var(--text)",
                                            }}
                                        >
                                            {money(totals.value)}
                                        </p>
                                    </div>

                                    <div
                                        className="rounded-xl p-3"
                                        style={{
                                            background:
                                                "var(--surface-secondary)",
                                        }}
                                    >
                                        <p className="text-xs muted-text">
                                            Received value
                                        </p>

                                        <p
                                            className="mt-1 text-sm font-semibold"
                                            style={{
                                                color: "var(--text)",
                                            }}
                                        >
                                            {money(
                                                totals.receivedValue
                                            )}
                                        </p>
                                    </div>
                                </div>

                                <div>
                                    <h3
                                        className="mb-3 font-semibold"
                                        style={{
                                            color: "var(--text)",
                                        }}
                                    >
                                        Order Items
                                    </h3>

                                    {items.length === 0 ? (
                                        <p className="text-sm muted-text">
                                            No order items were found.
                                        </p>
                                    ) : (
                                        <div className="space-y-3">
                                            {items.map((item) => {
                                                const product =
                                                    productMap.get(
                                                        item.product_id
                                                    );

                                                const remaining =
                                                    Number(
                                                        item.quantity || 0
                                                    ) -
                                                    Number(
                                                        item.received_quantity ||
                                                            0
                                                    );

                                                const progress =
                                                    Number(
                                                        item.quantity || 0
                                                    ) > 0
                                                        ? Math.min(
                                                              100,
                                                              (Number(
                                                                  item.received_quantity ||
                                                                      0
                                                              ) /
                                                                  Number(
                                                                      item.quantity
                                                                  )) *
                                                                  100
                                                          )
                                                        : 0;

                                                return (
                                                    <div
                                                        key={item.id}
                                                        className="rounded-xl border p-3"
                                                        style={{
                                                            borderColor:
                                                                "var(--border)",
                                                        }}
                                                    >
                                                        <div className="flex flex-wrap items-start justify-between gap-3">
                                                            <div>
                                                                <p
                                                                    className="text-sm font-semibold"
                                                                    style={{
                                                                        color: "var(--text)",
                                                                    }}
                                                                >
                                                                    {product?.product_name ||
                                                                        "Product unavailable"}
                                                                </p>

                                                                <p className="mt-1 text-xs muted-text">
                                                                    SKU:{" "}
                                                                    {product?.sku ||
                                                                        "N/A"}
                                                                </p>
                                                            </div>

                                                            <div className="text-right">
                                                                <p
                                                                    className="text-sm font-semibold"
                                                                    style={{
                                                                        color: "var(--text)",
                                                                    }}
                                                                >
                                                                    {money(
                                                                        Number(
                                                                            item.quantity ||
                                                                                0
                                                                        ) *
                                                                            Number(
                                                                                item.unit_cost ||
                                                                                    0
                                                                            )
                                                                    )}
                                                                </p>

                                                                <p className="text-xs muted-text">
                                                                    {money(
                                                                        item.unit_cost
                                                                    )}{" "}
                                                                    per unit
                                                                </p>
                                                            </div>
                                                        </div>

                                                        <div className="mt-3 flex justify-between text-xs muted-text">
                                                            <span>
                                                                Ordered:{" "}
                                                                {number(
                                                                    item.quantity
                                                                )}
                                                            </span>

                                                            <span>
                                                                Received:{" "}
                                                                {number(
                                                                    item.received_quantity
                                                                )}
                                                            </span>
                                                        </div>

                                                        <div className="mt-2 h-2 overflow-hidden rounded-full bg-black/10">
                                                            <div
                                                                className="h-full rounded-full bg-emerald-500"
                                                                style={{
                                                                    width: `${progress}%`,
                                                                }}
                                                            />
                                                        </div>

                                                        {remaining > 0 &&
                                                            ![
                                                                "received",
                                                                "cancelled",
                                                            ].includes(
                                                                getStatus(order)
                                                            ) && (
                                                                <button
                                                                    type="button"
                                                                    onClick={() =>
                                                                        openReceiveStock(
                                                                            item
                                                                        )
                                                                    }
                                                                    className="mt-3 rounded-lg bg-emerald-600 px-3 py-2 text-xs font-medium text-white"
                                                                >
                                                                    Receive{" "}
                                                                    {number(
                                                                        remaining
                                                                    )}{" "}
                                                                    remaining
                                                                </button>
                                                            )}
                                                    </div>
                                                );
                                            })}
                                        </div>
                                    )}
                                </div>

                                {order.notes && (
                                    <div
                                        className="rounded-xl p-4"
                                        style={{
                                            background:
                                                "var(--surface-secondary)",
                                        }}
                                    >
                                        <p className="text-xs font-semibold muted-text">
                                            Order notes
                                        </p>

                                        <p className="mt-2 whitespace-pre-wrap text-sm">
                                            {order.notes}
                                        </p>
                                    </div>
                                )}

                                {![
                                    "received",
                                    "cancelled",
                                ].includes(order.status) && (
                                    <div className="flex flex-wrap gap-2 border-t pt-4" style={{ borderColor: "var(--border)" }}>
                                        {order.status === "pending" && (
                                            <button
                                                type="button"
                                                onClick={() =>
                                                    updateOrderStatus(
                                                        order,
                                                        "ordered"
                                                    )
                                                }
                                                className="rounded-xl bg-blue-600 px-4 py-2.5 text-sm text-white"
                                            >
                                                Mark as Ordered
                                            </button>
                                        )}

                                        <button
                                            type="button"
                                            onClick={() =>
                                                updateOrderStatus(
                                                    order,
                                                    "cancelled"
                                                )
                                            }
                                            className="rounded-xl border border-red-500/30 px-4 py-2.5 text-sm text-red-500"
                                        >
                                            Cancel Order
                                        </button>
                                    </div>
                                )}
                            </div>
                        );
                    })()}
                </Modal>
            )}

            {/* =============================================
                RECEIVE STOCK MODAL
            ============================================= */}

            {receivingItem && (
                <Modal
                    title="Receive Stock"
                    subtitle="Record the quantity delivered by the supplier."
                    onClose={() => {
                        setReceivingItem(null);
                        setReceiveQuantity("");
                    }}
                >
                    <form
                        onSubmit={receiveStock}
                        className="space-y-4"
                    >
                        <div
                            className="rounded-xl p-4"
                            style={{
                                background: "var(--surface-secondary)",
                            }}
                        >
                            <p className="text-xs muted-text">
                                Product
                            </p>

                            <p
                                className="mt-1 font-semibold"
                                style={{
                                    color: "var(--text)",
                                }}
                            >
                                {productMap.get(
                                    receivingItem.product_id
                                )?.product_name || "Product"}
                            </p>

                            <div className="mt-3 grid grid-cols-2 gap-3">
                                <div>
                                    <p className="text-xs muted-text">
                                        Ordered
                                    </p>

                                    <p
                                        className="mt-1 text-sm font-semibold"
                                        style={{
                                            color: "var(--text)",
                                        }}
                                    >
                                        {number(
                                            receivingItem.quantity
                                        )}
                                    </p>
                                </div>

                                <div>
                                    <p className="text-xs muted-text">
                                        Already received
                                    </p>

                                    <p
                                        className="mt-1 text-sm font-semibold"
                                        style={{
                                            color: "var(--text)",
                                        }}
                                    >
                                        {number(
                                            receivingItem.received_quantity
                                        )}
                                    </p>
                                </div>
                            </div>

                            <div className="mt-3 border-t pt-3" style={{ borderColor: "var(--border)" }}>
                                <p className="text-xs muted-text">
                                    Remaining quantity
                                </p>

                                <p className="mt-1 text-lg font-bold text-emerald-600">
                                    {number(
                                        Number(
                                            receivingItem.quantity
                                        ) -
                                            Number(
                                                receivingItem.received_quantity
                                            )
                                    )}{" "}
                                    units
                                </p>
                            </div>
                        </div>

                        <Field
                            label="Quantity Received"
                            required
                        >
                            <input
                                type="number"
                                min="1"
                                max={
                                    Number(receivingItem.quantity) -
                                    Number(
                                        receivingItem.received_quantity
                                    )
                                }
                                step="1"
                                required
                                value={receiveQuantity}
                                onChange={(event) =>
                                    setReceiveQuantity(
                                        event.target.value
                                    )
                                }
                                className={inputClass}
                            />
                        </Field>

                        <p className="text-xs muted-text">
                            The existing stock-receiving database
                            function will update inventory and the
                            purchase-order item. Do not manually
                            increase stock separately.
                        </p>

                        <div className="flex justify-end gap-2">
                            <button
                                type="button"
                                disabled={saving}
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
                                disabled={saving}
                                className="rounded-xl bg-emerald-600 px-5 py-2.5 text-sm font-medium text-white disabled:opacity-60"
                            >
                                {saving
                                    ? "Processing..."
                                    : "Confirm Received Stock"}
                            </button>
                        </div>
                    </form>
                </Modal>
            )}
        </div>
    );
}