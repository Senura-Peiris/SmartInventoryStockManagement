
import React, { useState } from "react";
import { Link, useNavigate } from "react-router-dom";

import {
    Warehouse,
    Mail,
    Lock,
    User,
    Building2,
    Eye,
    EyeOff,
    ArrowRight,
    ShieldCheck,
    Boxes,
    AlertCircle,
    CheckCircle2,
    LoaderCircle,
    KeyRound,
    Users,
    BriefcaseBusiness,
    Ticket,
} from "lucide-react";

import { supabase } from "../lib/supabase";

// ==========================================
// ROLE CONFIGURATION
// ==========================================

const ROLE_CONFIG = {
    admin: {
        label: "Admin / Shop Owner",
        description: "Create your business and manage your inventory.",
        icon: ShieldCheck,
        registerPath: "/admin/register",
        loginPath: "/admin/login",
    },

    inventory_staff: {
        label: "Inventory Staff",
        description: "Join your company's inventory team.",
        icon: Users,
        registerPath: "/staff/register",
        loginPath: "/staff/login",
    },

    manager: {
        label: "Manager",
        description: "Access your company's management workspace.",
        icon: BriefcaseBusiness,
        registerPath: "/manager/register",
        loginPath: "/manager/login",
    },
};

const VALID_ROLES = [
    "admin",
    "inventory_staff",
    "manager",
];

// ==========================================
// AUTH PAGE
// ==========================================

