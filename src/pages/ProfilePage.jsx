import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  User,
  Mail,
  Building2,
  ShieldCheck,
  Camera,
  Save,
  Trash2,
  LoaderCircle,
  AlertTriangle,
  ArrowLeft,
} from "lucide-react";

import { supabase } from "../lib/supabase";
import PageHeader from "../components/common/PageHeader";
import Card from "../components/common/Card";

function ProfilePage() {
  const navigate = useNavigate();
  const fileInputRef = useRef(null);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const [user, setUser] = useState(null);

  const [form, setForm] = useState({
    full_name: "",
    company_name: "",
    avatar_url: "",
    role: "inventory_staff",
  });

  const [message, setMessage] = useState({
    type: "",
    text: "",
  });

  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [deleteConfirmation, setDeleteConfirmation] = useState("");

  useEffect(() => {
    loadProfile();
  }, []);

  async function loadProfile() {
    setLoading(true);
    setMessage({ type: "", text: "" });

    try {
      const {
        data: { user: currentUser },
        error: authError,
      } = await supabase.auth.getUser();

      if (authError) throw authError;

      if (!currentUser) {
        navigate("/login", { replace: true });
        return;
      }

      setUser(currentUser);

      const { data, error } = await supabase
        .from("profiles")
        .select("full_name, company_name, role, avatar_url")
        .eq("id", currentUser.id)
        .single();

      if (error) throw error;

      setForm({
        full_name: data.full_name || "",
        company_name: data.company_name || "",
        avatar_url: data.avatar_url || "",
        role: data.role || "inventory_staff",
      });
    } catch (error) {
      console.error("Profile loading error:", error);

      setMessage({
        type: "error",
        text: error.message || "Unable to load your profile.",
      });
    } finally {
      setLoading(false);
    }
  }

  function handleChange(event) {
    const { name, value } = event.target;

    setForm((previous) => ({
      ...previous,
      [name]: value,
    }));
  }

  async function handleImageUpload(event) {
    const file = event.target.files?.[0];

    if (!file) return;

    const allowedTypes = [
      "image/jpeg",
      "image/png",
      "image/webp",
    ];

    if (!allowedTypes.includes(file.type)) {
      setMessage({
        type: "error",
        text: "Please select a JPG, PNG or WebP image.",
      });

      event.target.value = "";
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      setMessage({
        type: "error",
        text: "Profile images must be smaller than 5 MB.",
      });

      event.target.value = "";
      return;
    }

    const cloudName = import.meta.env.VITE_CLOUDINARY_CLOUD_NAME;
    const uploadPreset = import.meta.env.VITE_CLOUDINARY_UPLOAD_PRESET;

    if (!cloudName || !uploadPreset) {
      setMessage({
        type: "error",
        text: "Cloudinary configuration is missing. Check your .env file.",
      });

      event.target.value = "";
      return;
    }

    setUploading(true);
    setMessage({ type: "", text: "" });

    try {
      const uploadData = new FormData();

      uploadData.append("file", file);
      uploadData.append("upload_preset", uploadPreset);
      uploadData.append("folder", "smart-inventory/profiles");

      const response = await fetch(
        `https://api.cloudinary.com/v1_1/${cloudName}/image/upload`,
        {
          method: "POST",
          body: uploadData,
        }
      );

      const result = await response.json();

      if (!response.ok) {
        throw new Error(
          result.error?.message || "Cloudinary upload failed."
        );
      }

      setForm((previous) => ({
        ...previous,
        avatar_url: result.secure_url,
      }));

      setMessage({
        type: "success",
        text: "Profile image uploaded. Save your changes to update your profile.",
      });
    } catch (error) {
      console.error("Cloudinary upload error:", error);

      setMessage({
        type: "error",
        text: error.message || "Unable to upload the image.",
      });
    } finally {
      setUploading(false);
      event.target.value = "";
    }
  }

  async function handleSave(event) {
    event.preventDefault();

    if (!form.full_name.trim() || !form.company_name.trim()) {
      setMessage({
        type: "error",
        text: "Full name and company name are required.",
      });

      return;
    }

    setSaving(true);
    setMessage({ type: "", text: "" });

    try {
      const { error } = await supabase
        .from("profiles")
        .update({
          full_name: form.full_name.trim(),
          company_name: form.company_name.trim(),
          avatar_url: form.avatar_url || null,
        })
        .eq("id", user.id);


      if (error) throw error;

      // Notify the Topbar and other components in this tab.
      window.dispatchEvent(
        new CustomEvent("profile-updated", {
          detail: {
            full_name: form.full_name.trim(),
            company_name: form.company_name.trim(),
            avatar_url: form.avatar_url || null,
          },
        })
      );

      setMessage({
        type: "success",
        text: "Your profile has been updated successfully.",
      });

    } catch (error) {
      console.error("Profile update error:", error);

      setMessage({
        type: "error",
        text: error.message || "Unable to update your profile.",
      });
    } finally {
      setSaving(false);
    }
  }

  async function handleDeleteAccount() {
    if (deleteConfirmation !== "DELETE") return;

    setDeleting(true);
    setMessage({ type: "", text: "" });

    try {
      const { data, error } = await supabase.functions.invoke(
        "delete-account"
      );

      if (error) throw error;

      if (data?.error) {
        throw new Error(data.error);
      }

      await supabase.auth.signOut();

      navigate("/", { replace: true });
    } catch (error) {
      console.error("Account deletion error:", error);

      setMessage({
        type: "error",
        text: error.message || "Unable to delete your account.",
      });

      setShowDeleteModal(false);
      setDeleteConfirmation("");
    } finally {
      setDeleting(false);
    }
  }

  if (loading) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center">
        <LoaderCircle
          size={32}
          className="animate-spin text-blue-500"
        />
      </div>
    );
  }

  return (
    <>
      <PageHeader
        title="My Profile"
        description="Manage your personal information and account settings."
      />

      <div className="max-w-4xl mx-auto space-y-6">

        {/* Profile overview */}

        <Card>
          <div className="flex flex-col sm:flex-row items-center gap-5">

            <div className="relative">
              <div className="w-28 h-28 rounded-full overflow-hidden bg-blue-500/10 border-4 border-[var(--border)] flex items-center justify-center">

                {form.avatar_url ? (
                  <img
                    src={form.avatar_url}
                    alt="Profile"
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <User
                    size={48}
                    className="text-blue-500"
                  />
                )}

              </div>

              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                disabled={uploading}
                className="absolute bottom-0 right-0 p-2 rounded-full bg-blue-600 text-white hover:bg-blue-700 disabled:opacity-50"
                title="Change profile image"
              >
                {uploading ? (
                  <LoaderCircle
                    size={16}
                    className="animate-spin"
                  />
                ) : (
                  <Camera size={16} />
                )}
              </button>

              <input
                ref={fileInputRef}
                type="file"
                accept="image/png,image/jpeg,image/webp"
                onChange={handleImageUpload}
                className="hidden"
              />
            </div>

            <div className="text-center sm:text-left">
              <h2 className="text-xl font-bold">
                {form.full_name || "Your Name"}
              </h2>

              <p className="text-sm muted-text mt-1">
                {user?.email}
              </p>

              <span className="inline-flex items-center gap-1 mt-3 px-3 py-1 rounded-full bg-blue-500/10 text-blue-500 text-xs font-semibold">
                <ShieldCheck size={14} />
                {form.role.replaceAll("_", " ")}
              </span>

              <p className="text-xs muted-text mt-2">
                JPG, PNG or WebP. Maximum file size: 5 MB.
              </p>
            </div>

          </div>
        </Card>

        {/* Messages */}

        {message.text && (
          <div
            className={`p-4 rounded-xl text-sm ${message.type === "success"
                ? "bg-green-500/10 text-green-600"
                : "bg-red-500/10 text-red-500"
              }`}
          >
            {message.text}
          </div>
        )}

        {/* Edit profile */}

        <Card>
          <div className="mb-6">
            <h3 className="font-bold text-base">
              Personal Information
            </h3>

            <p className="text-xs muted-text mt-1">
              Update your account information below.
            </p>
          </div>

          <form onSubmit={handleSave} className="space-y-5">

            <div>
              <label className="block text-sm font-semibold mb-2">
                Full Name
              </label>

              <div className="relative">
                <User
                  size={17}
                  className="absolute left-3 top-1/2 -translate-y-1/2 muted-text"
                />

                <input
                  type="text"
                  name="full_name"
                  value={form.full_name}
                  onChange={handleChange}
                  placeholder="Enter your full name"
                  className="w-full pl-10 pr-4 py-3 rounded-xl border border-[var(--border)] bg-[var(--surface-secondary)] outline-none focus:border-blue-500"
                  required
                />
              </div>
            </div>

            <div>
              <label className="block text-sm font-semibold mb-2">
                Email Address
              </label>

              <div className="relative">
                <Mail
                  size={17}
                  className="absolute left-3 top-1/2 -translate-y-1/2 muted-text"
                />

                <input
                  type="email"
                  value={user?.email || ""}
                  disabled
                  className="w-full pl-10 pr-4 py-3 rounded-xl border border-[var(--border)] bg-[var(--surface-secondary)] opacity-70 cursor-not-allowed"
                />
              </div>

              <p className="text-xs muted-text mt-2">
                Your registered email address cannot be changed here.
              </p>
            </div>

            <div>
              <label className="block text-sm font-semibold mb-2">
                Company Name
              </label>

              <div className="relative">
                <Building2
                  size={17}
                  className="absolute left-3 top-1/2 -translate-y-1/2 muted-text"
                />

                <input
                  type="text"
                  name="company_name"
                  value={form.company_name}
                  onChange={handleChange}
                  placeholder="Enter your company name"
                  className="w-full pl-10 pr-4 py-3 rounded-xl border border-[var(--border)] bg-[var(--surface-secondary)] outline-none focus:border-blue-500"
                  required
                />
              </div>
            </div>

            <div>
              <label className="block text-sm font-semibold mb-2">
                Account Role
              </label>

              <input
                type="text"
                value={form.role.replaceAll("_", " ")}
                disabled
                className="w-full px-4 py-3 rounded-xl border border-[var(--border)] bg-[var(--surface-secondary)] opacity-70 cursor-not-allowed capitalize"
              />
            </div>

            <div className="flex justify-end pt-3">
              <button
                type="submit"
                disabled={saving || uploading}
                className="flex items-center justify-center gap-2 px-6 py-3 rounded-xl bg-blue-600 text-white text-sm font-semibold hover:bg-blue-700 disabled:opacity-50"
              >
                {saving ? (
                  <LoaderCircle
                    size={17}
                    className="animate-spin"
                  />
                ) : (
                  <Save size={17} />
                )}

                {saving ? "Saving..." : "Save Changes"}
              </button>
            </div>

          </form>
        </Card>

        {/* Account deletion */}

        <Card>
          <div className="flex flex-col sm:flex-row justify-between gap-5">

            <div>
              <h3 className="font-bold text-base text-red-500">
                Delete Account
              </h3>

              <p className="text-xs muted-text mt-2 max-w-xl">
                Permanently delete your account and associated profile.
                This action cannot be undone.
              </p>
            </div>

            <button
              type="button"
              onClick={() => {
                setDeleteConfirmation("");
                setShowDeleteModal(true);
              }}
              className="flex items-center justify-center gap-2 px-5 py-3 rounded-xl border border-red-500/30 text-red-500 text-sm font-semibold hover:bg-red-500/10"
            >
              <Trash2 size={17} />
              Delete Account
            </button>

          </div>
        </Card>

      </div>

      {/* Delete confirmation modal */}

      {showDeleteModal && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">

          <div className="w-full max-w-md rounded-2xl bg-[var(--surface)] border border-[var(--border)] p-6 shadow-xl">

            <div className="flex items-center gap-3 mb-4">
              <div className="p-3 rounded-full bg-red-500/10 text-red-500">
                <AlertTriangle size={23} />
              </div>

              <h3 className="text-lg font-bold">
                Delete your account?
              </h3>
            </div>

            <p className="text-sm muted-text mb-5">
              This permanently removes your account. Type
              {" "}
              <strong>DELETE</strong>
              {" "}
              below to confirm.
            </p>

            <input
              type="text"
              value={deleteConfirmation}
              onChange={(event) =>
                setDeleteConfirmation(event.target.value)
              }
              placeholder="Type DELETE"
              className="w-full px-4 py-3 rounded-xl border border-[var(--border)] bg-[var(--surface-secondary)] outline-none focus:border-red-500 mb-5"
            />

            <div className="flex justify-end gap-3">

              <button
                type="button"
                disabled={deleting}
                onClick={() => setShowDeleteModal(false)}
                className="px-4 py-2 rounded-lg text-sm border border-[var(--border)]"
              >
                Cancel
              </button>

              <button
                type="button"
                disabled={
                  deleting || deleteConfirmation !== "DELETE"
                }
                onClick={handleDeleteAccount}
                className="px-4 py-2 rounded-lg bg-red-600 text-white text-sm font-semibold disabled:opacity-40"
              >
                {deleting ? "Deleting..." : "Delete Account"}
              </button>

            </div>

          </div>
        </div>
      )}
    </>
  );
}

export default ProfilePage;