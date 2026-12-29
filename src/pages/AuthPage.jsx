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
    BriefcaseBusiness,
    Copy,
} from "lucide-react";
import { supabase } from "../lib/supabase";

const FUNCTION_NAME = "account-workflow";

const ROLE_CONFIG = {
    admin: {
        title: "Administrator",
        description: "Manage your business and inventory workspace.",
        registerPath: "/admin/register",
        loginPath: "/admin/login",
        dashboardPath: "/dashboard",
    },
    inventory_staff: {
        title: "Inventory Staff",
        description: "Register and wait for a business administrator to assign you.",
        registerPath: "/staff/register",
        loginPath: "/staff/login",
        dashboardPath: "/dashboard",
    },
    manager: {
        title: "Manager",
        description: "Register and wait for a business administrator to assign you.",
        registerPath: "/manager/register",
        loginPath: "/manager/login",
        dashboardPath: "/dashboard",
    },
};

const VALID_ROLES = ["admin", "inventory_staff", "manager"];

export default function AuthPage({ role = "admin", mode = "login" }) {
    const navigate = useNavigate();

    const activeRole = VALID_ROLES.includes(role) ? role : "admin";
    const config = ROLE_CONFIG[activeRole];
    const isAdmin = activeRole === "admin";
    const isRegister = mode === "register";

    const [fullName, setFullName] = useState("");
    const [companyName, setCompanyName] = useState("");
    const [email, setEmail] = useState("");
    const [password, setPassword] = useState("");
    const [confirmPassword, setConfirmPassword] = useState("");
    const [welcomeCode, setWelcomeCode] = useState("");

    const [showPassword, setShowPassword] = useState(false);
    const [showConfirmPassword, setShowConfirmPassword] = useState(false);
    const [loading, setLoading] = useState(false);
    const [forgotLoading, setForgotLoading] = useState(false);

    const [message, setMessage] = useState("");
    const [messageType, setMessageType] = useState("error");

    const [verificationStep, setVerificationStep] = useState(false);
    const [businessRegistrationId, setBusinessRegistrationId] = useState("");

    const showMessage = (text, type = "error") => {
        setMessage(text);
        setMessageType(type);
    };

    const clearMessage = () => setMessage("");

    const callWorkflow = async (action, payload = {}) => {
        const { data, error } = await supabase.functions.invoke(FUNCTION_NAME, {
            body: { action, ...payload },
        });

        if (error) {
            let details = error.message || "The request failed.";

            try {
                const response = error.context;
                if (response && typeof response.json === "function") {
                    const body = await response.json();
                    details = body.error || body.message || details;
                }
            } catch {
                // Keep the original error message.
            }

            throw new Error(details);
        }

        if (!data?.success) {
            throw new Error(data?.error || "The request could not be completed.");
        }

        return data;
    };

    const finishLogin = () => {
        navigate(config.dashboardPath, { replace: true });
    };

    const signOutAndShow = async (text, type = "info") => {
        await supabase.auth.signOut();
        showMessage(text, type);
    };

    const checkEmployeeLogin = async (user) => {
        const metadata = user.user_metadata || {};

        // Ensure an employee registration exists. This is idempotent.
        await callWorkflow("register-employee", {
            fullName:
                metadata.full_name ||
                metadata.fullName ||
                fullName.trim(),
            requestedRole: activeRole,
        });

        const statusResult = await callWorkflow("get-employee-status");
        const registration = statusResult.registration;

        if (!registration) {
            await signOutAndShow(
                "Your employee registration could not be found. Please contact your administrator."
            );
            return;
        }

        if (registration.requested_role !== activeRole) {
            await signOutAndShow(
                `This account is registered as ${registration.requested_role === "manager"
                    ? "Manager"
                    : "Inventory Staff"
                }. Please use the correct portal.`
            );
            return;
        }

        if (registration.status === "rejected") {
            await signOutAndShow(
                registration.rejection_reason
                    ? `Your registration was rejected: ${registration.rejection_reason}`
                    : "Your registration was rejected. Please contact your administrator."
            );
            return;
        }

        if (registration.status === "pending" && !registration.business_id) {
            await signOutAndShow(
                "Your registration has been received. It is waiting for an Admin to claim and assign it to a business.",
                "info"
            );
            return;
        }

        if (registration.status === "pending" && registration.business_id) {
            await signOutAndShow(
                "An Admin has claimed your registration. Your account is waiting for approval.",
                "info"
            );
            return;
        }
        if (registration.status === "approved") {
            setVerificationStep(true);

            showMessage(
                welcomeCode.trim()
                    ? "Your registration is approved. Verify your Welcome Code to continue."
                    : "Your registration is approved. Enter the Welcome Code provided by your Admin.",
                "success"
            );

            return;
        }

        if (registration.status === "verified") {
            const membershipResult = await callWorkflow("get-my-membership");
            const memberships = membershipResult.memberships || [];

            const correctMembership = memberships.some(
                (item) =>
                    item.role === activeRole &&
                    item.business_id === registration.business_id
            );

            if (!correctMembership) {
                await signOutAndShow(
                    "Your account verification is incomplete. Please contact your administrator."
                );
                return;
            }

            finishLogin();
            return;
        }

        await signOutAndShow(
            "Your registration is not ready for login. Please contact your administrator."
        );
    };

    const checkAdminLogin = async (user) => {
        const metadata = user.user_metadata || {};

        const membershipResult = await callWorkflow("get-my-membership");
        const memberships = membershipResult.memberships || [];

        const adminMemberships = memberships.filter(
            (item) => item.role === "admin"
        );

        if (adminMemberships.length > 0) {
            finishLogin();
            return;
        }

        const company =
            metadata.company_name ||
            metadata.companyName ||
            companyName.trim();

        const name =
            metadata.full_name ||
            metadata.fullName ||
            fullName.trim();

        if (!company || !name) {
            showMessage(
                "Your administrator profile is incomplete. Please contact support or complete your business registration."
            );
            return;
        }

        const result = await callWorkflow("register-business", {
            companyName: company,
            fullName: name,
        });

        if (result.businessRegistrationId) {
            setBusinessRegistrationId(result.businessRegistrationId);
            showMessage(
                "Your business has been registered successfully. Save your Business Registration ID.",
                "success"
            );
            return;
        }

        finishLogin();
    };

    const handleRegister = async (event) => {
        event.preventDefault();
        clearMessage();

        if (!fullName.trim() || !email.trim() || !password) {
            showMessage("Please complete all required fields.");
            return;
        }

        if (isAdmin && !companyName.trim()) {
            showMessage("Please enter your business name.");
            return;
        }

        if (password.length < 6) {
            showMessage("Your password must contain at least 6 characters.");
            return;
        }

        if (password !== confirmPassword) {
            showMessage("Passwords do not match.");
            return;
        }

        setLoading(true);

        try {
            const redirectUrl = `${window.location.origin}${config.loginPath}`;

            const { data, error } = await supabase.auth.signUp({
                email: email.trim().toLowerCase(),
                password,
                options: {
                    emailRedirectTo: redirectUrl,
                    data: {
                        full_name: fullName.trim(),
                        company_name: isAdmin ? companyName.trim() : "",
                        requested_role: activeRole,
                        role: activeRole,
                    },
                },
            });

            if (error) throw error;

            if (data.user && !data.session) {
                showMessage(
                    "Your account has been created. Please verify your email using the confirmation link, then sign in.",
                    "success"
                );
                return;
            }

            if (data.session && data.user) {
                if (isAdmin) {
                    const result = await callWorkflow("register-business", {
                        companyName: companyName.trim(),
                        fullName: fullName.trim(),
                    });

                    setBusinessRegistrationId(
                        result.businessRegistrationId || ""
                    );

                    showMessage(
                        "Your business registration is complete.",
                        "success"
                    );
                } else {
                    await callWorkflow("register-employee", {
                        fullName: fullName.trim(),
                        requestedRole: activeRole,
                    });

                    showMessage(
                        "Your registration has been submitted. Please wait for an Admin to claim and approve it.",
                        "success"
                    );

                    await supabase.auth.signOut();
                }
            }
        } catch (error) {
            showMessage(error.message || "Registration failed.");
        } finally {
            setLoading(false);
        }
    };

    const handleLogin = async (event) => {
        event.preventDefault();
        clearMessage();

        // Login must never require full name or Business Registration ID.
        if (!email.trim() || !password) {
            showMessage("Please enter your email address and password.");
            return;
        }

        setLoading(true);

        try {
            const { data, error } = await supabase.auth.signInWithPassword({
                email: email.trim().toLowerCase(),
                password,
            });

            if (error) throw error;

            if (!data.user?.email_confirmed_at) {
                await supabase.auth.signOut();
                showMessage("Please verify your email address before signing in.");
                return;
            }

            if (isAdmin) {
                await checkAdminLogin(data.user);
            } else {
                await checkEmployeeLogin(data.user);
            }
        } catch (error) {
            showMessage(error.message || "Unable to sign in.");
        } finally {
            setLoading(false);
        }
    };

    const handleVerifyWelcomeCode = async (event) => {
        event.preventDefault();
        clearMessage();

        if (!welcomeCode.trim()) {
            showMessage("Please enter the Welcome Code sent to your email.");
            return;
        }

        setLoading(true);

        try {
            await callWorkflow("verify-code", {
                code: welcomeCode.trim().toUpperCase(),
            });

            const result = await callWorkflow("get-my-membership");
            const memberships = result.memberships || [];

            const validMembership = memberships.some(
                (item) => item.role === activeRole
            );

            if (!validMembership) {
                throw new Error(
                    "The code was accepted, but your business membership could not be confirmed. Please contact your administrator."
                );
            }

            showMessage("Your account has been verified.", "success");
            finishLogin();
        } catch (error) {
            showMessage(error.message || "Welcome Code verification failed.");
        } finally {
            setLoading(false);
        }
    };

    const handleForgotPassword = async () => {
        clearMessage();

        if (!email.trim()) {
            showMessage("Enter your email address first.");
            return;
        }

        setForgotLoading(true);

        try {
            const { error } = await supabase.auth.resetPasswordForEmail(
                email.trim().toLowerCase(),
                {
                    redirectTo: `${window.location.origin}/reset-password`,
                }
            );

            if (error) throw error;

            showMessage(
                "Password reset instructions have been sent to your email.",
                "success"
            );
        } catch (error) {
            showMessage(error.message || "Could not send password reset email.");
        } finally {
            setForgotLoading(false);
        }
    };

    const inputClass =
        "w-full rounded-xl border border-slate-700 bg-slate-800/90 px-4 py-3 text-white outline-none transition placeholder:text-slate-400 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20";

    const labelClass = "mb-2 block text-sm font-semibold text-slate-200";

    return (
        <div className="min-h-screen bg-[#080f1c] text-white">
            <div className="grid min-h-screen lg:grid-cols-2">
                {/* Branding section */}
                <section className="relative hidden overflow-hidden bg-gradient-to-br from-[#17264d] via-[#0c1530] to-[#10102b] p-10 lg:flex lg:flex-col lg:justify-between">
                    <div className="flex items-center gap-4">
                        <div className="rounded-2xl bg-blue-600 p-3">
                            <Warehouse size={32} />
                        </div>
                        <div>
                            <h1 className="text-xl font-bold">Smart Inventory</h1>
                            <p className="text-sm tracking-wider text-blue-300">
                                STOCK MANAGEMENT SYSTEM
                            </p>
                        </div>
                    </div>

                    <div className="max-w-xl">
                        <div className="mb-10 inline-flex rounded-2xl border border-blue-400/30 bg-blue-500/10 p-5 text-blue-300">
                            <Boxes size={42} />
                        </div>

                        <h2 className="text-5xl font-extrabold leading-tight">
                            Manage Your Inventory.
                            <span className="mt-3 block text-blue-400">
                                Make Smarter Decisions.
                            </span>
                        </h2>

                        <p className="mt-8 text-lg leading-9 text-slate-300">
                            Organize products, monitor stock movements, manage suppliers
                            and understand your inventory performance through one
                            centralized platform.
                        </p>

                        <div className="mt-10 space-y-5 text-slate-200">
                            {[
                                "Centralized product management",
                                "Real-time stock monitoring",
                                "Inventory analytics and reporting",
                            ].map((item) => (
                                <div key={item} className="flex items-center gap-3">
                                    <CheckCircle2 className="text-blue-400" size={21} />
                                    {item}
                                </div>
                            ))}
                        </div>
                    </div>

                    <p className="text-sm text-slate-500">
                        Smart Inventory Stock Management System
                    </p>
                </section>

                {/* Authentication section */}
                <section className="flex items-center justify-center px-5 py-10 sm:px-10">
                    <div className="w-full max-w-xl">
                        <div className="mb-7 rounded-2xl border border-slate-700 bg-slate-800/60 p-4">
                            <div className="flex items-center gap-4">
                                <div className="rounded-xl bg-blue-500/10 p-3 text-blue-400">
                                    {isAdmin ? (
                                        <ShieldCheck size={27} />
                                    ) : (
                                        <BriefcaseBusiness size={27} />
                                    )}
                                </div>
                                <div>
                                    <p className="text-xs font-semibold uppercase tracking-wider text-slate-300">
                                        Selected Account Portal
                                    </p>
                                    <h2 className="font-bold">{config.title}</h2>
                                    <p className="text-sm text-slate-300">
                                        {config.description}
                                    </p>
                                </div>
                            </div>
                        </div>

                        <div className="mb-7">
                            <span className="inline-block rounded-full bg-blue-500/10 px-3 py-2 text-xs font-bold uppercase tracking-wide text-blue-400">
                                {isRegister ? "Create your account" : "Welcome back"}
                            </span>

                            <h1 className="mt-4 text-3xl font-extrabold sm:text-4xl">
                                {verificationStep
                                    ? "Verify your business account"
                                    : isRegister
                                        ? "Create an account"
                                        : "Sign in to your account"}
                            </h1>

                            <p className="mt-3 text-slate-300">
                                {verificationStep
                                    ? "Enter the Welcome Code provided by your business administrator."
                                    : isRegister
                                        ? "Enter your details to create your account."
                                        : "Enter your account details to access your inventory workspace."}
                            </p>
                        </div>

                        {message && (
                            <div
                                className={`mb-6 flex items-start gap-3 rounded-xl border p-4 text-sm ${messageType === "success"
                                    ? "border-green-500/30 bg-green-500/10 text-green-300"
                                    : messageType === "info"
                                        ? "border-blue-500/30 bg-blue-500/10 text-blue-200"
                                        : "border-red-500/30 bg-red-500/10 text-red-300"
                                    }`}
                            >
                                {messageType === "success" ? (
                                    <CheckCircle2 className="mt-0.5 shrink-0" size={20} />
                                ) : (
                                    <AlertCircle className="mt-0.5 shrink-0" size={20} />
                                )}
                                <span>{message}</span>
                            </div>
                        )}

                        {businessRegistrationId && (
                            <div className="mb-6 rounded-xl border border-green-500/30 bg-green-500/10 p-4">
                                <p className="mb-2 text-sm font-semibold text-green-300">
                                    Your Business Registration ID
                                </p>
                                <div className="flex items-center justify-between gap-3">
                                    <code className="break-all text-white">
                                        {businessRegistrationId}
                                    </code>
                                    <button
                                        type="button"
                                        onClick={() =>
                                            navigator.clipboard.writeText(businessRegistrationId)
                                        }
                                        className="rounded-lg bg-green-500/20 p-2 text-green-300 hover:bg-green-500/30"
                                        title="Copy Business Registration ID"
                                    >
                                        <Copy size={18} />
                                    </button>
                                </div>
                                <button
                                    type="button"
                                    onClick={finishLogin}
                                    className="mt-4 w-full rounded-xl bg-blue-600 px-4 py-3 font-semibold hover:bg-blue-500"
                                >
                                    Continue to Dashboard <ArrowRight className="ml-2 inline" size={18} />
                                </button>
                            </div>
                        )}

                        {!businessRegistrationId && (
                            <form
                                onSubmit={
                                    verificationStep
                                        ? handleVerifyWelcomeCode
                                        : isRegister
                                            ? handleRegister
                                            : handleLogin
                                }
                                className="space-y-5"
                            >
                                {verificationStep ? (
                                    <>
                                        <div>
                                            <label className={labelClass}>Welcome Code</label>
                                            <div className="relative">
                                                <KeyRound
                                                    className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400"
                                                    size={20}
                                                />
                                                <input
                                                    className={`${inputClass} pl-12 uppercase tracking-widest`}
                                                    value={welcomeCode}
                                                    onChange={(e) =>
                                                        setWelcomeCode(e.target.value.toUpperCase())
                                                    }
                                                    placeholder="Enter your Welcome Code"
                                                    autoComplete="one-time-code"
                                                    required
                                                />
                                            </div>
                                            <p className="mt-2 text-xs text-slate-400">
                                                This is the one-time code emailed to you after Admin approval.
                                            </p>
                                        </div>

                                        <button
                                            type="submit"
                                            disabled={loading}
                                            className="flex w-full items-center justify-center gap-2 rounded-xl bg-blue-600 px-5 py-4 font-semibold shadow-lg shadow-blue-900/20 transition hover:bg-blue-500 disabled:cursor-not-allowed disabled:opacity-60"
                                        >
                                            {loading ? (
                                                <LoaderCircle className="animate-spin" size={20} />
                                            ) : (
                                                <>
                                                    Verify & Continue <ArrowRight size={20} />
                                                </>
                                            )}
                                        </button>

                                        <button
                                            type="button"
                                            onClick={async () => {
                                                await supabase.auth.signOut();
                                                setVerificationStep(false);
                                                setWelcomeCode("");
                                                showMessage("You have been signed out.", "info");
                                            }}
                                            className="w-full text-sm text-slate-400 hover:text-white"
                                        >
                                            Cancel and sign out
                                        </button>
                                    </>
                                ) : (
                                    <>
                                        {isRegister && (
                                            <>
                                                <div>
                                                    <label className={labelClass}>Full Name</label>
                                                    <div className="relative">
                                                        <User
                                                            className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400"
                                                            size={20}
                                                        />
                                                        <input
                                                            className={`${inputClass} pl-12`}
                                                            value={fullName}
                                                            onChange={(e) => setFullName(e.target.value)}
                                                            placeholder="Enter your full name"
                                                            autoComplete="name"
                                                            required
                                                        />
                                                    </div>
                                                </div>

                                                {isAdmin && (
                                                    <div>
                                                        <label className={labelClass}>Business Name</label>
                                                        <div className="relative">
                                                            <Building2
                                                                className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400"
                                                                size={20}
                                                            />
                                                            <input
                                                                className={`${inputClass} pl-12`}
                                                                value={companyName}
                                                                onChange={(e) =>
                                                                    setCompanyName(e.target.value)
                                                                }
                                                                placeholder="Enter your business name"
                                                                required
                                                            />
                                                        </div>
                                                    </div>
                                                )}
                                            </>
                                        )}

                                        <div>
                                            <label className={labelClass}>Email Address</label>
                                            <div className="relative">
                                                <Mail
                                                    className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400"
                                                    size={20}
                                                />
                                                <input
                                                    type="email"
                                                    className={`${inputClass} pl-12`}
                                                    value={email}
                                                    onChange={(e) => setEmail(e.target.value)}
                                                    placeholder="Enter your email address"
                                                    autoComplete="email"
                                                    required
                                                />
                                            </div>
                                        </div>

                                        <div>
                                            <label className={labelClass}>Password</label>
                                            <div className="relative">
                                                <Lock
                                                    className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400"
                                                    size={20}
                                                />
                                                <input
                                                    type={showPassword ? "text" : "password"}
                                                    className={`${inputClass} px-12`}
                                                    value={password}
                                                    onChange={(e) => setPassword(e.target.value)}
                                                    placeholder="Enter your password"
                                                    autoComplete={
                                                        isRegister ? "new-password" : "current-password"
                                                    }
                                                    required
                                                />
                                                <button
                                                    type="button"
                                                    onClick={() => setShowPassword((value) => !value)}
                                                    className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white"
                                                >
                                                    {showPassword ? <EyeOff size={20} /> : <Eye size={20} />}
                                                </button>
                                            </div>
                                        </div>

                                        {isRegister && (
                                            <div>
                                                <label className={labelClass}>Confirm Password</label>
                                                <div className="relative">
                                                    <Lock
                                                        className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400"
                                                        size={20}
                                                    />
                                                    <input
                                                        type={showConfirmPassword ? "text" : "password"}
                                                        className={`${inputClass} px-12`}
                                                        value={confirmPassword}
                                                        onChange={(e) =>
                                                            setConfirmPassword(e.target.value)
                                                        }
                                                        placeholder="Confirm your password"
                                                        autoComplete="new-password"
                                                        required
                                                    />
                                                    <button
                                                        type="button"
                                                        onClick={() =>
                                                            setShowConfirmPassword((value) => !value)
                                                        }
                                                        className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white"
                                                    >
                                                        {showConfirmPassword ? (
                                                            <EyeOff size={20} />
                                                        ) : (
                                                            <Eye size={20} />
                                                        )}
                                                    </button>
                                                </div>
                                            </div>
                                        )}
                                        {!isRegister && (
                                            <>
                                                {/* Welcome Code - Manager and Staff only */}
                                                {!isAdmin && (
                                                    <div>
                                                        <label className={labelClass}>
                                                            Welcome Code / Invitation ID
                                                            <span className="ml-2 text-xs font-normal text-blue-400">
                                                                First login
                                                            </span>
                                                        </label>

                                                        <div className="relative">
                                                            <KeyRound
                                                                className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400"
                                                                size={20}
                                                            />

                                                            <input
                                                                type="text"
                                                                value={welcomeCode}
                                                                onChange={(e) =>
                                                                    setWelcomeCode(e.target.value.toUpperCase())
                                                                }
                                                                placeholder="Enter Welcome Code provided by Admin"
                                                                className={`${inputClass} pl-12 uppercase tracking-widest`}
                                                                autoComplete="one-time-code"
                                                            />
                                                        </div>

                                                        <p className="mt-2 text-xs text-slate-400">
                                                            Enter the code provided by your business administrator
                                                            after your registration is approved.
                                                        </p>
                                                    </div>
                                                )}

                                                <div className="flex justify-end">
                                                    <button
                                                        type="button"
                                                        onClick={handleForgotPassword}
                                                        disabled={forgotLoading}
                                                        className="text-sm font-medium text-blue-400 hover:text-blue-300"
                                                    >
                                                        {forgotLoading ? "Sending..." : "Forgot password?"}
                                                    </button>
                                                </div>
                                            </>
                                        )}

                                        <button
                                            type="submit"
                                            disabled={loading}
                                            className="flex w-full items-center justify-center gap-2 rounded-xl bg-blue-600 px-5 py-4 font-semibold shadow-lg shadow-blue-900/20 transition hover:bg-blue-500 disabled:cursor-not-allowed disabled:opacity-60"
                                        >
                                            {loading ? (
                                                <LoaderCircle className="animate-spin" size={20} />
                                            ) : (
                                                <>
                                                    {isRegister ? "Create Account" : "Sign In"}
                                                    <ArrowRight size={20} />
                                                </>
                                            )}
                                        </button>
                                    </>
                                )}
                            </form>
                        )}

                        {!verificationStep && !businessRegistrationId && (
                            <>
                                <p className="mt-7 text-center text-sm text-slate-400">
                                    {isRegister
                                        ? "Already have an account?"
                                        : "Don't have an account yet?"}{" "}
                                    <Link
                                        to={isRegister ? config.loginPath : config.registerPath}
                                        className="font-semibold text-blue-400 hover:text-blue-300"
                                    >
                                        {isRegister ? "Sign In" : "Create Account"}
                                    </Link>
                                </p>

                                <div className="mt-7 border-t border-slate-800 pt-5">
                                    <p className="mb-3 text-center text-xs uppercase tracking-wider text-slate-500">
                                        Other account portals
                                    </p>
                                    <div className="flex flex-wrap justify-center gap-3 text-sm">
                                        {Object.entries(ROLE_CONFIG)
                                            .filter(([key]) => key !== activeRole)
                                            .map(([key, item]) => (
                                                <Link
                                                    key={key}
                                                    to={isRegister ? item.registerPath : item.loginPath}
                                                    className="text-slate-400 transition hover:text-blue-400"
                                                >
                                                    {item.title}
                                                </Link>
                                            ))}
                                    </div>
                                </div>
                            </>
                        )}
                    </div>
                </section>
            </div>
        </div>
    );
}