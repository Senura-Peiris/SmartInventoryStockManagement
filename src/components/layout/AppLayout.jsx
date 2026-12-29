import { useState } from "react";
import { Outlet, useOutletContext } from "react-router-dom";

import Sidebar from "./Sidebar";
import Topbar from "./Topbar";

function AppLayout() {
    const [sidebarOpen, setSidebarOpen] = useState(false);

    // Get authentication and business information
    // passed from the parent route (ProtectedRoute).
    const outletContext = useOutletContext();

    const closeSidebar = () => {
        setSidebarOpen(false);
    };

    return (
        <div className="app-shell">

            {/* Mobile sidebar overlay */}
            {sidebarOpen && (
                <button
                    type="button"
                    className="mobile-overlay"
                    onClick={closeSidebar}
                    aria-label="Close navigation"
                />
            )}

            {/* Sidebar */}
            <Sidebar
                open={sidebarOpen}
                onClose={closeSidebar}
            />

            {/* Main content */}
            <div className="main-wrapper">

                <Topbar
                    onMenuClick={() => setSidebarOpen(true)}
                />

                <main className="page-content">
                    <Outlet context={outletContext} />
                </main>

            </div>
        </div>
    );
}

export default AppLayout;