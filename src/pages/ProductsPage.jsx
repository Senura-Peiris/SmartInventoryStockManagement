
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Plus,
  Search,
  Package,
  CheckCircle2,
  AlertTriangle,
  XCircle,
  Pencil,
  Trash2,
  Eye,
  Upload,
  X,
  ChevronLeft,
  ChevronRight,
  ArrowUpDown,
  RefreshCw,
  ImagePlus,
  Boxes,
} from "lucide-react";
import { supabase } from "../lib/supabase";

const emptyForm = {
  product_name: "",
  sku: "",
  barcode: "",
  category: "",
  supplier: "",
  purchase_price: "",
  selling_price: "",
  quantity: "",
  reorder_level: "5",
  image_url: "",
  is_active: true,
};

const PAGE_SIZE = 8;

const money = (value) =>
  new Intl.NumberFormat("en-LK", {
    style: "currency",
    currency: "LKR",
    maximumFractionDigits: 2,
  }).format(Number(value || 0));

function getStockStatus(product) {
  if (!product.is_active) return "Inactive";
  if (Number(product.quantity) <= 0) return "Out of Stock";
  if (Number(product.quantity) <= Number(product.reorder_level)) {
    return "Low Stock";
  }
  return "Active";
}

function StatusBadge({ status }) {
  const styles = {
    Active: "bg-emerald-500/10 text-emerald-600",
    "Low Stock": "bg-amber-500/10 text-amber-600",
    "Out of Stock": "bg-red-500/10 text-red-600",
    Inactive: "bg-gray-500/10 text-gray-500",
  };

  return (
    <span
      className={`inline-flex whitespace-nowrap rounded-full px-3 py-1 text-xs font-semibold ${
        styles[status] || styles.Inactive
      }`}
    >
      {status}
    </span>
  );
}

function OverviewCard({ title, value, description, icon: Icon, color }) {
  return (
    <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-sm muted-text">{title}</p>
          <h3 className="mt-2 text-3xl font-bold text-[var(--text)]">
            {value}
          </h3>
        </div>
        <div className={`rounded-xl p-3 ${color}`}>
          <Icon size={23} />
        </div>
      </div>
      <p className="mt-3 text-xs muted-text">{description}</p>
    </div>
  );
}

