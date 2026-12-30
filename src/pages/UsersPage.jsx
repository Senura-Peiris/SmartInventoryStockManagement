import React, {
    useCallback,
    useEffect,
    useMemo,
    useRef,
    useState,
} from "react";
import { useOutletContext } from "react-router-dom";
import {
    Users,
    UserPlus,
    Search,
    RefreshCw,
    CheckCircle2,
    Clock3,
    XCircle,
    ShieldCheck,
    BriefcaseBusiness,
    Mail,
    Check,
    X,
    Eye,
    Trash2,
    Send,
    AlertCircle,
    LoaderCircle,
    Filter,
    UserCheck,
    UserRound,
    Copy,
} from "lucide-react";

import { supabase } from "../lib/supabase";
import { KeyRound } from "lucide-react";

const FUNCTION_NAME = "account-workflow";

const STATUS_CONFIG = {
    pending: {
        label: "Pending",
        color: "amber",
        icon: Clock3,
    },
    approved: {
        label: "Approved",
        color: "blue",
        icon: CheckCircle2,
    },
    verified: {
        label: "Verified",
        color: "green",
        icon: ShieldCheck,
    },
    rejected: {
        label: "Rejected",
        color: "red",
        icon: XCircle,
    },
};

const ROLE_LABELS = {
    admin: "Admin",
    manager: "Manager",
    inventory_staff: "Inventory Staff",
};

function getInitials(name = "") {
    return (
        name
            .trim()
            .split(/\s+/)
            .slice(0, 2)
            .map((part) => part[0]?.toUpperCase() || "")
            .join("") || "U"
    );
}

function formatDate(value) {
    if (!value) return "—";

    const date = new Date(value);

    if (Number.isNaN(date.getTime())) return "—";

    return date.toLocaleDateString("en-US", {
        year: "numeric",
        month: "short",
        day: "numeric",
    });
}

function getErrorMessage(error) {
    return (
        error?.context?.message ||
        error?.message ||
        error?.error_description ||
        "Something went wrong. Please try again."
    );
}

function StatusBadge({ status }) {
    const config = STATUS_CONFIG[status] || STATUS_CONFIG.pending;
    const Icon = config.icon;

    return (
        <span className={`um-status um-status-${config.color}`}>
            <Icon size={13} />
            {config.label}
        </span>
    );
}

function RoleBadge({ role }) {
    const isManager = role === "manager";

    return (
        <span
            className={`um-role ${isManager ? "um-role-manager" : "um-role-staff"
                }`}
        >
            {isManager ? (
                <BriefcaseBusiness size={13} />
            ) : (
                <UserRound size={13} />
            )}

            {ROLE_LABELS[role] || role || "Employee"}
        </span>
    );
}

function StatCard({ title, value, description, icon: Icon, color }) {
    return (
        <div className="um-stat-card">
            <div className={`um-stat-icon um-stat-icon-${color}`}>
                <Icon size={21} />
            </div>

            <div className="um-stat-content">
                <p>{title}</p>
                <h3>{value}</h3>
                <span>{description}</span>
            </div>
        </div>
    );
}

