
import { Routes, Route, Navigate } from "react-router-dom";

import Index from "../pages/Index";
import AuthPage from "../pages/AuthPage";
import ResetPasswordPage from "../pages/ResetPasswordPage";

import ProtectedRoute from "../components/common/ProtectedRoute";
import AppLayout from "../components/layout/AppLayout";

import DashboardPage from "../pages/DashboardPage";
import ProductsPage from "../pages/ProductsPage";
import InventoryPage from "../pages/InventoryPage";
import SuppliersPage from "../pages/SuppliersPage";
import PurchasesPage from "../pages/PurchasesPage";
import ReportsPage from "../pages/ReportsPage";
import UsersPage from "../pages/UsersPage";
import NotificationsPage from "../pages/NotificationsPage";
import AIAssistantPage from "../pages/AIAssistantPage";
import SettingsPage from "../pages/SettingsPage";
import ProfilePage from "../pages/ProfilePage";
import NotFoundPage from "../pages/NotFoundPage";

function AppRoutes() {
    return (
        <Routes>

            {/* =====================================
                LANDING PAGE
            ===================================== */}

            <Route
                path="/"
                element={<Index />}
            />

            {/* =====================================
                ADMIN / SHOP OWNER AUTHENTICATION
            ===================================== */}

            <Route
                path="/admin/login"
                element={
                    <AuthPage
                        role="admin"
                        mode="login"
                    />
                }
            />

            <Route
                path="/admin/register"
                element={
                    <AuthPage
                        role="admin"
                        mode="register"
                    />
                }
            />

            {/* =====================================
                INVENTORY STAFF AUTHENTICATION

                Staff can register independently
                using their Business Registration ID.
            ===================================== */}

            <Route
                path="/staff/login"
                element={
                    <AuthPage
                        role="inventory_staff"
                        mode="login"
                    />
                }
            />

            <Route
                path="/staff/register"
                element={
                    <AuthPage
                        role="inventory_staff"
                        mode="register"
                    />
                }
            />

            {/* =====================================
                MANAGER AUTHENTICATION

                Managers can register independently
                using their Business Registration ID.
            ===================================== */}

            <Route
                path="/manager/login"
                element={
                    <AuthPage
                        role="manager"
                        mode="login"
                    />
                }
            />

            <Route
                path="/manager/register"
                element={
                    <AuthPage
                        role="manager"
                        mode="register"
                    />
                }
            />

            {/* =====================================
                BACKWARDS-COMPATIBLE URLS
            ===================================== */}

            <Route
                path="/login"
                element={
                    <Navigate
                        to="/admin/login"
                        replace
                    />
                }
            />

            <Route
                path="/register"
                element={
                    <Navigate
                        to="/admin/register"
                        replace
                    />
                }
            />

            {/* =====================================
                PASSWORD RESET
            ===================================== */}

            <Route
                path="/reset-password"
                element={<ResetPasswordPage />}
            />

            {/* =====================================
                PROTECTED APPLICATION
            ===================================== */}

            <Route element={<ProtectedRoute />}>

                <Route element={<AppLayout />}>

                    <Route
                        path="/dashboard"
                        element={<DashboardPage />}
                    />

                    <Route
                        path="/products"
                        element={<ProductsPage />}
                    />

                    <Route
                        path="/inventory"
                        element={<InventoryPage />}
                    />

                    <Route
                        path="/suppliers"
                        element={<SuppliersPage />}
                    />

                    <Route
                        path="/purchases"
                        element={<PurchasesPage />}
                    />

                    <Route
                        path="/reports"
                        element={<ReportsPage />}
                    />

                    <Route
                        path="/users"
                        element={<UsersPage />}
                    />

                    <Route
                        path="/notifications"
                        element={<NotificationsPage />}
                    />

                    <Route
                        path="/ai-assistant"
                        element={<AIAssistantPage />}
                    />

                    <Route
                        path="/settings"
                        element={<SettingsPage />}
                    />

                    <Route
                        path="/profile"
                        element={<ProfilePage />}
                    />

                </Route>

            </Route>

            {/* =====================================
                404 PAGE
            ===================================== */}

            <Route
                path="*"
                element={<NotFoundPage />}
            />

        </Routes>
    );
}

export default AppRoutes;
