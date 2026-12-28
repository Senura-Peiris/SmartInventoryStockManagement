
import { useEffect, useState } from "react";
import { Navigate, Outlet } from "react-router-dom";

import {
    LoaderCircle,
    ShieldAlert,
    LogOut,
} from "lucide-react";

import { supabase } from "../../lib/supabase";

// ==========================================
// VALID USER ROLES
// ==========================================

const VALID_ROLES = [
    "admin",
    "inventory_staff",
    "manager",
];

// ==========================================
// LOADING SCREEN
// ==========================================

function LoadingScreen() {
    return (
        <div className="flex min-h-screen items-center justify-center bg-[var(--bg)]">

            <div className="text-center">

                <LoaderCircle
                    className="mx-auto animate-spin text-blue-600"
                    size={38}
                />

                <p className="mt-4 text-sm font-medium text-[var(--muted)]">
                    Verifying your account...
                </p>

            </div>

        </div>
    );
}

// ==========================================
// ACCESS ERROR SCREEN
// ==========================================

function AccessError({
    title = "Business Access Required",
    message,
    onLogout,
    buttonText = "Return to Login",
    iconType = "error",
}) {
    return (
        <div className="flex min-h-screen items-center justify-center bg-[var(--bg)] p-6">

            <div className="w-full max-w-md rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-8 text-center shadow-lg">

                <div
                    className={`mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full ${
                        iconType === "warning"
                            ? "bg-amber-500/10"
                            : "bg-red-500/10"
                    }`}
                >

                    <ShieldAlert
                        className={
                            iconType === "warning"
                                ? "text-amber-600"
                                : "text-red-600"
                        }
                        size={28}
                    />

                </div>

                <h2 className="mb-2 text-xl font-bold text-[var(--text)]">
                    {title}
                </h2>

                <p className="mb-6 text-sm leading-6 text-[var(--muted)]">
                    {message}
                </p>

                <button
                    type="button"
                    onClick={onLogout}
                    className="flex w-full items-center justify-center gap-2 rounded-xl bg-blue-600 px-5 py-3 font-semibold text-white transition hover:bg-blue-700"
                >

                    <LogOut size={17} />

                    {buttonText}

                </button>

            </div>

        </div>
    );
}

// ==========================================
// PROTECTED ROUTE
// ==========================================

export default function ProtectedRoute({
    allowedRoles = VALID_ROLES,
}) {

    const [session, setSession] = useState(null);

    const [authLoading, setAuthLoading] = useState(true);

    const [membership, setMembership] = useState(null);

    const [membershipLoading, setMembershipLoading] =
        useState(false);

    const [membershipError, setMembershipError] =
        useState("");

    // ======================================
    // INITIALIZE AUTHENTICATION
    // ======================================

    useEffect(() => {
        let mounted = true;

        async function initializeAuth() {
            try {
                const {
                    data,
                    error,
                } = await supabase.auth.getSession();

                if (error) {
                    throw error;
                }

                if (mounted) {
                    setSession(data.session);
                }

            } catch (error) {
                console.error(
                    "Authentication initialization error:",
                    error
                );

                if (mounted) {
                    setSession(null);
                }

            } finally {
                if (mounted) {
                    setAuthLoading(false);
                }
            }
        }

        initializeAuth();

        // Listen for login/logout events.
        const {
            data: {
                subscription,
            },
        } = supabase.auth.onAuthStateChange(
            (_event, currentSession) => {

                if (!mounted) return;

                setSession(currentSession);

                if (!currentSession) {
                    setMembership(null);
                    setMembershipError("");
                }

            }
        );

        return () => {
            mounted = false;
            subscription.unsubscribe();
        };

    }, []);

    // ======================================
    // VERIFY BUSINESS MEMBERSHIP
    // ======================================

    useEffect(() => {
        let mounted = true;

        async function verifyMembership() {

            setMembership(null);
            setMembershipError("");

            if (!session?.user?.id) {
                setMembershipLoading(false);
                return;
            }

            setMembershipLoading(true);

            try {

                const {
                    data,
                    error,
                } = await supabase
                    .from("business_members")
                    .select(`
                        id,
                        business_id,
                        user_id,
                        role
                    `)
                    .eq("user_id", session.user.id)
                    .limit(1)
                    .maybeSingle();

                if (error) {
                    throw error;
                }

                if (!data) {

                    throw new Error(
                        "Your account is not connected to a registered business. Please contact your business administrator."
                    );

                }

                if (!VALID_ROLES.includes(data.role)) {

                    throw new Error(
                        "Your account has an invalid access role. Please contact your administrator."
                    );

                }

                if (mounted) {
                    setMembership(data);
                }

            } catch (error) {

                console.error(
                    "Membership verification error:",
                    error
                );

                if (mounted) {
                    setMembershipError(
                        error.message ||
                        "Unable to verify your business access."
                    );
                }

            } finally {

                if (mounted) {
                    setMembershipLoading(false);
                }

            }

        }

        if (!authLoading) {
            verifyMembership();
        }

        return () => {
            mounted = false;
        };

    }, [
        session?.user?.id,
        authLoading,
    ]);

    // ======================================
    // LOGOUT
    // ======================================

    const handleLogout = async () => {

        await supabase.auth.signOut();

        window.location.replace("/admin/login");

    };

    // ======================================
    // AUTHENTICATION LOADING
    // ======================================

    if (authLoading) {
        return <LoadingScreen />;
    }

    // ======================================
    // NOT AUTHENTICATED
    // ======================================

    if (!session) {

        return (
            <Navigate
                to="/admin/login"
                replace
            />
        );

    }

    // ======================================
    // MEMBERSHIP LOADING
    // ======================================

    if (membershipLoading) {
        return <LoadingScreen />;
    }

    // ======================================
    // MEMBERSHIP VALIDATION
    // ======================================

    if (!membership) {

        return (
            <AccessError
                title="Business Access Required"
                message={
                    membershipError ||
                    "Your account does not have an active business membership."
                }
                onLogout={handleLogout}
            />
        );

    }

    // ======================================
    // ROLE VALIDATION
    // ======================================

    if (!allowedRoles.includes(membership.role)) {

        return (
            <AccessError
                title="Access Restricted"
                message="Your account does not have permission to access this page."
                buttonText="Return to Dashboard"
                iconType="warning"
                onLogout={() => {
                    window.location.replace("/dashboard");
                }}
            />
        );

    }

    // ======================================
    // APPLICATION ACCESS
    // ======================================

    return (
        <Outlet
            context={{
                user: session.user,

                membership,

                businessId: membership.business_id,

                role: membership.role,
            }}
        />
    );

}