export default function AuthPage({
    role = "admin",
    mode = "login",
}) {
    const navigate = useNavigate();

    const isRegister = mode === "register";
    const isAdmin = role === "admin";

    const config = ROLE_CONFIG[role] || ROLE_CONFIG.admin;
    const RoleIcon = config.icon;

    // FORM STATES
    const [fullName, setFullName] = useState("");
    const [companyName, setCompanyName] = useState("");
    const [email, setEmail] = useState("");
    const [password, setPassword] = useState("");
    const [confirmPassword, setConfirmPassword] = useState("");

    // Invitation code is only entered during registration.
    const [invitationCode, setInvitationCode] = useState("");

    const [showPassword, setShowPassword] = useState(false);
    const [showConfirmPassword, setShowConfirmPassword] =
        useState(false);

    const [loading, setLoading] = useState(false);
    const [forgotLoading, setForgotLoading] = useState(false);

    const [message, setMessage] = useState("");
    const [messageType, setMessageType] = useState("error");

    // ==========================================
    // MESSAGE HANDLER
    // ==========================================

    const showMessage = (text, type = "error") => {
        setMessage(text);
        setMessageType(type);
    };

    const validateEmail = (value) =>
        /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);

    // ==========================================
    // GET EXISTING BUSINESS MEMBERSHIP
    // ==========================================

    const getMembership = async (userId) => {
        const { data, error } = await supabase
            .from("business_members")
            .select("id, business_id, user_id, role")
            .eq("user_id", userId)
            .maybeSingle();

        if (error) {
            throw error;
        }

        return data;
    };

    // ==========================================
    // REDEEM INVITATION
    // ==========================================

    const redeemInvitation = async (code) => {
        if (!code || !code.trim()) {
            throw new Error(
                "Your invitation could not be found. Please contact your administrator."
            );
        }

        const { error } = await supabase.rpc(
            "redeem_business_invitation",
            {
                p_invitation_code: code.trim(),
            }
        );

        if (error) {
            throw new Error(
                error.message || "Unable to verify your invitation."
            );
        }
    };

    // ==========================================
    // COMPLETE PENDING INVITATION
    // ==========================================

    /*
       When email verification is enabled, a Staff or Manager
       may not receive a session immediately after registration.

       Their invitation code is temporarily stored in Supabase
       user metadata during registration.

       On their first successful login:
       1. Check whether membership already exists.
       2. If not, retrieve the saved invitation code.
       3. Redeem the invitation automatically.
       4. Clear the temporary invitation metadata.

       The user does not need to enter the code again.
    */

    const completePendingInvitation = async (user) => {
        if (!user?.id) {
            throw new Error("Unable to identify your account.");
        }

        // Check if the membership was already created.
        let membership = await getMembership(user.id);

        if (membership) {
            return membership;
        }

        // No membership: check temporary registration metadata.
        const savedCode =
            user.user_metadata?.invitation_code;

        if (!savedCode) {
            throw new Error(
                "Your account is not connected to a business. Please contact your administrator."
            );
        }

        // Redeem the original registration invitation.
        await redeemInvitation(savedCode);

        // Confirm membership was created.
        membership = await getMembership(user.id);

        if (!membership) {
            throw new Error(
                "Your invitation was accepted, but your business membership could not be loaded. Please try again."
            );
        }

        // Clear the temporary code from user metadata.
        // Membership remains in business_members permanently.
        const { error: updateError } =
            await supabase.auth.updateUser({
                data: {
                    invitation_code: null,
                },
            });

        if (updateError) {
            console.warn(
                "Invitation metadata cleanup failed:",
                updateError.message
            );
        }

        return membership;
    };

    // ==========================================
    // REGISTER ACCOUNT
    // ==========================================

    const handleRegister = async (e) => {
        e.preventDefault();

        setMessage("");

        if (!VALID_ROLES.includes(role)) {
            return showMessage("Invalid registration portal.");
        }

        if (!fullName.trim()) {
            return showMessage("Please enter your full name.");
        }

        if (isAdmin && !companyName.trim()) {
            return showMessage("Please enter your company name.");
        }

        // Invitation code required only during Staff/Manager registration.
        if (!isAdmin && !invitationCode.trim()) {
            return showMessage(
                "Please enter the invitation code provided by your administrator."
            );
        }

        if (!validateEmail(email.trim())) {
            return showMessage(
                "Please enter a valid email address."
            );
        }

        if (password.length < 8) {
            return showMessage(
                "Password must contain at least 8 characters."
            );
        }

        if (password !== confirmPassword) {
            return showMessage("Your passwords do not match.");
        }

        try {
            setLoading(true);

            const registrationMetadata = {
                full_name: fullName.trim(),
                company_name: isAdmin
                    ? companyName.trim()
                    : "",
            };

            /*
               Store the invitation temporarily for Staff/Manager.
               It will be redeemed automatically after verification
               if Supabase does not create an immediate session.
            */

            if (!isAdmin) {
                registrationMetadata.invitation_code =
                    invitationCode.trim();
            }

            const { data, error } = await supabase.auth.signUp({
                email: email.trim().toLowerCase(),
                password,

                options: {
                    emailRedirectTo:
                        `${window.location.origin}${config.loginPath}`,

                    data: registrationMetadata,
                },
            });

            if (error) {
                throw error;
            }

            if (!data.user) {
                throw new Error(
                    "Unable to create your account."
                );
            }

            // ======================================
            // EMAIL VERIFICATION REQUIRED
            // ======================================

            if (!data.session) {
                showMessage(
                    isAdmin
                        ? "Your registration was submitted successfully. Please verify your email before signing in. Your business administrator membership must be created by the Supabase registration trigger."
                        : "Your registration was submitted successfully. Please verify your email. Your invitation will be processed automatically when you sign in for the first time. You will not need to enter the invitation code again.",
                    "success"
                );

                setPassword("");
                setConfirmPassword("");
                setInvitationCode("");

                return;
            }

            // ======================================
            // ADMIN REGISTRATION
            // ======================================

            if (isAdmin) {
                const membership = await getMembership(
                    data.user.id
                );

                if (
                    !membership ||
                    membership.role !== "admin"
                ) {
                    await supabase.auth.signOut();

                    throw new Error(
                        "Your account was created, but administrator membership was not created. Please check your Supabase registration trigger."
                    );
                }
            }

            // ======================================
            // STAFF / MANAGER REGISTRATION
            // ======================================

            else {
                // Redeem invitation immediately if a session exists.
                const membership = await completePendingInvitation(
                    data.user
                );

                if (membership.role !== role) {
                    await supabase.auth.signOut();

                    throw new Error(
                        "Your invitation role does not match this registration portal."
                    );
                }
            }

            showMessage(
                "Your account has been created successfully!",
                "success"
            );

            navigate("/dashboard", {
                replace: true,
            });

        } catch (error) {
            console.error("Registration error:", error);

            showMessage(
                error.message || "Registration failed."
            );

        } finally {
            setLoading(false);
        }
    };

    // ==========================================
    // LOGIN ACCOUNT
    // ==========================================

    const handleLogin = async (e) => {
        e.preventDefault();

        setMessage("");

        if (!VALID_ROLES.includes(role)) {
            return showMessage("Invalid login portal.");
        }

        if (!validateEmail(email.trim())) {
            return showMessage(
                "Please enter a valid email address."
            );
        }

        if (!password) {
            return showMessage("Please enter your password.");
        }

        try {
            setLoading(true);

            // Normal email and password authentication.
            const { data, error } =
                await supabase.auth.signInWithPassword({
                    email: email.trim().toLowerCase(),
                    password,
                });

            if (error) {
                throw error;
            }

            if (!data.session) {
                throw new Error(
                    "Unable to create a login session."
                );
            }

            // ======================================
            // LOAD MEMBERSHIP
            // ======================================

            let membership;

            if (isAdmin) {
                membership = await getMembership(
                    data.user.id
                );
            } else {
                /*
                   This function automatically handles the first login
                   after email verification if an invitation is pending.

                   On subsequent logins, the existing membership is
                   found and no invitation is redeemed again.
                */

                membership = await completePendingInvitation(
                    data.user
                );
            }

            // ======================================
            // VALIDATE MEMBERSHIP
            // ======================================

            if (!membership) {
                await supabase.auth.signOut();

                throw new Error(
                    "Your account is not connected to a business. Please contact your administrator."
                );
            }

            if (membership.role !== role) {
                await supabase.auth.signOut();

                throw new Error(
                    `This account belongs to the ${membership.role.replaceAll(
                        "_",
                        " "
                    )} portal. Please use the correct login page.`
                );
            }

            // ======================================
            // SUCCESS
            // ======================================

            navigate("/dashboard", {
                replace: true,
            });

        } catch (error) {
            console.error("Login error:", error);

            showMessage(
                error.message || "Login failed."
            );

        } finally {
            setLoading(false);
        }
    };

    // ==========================================
    // FORGOT PASSWORD
    // ==========================================

    const handleForgotPassword = async () => {
        setMessage("");

        if (!validateEmail(email.trim())) {
            return showMessage(
                "Enter your registered email address first."
            );
        }

        try {
            setForgotLoading(true);

            const { error } =
                await supabase.auth.resetPasswordForEmail(
                    email.trim().toLowerCase(),
                    {
                        redirectTo:
                            `${window.location.origin}/reset-password`,
                    }
                );

            if (error) {
                throw error;
            }

            showMessage(
                "If an account exists for that email, a password reset link will be sent.",
                "success"
            );

        } catch (error) {
            console.error("Password reset error:", error);

            showMessage(
                error.message || "Unable to send reset email."
            );

        } finally {
            setForgotLoading(false);
        }
    };

    // ==========================================
    // INPUT STYLING
    // ==========================================

    const inputClass =
        "w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] py-3.5 pl-11 pr-12 text-sm text-[var(--text)] outline-none transition placeholder:text-[var(--muted)] focus:border-blue-500 focus:ring-2 focus:ring-blue-500/15";

    // ==========================================
    // INVALID ROLE
    // ==========================================

    if (!VALID_ROLES.includes(role)) {
        return (
            <div className="flex min-h-screen items-center justify-center bg-[var(--bg)] p-6">
                <div className="text-center">
                    <h2 className="text-xl font-bold">
                        Invalid account portal
                    </h2>

                    <Link
                        to="/"
                        className="mt-4 inline-block text-blue-600"
                    >
                        Return Home
                    </Link>
                </div>
            </div>
        );
    }

    // ==========================================
    // MAIN UI
    // ==========================================

    return (
        <div className="min-h-screen bg-[var(--bg)] text-[var(--text)]">

            <div className="grid min-h-screen lg:grid-cols-2">

                {/* LEFT BRANDING SECTION */}

                <section className="relative hidden overflow-hidden bg-slate-950 p-12 text-white lg:flex lg:flex-col lg:justify-between">

                    <div className="absolute inset-0">
                        <img
                            src="https://images.unsplash.com/photo-1586528116311-ad8dd3c8310d?auto=format&fit=crop&w=1400&q=85"
                            alt="Inventory warehouse"
                            className="h-full w-full object-cover opacity-30"
                        />

                        <div className="absolute inset-0 bg-gradient-to-br from-blue-950/95 via-slate-950/90 to-indigo-950/90" />
                    </div>

                    <div className="relative z-10 flex items-center gap-3">

                        <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-blue-600">
                            <Warehouse size={27} />
                        </div>

                        <div>
                            <h1 className="text-xl font-bold">
                                Smart Inventory
                            </h1>

                            <p className="text-xs tracking-widest text-blue-300">
                                STOCK MANAGEMENT SYSTEM
                            </p>
                        </div>

                    </div>

                    <div className="relative z-10 max-w-xl">

                        <div className="mb-6 flex h-16 w-16 items-center justify-center rounded-2xl border border-blue-400/30 bg-blue-500/15 text-blue-300">
                            <Boxes size={34} />
                        </div>

                        <h2 className="text-5xl font-bold leading-tight">
                            Manage Your Inventory.

                            <span className="mt-2 block text-blue-400">
                                Make Smarter Decisions.
                            </span>
                        </h2>

                        <p className="mt-6 max-w-lg leading-8 text-slate-300">
                            Organize products, monitor stock movements,
                            manage suppliers and understand your inventory
                            performance through one centralized platform.
                        </p>

                        <div className="mt-9 space-y-5">

                            {[
                                "Centralized product management",
                                "Real-time stock monitoring",
                                "Inventory analytics and reporting",
                                "AI-powered inventory insights",
                            ].map((item) => (
                                <div
                                    key={item}
                                    className="flex items-center gap-3"
                                >
                                    <CheckCircle2
                                        size={19}
                                        className="text-blue-400"
                                    />

                                    <span className="text-sm text-slate-200">
                                        {item}
                                    </span>
                                </div>
                            ))}

                        </div>
                    </div>

                    <div className="relative z-10 flex items-center gap-2 text-xs text-slate-400">
                        <ShieldCheck size={17} />

                        Secure account authentication powered by Supabase
                    </div>

                </section>

                {/* RIGHT FORM SECTION */}

                <section className="flex items-center justify-center px-5 py-12 sm:px-10">

                    <div className="w-full max-w-md">

                        {/* MOBILE LOGO */}

                        <div className="mb-8 flex items-center gap-3 lg:hidden">

                            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-blue-600 text-white">
                                <Warehouse size={24} />
                            </div>

                            <div>
                                <h1 className="font-bold">
                                    Smart Inventory
                                </h1>

                                <p className="text-[10px] tracking-widest text-[var(--muted)]">
                                    STOCK MANAGEMENT SYSTEM
                                </p>
                            </div>

                        </div>

                        {/* ROLE IDENTIFICATION */}

                        <div className="mb-6 flex items-center gap-3 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4">

                            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-blue-600/10 text-blue-600">
                                <RoleIcon size={25} />
                            </div>

                            <div>
                                <p className="text-xs font-semibold uppercase tracking-wider text-[var(--muted)]">
                                    Selected account portal
                                </p>

                                <h3 className="font-bold">
                                    {config.label}
                                </h3>

                                <p className="mt-0.5 text-xs text-[var(--muted)]">
                                    {config.description}
                                </p>
                            </div>

                        </div>

                        {/* PAGE HEADING */}

                        <div className="mb-8">

                            <div className="mb-3 inline-flex rounded-full bg-blue-600/10 px-3 py-1.5 text-xs font-bold uppercase tracking-wider text-blue-600">
                                {isRegister
                                    ? "Create Account"
                                    : "Welcome Back"}
                            </div>

                            <h2 className="text-3xl font-bold">
                                {isRegister
                                    ? "Create your account"
                                    : "Sign in to your account"}
                            </h2>

                            <p className="mt-3 text-sm leading-6 text-[var(--muted)]">
                                {isRegister
                                    ? isAdmin
                                        ? "Register your administrator account and create your business."
                                        : "Register using the one-time invitation provided by your business administrator."
                                    : "Enter your account details to access your inventory workspace."}
                            </p>

                        </div>

                        {/* MESSAGE */}

                        {message && (
                            <div
                                role="alert"
                                className={`mb-6 flex items-start gap-3 rounded-xl border p-4 text-sm ${messageType === "success"
                                        ? "border-green-500/30 bg-green-500/10 text-green-700 dark:text-green-400"
                                        : "border-red-500/30 bg-red-500/10 text-red-600 dark:text-red-400"
                                    }`}
                            >

                                {messageType === "success" ? (
                                    <CheckCircle2
                                        size={19}
                                        className="mt-0.5 shrink-0"
                                    />
                                ) : (
                                    <AlertCircle
                                        size={19}
                                        className="mt-0.5 shrink-0"
                                    />
                                )}

                                <span>{message}</span>

                            </div>
                        )}

                        {/* AUTH FORM */}

                        <form
                            onSubmit={
                                isRegister
                                    ? handleRegister
                                    : handleLogin
                            }
                            className="space-y-5"
                        >

                            {/* FULL NAME */}

                            {isRegister && (
                                <div>

                                    <label
                                        htmlFor="fullName"
                                        className="mb-2 block text-sm font-semibold"
                                    >
                                        Full Name
                                    </label>

                                    <div className="relative">

                                        <User
                                            size={18}
                                            className="absolute left-4 top-1/2 -translate-y-1/2 text-[var(--muted)]"
                                        />

                                        <input
                                            id="fullName"
                                            name="fullName"
                                            type="text"
                                            value={fullName}
                                            onChange={(e) =>
                                                setFullName(e.target.value)
                                            }
                                            placeholder="Enter your full name"
                                            className={inputClass}
                                            autoComplete="name"
                                            required
                                        />

                                    </div>

                                </div>
                            )}

                            {/* COMPANY NAME - ADMIN ONLY */}

                            {isRegister && isAdmin && (
                                <div>

                                    <label
                                        htmlFor="companyName"
                                        className="mb-2 block text-sm font-semibold"
                                    >
                                        Company Name
                                    </label>

                                    <div className="relative">

                                        <Building2
                                            size={18}
                                            className="absolute left-4 top-1/2 -translate-y-1/2 text-[var(--muted)]"
                                        />

                                        <input
                                            id="companyName"
                                            name="companyName"
                                            type="text"
                                            value={companyName}
                                            onChange={(e) =>
                                                setCompanyName(e.target.value)
                                            }
                                            placeholder="Enter your company name"
                                            className={inputClass}
                                            autoComplete="organization"
                                            required
                                        />

                                    </div>

                                </div>
                            )}

                            {/* INVITATION CODE */}
                            {/* REGISTRATION ONLY - STAFF AND MANAGER */}

                            {isRegister && !isAdmin && (
                                <div>

                                    <label
                                        htmlFor="invitationCode"
                                        className="mb-2 block text-sm font-semibold"
                                    >
                                        Business Invitation Code
                                    </label>

                                    <div className="relative">

                                        <Ticket
                                            size={18}
                                            className="absolute left-4 top-1/2 -translate-y-1/2 text-[var(--muted)]"
                                        />

                                        <input
                                            id="invitationCode"
                                            name="invitationCode"
                                            type="text"
                                            value={invitationCode}
                                            onChange={(e) =>
                                                setInvitationCode(
                                                    e.target.value.toUpperCase()
                                                )
                                            }
                                            placeholder="Enter your invitation code"
                                            className={inputClass}
                                            autoComplete="off"
                                            required
                                        />

                                    </div>

                                    <p className="mt-2 text-xs text-[var(--muted)]">
                                        This code is required only for your first registration. You will not need it again when logging in.
                                    </p>

                                </div>
                            )}

                            {/* EMAIL */}

                            <div>

                                <label
                                    htmlFor="email"
                                    className="mb-2 block text-sm font-semibold"
                                >
                                    Email Address
                                </label>

                                <div className="relative">

                                    <Mail
                                        size={18}
                                        className="absolute left-4 top-1/2 -translate-y-1/2 text-[var(--muted)]"
                                    />

                                    <input
                                        id="email"
                                        name="email"
                                        type="email"
                                        value={email}
                                        onChange={(e) =>
                                            setEmail(e.target.value)
                                        }
                                        placeholder="name@example.com"
                                        className={inputClass}
                                        autoComplete="email"
                                        required
                                    />

                                </div>

                            </div>

                            {/* PASSWORD */}

                            <div>

                                <label
                                    htmlFor="password"
                                    className="mb-2 block text-sm font-semibold"
                                >
                                    Password
                                </label>

                                <div className="relative">

                                    <Lock
                                        size={18}
                                        className="absolute left-4 top-1/2 -translate-y-1/2 text-[var(--muted)]"
                                    />

                                    <input
                                        id="password"
                                        name="password"
                                        type={
                                            showPassword
                                                ? "text"
                                                : "password"
                                        }
                                        value={password}
                                        onChange={(e) =>
                                            setPassword(e.target.value)
                                        }
                                        placeholder="Enter your password"
                                        className={inputClass}
                                        autoComplete={
                                            isRegister
                                                ? "new-password"
                                                : "current-password"
                                        }
                                        minLength={8}
                                        required
                                    />

                                    <button
                                        type="button"
                                        onClick={() =>
                                            setShowPassword(!showPassword)
                                        }
                                        aria-label={
                                            showPassword
                                                ? "Hide password"
                                                : "Show password"
                                        }
                                        className="absolute right-4 top-1/2 -translate-y-1/2 text-[var(--muted)] hover:text-blue-600"
                                    >
                                        {showPassword ? (
                                            <EyeOff size={19} />
                                        ) : (
                                            <Eye size={19} />
                                        )}
                                    </button>

                                </div>

                                {isRegister && (
                                    <p className="mt-2 text-xs text-[var(--muted)]">
                                        Use at least 8 characters.
                                    </p>
                                )}

                            </div>

                            {/* CONFIRM PASSWORD */}

                            {isRegister && (
                                <div>

                                    <label
                                        htmlFor="confirmPassword"
                                        className="mb-2 block text-sm font-semibold"
                                    >
                                        Confirm Password
                                    </label>

                                    <div className="relative">

                                        <KeyRound
                                            size={18}
                                            className="absolute left-4 top-1/2 -translate-y-1/2 text-[var(--muted)]"
                                        />

                                        <input
                                            id="confirmPassword"
                                            name="confirmPassword"
                                            type={
                                                showConfirmPassword
                                                    ? "text"
                                                    : "password"
                                            }
                                            value={confirmPassword}
                                            onChange={(e) =>
                                                setConfirmPassword(
                                                    e.target.value
                                                )
                                            }
                                            placeholder="Confirm your password"
                                            className={inputClass}
                                            autoComplete="new-password"
                                            minLength={8}
                                            required
                                        />

                                        <button
                                            type="button"
                                            onClick={() =>
                                                setShowConfirmPassword(
                                                    !showConfirmPassword
                                                )
                                            }
                                            aria-label={
                                                showConfirmPassword
                                                    ? "Hide confirm password"
                                                    : "Show confirm password"
                                            }
                                            className="absolute right-4 top-1/2 -translate-y-1/2 text-[var(--muted)] hover:text-blue-600"
                                        >
                                            {showConfirmPassword ? (
                                                <EyeOff size={19} />
                                            ) : (
                                                <Eye size={19} />
                                            )}
                                        </button>

                                    </div>

                                </div>
                            )}

                            {/* FORGOT PASSWORD */}

                            {!isRegister && (
                                <div className="flex justify-end">

                                    <button
                                        type="button"
                                        onClick={handleForgotPassword}
                                        disabled={forgotLoading}
                                        className="text-sm font-semibold text-blue-600 hover:text-blue-700 disabled:opacity-50"
                                    >
                                        {forgotLoading
                                            ? "Sending reset link..."
                                            : "Forgot password?"}
                                    </button>

                                </div>
                            )}

                            {/* SUBMIT BUTTON */}

                            <button
                                type="submit"
                                disabled={loading}
                                className="flex w-full items-center justify-center gap-3 rounded-xl bg-blue-600 py-4 font-bold text-white shadow-lg shadow-blue-600/20 transition hover:-translate-y-0.5 hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60"
                            >

                                {loading ? (
                                    <>
                                        <LoaderCircle
                                            size={19}
                                            className="animate-spin"
                                        />

                                        Please wait...
                                    </>
                                ) : (
                                    <>
                                        {isRegister
                                            ? "Create Account"
                                            : "Sign In"}

                                        <ArrowRight size={19} />
                                    </>
                                )}

                            </button>

                        </form>

                        {/* SWITCH AUTH MODE */}

                        {isAdmin && (
                            <div className="mt-8 text-center text-sm text-[var(--muted)]">
                                {isRegister
                                    ? "Already have a business account?"
                                    : "New shop owner?"}{" "}

                                <Link
                                    to={
                                        isRegister
                                            ? "/admin/login"
                                            : "/admin/register"
                                    }
                                    className="font-bold text-blue-600 hover:underline"
                                >
                                    {isRegister
                                        ? "Sign In"
                                        : "Create Business Account"}
                                </Link>
                            </div>
                        )}

                        {/* OTHER PORTALS */}

                        <div className="mt-6 rounded-xl border border-[var(--border)] p-4">

                            <p className="mb-3 text-center text-xs font-semibold uppercase tracking-wider text-[var(--muted)]">
                                Other account portals
                            </p>

                            <div className="flex flex-wrap justify-center gap-2">

                                {Object.entries(ROLE_CONFIG)
                                    .filter(([key]) => key !== role)
                                    .map(([key, item]) => (
                                        <Link
                                            key={key}
                                            to={item.loginPath}
                                            className="rounded-lg border border-[var(--border)] px-3 py-2 text-xs font-semibold transition hover:border-blue-500 hover:text-blue-600"
                                        >
                                            {item.label} Login
                                        </Link>
                                    ))}

                            </div>

                        </div>

                        {/* BACK HOME */}

                        <div className="mt-8 border-t border-[var(--border)] pt-6 text-center">

                            <Link
                                to="/"
                                className="text-sm font-medium text-[var(--muted)] transition hover:text-blue-600"
                            >
                                ← Back to Home
                            </Link>

                        </div>

                    </div>

                </section>

            </div>

        </div>
    );
}