export default function UsersPage() {
    const outletContext = useOutletContext() || {};

    // Support different context structures used by the dashboard.
    const membership =
        outletContext.membership ||
        outletContext.activeMembership ||
        {};

    const activeBusiness =
        outletContext.activeBusiness ||
        outletContext.business ||
        outletContext.currentBusiness ||
        {};

    const profile = outletContext.profile || {};

    const role =
        outletContext.role ||
        membership.role ||
        profile.role;

    const businessId =
        outletContext.businessId ||
        outletContext.activeBusinessId ||
        outletContext.currentBusinessId ||
        membership.business_id ||
        membership.businessId ||
        activeBusiness.id ||
        activeBusiness.business_id ||
        null;

    const isAdmin = role === "admin";

    const [employees, setEmployees] = useState([]);
    const [unassignedEmployees, setUnassignedEmployees] = useState([]);

    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);

    const [search, setSearch] = useState("");
    const [statusFilter, setStatusFilter] = useState("all");
    const [roleFilter, setRoleFilter] = useState("all");

    const [message, setMessage] = useState(null);
    const [actionLoading, setActionLoading] = useState("");
    const [claimingEmployee, setClaimingEmployee] = useState("");

    const [selectedEmployee, setSelectedEmployee] = useState(null);
    const [showCodeModal, setShowCodeModal] = useState(false);
    const [codeEmailAction, setCodeEmailAction] = useState("approved");
    const [adminWelcomeCode, setAdminWelcomeCode] = useState("");

    const [showRejectModal, setShowRejectModal] = useState(false);
    const [rejectionReason, setRejectionReason] = useState("");

    const [showDetails, setShowDetails] = useState(null);

    const notificationTimer = useRef(null);
    const loadingRef = useRef(false);

    const notify = useCallback((type, text) => {
        setMessage({ type, text });

        if (notificationTimer.current) {
            window.clearTimeout(notificationTimer.current);
        }

        notificationTimer.current = window.setTimeout(() => {
            setMessage(null);
        }, 5000);
    }, []);

    useEffect(() => {
        return () => {
            if (notificationTimer.current) {
                window.clearTimeout(notificationTimer.current);
            }
        };
    }, []);

    // -----------------------------------------------------
    // EDGE FUNCTION REQUEST
    // -----------------------------------------------------


    const invokeWorkflow = useCallback(async (action, payload = {}) => {
        const { data, error } = await supabase.functions.invoke(
            FUNCTION_NAME,
            {
                body: {
                    action,
                    ...payload,
                },
            }
        );

        if (error) {
            let serverMessage = error.message;

            if (error.context instanceof Response) {
                try {
                    const responseBody = await error.context.clone().json();

                    serverMessage =
                        responseBody.message ||
                        responseBody.error ||
                        serverMessage;

                    console.error(
                        "Edge Function server response:",
                        responseBody
                    );
                } catch {
                    serverMessage = await error.context.clone().text();
                }
            }

            throw new Error(serverMessage);
        }

        if (!data) {
            throw new Error("The server returned an empty response.");
        }

        if (data.success === false) {
            throw new Error(
                data.message ||
                data.error ||
                "The requested operation failed."
            );
        }

        return data;
    }, []);


    // -----------------------------------------------------
    // NORMALIZE EMPLOYEE DATA
    // -----------------------------------------------------

    const normalizeEmployees = useCallback((records) => {
        if (!Array.isArray(records)) return [];

        return records
            .filter((item) => item && item.id)
            .map((item) => ({
                ...item,
                full_name:
                    item.full_name ||
                    item.name ||
                    item.profiles?.full_name ||
                    "Unnamed employee",
                email:
                    item.email ||
                    item.profiles?.email ||
                    "",
                requested_role:
                    item.requested_role ||
                    item.role ||
                    item.profiles?.role ||
                    "inventory_staff",
                status: item.status || "pending",
            }));
    }, []);

    // -----------------------------------------------------
    // LOAD EMPLOYEES
    // -----------------------------------------------------

    const loadEmployees = useCallback(async (isRefresh = false) => {
        if (!isAdmin) {
            setLoading(false);
            return;
        }

        if (isRefresh) {
            setRefreshing(true);
        } else {
            setLoading(true);
        }

        try {
            // Check the authenticated Supabase user.
            const {
                data: { user },
                error: authError,
            } = await supabase.auth.getUser();

            if (authError) {
                throw authError;
            }

            if (!user) {
                throw new Error("You must be logged in to manage employees.");
            }

            console.log("CURRENT LOGGED-IN USER:", user.id);

            // 1. Load unassigned employee registrations.
            const unassignedResult = await invokeWorkflow(
                "list-unassigned-registrations"
            );

            console.log(
                "UNASSIGNED REGISTRATIONS RESPONSE:",
                unassignedResult
            );

            const rawUnassigned =
                unassignedResult.registrations ??
                unassignedResult.employees ??
                [];

            const unassigned = normalizeEmployees(rawUnassigned);

            // 2. Load employees belonging to the selected business.
            let businessEmployees = [];

            if (businessId) {
                const businessResult = await invokeWorkflow(
                    "list-employees",
                    { businessId }
                );

                console.log(
                    "BUSINESS EMPLOYEES RESPONSE:",
                    businessResult
                );

                const rawBusinessEmployees =
                    businessResult.employees ??
                    businessResult.registrations ??
                    [];

                businessEmployees = normalizeEmployees(
                    rawBusinessEmployees
                );
            }

            // 3. Combine and remove duplicates.
            const combined = [
                ...businessEmployees,
                ...unassigned,
            ];

            const uniqueEmployees = Array.from(
                new Map(
                    combined.map((employee) => [
                        employee.id,
                        employee,
                    ])
                ).values()
            );

            setUnassignedEmployees(unassigned);
            setEmployees(uniqueEmployees);

            console.log(
                "FINAL EMPLOYEE LIST:",
                uniqueEmployees
            );

            console.log(
                "UNASSIGNED EMPLOYEE LIST:",
                unassigned
            );

        } catch (error) {
            console.error("Load employees error:", error);

            notify(
                "error",
                getErrorMessage(error)
            );
        } finally {
            setLoading(false);
            setRefreshing(false);
        }
    }, [
        isAdmin,
        businessId,
        invokeWorkflow,
        normalizeEmployees,
        notify,
    ]);


    useEffect(() => {
        loadEmployees();
    }, [loadEmployees]);

    // -----------------------------------------------------
    // SUPABASE REALTIME
    // -----------------------------------------------------

    useEffect(() => {
        if (!isAdmin) return;

        const channel = supabase
            .channel(
                `employee-registrations-${businessId || "admin"}`
            )
            .on(
                "postgres_changes",
                {
                    event: "*",
                    schema: "public",
                    table: "employee_registrations",
                },
                () => {
                    loadEmployees(true);
                }
            )
            .subscribe((status) => {
                console.log(
                    "Employee registration realtime status:",
                    status
                );
            });

        return () => {
            supabase.removeChannel(channel);
        };
    }, [isAdmin, businessId, loadEmployees]);

    // -----------------------------------------------------
    // STATISTICS
    // -----------------------------------------------------

    const stats = useMemo(() => {
        const businessEmployees = businessId
            ? employees.filter(
                (item) => item.business_id === businessId
            )
            : [];

        return {
            total:
                businessEmployees.length +
                unassignedEmployees.length,

            pending: employees.filter(
                (item) => item.status === "pending"
            ).length,

            approved: employees.filter(
                (item) => item.status === "approved"
            ).length,

            verified: employees.filter(
                (item) => item.status === "verified"
            ).length,

            rejected: employees.filter(
                (item) => item.status === "rejected"
            ).length,

            unassigned: unassignedEmployees.length,
        };
    }, [
        employees,
        unassignedEmployees,
        businessId,
    ]);

    // -----------------------------------------------------
    // SEARCH AND FILTER
    // -----------------------------------------------------

    const filteredEmployees = useMemo(() => {
        const query = search.trim().toLowerCase();

        return employees.filter((employee) => {
            const matchesSearch =
                !query ||
                employee.full_name?.toLowerCase().includes(query) ||
                employee.email?.toLowerCase().includes(query);

            const matchesStatus =
                statusFilter === "all" ||
                employee.status === statusFilter;

            const matchesRole =
                roleFilter === "all" ||
                employee.requested_role === roleFilter;

            return (
                matchesSearch &&
                matchesStatus &&
                matchesRole
            );
        });
    }, [
        employees,
        search,
        statusFilter,
        roleFilter,
    ]);

    // -----------------------------------------------------
    // CLAIM EMPLOYEE
    // -----------------------------------------------------

    const handleClaimEmployee = async (employee) => {
        if (!businessId) {
            notify(
                "error",
                "Select an active business before claiming an employee."
            );
            return;
        }

        if (employee.business_id) {
            notify(
                "error",
                "This registration has already been assigned to a business."
            );
            return;
        }

        const confirmed = window.confirm(
            `Claim ${employee.full_name}'s registration for your current business?`
        );

        if (!confirmed) return;

        setClaimingEmployee(employee.id);

        try {
            await invokeWorkflow(
                "claim-employee-registration",
                {
                    registrationId: employee.id,
                    businessId,
                }
            );

            notify(
                "success",
                `${employee.full_name} has been assigned to your business.`
            );

            await loadEmployees(true);
        } catch (error) {
            console.error("Claim employee error:", error);
            notify("error", getErrorMessage(error));
        } finally {
            setClaimingEmployee("");
        }
    };

    // -----------------------------------------------------
    // APPROVE EMPLOYEE
    // -----------------------------------------------------
    const handleApprove = async (employee) => {
        if (!businessId) {
            notify("error", "No active business selected.");
            return;
        }

        if (employee.business_id !== businessId) {
            notify(
                "error",
                "This employee must be claimed by your business before approval."
            );
            return;
        }

        const confirmed = window.confirm(
            `Approve ${employee.full_name}?\n\nA Welcome Code will be generated for this employee. You will need to share it manually with them.`
        );

        if (!confirmed) return;

        setActionLoading(`approve-${employee.id}`);

        try {
            const result = await invokeWorkflow(
                "approve-employee",
                {
                    registrationId: employee.id,
                }
            );

            if (!result.welcomeCode) {
                throw new Error(
                    "Employee was approved, but the Welcome Code was not returned. Please check the Edge Function."
                );
            }

            setSelectedEmployee(employee);
            setAdminWelcomeCode(result.welcomeCode);
            setCodeEmailAction("approved");
            setShowCodeModal(true);

            notify(
                "success",
                `Employee approved. Copy the Welcome Code and send it to ${employee.email}.`
            );

            await loadEmployees(true);
        } catch (error) {
            console.error("Approve employee error:", error);
            notify("error", getErrorMessage(error));
        } finally {
            setActionLoading("");
        }
    };

    // -----------------------------------------------------
    // REJECT EMPLOYEE
    // -----------------------------------------------------

    const openRejectModal = (employee) => {
        setSelectedEmployee(employee);
        setRejectionReason("");
        setShowRejectModal(true);
    };

    const handleReject = async () => {
        if (!selectedEmployee) return;

        if (selectedEmployee.business_id !== businessId) {
            notify(
                "error",
                "You can only reject registrations assigned to your business."
            );
            return;
        }

        setActionLoading(`reject-${selectedEmployee.id}`);

        try {
            await invokeWorkflow(
                "reject-employee",
                {
                    registrationId: selectedEmployee.id,
                    reason: rejectionReason.trim(),
                }
            );

            setShowRejectModal(false);
            setSelectedEmployee(null);

            notify("success", "Registration request rejected.");

            await loadEmployees(true);
        } catch (error) {
            console.error("Reject employee error:", error);
            notify("error", getErrorMessage(error));
        } finally {
            setActionLoading("");
        }
    };

    // -----------------------------------------------------
    // RESEND WELCOME CODE
    // -----------------------------------------------------

    const handleResendCode = async (employee) => {
        if (!businessId || employee.business_id !== businessId) {
            notify(
                "error",
                "You can only generate replacement codes for employees assigned to your business."
            );
            return;
        }

        const confirmed = window.confirm(
            `Generate a replacement Welcome Code for ${employee.full_name}?\n\nThe previous unused code will become invalid.`
        );

        if (!confirmed) return;

        setActionLoading(`resend-${employee.id}`);

        try {
            const result = await invokeWorkflow(
                "resend-code",
                {
                    registrationId: employee.id,
                }
            );

            if (!result.welcomeCode) {
                throw new Error(
                    "The replacement Welcome Code was not returned."
                );
            }

            setSelectedEmployee(employee);
            setAdminWelcomeCode(result.welcomeCode);
            setCodeEmailAction("resent");
            setShowCodeModal(true);

            notify(
                "success",
                `A replacement Welcome Code was generated for ${employee.email}.`
            );

            await loadEmployees(true);
        } catch (error) {
            console.error("Resend code error:", error);
            notify("error", getErrorMessage(error));
        } finally {
            setActionLoading("");
        }
    };

    // -----------------------------------------------------
    // REMOVE EMPLOYEE
    // -----------------------------------------------------

    const handleRemoveEmployee = async (employee) => {
        if (!businessId || employee.business_id !== businessId) {
            notify(
                "error",
                "You can only remove employees assigned to your business."
            );
            return;
        }

        const confirmed = window.confirm(
            `Remove ${employee.full_name} from this business?\n\nThis will revoke their business access.`
        );

        if (!confirmed) return;

        setActionLoading(`remove-${employee.id}`);

        try {
            await invokeWorkflow(
                "remove-employee",
                {
                    registrationId: employee.id,
                }
            );

            notify("success", "Employee removed successfully.");

            await loadEmployees(true);
        } catch (error) {
            console.error("Remove employee error:", error);
            notify("error", getErrorMessage(error));
        } finally {
            setActionLoading("");
        }
    };

    // -----------------------------------------------------
    // ACCESS CONTROL
    // -----------------------------------------------------

    if (!isAdmin) {
        return (
            <div className="um-access-denied">
                <ShieldCheck size={48} />
                <h2>Admin Access Required</h2>
                <p>
                    Only business administrators can access employee management.
                </p>
            </div>
        );
    }

    // -----------------------------------------------------
    // PAGE UI
    // -----------------------------------------------------

    return (
        <div className="um-page">

            {/* HEADER */}

            <div className="um-header">
                <div>
                    <div className="um-breadcrumb">
                        <span>Workspace</span>
                        <span>/</span>
                        <strong>User Management</strong>
                    </div>

                    <h1>User Management</h1>

                    <p>
                        Manage your business team, registration requests and employee access.
                    </p>
                </div>

                <button
                    className="um-refresh-button"
                    onClick={() => loadEmployees(true)}
                    disabled={refreshing || loading}
                >
                    <RefreshCw
                        size={16}
                        className={refreshing ? "um-spin" : ""}
                    />
                    Refresh
                </button>
            </div>

            {/* NOTIFICATION */}

            {message && (
                <div
                    className={`um-notification um-notification-${message.type}`}
                >
                    {message.type === "success" ? (
                        <CheckCircle2 size={18} />
                    ) : (
                        <AlertCircle size={18} />
                    )}

                    <span>{message.text}</span>

                    <button
                        onClick={() => setMessage(null)}
                        aria-label="Close notification"
                    >
                        <X size={16} />
                    </button>
                </div>
            )}

            {/* BUSINESS CONTEXT WARNING */}

            {!businessId && (
                <div className="um-context-warning">
                    <AlertCircle size={17} />
                    <span>
                        No active business is selected. You can view unassigned
                        registrations, but you must select a business to claim
                        and manage employees.
                    </span>
                </div>
            )}

            {/* STATISTICS */}

            <div className="um-stats-grid">
                <StatCard
                    title="Total Employees"
                    value={stats.total}
                    description="Business and unassigned records"
                    icon={Users}
                    color="purple"
                />

                <StatCard
                    title="Pending Requests"
                    value={stats.pending}
                    description="Waiting for approval"
                    icon={Clock3}
                    color="amber"
                />

                <StatCard
                    title="Approved"
                    value={stats.approved}
                    description="Waiting for first login"
                    icon={UserCheck}
                    color="blue"
                />

                <StatCard
                    title="Verified"
                    value={stats.verified}
                    description="Active employee accounts"
                    icon={ShieldCheck}
                    color="green"
                />

                <StatCard
                    title="Unassigned"
                    value={stats.unassigned}
                    description="Waiting to be claimed"
                    icon={UserPlus}
                    color="amber"
                />
            </div>

            {/* EMPLOYEE MANAGEMENT */}

            <div className="um-main-card">
                <div className="um-card-header">
                    <div>
                        <h2>Team Members</h2>
                        <p>
                            Review and manage employee accounts.
                        </p>
                    </div>

                    <span className="um-total-label">
                        {filteredEmployees.length} records
                    </span>
                </div>

                {/* FILTERS */}

                <div className="um-toolbar">
                    <div className="um-search">
                        <Search size={18} />

                        <input
                            type="text"
                            placeholder="Search name or email..."
                            value={search}
                            onChange={(event) =>
                                setSearch(event.target.value)
                            }
                        />
                    </div>

                    <div className="um-filter">
                        <Filter size={16} />

                        <select
                            value={statusFilter}
                            onChange={(event) =>
                                setStatusFilter(event.target.value)
                            }
                        >
                            <option value="all">All statuses</option>
                            <option value="pending">Pending</option>
                            <option value="approved">Approved</option>
                            <option value="verified">Verified</option>
                            <option value="rejected">Rejected</option>
                        </select>
                    </div>

                    <div className="um-filter">
                        <Users size={16} />

                        <select
                            value={roleFilter}
                            onChange={(event) =>
                                setRoleFilter(event.target.value)
                            }
                        >
                            <option value="all">All roles</option>
                            <option value="manager">Manager</option>
                            <option value="inventory_staff">
                                Inventory Staff
                            </option>
                        </select>
                    </div>
                </div>

                {/* TABLE */}

                {loading ? (
                    <div className="um-loading">
                        <LoaderCircle
                            size={30}
                            className="um-spin"
                        />
                        <p>Loading employee registrations...</p>
                    </div>
                ) : filteredEmployees.length === 0 ? (
                    <div className="um-empty">
                        <div className="um-empty-icon">
                            <Users size={30} />
                        </div>

                        <h3>No employees found</h3>

                        <p>
                            {employees.length === 0
                                ? "No employee registrations were returned by the server. Check the account-workflow function and its database permissions."
                                : "Try changing your search or filters."}
                        </p>

                        <button
                            className="um-action-button"
                            onClick={() => loadEmployees(true)}
                            disabled={refreshing}
                        >
                            <RefreshCw
                                size={14}
                                className={refreshing ? "um-spin" : ""}
                            />
                            Try again
                        </button>
                    </div>
                ) : (
                    <div className="um-table-wrapper">
                        <table className="um-table">
                            <thead>
                                <tr>
                                    <th>EMPLOYEE</th>
                                    <th>ROLE</th>
                                    <th>REGISTRATION DATE</th>
                                    <th>STATUS</th>
                                    <th>ACTIONS</th>
                                </tr>
                            </thead>

                            <tbody>
                                {filteredEmployees.map((employee) => {
                                    const isUnassigned =
                                        !employee.business_id;

                                    const belongsToCurrentBusiness =
                                        businessId &&
                                        employee.business_id === businessId;

                                    const isBusy =
                                        !!actionLoading ||
                                        !!claimingEmployee;

                                    return (
                                        <tr key={employee.id}>
                                            <td>
                                                <div className="um-employee">
                                                    <div className="um-avatar">
                                                        {getInitials(
                                                            employee.full_name
                                                        )}
                                                    </div>

                                                    <div className="um-employee-info">
                                                        <strong>
                                                            {employee.full_name}
                                                        </strong>

                                                        <span>
                                                            <Mail size={12} />
                                                            {employee.email || "No email"}
                                                        </span>
                                                    </div>
                                                </div>
                                            </td>

                                            <td>
                                                <RoleBadge
                                                    role={employee.requested_role}
                                                />
                                            </td>

                                            <td>
                                                <span className="um-date">
                                                    {formatDate(employee.created_at)}
                                                </span>
                                            </td>

                                            <td>
                                                <StatusBadge
                                                    status={employee.status}
                                                />
                                            </td>

                                            <td>
                                                <div className="um-actions">

                                                    {/* PENDING */}

                                                    {employee.status === "pending" && (
                                                        <>
                                                            {isUnassigned ? (
                                                                <button
                                                                    className="um-action-button"
                                                                    title="Claim employee for this business"
                                                                    disabled={
                                                                        !businessId ||
                                                                        isBusy
                                                                    }
                                                                    onClick={() =>
                                                                        handleClaimEmployee(employee)
                                                                    }
                                                                >
                                                                    {claimingEmployee === employee.id ? (
                                                                        <LoaderCircle
                                                                            size={15}
                                                                            className="um-spin"
                                                                        />
                                                                    ) : (
                                                                        <UserCheck size={15} />
                                                                    )}

                                                                    Claim
                                                                </button>
                                                            ) : belongsToCurrentBusiness ? (
                                                                <>
                                                                    <button
                                                                        className="um-icon-button um-approve"
                                                                        title="Approve and send Welcome Code"
                                                                        disabled={isBusy}
                                                                        onClick={() =>
                                                                            handleApprove(employee)
                                                                        }
                                                                    >
                                                                        {actionLoading === `approve-${employee.id}` ? (
                                                                            <LoaderCircle
                                                                                size={16}
                                                                                className="um-spin"
                                                                            />
                                                                        ) : (
                                                                            <Check size={17} />
                                                                        )}
                                                                    </button>

                                                                    <button
                                                                        className="um-icon-button um-reject"
                                                                        title="Reject registration"
                                                                        disabled={isBusy}
                                                                        onClick={() =>
                                                                            openRejectModal(employee)
                                                                        }
                                                                    >
                                                                        <X size={17} />
                                                                    </button>
                                                                </>
                                                            ) : (
                                                                <span className="um-date">
                                                                    Assigned to another business
                                                                </span>
                                                            )}
                                                        </>
                                                    )}

                                                    {/* APPROVED */}

                                                    {employee.status === "approved" &&
                                                        belongsToCurrentBusiness && (
                                                            <button
                                                                className="um-action-button"
                                                                disabled={isBusy}
                                                                onClick={() =>
                                                                    handleResendCode(employee)
                                                                }
                                                            >
                                                                {actionLoading === `resend-${employee.id}` ? (
                                                                    <LoaderCircle
                                                                        size={14}
                                                                        className="um-spin"
                                                                    />
                                                                ) : (
                                                                    <Send size={14} />
                                                                )}

                                                                Resend code
                                                            </button>
                                                        )}

                                                    {/* VERIFIED */}

                                                    {employee.status === "verified" &&
                                                        belongsToCurrentBusiness && (
                                                            <button
                                                                className="um-icon-button um-remove"
                                                                title="Remove employee"
                                                                disabled={isBusy}
                                                                onClick={() =>
                                                                    handleRemoveEmployee(employee)
                                                                }
                                                            >
                                                                {actionLoading === `remove-${employee.id}` ? (
                                                                    <LoaderCircle
                                                                        size={16}
                                                                        className="um-spin"
                                                                    />
                                                                ) : (
                                                                    <Trash2 size={16} />
                                                                )}
                                                            </button>
                                                        )}

                                                    {/* DETAILS */}

                                                    <button
                                                        className="um-icon-button um-view"
                                                        title="View details"
                                                        onClick={() =>
                                                            setShowDetails(employee.id)
                                                        }
                                                    >
                                                        <Eye size={16} />
                                                    </button>
                                                </div>
                                            </td>
                                        </tr>
                                    );
                                })}
                            </tbody>
                        </table>
                    </div>
                )}

                <div className="um-table-footer">
                    Showing {filteredEmployees.length} of{" "}
                    {employees.length} employee registrations
                </div>
            </div>

            {/* MANUAL WELCOME CODE MODAL */}

            {showCodeModal && (
                <div className="um-modal-overlay">
                    <div className="um-modal">
                        <div className="um-modal-icon um-modal-success">
                            <KeyRound size={27} />
                        </div>

                        <h2>
                            {codeEmailAction === "resent"
                                ? "Replacement Welcome Code"
                                : "Employee Approved Successfully"}
                        </h2>

                        <p>
                            Share this Welcome Code manually with:
                        </p>

                        <div className="um-code-box">
                            <strong>
                                {selectedEmployee?.email}
                            </strong>

                            <div
                                style={{
                                    marginTop: "15px",
                                    fontSize: "25px",
                                    fontWeight: "bold",
                                    letterSpacing: "5px",
                                    overflowWrap: "anywhere",
                                }}
                            >
                                {adminWelcomeCode}
                            </div>
                        </div>

                        <button
                            className="um-primary-button"
                            onClick={async () => {
                                try {
                                    await navigator.clipboard.writeText(
                                        adminWelcomeCode
                                    );

                                    notify(
                                        "success",
                                        "Welcome Code copied. You can now send it to the employee."
                                    );
                                } catch (error) {
                                    notify(
                                        "error",
                                        "Could not copy the code. Please copy it manually."
                                    );
                                }
                            }}
                        >
                            <Copy size={17} style={{ marginRight: "8px" }} />
                            Copy Welcome Code
                        </button>

                        <div className="um-code-warning">
                            <AlertCircle size={16} />

                            <span>
                                Send this code to the employee using Gmail,
                                WhatsApp, or another private communication channel.
                                It expires after 24 hours and can only be used once.
                            </span>
                        </div>

                        <button
                            className="um-primary-button"
                            onClick={() => {
                                setShowCodeModal(false);
                                setSelectedEmployee(null);
                                setAdminWelcomeCode("");
                            }}
                        >
                            Done
                        </button>
                    </div>
                </div>
            )}

            {/* REJECTION MODAL */}

            {showRejectModal && (
                <div className="um-modal-overlay">
                    <div className="um-modal">
                        <div className="um-modal-icon um-modal-danger">
                            <XCircle size={27} />
                        </div>

                        <h2>Reject Registration</h2>

                        <p>
                            Reject the registration request from{" "}
                            <strong>
                                {selectedEmployee?.full_name}
                            </strong>
                            ?
                        </p>

                        <textarea
                            className="um-rejection-input"
                            placeholder="Reason for rejection (optional)"
                            value={rejectionReason}
                            onChange={(event) =>
                                setRejectionReason(event.target.value)
                            }
                            rows={4}
                        />

                        <div className="um-modal-actions">
                            <button
                                className="um-secondary-button"
                                onClick={() => {
                                    setShowRejectModal(false);
                                    setSelectedEmployee(null);
                                }}
                                disabled={!!actionLoading}
                            >
                                Cancel
                            </button>

                            <button
                                className="um-danger-button"
                                onClick={handleReject}
                                disabled={!!actionLoading}
                            >
                                {actionLoading.startsWith("reject-") ? (
                                    <LoaderCircle
                                        size={16}
                                        className="um-spin"
                                    />
                                ) : (
                                    <X size={16} />
                                )}

                                Reject Request
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* EMPLOYEE DETAILS MODAL */}

            {showDetails && (
                <div className="um-modal-overlay">
                    <div className="um-modal">
                        {(() => {
                            const employee = employees.find(
                                (item) => item.id === showDetails
                            );

                            if (!employee) return null;

                            return (
                                <>
                                    <div className="um-modal-icon um-modal-info">
                                        <UserRound size={27} />
                                    </div>

                                    <h2>Employee Details</h2>

                                    <div className="um-details">
                                        <div>
                                            <span>Full name</span>
                                            <strong>{employee.full_name}</strong>
                                        </div>

                                        <div>
                                            <span>Email</span>
                                            <strong>{employee.email}</strong>
                                        </div>

                                        <div>
                                            <span>Requested role</span>
                                            <strong>
                                                {ROLE_LABELS[employee.requested_role] ||
                                                    employee.requested_role}
                                            </strong>
                                        </div>

                                        <div>
                                            <span>Registration status</span>
                                            <StatusBadge status={employee.status} />
                                        </div>

                                        <div>
                                            <span>Registration date</span>
                                            <strong>
                                                {formatDate(employee.created_at)}
                                            </strong>
                                        </div>

                                        <div>
                                            <span>Approved date</span>
                                            <strong>
                                                {formatDate(employee.approved_at)}
                                            </strong>
                                        </div>

                                        <div>
                                            <span>Verified date</span>
                                            <strong>
                                                {formatDate(employee.verified_at)}
                                            </strong>
                                        </div>

                                        <div>
                                            <span>Business assignment</span>
                                            <strong>
                                                {!employee.business_id
                                                    ? "Not yet claimed"
                                                    : employee.claimed_at
                                                        ? "Claimed by Admin"
                                                        : "Assigned"}
                                            </strong>
                                        </div>

                                        <div>
                                            <span>Claimed date</span>
                                            <strong>
                                                {formatDate(employee.claimed_at)}
                                            </strong>
                                        </div>

                                        {employee.rejection_reason && (
                                            <div>
                                                <span>Rejection reason</span>
                                                <strong>
                                                    {employee.rejection_reason}
                                                </strong>
                                            </div>
                                        )}
                                    </div>

                                    <button
                                        className="um-primary-button"
                                        onClick={() => setShowDetails(null)}
                                    >
                                        Close
                                    </button>
                                </>
                            );
                        })()}
                    </div>
                </div>
            )}

            {/* PAGE STYLES */}

            <style>{`
                .um-page {
                    width: 100%;
                    color: var(--text);
                    padding-bottom: 30px;
                }

                .um-header {
                    display: flex;
                    align-items: center;
                    justify-content: space-between;
                    gap: 20px;
                    margin-bottom: 26px;
                }

                .um-breadcrumb {
                    display: flex;
                    gap: 9px;
                    align-items: center;
                    font-size: 12px;
                    color: var(--muted);
                    margin-bottom: 10px;
                }

                .um-breadcrumb strong {
                    color: var(--text);
                }

                .um-header h1 {
                    font-size: 27px;
                    font-weight: 750;
                    letter-spacing: -.8px;
                    margin: 0 0 7px;
                }

                .um-header p {
                    color: var(--muted);
                    font-size: 13px;
                    margin: 0;
                }

                .um-refresh-button,
                .um-action-button {
                    display: inline-flex;
                    align-items: center;
                    justify-content: center;
                    gap: 8px;
                    border: 1px solid var(--border);
                    border-radius: 9px;
                    padding: 10px 14px;
                    background: var(--surface);
                    color: var(--text);
                    font-size: 12px;
                    font-weight: 650;
                    cursor: pointer;
                }

                .um-refresh-button:disabled,
                .um-action-button:disabled {
                    opacity: .5;
                    cursor: not-allowed;
                }

                .um-context-warning {
                    display: flex;
                    align-items: flex-start;
                    gap: 10px;
                    padding: 12px 15px;
                    margin-bottom: 17px;
                    border-radius: 10px;
                    color: #d97706;
                    background: rgba(217,119,6,.10);
                    font-size: 12px;
                    line-height: 1.6;
                }

                .um-context-warning svg {
                    flex-shrink: 0;
                    margin-top: 1px;
                }

                .um-stats-grid {
                    display: grid;
                    grid-template-columns: repeat(4, minmax(0, 1fr));
                    gap: 15px;
                    margin-bottom: 23px;
                }

                .um-stat-card {
                    display: flex;
                    gap: 14px;
                    align-items: center;
                    padding: 19px;
                    background: var(--surface);
                    border: 1px solid var(--border);
                    border-radius: 13px;
                    min-width: 0;
                }

                .um-stat-icon {
                    width: 45px;
                    height: 45px;
                    border-radius: 12px;
                    display: grid;
                    place-items: center;
                    flex-shrink: 0;
                }

                .um-stat-icon-purple {
                    color: #8b5cf6;
                    background: rgba(139,92,246,.12);
                }

                .um-stat-icon-amber {
                    color: #d97706;
                    background: rgba(217,119,6,.12);
                }

                .um-stat-icon-blue {
                    color: #3b82f6;
                    background: rgba(59,130,246,.12);
                }

                .um-stat-icon-green {
                    color: #16a34a;
                    background: rgba(22,163,74,.12);
                }

                .um-stat-content {
                    min-width: 0;
                }

                .um-stat-content p {
                    margin: 0 0 5px;
                    color: var(--muted);
                    font-size: 11px;
                    font-weight: 600;
                }

                .um-stat-content h3 {
                    margin: 0;
                    font-size: 25px;
                    font-weight: 750;
                    line-height: 1.2;
                }

                .um-stat-content span {
                    display: block;
                    color: var(--muted);
                    font-size: 10px;
                    margin-top: 5px;
                }

                .um-main-card {
                    background: var(--surface);
                    border: 1px solid var(--border);
                    border-radius: 14px;
                    overflow: hidden;
                }

                .um-card-header {
                    display: flex;
                    justify-content: space-between;
                    align-items: center;
                    padding: 21px 22px;
                    border-bottom: 1px solid var(--border);
                }

                .um-card-header h2 {
                    margin: 0 0 5px;
                    font-size: 16px;
                    font-weight: 750;
                }

                .um-card-header p {
                    margin: 0;
                    color: var(--muted);
                    font-size: 12px;
                }

                .um-total-label {
                    font-size: 11px;
                    color: var(--muted);
                    padding: 7px 11px;
                    border: 1px solid var(--border);
                    border-radius: 20px;
                    white-space: nowrap;
                }

                .um-toolbar {
                    padding: 16px 22px;
                    display: flex;
                    gap: 11px;
                    border-bottom: 1px solid var(--border);
                }

                .um-search {
                    flex: 1;
                    display: flex;
                    align-items: center;
                    gap: 10px;
                    min-width: 150px;
                    padding: 0 12px;
                    height: 42px;
                    border: 1px solid var(--border);
                    border-radius: 9px;
                    color: var(--muted);
                }

                .um-search input {
                    flex: 1;
                    min-width: 0;
                    border: 0;
                    outline: none;
                    background: transparent;
                    color: var(--text);
                    font-size: 12px;
                }

                .um-search input::placeholder {
                    color: var(--muted);
                }

                .um-filter {
                    height: 42px;
                    display: flex;
                    align-items: center;
                    gap: 7px;
                    padding: 0 10px;
                    border: 1px solid var(--border);
                    border-radius: 9px;
                    color: var(--muted);
                }

                .um-filter select {
                    border: 0;
                    outline: none;
                    background: transparent;
                    color: var(--text);
                    font-size: 11px;
                    cursor: pointer;
                    max-width: 130px;
                }

                .um-filter option {
                    background: var(--surface);
                    color: var(--text);
                }

                .um-table-wrapper {
                    width: 100%;
                    overflow-x: auto;
                }

                .um-table {
                    width: 100%;
                    border-collapse: collapse;
                    min-width: 730px;
                }

                .um-table th {
                    text-align: left;
                    padding: 14px 18px;
                    color: var(--muted);
                    font-size: 9px;
                    letter-spacing: .7px;
                    font-weight: 750;
                    background: var(--surface-secondary);
                    white-space: nowrap;
                }

                .um-table td {
                    padding: 15px 18px;
                    border-bottom: 1px solid var(--border);
                    font-size: 12px;
                }

                .um-table tbody tr:last-child td {
                    border-bottom: 0;
                }

                .um-employee {
                    display: flex;
                    align-items: center;
                    gap: 11px;
                }

                .um-avatar {
                    width: 38px;
                    height: 38px;
                    display: grid;
                    place-items: center;
                    border-radius: 11px;
                    background: var(--surface-secondary);
                    border: 1px solid var(--border);
                    color: var(--text);
                    font-size: 12px;
                    font-weight: 750;
                    flex-shrink: 0;
                }

                .um-employee-info {
                    display: flex;
                    flex-direction: column;
                    gap: 5px;
                    min-width: 0;
                }

                .um-employee-info strong {
                    font-size: 12px;
                    font-weight: 700;
                }

                .um-employee-info span {
                    display: flex;
                    align-items: center;
                    gap: 5px;
                    color: var(--muted);
                    font-size: 10px;
                    overflow-wrap: anywhere;
                }

                .um-status,
                .um-role {
                    display: inline-flex;
                    align-items: center;
                    gap: 6px;
                    padding: 6px 9px;
                    border-radius: 20px;
                    font-size: 10px;
                    font-weight: 700;
                    white-space: nowrap;
                }

                .um-status-amber {
                    background: rgba(217,119,6,.12);
                    color: #d97706;
                }

                .um-status-blue {
                    background: rgba(59,130,246,.12);
                    color: #3b82f6;
                }

                .um-status-green {
                    background: rgba(22,163,74,.12);
                    color: #16a34a;
                }

                .um-status-red {
                    background: rgba(239,68,68,.12);
                    color: #ef4444;
                }

                .um-role-manager {
                    color: #8b5cf6;
                    background: rgba(139,92,246,.12);
                }

                .um-role-staff {
                    color: #0d9488;
                    background: rgba(13,148,136,.12);
                }

                .um-date {
                    color: var(--muted);
                    font-size: 11px;
                }

                .um-actions {
                    display: flex;
                    align-items: center;
                    gap: 6px;
                    flex-wrap: wrap;
                }

                .um-icon-button {
                    width: 32px;
                    height: 32px;
                    display: grid;
                    place-items: center;
                    border: 1px solid var(--border);
                    border-radius: 8px;
                    background: var(--surface);
                    color: var(--muted);
                    cursor: pointer;
                }

                .um-icon-button:disabled {
                    opacity: .5;
                    cursor: not-allowed;
                }

                .um-approve {
                    color: #16a34a;
                    border-color: rgba(22,163,74,.25);
                    background: rgba(22,163,74,.07);
                }

                .um-reject,
                .um-remove {
                    color: #ef4444;
                    border-color: rgba(239,68,68,.25);
                }

                .um-view {
                    color: var(--muted);
                }

                .um-action-button {
                    padding: 7px 10px;
                    font-size: 10px;
                    white-space: nowrap;
                }

                .um-table-footer {
                    border-top: 1px solid var(--border);
                    padding: 13px 20px;
                    font-size: 10px;
                    color: var(--muted);
                }

                .um-loading,
                .um-empty {
                    min-height: 240px;
                    display: flex;
                    flex-direction: column;
                    align-items: center;
                    justify-content: center;
                    color: var(--muted);
                    gap: 10px;
                    padding: 25px;
                    text-align: center;
                }

                .um-loading p,
                .um-empty p {
                    font-size: 12px;
                    line-height: 1.7;
                    margin: 0;
                    max-width: 500px;
                }

                .um-empty h3 {
                    margin: 0;
                    font-size: 15px;
                    color: var(--text);
                }

                .um-empty-icon {
                    width: 58px;
                    height: 58px;
                    border-radius: 16px;
                    display: grid;
                    place-items: center;
                    background: var(--surface-secondary);
                    border: 1px solid var(--border);
                }

                .um-notification {
                    display: flex;
                    align-items: center;
                    gap: 10px;
                    padding: 12px 15px;
                    border-radius: 10px;
                    margin-bottom: 17px;
                    font-size: 12px;
                }

                .um-notification-success {
                    color: #16a34a;
                    background: rgba(22,163,74,.10);
                }

                .um-notification-error {
                    color: #ef4444;
                    background: rgba(239,68,68,.10);
                }

                .um-notification span {
                    flex: 1;
                    overflow-wrap: anywhere;
                }

                .um-notification button {
                    border: 0;
                    background: transparent;
                    color: inherit;
                    cursor: pointer;
                }

                .um-modal-overlay {
                    position: fixed;
                    inset: 0;
                    z-index: 1000;
                    background: rgba(0,0,0,.55);
                    display: grid;
                    place-items: center;
                    padding: 18px;
                    backdrop-filter: blur(4px);
                }

                .um-modal {
                    width: min(100%, 440px);
                    max-height: 90vh;
                    overflow-y: auto;
                    padding: 28px;
                    background: var(--surface);
                    border: 1px solid var(--border);
                    border-radius: 17px;
                    box-shadow: 0 20px 70px rgba(0,0,0,.22);
                    text-align: center;
                }

                .um-modal-icon {
                    width: 55px;
                    height: 55px;
                    border-radius: 16px;
                    display: grid;
                    place-items: center;
                    margin: 0 auto 15px;
                }

                .um-modal-success {
                    color: #16a34a;
                    background: rgba(22,163,74,.12);
                }

                .um-modal-danger {
                    color: #ef4444;
                    background: rgba(239,68,68,.12);
                }

                .um-modal-info {
                    color: #3b82f6;
                    background: rgba(59,130,246,.12);
                }

                .um-modal h2 {
                    font-size: 19px;
                    margin: 0 0 9px;
                }

                .um-modal > p {
                    color: var(--muted);
                    font-size: 12px;
                    line-height: 1.7;
                    margin: 0 0 19px;
                }

                .um-code-box {
                    display: flex;
                    align-items: center;
                    justify-content: center;
                    padding: 15px;
                    border: 1px dashed var(--border);
                    border-radius: 11px;
                    background: var(--surface-secondary);
                    gap: 10px;
                    overflow-wrap: anywhere;
                }

                .um-code-box strong {
                    font-size: 13px;
                    color: var(--text);
                    overflow-wrap: anywhere;
                }

                .um-code-warning {
                    display: flex;
                    gap: 8px;
                    text-align: left;
                    color: #d97706;
                    font-size: 11px;
                    line-height: 1.6;
                    margin: 15px 0 20px;
                }

                .um-code-warning svg {
                    flex-shrink: 0;
                }

                .um-primary-button,
                .um-secondary-button,
                .um-danger-button {
                    display: inline-flex;
                    align-items: center;
                    justify-content: center;
                    gap: 8px;
                    min-height: 41px;
                    padding: 10px 17px;
                    border: 0;
                    border-radius: 9px;
                    font-size: 12px;
                    font-weight: 700;
                    cursor: pointer;
                }

                .um-primary-button {
                    width: 100%;
                    background: #635bdb;
                    color: white;
                }

                .um-secondary-button {
                    background: var(--surface-secondary);
                    color: var(--text);
                    border: 1px solid var(--border);
                }

                .um-danger-button {
                    background: #dc2626;
                    color: white;
                }

                .um-modal-actions {
                    display: flex;
                    justify-content: flex-end;
                    gap: 10px;
                    margin-top: 17px;
                }

                .um-modal-actions button:disabled {
                    opacity: .6;
                    cursor: not-allowed;
                }

                .um-rejection-input {
                    width: 100%;
                    resize: vertical;
                    padding: 12px;
                    border-radius: 9px;
                    border: 1px solid var(--border);
                    outline: none;
                    background: var(--surface-secondary);
                    color: var(--text);
                    font: inherit;
                    font-size: 12px;
                    text-align: left;
                }

                .um-details {
                    text-align: left;
                    margin: 18px 0;
                    border: 1px solid var(--border);
                    border-radius: 10px;
                    overflow: hidden;
                }

                .um-details > div {
                    display: flex;
                    align-items: center;
                    justify-content: space-between;
                    gap: 12px;
                    padding: 12px;
                    border-bottom: 1px solid var(--border);
                }

                .um-details > div:last-child {
                    border-bottom: 0;
                }

                .um-details span {
                    font-size: 11px;
                    color: var(--muted);
                }

                .um-details strong {
                    font-size: 11px;
                    text-align: right;
                    overflow-wrap: anywhere;
                }

                .um-access-denied {
                    min-height: 350px;
                    display: flex;
                    flex-direction: column;
                    align-items: center;
                    justify-content: center;
                    text-align: center;
                    gap: 12px;
                    color: var(--muted);
                }

                .um-access-denied h2 {
                    color: var(--text);
                    margin: 0;
                }

                .um-access-denied p {
                    font-size: 13px;
                }

                .um-spin {
                    animation: um-rotate 1s linear infinite;
                }

                @keyframes um-rotate {
                    to {
                        transform: rotate(360deg);
                    }
                }

                @media (min-width: 1200px) {
                    .um-stats-grid {
                        grid-template-columns: repeat(5, minmax(0, 1fr));
                    }
                }

                @media (max-width: 1199px) {
                    .um-stats-grid {
                        grid-template-columns: repeat(3, minmax(0, 1fr));
                    }
                }

                @media (max-width: 850px) {
                    .um-stats-grid {
                        grid-template-columns: repeat(2, minmax(0, 1fr));
                    }

                    .um-toolbar {
                        flex-wrap: wrap;
                    }

                    .um-search {
                        flex-basis: 100%;
                    }
                }

                @media (max-width: 650px) {
                    .um-header {
                        align-items: flex-start;
                    }

                    .um-header h1 {
                        font-size: 23px;
                    }

                    .um-filter {
                        flex: 1;
                    }

                    .um-filter select {
                        max-width: 100%;
                        width: 100%;
                    }

                    .um-card-header {
                        padding: 17px;
                    }

                    .um-stat-card {
                        padding: 13px;
                        gap: 9px;
                    }

                    .um-stat-icon {
                        width: 38px;
                        height: 38px;
                    }

                    .um-stat-content h3 {
                        font-size: 21px;
                    }

                    .um-stat-content span {
                        font-size: 9px;
                    }
                }

                @media (max-width: 390px) {
                    .um-stats-grid {
                        grid-template-columns: 1fr;
                    }

                    .um-refresh-button {
                        padding: 9px;
                        font-size: 0;
                    }
                }
            `}</style>
        </div>
    );
}