export default function ProductsPage() {
  const [products, setProducts] = useState([]);
  const [businessId, setBusinessId] = useState(null);
  const [role, setRole] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [sortBy, setSortBy] = useState("newest");
  const [currentPage, setCurrentPage] = useState(1);

  const [modalOpen, setModalOpen] = useState(false);
  const [modalMode, setModalMode] = useState("add");
  const [selectedProduct, setSelectedProduct] = useState(null);
  const [form, setForm] = useState(emptyForm);
  const [imageFile, setImageFile] = useState(null);

  const isAdmin = role === "admin";
  const canUpdateStock = isAdmin || role === "inventory_staff";

  const loadProducts = useCallback(async (id) => {
    const { data, error: fetchError } = await supabase
      .from("products")
      .select("*")
      .eq("business_id", id)
      .order("created_at", { ascending: false });

    if (fetchError) throw fetchError;
    setProducts(data || []);
  }, []);

  const initializePage = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const { data: authData, error: authError } =
        await supabase.auth.getUser();

      if (authError) throw authError;
      if (!authData.user) throw new Error("Please sign in to view products.");

      const { data: membership, error: memberError } = await supabase
        .from("business_members")
        .select("business_id, role")
        .eq("user_id", authData.user.id)
        .single();

      if (memberError) throw memberError;
      if (!membership) {
        throw new Error("Your account is not connected to a business.");
      }

      setBusinessId(membership.business_id);
      setRole(membership.role);
      await loadProducts(membership.business_id);
    } catch (err) {
      console.error("Products loading error:", err);
      setError(err.message || "Unable to load products.");
    } finally {
      setLoading(false);
    }
  }, [loadProducts]);

  useEffect(() => {
    initializePage();
  }, [initializePage]);

  const categories = useMemo(
    () =>
      [...new Set(products.map((p) => p.category).filter(Boolean))].sort(),
    [products]
  );

  const overview = useMemo(
    () => ({
      total: products.length,
      active: products.filter((p) => p.is_active).length,
      low: products.filter(
        (p) =>
          p.is_active &&
          Number(p.quantity) > 0 &&
          Number(p.quantity) <= Number(p.reorder_level)
      ).length,
      out: products.filter(
        (p) => p.is_active && Number(p.quantity) <= 0
      ).length,
    }),
    [products]
  );

  const filteredProducts = useMemo(() => {
    let result = [...products];

    const keyword = search.trim().toLowerCase();

    if (keyword) {
      result = result.filter(
        (p) =>
          p.product_name.toLowerCase().includes(keyword) ||
          p.sku.toLowerCase().includes(keyword)
      );
    }

    if (categoryFilter !== "all") {
      result = result.filter((p) => p.category === categoryFilter);
    }

    if (statusFilter !== "all") {
      result = result.filter(
        (p) => getStockStatus(p) === statusFilter
      );
    }

    const sortFunctions = {
      newest: (a, b) => new Date(b.created_at) - new Date(a.created_at),
      oldest: (a, b) => new Date(a.created_at) - new Date(b.created_at),
      name: (a, b) => a.product_name.localeCompare(b.product_name),
      price_high: (a, b) => Number(b.selling_price) - Number(a.selling_price),
      price_low: (a, b) => Number(a.selling_price) - Number(b.selling_price),
      stock_high: (a, b) => Number(b.quantity) - Number(a.quantity),
      stock_low: (a, b) => Number(a.quantity) - Number(b.quantity),
    };

    result.sort(sortFunctions[sortBy] || sortFunctions.newest);
    return result;
  }, [products, search, categoryFilter, statusFilter, sortBy]);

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
  }, [search, categoryFilter, statusFilter, sortBy]);

  const openAddModal = () => {
    setForm(emptyForm);
    setSelectedProduct(null);
    setImageFile(null);
    setModalMode("add");
    setModalOpen(true);
    setError("");
  };

  const openEditModal = (product) => {
    setSelectedProduct(product);
    setForm({
      ...product,
      purchase_price: String(product.purchase_price),
      selling_price: String(product.selling_price),
      quantity: String(product.quantity),
      reorder_level: String(product.reorder_level),
    });
    setImageFile(null);
    setModalMode("edit");
    setModalOpen(true);
    setError("");
  };

  const openViewModal = (product) => {
    setSelectedProduct(product);
    setModalMode("view");
    setModalOpen(true);
  };

  const closeModal = () => {
    if (saving || uploading) return;
    setModalOpen(false);
    setSelectedProduct(null);
    setImageFile(null);
  };

  const updateField = (event) => {
    const { name, value, type, checked } = event.target;
    setForm((previous) => ({
      ...previous,
      [name]: type === "checkbox" ? checked : value,
    }));
  };

  const uploadProductImage = async () => {
    if (!imageFile) return form.image_url || null;

    const cloudName = import.meta.env.VITE_CLOUDINARY_CLOUD_NAME;
    const uploadPreset = import.meta.env.VITE_CLOUDINARY_UPLOAD_PRESET;

    if (!cloudName || !uploadPreset) {
      throw new Error("Cloudinary settings are missing from your .env file.");
    }

    const allowedTypes = ["image/jpeg", "image/png", "image/webp"];

    if (!allowedTypes.includes(imageFile.type)) {
      throw new Error("Please select a JPG, PNG or WebP image.");
    }

    if (imageFile.size > 5 * 1024 * 1024) {
      throw new Error("Product image must be smaller than 5 MB.");
    }

    setUploading(true);

    try {
      const body = new FormData();
      body.append("file", imageFile);
      body.append("upload_preset", uploadPreset);
      body.append("folder", "smart-inventory/products");

      const response = await fetch(
        `https://api.cloudinary.com/v1_1/${cloudName}/image/upload`,
        { method: "POST", body }
      );

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.error?.message || "Image upload failed.");
      }

      return result.secure_url;
    } finally {
      setUploading(false);
    }
  };

  const handleSaveProduct = async (event) => {
    event.preventDefault();
    setError("");
    setSuccess("");

    if (!businessId) {
      setError("Business information is unavailable.");
      return;
    }

    if (!form.product_name.trim() || !form.sku.trim()) {
      setError("Product name and   SKU (Stock Keeping Unit) are required.");
      return;
    }

    const numericFields = [
      ["Purchase price", form.purchase_price],
      ["Selling price", form.selling_price],
      ["Quantity", form.quantity],
      ["Reorder level", form.reorder_level],
    ];

    for (const [label, value] of numericFields) {
      if (value === "" || !Number.isFinite(Number(value)) || Number(value) < 0) {
        setError(`${label} must be a valid non-negative number.`);
        return;
      }
    }

    setSaving(true);

    try {
      const imageUrl = await uploadProductImage();

      const productData = {
        business_id: businessId,
        product_name: form.product_name.trim(),
        sku: form.sku.trim(),
        barcode: form.barcode.trim() || null,
        category: form.category.trim() || null,
        supplier: form.supplier.trim() || null,
        purchase_price: Number(form.purchase_price),
        selling_price: Number(form.selling_price),
        quantity: Number(form.quantity),
        reorder_level: Number(form.reorder_level),
        image_url: imageUrl,
        is_active: Boolean(form.is_active),
        updated_at: new Date().toISOString(),
      };

      let response;

      if (modalMode === "edit" && selectedProduct) {
        response = await supabase
          .from("products")
          .update(productData)
          .eq("id", selectedProduct.id)
          .eq("business_id", businessId);
      } else {
        response = await supabase.from("products").insert(productData);
      }

      if (response.error) throw response.error;

      await loadProducts(businessId);
      setModalOpen(false);
      setSuccess(
        modalMode === "edit"
          ? "Product updated successfully."
          : "Product added successfully."
      );
    } catch (err) {
      console.error("Product save error:", err);
      setError(
        err.code === "23505"
          ? "This SKU or barcode is already used by another product."
          : err.message || "Unable to save product."
      );
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteProduct = async (product) => {
    if (!isAdmin) return;

    const confirmed = window.confirm(
      `Delete "${product.product_name}"? This action cannot be undone.`
    );

    if (!confirmed) return;

    setError("");
    setSuccess("");

    const { error: deleteError } = await supabase
      .from("products")
      .delete()
      .eq("id", product.id)
      .eq("business_id", businessId);

    if (deleteError) {
      setError(deleteError.message || "Unable to delete product.");
      return;
    }

    await loadProducts(businessId);
    setSuccess("Product deleted successfully.");
  };

  const handleStaffStockUpdate = async (event) => {
    event.preventDefault();
    if (!selectedProduct || !businessId) return;

    const quantity = Number(form.quantity);

    if (!Number.isInteger(quantity) || quantity < 0) {
      setError("Quantity must be a whole number of zero or more.");
      return;
    }

    setSaving(true);
    setError("");

    try {
      const { error: updateError } = await supabase
        .from("products")
        .update({ quantity })
        .eq("id", selectedProduct.id)
        .eq("business_id", businessId);

      if (updateError) throw updateError;

      await loadProducts(businessId);
      setModalOpen(false);
      setSuccess("Stock quantity updated successfully.");
    } catch (err) {
      setError(err.message || "Unable to update stock.");
    } finally {
      setSaving(false);
    }
  };

  const imagePreview = imageFile
    ? URL.createObjectURL(imageFile)
    : form.image_url;

  if (loading) {
    return (
      <div className="flex min-h-[400px] items-center justify-center">
        <RefreshCw className="animate-spin text-blue-600" size={30} />
        <span className="ml-3 muted-text">Loading products...</span>
      </div>
    );
  }

  return (
    <div className="space-y-6 pb-8">
      {/* PAGE HEADER */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-[var(--text)]">
            Products Management
          </h1>
          <p className="mt-1 text-sm muted-text">
            Manage your product catalogue, prices and stock availability.
          </p>
        </div>

        <div className="flex gap-2">
          <button
            onClick={() => initializePage()}
            className="flex items-center justify-center gap-2 rounded-xl border border-[var(--border)] px-4 py-2.5 text-sm font-medium text-[var(--text)] hover:bg-[var(--surface-secondary)]"
          >
            <RefreshCw size={16} />
            Refresh
          </button>

          {isAdmin && (
            <button
              onClick={openAddModal}
              className="flex items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-700"
            >
              <Plus size={18} />
              Add Product
            </button>
          )}
        </div>
      </div>

      {/* MESSAGES */}
      {error && !modalOpen && (
        <div className="flex items-start gap-2 rounded-xl border border-red-500/30 bg-red-500/10 p-3 text-sm text-red-600">
          <AlertTriangle size={18} />
          {error}
        </div>
      )}

      {success && (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3 text-sm text-emerald-600">
          <CheckCircle2 size={18} />
          {success}
          <button
            onClick={() => setSuccess("")}
            className="ml-auto"
            aria-label="Dismiss message"
          >
            <X size={16} />
          </button>
        </div>
      )}

      {/* OVERVIEW */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <OverviewCard
          title="Total Products"
          value={overview.total}
          description="All products in your catalogue"
          icon={Package}
          color="bg-blue-500/10 text-blue-600"
        />
        <OverviewCard
          title="Active Products"
          value={overview.active}
          description="Products currently active"
          icon={CheckCircle2}
          color="bg-emerald-500/10 text-emerald-600"
        />
        <OverviewCard
          title="Low Stock"
          value={overview.low}
          description="Products at or below reorder level"
          icon={AlertTriangle}
          color="bg-amber-500/10 text-amber-600"
        />
        <OverviewCard
          title="Out of Stock"
          value={overview.out}
          description="Active products with zero stock"
          icon={XCircle}
          color="bg-red-500/10 text-red-600"
        />
      </div>

      {/* SEARCH AND FILTERS */}
      <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4">
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-4">
          <div className="relative">
            <Search
              size={18}
              className="absolute left-3 top-1/2 -translate-y-1/2 muted-text"
            />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search product name or SKU..."
              className="form-input w-full pl-10"
            />
          </div>

          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="form-input"
          >
            <option value="all">All Categories</option>
            {categories.map((category) => (
              <option key={category} value={category}>
                {category}
              </option>
            ))}
          </select>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="form-input"
          >
            <option value="all">All Stock Statuses</option>
            <option value="Active">Active</option>
            <option value="Low Stock">Low Stock</option>
            <option value="Out of Stock">Out of Stock</option>
            <option value="Inactive">Inactive</option>
          </select>

          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value)}
            className="form-input"
          >
            <option value="newest">Newest First</option>
            <option value="oldest">Oldest First</option>
            <option value="name">Product Name</option>
            <option value="price_high">Price: High to Low</option>
            <option value="price_low">Price: Low to High</option>
            <option value="stock_high">Stock: High to Low</option>
            <option value="stock_low">Stock: Low to High</option>
          </select>
        </div>

        <div className="mt-3 flex items-center justify-between text-xs muted-text">
          <span>{filteredProducts.length} products found</span>
          <span className="capitalize">
            Your role: {role.replace("_", " ") || "Unknown"}
          </span>
        </div>
      </div>

      {/* PRODUCT TABLE */}
      <div className="overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--surface)]">
        <div className="flex items-center justify-between border-b border-[var(--border)] p-4">
          <div className="flex items-center gap-2">
            <Boxes size={19} className="text-blue-600" />
            <h2 className="font-semibold text-[var(--text)]">
              Product Catalogue
            </h2>
          </div>
          <span className="text-xs muted-text">
            Page {currentPage} of {totalPages}
          </span>
        </div>

        {paginatedProducts.length === 0 ? (
          <div className="flex flex-col items-center justify-center px-4 py-16 text-center">
            <div className="rounded-2xl bg-blue-500/10 p-4 text-blue-600">
              <Package size={32} />
            </div>
            <h3 className="mt-4 font-semibold text-[var(--text)]">
              No products found
            </h3>
            <p className="mt-1 max-w-sm text-sm muted-text">
              {products.length === 0
                ? "Your product catalogue is empty. Add your first product to get started."
                : "Try changing your search or filter settings."}
            </p>
            {isAdmin && products.length === 0 && (
              <button
                onClick={openAddModal}
                className="mt-4 rounded-xl bg-blue-600 px-4 py-2 text-sm font-semibold text-white"
              >
                Add Your First Product
              </button>
            )}
          </div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[950px] text-left">
                <thead className="bg-[var(--surface-secondary)] text-xs uppercase muted-text">
                  <tr>
                    <th className="px-4 py-4">Product</th>
                    <th className="px-4 py-4">SKU</th>
                    <th className="px-4 py-4">Category</th>
                    <th className="px-4 py-4">Purchase Price</th>
                    <th className="px-4 py-4">Selling Price</th>
                    <th className="px-4 py-4">Available Stock</th>
                    <th className="px-4 py-4">Status</th>
                    <th className="px-4 py-4 text-right">Actions</th>
                  </tr>
                </thead>

                <tbody className="divide-y divide-[var(--border)]">
                  {paginatedProducts.map((product) => (
                    <tr
                      key={product.id}
                      className="text-sm hover:bg-[var(--surface-secondary)]"
                    >
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-3">
                          {product.image_url ? (
                            <img
                              src={product.image_url}
                              alt={product.product_name}
                              className="h-11 w-11 rounded-xl border border-[var(--border)] object-cover"
                            />
                          ) : (
                            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-blue-500/10 text-blue-600">
                              <Package size={20} />
                            </div>
                          )}
                          <div>
                            <p className="font-semibold text-[var(--text)]">
                              {product.product_name}
                            </p>
                            <p className="text-xs muted-text">
                              {product.barcode || "No barcode"}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3 font-medium text-[var(--text)]">
                        {product.sku}
                      </td>
                      <td className="px-4 py-3 muted-text">
                        {product.category || "Uncategorized"}
                      </td>
                      <td className="px-4 py-3 text-[var(--text)]">
                        {money(product.purchase_price)}
                      </td>
                      <td className="px-4 py-3 font-semibold text-[var(--text)]">
                        {money(product.selling_price)}
                      </td>
                      <td className="px-4 py-3 font-semibold text-[var(--text)]">
                        {product.quantity}
                        <span className="ml-1 text-xs font-normal muted-text">
                          units
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <StatusBadge status={getStockStatus(product)} />
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex justify-end gap-1">
                          <button
                            onClick={() => openViewModal(product)}
                            title="View product"
                            className="rounded-lg p-2 text-blue-600 hover:bg-blue-500/10"
                          >
                            <Eye size={17} />
                          </button>

                          {isAdmin && (
                            <>
                              <button
                                onClick={() => openEditModal(product)}
                                title="Edit product"
                                className="rounded-lg p-2 text-amber-600 hover:bg-amber-500/10"
                              >
                                <Pencil size={17} />
                              </button>
                              <button
                                onClick={() => handleDeleteProduct(product)}
                                title="Delete product"
                                className="rounded-lg p-2 text-red-600 hover:bg-red-500/10"
                              >
                                <Trash2 size={17} />
                              </button>
                            </>
                          )}

                          {!isAdmin && canUpdateStock && (
                            <button
                              onClick={() => {
                                setSelectedProduct(product);
                                setForm({
                                  ...emptyForm,
                                  quantity: String(product.quantity),
                                });
                                setModalMode("stock");
                                setModalOpen(true);
                                setError("");
                              }}
                              title="Update stock"
                              className="rounded-lg p-2 text-emerald-600 hover:bg-emerald-500/10"
                            >
                              <Pencil size={17} />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* PAGINATION */}
            <div className="flex flex-col gap-3 border-t border-[var(--border)] px-4 py-4 sm:flex-row sm:items-center sm:justify-between">
              <p className="text-xs muted-text">
                Showing {(currentPage - 1) * PAGE_SIZE + 1}–{" "}
                {Math.min(currentPage * PAGE_SIZE, filteredProducts.length)} of{" "}
                {filteredProducts.length} products
              </p>

              <div className="flex items-center gap-2">
                <button
                  disabled={currentPage === 1}
                  onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                  className="rounded-lg border border-[var(--border)] p-2 text-[var(--text)] disabled:opacity-40"
                >
                  <ChevronLeft size={17} />
                </button>
                <span className="px-2 text-sm text-[var(--text)]">
                  {currentPage} / {totalPages}
                </span>
                <button
                  disabled={currentPage === totalPages}
                  onClick={() =>
                    setCurrentPage((p) => Math.min(totalPages, p + 1))
                  }
                  className="rounded-lg border border-[var(--border)] p-2 text-[var(--text)] disabled:opacity-40"
                >
                  <ChevronRight size={17} />
                </button>
              </div>
            </div>
          </>
        )}
      </div>

      {/* PRODUCT MODAL */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-3 backdrop-blur-sm"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) closeModal();
          }}
        >
          <div className="max-h-[94vh] w-full max-w-3xl overflow-y-auto rounded-2xl border border-[var(--border)] bg-[var(--surface)] shadow-2xl">
            <div className="sticky top-0 z-10 flex items-center justify-between border-b border-[var(--border)] bg-[var(--surface)] px-5 py-4">
              <div>
                <h2 className="text-lg font-bold text-[var(--text)]">
                  {modalMode === "add"
                    ? "Add New Product"
                    : modalMode === "edit"
                    ? "Edit Product"
                    : modalMode === "stock"
                    ? "Update Stock"
                    : "Product Details"}
                </h2>
                <p className="mt-1 text-xs muted-text">
                  {modalMode === "view"
                    ? "Product information and stock details"
                    : "Enter the product information below"}
                </p>
              </div>
              <button
                onClick={closeModal}
                className="rounded-lg p-2 muted-text hover:bg-[var(--surface-secondary)]"
              >
                <X size={20} />
              </button>
            </div>

            {modalMode === "view" && selectedProduct ? (
              <div className="space-y-5 p-5">
                <div className="flex flex-col gap-5 sm:flex-row">
                  {selectedProduct.image_url ? (
                    <img
                      src={selectedProduct.image_url}
                      alt={selectedProduct.product_name}
                      className="h-40 w-full rounded-xl border border-[var(--border)] object-cover sm:w-40"
                    />
                  ) : (
                    <div className="flex h-40 w-full items-center justify-center rounded-xl bg-blue-500/10 text-blue-600 sm:w-40">
                      <Package size={45} />
                    </div>
                  )}
                  <div className="space-y-2">
                    <h3 className="text-xl font-bold text-[var(--text)]">
                      {selectedProduct.product_name}
                    </h3>
                    <p className="text-sm muted-text">
                       SKU (Stock Keeping Unit): {selectedProduct.sku}
                    </p>
                    <StatusBadge status={getStockStatus(selectedProduct)} />
                    <p className="text-sm muted-text">
                      Barcode: {selectedProduct.barcode || "Not provided"}
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  {[
                    ["Category", selectedProduct.category || "Not specified"],
                    ["Supplier", selectedProduct.supplier || "Not specified"],
                    ["Purchase Price", money(selectedProduct.purchase_price)],
                    ["Selling Price", money(selectedProduct.selling_price)],
                    ["Available Quantity", selectedProduct.quantity],
                    ["Reorder Level", selectedProduct.reorder_level],
                  ].map(([label, value]) => (
                    <div
                      key={label}
                      className="rounded-xl border border-[var(--border)] p-3"
                    >
                      <p className="text-xs muted-text">{label}</p>
                      <p className="mt-1 font-semibold text-[var(--text)]">
                        {value}
                      </p>
                    </div>
                  ))}
                </div>
                <button
                  onClick={closeModal}
                  className="secondary-button w-full"
                >
                  Close
                </button>
              </div>
            ) : modalMode === "stock" ? (
              <form onSubmit={handleStaffStockUpdate} className="space-y-5 p-5">
                <div className="rounded-xl bg-[var(--surface-secondary)] p-4">
                  <p className="font-semibold text-[var(--text)]">
                    {selectedProduct?.product_name}
                  </p>
                  <p className="mt-1 text-xs muted-text">
                    SKU: {selectedProduct?.sku} · Current stock:{" "}
                    {selectedProduct?.quantity}
                  </p>
                </div>

                <label className="block">
                  <span className="mb-2 block text-sm font-medium text-[var(--text)]">
                    New Available Quantity
                  </span>
                  <input
                    type="number"
                    min="0"
                    step="1"
                    name="quantity"
                    value={form.quantity}
                    onChange={updateField}
                    required
                    className="form-input w-full"
                  />
                </label>

                {error && (
                  <p className="rounded-lg bg-red-500/10 p-3 text-sm text-red-600">
                    {error}
                  </p>
                )}

                <button
                  disabled={saving}
                  className="w-full rounded-xl bg-blue-600 px-4 py-3 font-semibold text-white disabled:opacity-50"
                >
                  {saving ? "Updating..." : "Update Stock"}
                </button>
              </form>
            ) : (
              <form onSubmit={handleSaveProduct} className="space-y-5 p-5">
                {/* IMAGE UPLOAD */}
                <div>
                  <label className="mb-2 block text-sm font-semibold text-[var(--text)]">
                    Product Image
                  </label>

                  <div className="flex flex-col items-center gap-4 rounded-xl border border-dashed border-[var(--border)] p-4 sm:flex-row">
                    {imagePreview ? (
                      <img
                        src={imagePreview}
                        alt="Product preview"
                        className="h-28 w-28 rounded-xl border border-[var(--border)] object-cover"
                      />
                    ) : (
                      <div className="flex h-28 w-28 items-center justify-center rounded-xl bg-blue-500/10 text-blue-600">
                        <ImagePlus size={35} />
                      </div>
                    )}

                    <div>
                      <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-[var(--border)] px-4 py-2 text-sm font-medium text-[var(--text)] hover:bg-[var(--surface-secondary)]">
                        <Upload size={16} />
                        Choose Image
                        <input
                          type="file"
                          accept="image/png,image/jpeg,image/webp"
                          className="hidden"
                          onChange={(e) =>
                            setImageFile(e.target.files?.[0] || null)
                          }
                        />
                      </label>
                      <p className="mt-2 text-xs muted-text">
                        JPG, PNG or WebP. Maximum 5 MB.
                      </p>
                      {imageFile && (
                        <button
                          type="button"
                          onClick={() => setImageFile(null)}
                          className="mt-2 text-xs text-red-500"
                        >
                          Remove selected image
                        </button>
                      )}
                    </div>
                  </div>
                </div>

                {/* PRODUCT INFORMATION */}
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <label className="block">
                    <span className="mb-2 block text-sm font-medium text-[var(--text)]">
                      Product Name *
                    </span>
                    <input
                      name="product_name"
                      value={form.product_name}
                      onChange={updateField}
                      required
                      placeholder="Enter product name"
                      className="form-input w-full"
                    />
                  </label>

                  <label className="block">
                    <span className="mb-2 block text-sm font-medium text-[var(--text)]">
                       SKU (Stock Keeping Unit) *
                    </span>
                    <input
                      name="sku"
                      value={form.sku}
                      onChange={updateField}
                      required
                      placeholder="e.g. PRD-001"
                      className="form-input w-full"
                    />
                  </label>

                  <label className="block">
                    <span className="mb-2 block text-sm font-medium text-[var(--text)]">
                      Barcode
                    </span>
                    <input
                      name="barcode"
                      value={form.barcode}
                      onChange={updateField}
                      placeholder="Enter barcode"
                      className="form-input w-full"
                    />
                  </label>

                  <label className="block">
                    <span className="mb-2 block text-sm font-medium text-[var(--text)]">
                      Category
                    </span>
                    <input
                      name="category"
                      value={form.category}
                      onChange={updateField}
                      list="product-categories"
                      placeholder="e.g. Electronics"
                      className="form-input w-full"
                    />
                    <datalist id="product-categories">
                      {categories.map((category) => (
                        <option key={category} value={category} />
                      ))}
                    </datalist>
                  </label>

                  <label className="block sm:col-span-2">
                    <span className="mb-2 block text-sm font-medium text-[var(--text)]">
                      Supplier
                    </span>
                    <input
                      name="supplier"
                      value={form.supplier}
                      onChange={updateField}
                      placeholder="Enter supplier name"
                      className="form-input w-full"
                    />
                  </label>

                  <label className="block">
                    <span className="mb-2 block text-sm font-medium text-[var(--text)]">
                      Purchase Price (LKR) *
                    </span>
                    <input
                      type="number"
                      name="purchase_price"
                      min="0"
                      step="0.01"
                      value={form.purchase_price}
                      onChange={updateField}
                      required
                      className="form-input w-full"
                    />
                  </label>

                  <label className="block">
                    <span className="mb-2 block text-sm font-medium text-[var(--text)]">
                      Selling Price (LKR) *
                    </span>
                    <input
                      type="number"
                      name="selling_price"
                      min="0"
                      step="0.01"
                      value={form.selling_price}
                      onChange={updateField}
                      required
                      className="form-input w-full"
                    />
                  </label>

                  <label className="block">
                    <span className="mb-2 block text-sm font-medium text-[var(--text)]">
                      Available Quantity *
                    </span>
                    <input
                      type="number"
                      name="quantity"
                      min="0"
                      step="1"
                      value={form.quantity}
                      onChange={updateField}
                      required
                      className="form-input w-full"
                    />
                  </label>

                  <label className="block">
                    <span className="mb-2 block text-sm font-medium text-[var(--text)]">
                      Reorder Level *
                    </span>
                    <input
                      type="number"
                      name="reorder_level"
                      min="0"
                      step="1"
                      value={form.reorder_level}
                      onChange={updateField}
                      required
                      className="form-input w-full"
                    />
                  </label>
                </div>

                <label className="flex items-center gap-3 rounded-xl border border-[var(--border)] p-3">
                  <input
                    type="checkbox"
                    name="is_active"
                    checked={Boolean(form.is_active)}
                    onChange={updateField}
                    className="h-4 w-4 accent-blue-600"
                  />
                  <span className="text-sm font-medium text-[var(--text)]">
                    Product is active
                  </span>
                </label>

                {error && (
                  <div className="rounded-xl bg-red-500/10 p-3 text-sm text-red-600">
                    {error}
                  </div>
                )}

                <div className="flex flex-col-reverse gap-3 border-t border-[var(--border)] pt-4 sm:flex-row sm:justify-end">
                  <button
                    type="button"
                    onClick={closeModal}
                    className="secondary-button"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={saving || uploading}
                    className="rounded-xl bg-blue-600 px-6 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
                  >
                    {uploading
                      ? "Uploading image..."
                      : saving
                      ? "Saving..."
                      : modalMode === "edit"
                      ? "Save Changes"
                      : "Add Product"}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
