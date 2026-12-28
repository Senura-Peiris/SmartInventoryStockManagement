
import { useState } from "react";
import { Outlet, useOutletContext } from "react-router-dom";

import Sidebar from "./Sidebar";
import Topbar from "./Topbar";

function AppLayout() {
    const [sidebarOpen, setSidebarOpen] = useState(false);

    // Receive authentication and business information
    // from ProtectedRoute.
    const outletContext = useOutletContext();

    return (
        <div className="app-shell">

            {sidebarOpen && (
                <button
                    className="mobile-overlay"
                    onClick={() => setSidebarOpen(false)}
                    aria-label="Close navigation"
                />
            )}

            <Sidebar
                open={sidebarOpen}
                onClose={() => setSidebarOpen(false)}
            />

            <div className="main-wrapper">

                <Topbar
                    onMenuClick={() => setSidebarOpen(true)}
                />

                <main className="page-content">

                    {/* Forward ProtectedRoute context to child pages */}
                    <Outlet context={outletContext} />

                </main>

            </div>

        </div>
    );
}

export default AppLayout;
