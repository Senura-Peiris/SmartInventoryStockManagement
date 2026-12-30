
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SUPABASE_ANON_KEY = Deno.env.get("SUPABASE_ANON_KEY")!;
const SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

const admin = createClient(SUPABASE_URL, SERVICE_ROLE_KEY, {
  auth: {
    persistSession: false,
    autoRefreshToken: false,
  },
});


const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-supabase-api-version",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Max-Age": "86400",
};

const jsonResponse = (data: unknown, status = 200) => {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      ...corsHeaders,
      "Content-Type": "application/json",
    },
  });
};


class HttpError extends Error {
  status: number;

  constructor(message: string, status = 400) {
    super(message);
    this.status = status;
  }
}

function json(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      ...corsHeaders,
      "Content-Type": "application/json",
    },
  });
}

// ------------------------------------------------------------
// WELCOME CODE GENERATION
// ------------------------------------------------------------

function makeWelcomeCode() {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const bytes = new Uint8Array(10);

  crypto.getRandomValues(bytes);

  return Array.from(
    bytes,
    (byte) => alphabet[byte % alphabet.length],
  ).join("");
}

async function hashWelcomeCode(code: string) {
  const digest = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(code.trim().toUpperCase()),
  );

  return Array.from(new Uint8Array(digest))
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("");
}

async function getCaller(req: Request) {
  const authHeader = req.headers.get("Authorization");

  if (!authHeader) {
    throw new HttpError("Authorization is required.", 401);
  }

  const caller = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
    global: {
      headers: {
        Authorization: authHeader,
      },
    },
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });

  const { data, error } = await caller.auth.getUser();

  if (error || !data.user) {
    throw new HttpError("Please sign in again.", 401);
  }

  return data.user;
}

// ------------------------------------------------------------
// ADMIN AUTHORIZATION
// ------------------------------------------------------------

async function requireAdminOfBusiness(
  userId: string,
  businessId: string,
) {
  const { data, error } = await admin
    .from("business_members")
    .select("id, role")
    .eq("business_id", businessId)
    .eq("user_id", userId)
    .eq("role", "admin")
    .maybeSingle();

  if (error) {
    throw new HttpError(error.message, 500);
  }

  if (!data) {
    throw new HttpError(
      "You are not an Admin of this business.",
      403,
    );
  }
}


// ------------------------------------------------------------
// EMPLOYEE JOINED NOTIFICATION
// ------------------------------------------------------------

async function notifyBusinessAdminsEmployeeJoined({
  businessId,
  employeeId,
  employeeName,
  employeeRole,
}: {
  businessId: string;
  employeeId: string;
  employeeName: string;
  employeeRole: string;
}) {
  try {
    // Find all Admins belonging to this business.
    const { data: admins, error: adminError } = await admin
      .from("business_members")
      .select("user_id")
      .eq("business_id", businessId)
      .eq("role", "admin");

    if (adminError) {
      throw adminError;
    }

    const recipients = [
      ...new Set(
        (admins || [])
          .map((item) => item.user_id)
          .filter((id) => id && id !== employeeId),
      ),
    ];

    if (recipients.length === 0) {
      console.warn(
        "No Admin recipients found for employee notification:",
        businessId,
      );
      return;
    }

    const isManager = employeeRole === "manager";

    const title = isManager
      ? "New Manager Joined"
      : "New Inventory Staff Joined";

    const message = isManager
      ? `${employeeName} successfully verified their Welcome Code and joined your business as a Manager.`
      : `${employeeName} successfully verified their Welcome Code and joined your business as Inventory Staff.`;

    const notificationRows = recipients.map((recipientId) => ({
      business_id: businessId,
      recipient_id: recipientId,
      actor_id: employeeId,
      type: "employee_joined",
      title,
      message,
      is_read: false,
      metadata: {
        employee_name: employeeName,
        employee_role: employeeRole,
        employee_id: employeeId,
      },
    }));

    const { error: insertError } = await admin
      .from("notifications")
      .insert(notificationRows);

    if (insertError) {
      throw insertError;
    }

    console.log(
      "Employee joined notification created:",
      employeeName,
      employeeRole,
    );
  } catch (error) {
    // Do not undo a successful employee activation because
    // notification delivery failed.
    console.error(
      "Could not create employee joined notification:",
      error,
    );
  }
}


// A verified Admin profile can view the global unassigned queue.
// Claiming and approving still require business membership.
async function requireAdminAccount(userId: string) {
    const { data, error } = await admin
        .from("profiles")
        .select("id, role, status")
        .eq("id", userId)
        .maybeSingle();

    if (error) {
        throw new HttpError(error.message, 500);
    }

    if (
        !data ||
        data.role !== "admin" ||
        data.status !== "verified"
    ) {
        throw new HttpError(
            "Only verified administrators can view employee registrations.",
            403,
        );
    }
}

async function getRegistrationForAdmin(
  registrationId: string,
  userId: string,
) {
  const { data: registration, error } = await admin
    .from("employee_registrations")
    .select("*")
    .eq("id", registrationId)
    .maybeSingle();

  if (error) {
    throw new HttpError(error.message, 500);
  }

  if (!registration) {
    throw new HttpError("Employee registration not found.", 404);
  }

  if (!registration.business_id) {
    throw new HttpError(
      "Claim this employee for a business before continuing.",
    );
  }

  await requireAdminOfBusiness(userId, registration.business_id);

  return registration;
}

// ------------------------------------------------------------
// EXISTING ACCOUNT RECOVERY
// ------------------------------------------------------------

function getRequestedEmployeeRole(
  metadata: Record<string, unknown>,
  profileRole: string,
) {
  // Check the explicit registration role before generic role fields.
  const possibleRoles = [
    metadata.requestedRole,
    metadata.requested_role,
    metadata.accountType,
    metadata.account_type,
    metadata.userType,
    metadata.user_type,
    metadata.role,
    profileRole,
  ];

  for (const value of possibleRoles) {
    const role = String(value || "").trim().toLowerCase();

    if (role === "manager" || role === "inventory_staff") {
      return role;
    }
  }

  return null;
}

/**
 * Finds existing pending employee profiles that do not yet have
 * employee_registrations records.
 *
 * This recovers accounts created by the Auth trigger even when
 * the frontend did not successfully call register-employee.
 */
async function recoverMissingEmployeeRegistrations() {
  const { data: profiles, error: profilesError } = await admin
    .from("profiles")
    .select("id, full_name, role, status, created_at")
    .eq("status", "pending")
    .in("role", ["manager", "inventory_staff"]);

  if (profilesError) {
    throw new HttpError(
      `Could not load pending profiles: ${profilesError.message}`,
      500,
    );
  }

  let recovered = 0;

  for (const profile of profiles || []) {
    try {
      const { data: existing, error: existingError } = await admin
        .from("employee_registrations")
        .select("id")
        .eq("user_id", profile.id)
        .maybeSingle();

      if (existingError) {
        console.error(
          "Registration lookup failed:",
          profile.id,
          existingError.message,
        );
        continue;
      }

      if (existing) continue;

      const {
        data: authResult,
        error: authError,
      } = await admin.auth.admin.getUserById(profile.id);

      if (authError || !authResult?.user) {
        console.error(
          "Could not retrieve Auth user:",
          profile.id,
          authError?.message,
        );
        continue;
      }

      const authUser = authResult.user;
      const metadata = authUser.user_metadata || {};

      const requestedRole = getRequestedEmployeeRole(
        metadata,
        profile.role,
      );

      if (!requestedRole || !authUser.email) {
        console.warn(
          "Could not determine employee role/email:",
          profile.id,
        );
        continue;
      }

      const fullName =
        String(
          metadata.fullName ||
          metadata.full_name ||
          profile.full_name ||
          "",
        ).trim() || "Employee";

      const { error: insertError } = await admin
        .from("employee_registrations")
        .insert({
          user_id: profile.id,
          business_id: null,
          full_name: fullName,
          email: authUser.email,
          requested_role: requestedRole,
          status: "pending",
        });

      if (insertError) {
        // Another request may have recovered this account first.
        if (insertError.code !== "23505") {
          console.error(
            "Could not recover registration:",
            profile.id,
            insertError.message,
          );
          continue;
        }
      } else {
        recovered++;
      }

      // Correct the profile if the Auth metadata contains the
      // employee's actual selected role.
      if (profile.role !== requestedRole) {
        const { error: updateProfileError } = await admin
          .from("profiles")
          .update({
            role: requestedRole,
          })
          .eq("id", profile.id);

        if (updateProfileError) {
          console.error(
            "Could not update recovered profile role:",
            updateProfileError.message,
          );
        }
      }
    } catch (error) {
      console.error(
        "Employee recovery error:",
        profile.id,
        error,
      );
    }
  }

  return recovered;
}

// ------------------------------------------------------------
// MAIN EDGE FUNCTION
// ------------------------------------------------------------

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", {
      headers: corsHeaders,
    });
  }

  if (req.method !== "POST") {
    return json(
      {
        success: false,
        message: "Method not allowed.",
      },
      405,
    );
  }

  try {
    const user = await getCaller(req);
    const body = await req.json();
    const action = String(body.action || "");

    switch (action) {

      // --------------------------------------------------------
      // ADMIN: REGISTER BUSINESS
      // --------------------------------------------------------

      case "register-business": {
        const companyName = String(body.companyName || "").trim();
        const fullName = String(body.fullName || "").trim();

        if (!companyName || !fullName) {
          throw new HttpError(
            "Business name and full name are required.",
          );
        }

        const { data: existingMemberships, error: membershipError } =
          await admin
            .from("business_members")
            .select("business_id, role")
            .eq("user_id", user.id)
            .eq("role", "admin");

        if (membershipError) {
          throw new HttpError(membershipError.message, 500);
        }

        if (existingMemberships?.length) {
          const { data: existingBusiness } = await admin
            .from("businesses")
            .select("id, name, business_registration_id")
            .eq("id", existingMemberships[0].business_id)
            .maybeSingle();

          return json({
            success: true,
            existing: true,
            business: existingBusiness,
            businessRegistrationId:
              existingBusiness?.business_registration_id || null,
          });
        }

        const registrationId =
          "BIZ-" +
          crypto.randomUUID()
            .replaceAll("-", "")
            .slice(0, 12)
            .toUpperCase();

        const { data: business, error: businessError } = await admin
          .from("businesses")
          .insert({
            name: companyName,
            owner_id: user.id,
            business_registration_id: registrationId,
          })
          .select("id, name, business_registration_id")
          .single();

        if (businessError) {
          throw new HttpError(businessError.message, 500);
        }

        const { error: memberError } = await admin
          .from("business_members")
          .insert({
            business_id: business.id,
            user_id: user.id,
            role: "admin",
          });

        if (memberError) {
          throw new HttpError(memberError.message, 500);
        }

        const { error: profileError } = await admin
          .from("profiles")
          .upsert({
            id: user.id,
            full_name: fullName,
            company_name: companyName,
            role: "admin",
            status: "verified",
          });

        if (profileError) {
          throw new HttpError(profileError.message, 500);
        }

        return json({
          success: true,
          business,
          businessRegistrationId: registrationId,
        });
      }

      // --------------------------------------------------------
      // EMPLOYEE: REGISTER WITHOUT BUSINESS ID
      // --------------------------------------------------------

      case "register-employee": {
        const fullName = String(body.fullName || "").trim();
        const requestedRole = String(
          body.requestedRole || "",
        ).trim().toLowerCase();

        if (!fullName) {
          throw new HttpError("Full name is required.");
        }

        if (!["manager", "inventory_staff"].includes(requestedRole)) {
          throw new HttpError("Invalid employee role.");
        }

        if (!user.email) {
          throw new HttpError("Your account does not have an email address.");
        }

        const { data: existing, error: existingError } = await admin
          .from("employee_registrations")
          .select("*")
          .eq("user_id", user.id)
          .maybeSingle();

        if (existingError) {
          throw new HttpError(existingError.message, 500);
        }

        if (existing) {
          return json({
            success: true,
            registration: existing,
            existing: true,
          });
        }

        const { data: registration, error } = await admin
          .from("employee_registrations")
          .insert({
            user_id: user.id,
            business_id: null,
            full_name: fullName,
            email: user.email,
            requested_role: requestedRole,
            status: "pending",
          })
          .select("*")
          .single();

        if (error) {
          throw new HttpError(error.message, 500);
        }

        const { error: profileError } = await admin
          .from("profiles")
          .upsert({
            id: user.id,
            full_name: fullName,
            role: requestedRole,
            status: "pending",
          });

        if (profileError) {
          throw new HttpError(profileError.message, 500);
        }

        return json({
          success: true,
          registration,
        });
      }

      // --------------------------------------------------------
      // EMPLOYEE: GET OWN REGISTRATION STATUS
      // --------------------------------------------------------

      case "get-employee-status": {
        const { data, error } = await admin
          .from("employee_registrations")
          .select(
            "id, user_id, business_id, requested_role, status, rejection_reason",
          )
          .eq("user_id", user.id)
          .maybeSingle();

        if (error) {
          throw new HttpError(error.message, 500);
        }

        return json({
          success: true,
          registration: data,
        });
      }

      // --------------------------------------------------------
      // USER: GET OWN BUSINESS MEMBERSHIPS
      // --------------------------------------------------------

      case "get-my-membership": {
        const { data, error } = await admin
          .from("business_members")
          .select("id, business_id, user_id, role")
          .eq("user_id", user.id);

        if (error) {
          throw new HttpError(error.message, 500);
        }

        return json({
          success: true,
          memberships: data || [],
        });
      }

      // --------------------------------------------------------
      // ADMIN: RECOVER AND LIST UNASSIGNED REGISTRATIONS
      // --------------------------------------------------------

case "list-unassigned-registrations": {
    await requireAdminAccount(user.id);

    let recoveredCount = 0;
    let recoveryError = null;

    // Recovery should never prevent existing registrations
    // from appearing in the Admin dashboard.
    try {
        recoveredCount =
            await recoverMissingEmployeeRegistrations();
    } catch (error) {
        recoveryError =
            error instanceof Error
                ? error.message
                : String(error);

        console.error(
            "Registration recovery failed:",
            recoveryError
        );
    }

    // Retrieve existing unassigned registrations.
    const { data, error, count } = await admin
        .from("employee_registrations")
        .select("*", { count: "exact" })
        .is("business_id", null)
        .order("created_at", { ascending: false });

    if (error) {
        console.error(
            "Employee registration retrieval failed:",
            error
        );

        throw new HttpError(
            `Could not retrieve registrations: ${error.message}`,
            500
        );
    }

    console.log("Admin ID:", user.id);
    console.log("Registrations found:", count);
    console.log("Registrations:", data);

    return json({
        success: true,
        registrations: data ?? [],
        recoveredCount,
        recoveryError,
        totalCount: count ?? 0,
    });
}



      // --------------------------------------------------------
      // ADMIN: CLAIM EMPLOYEE
      // --------------------------------------------------------

      case "claim-employee-registration": {
        const registrationId = String(body.registrationId || "");
        const businessId = String(body.businessId || "");

        if (!registrationId || !businessId) {
          throw new HttpError(
            "Registration and business are required.",
          );
        }

        await requireAdminOfBusiness(user.id, businessId);

        const { data, error } = await admin
          .from("employee_registrations")
          .update({
            business_id: businessId,
            claimed_by: user.id,
            claimed_at: new Date().toISOString(),
            updated_at: new Date().toISOString(),
          })
          .eq("id", registrationId)
          .is("business_id", null)
          .eq("status", "pending")
          .select("*")
          .maybeSingle();

        if (error) {
          throw new HttpError(error.message, 500);
        }

        if (!data) {
          throw new HttpError(
            "This registration has already been claimed or is no longer pending.",
            409,
          );
        }

        return json({
          success: true,
          registration: data,
        });
      }

      // --------------------------------------------------------
      // ADMIN: APPROVE AND SEND WELCOME CODE
      // --------------------------------------------------------
case "approve-employee": {
  const registrationId = String(body.registrationId || "");

  if (!registrationId) {
    throw new HttpError("Registration ID is required.");
  }

  const registration = await getRegistrationForAdmin(
    registrationId,
    user.id,
  );

  if (registration.status !== "pending") {
    throw new HttpError(
      "Only pending registrations can be approved.",
    );
  }

  if (!registration.user_id || !registration.email) {
    throw new HttpError(
      "Employee account or email is missing.",
    );
  }

  if (
    !["manager", "inventory_staff"].includes(
      registration.requested_role,
    )
  ) {
    throw new HttpError("Invalid employee role.");
  }

  // Generate a one-time Welcome Code.
  const code = makeWelcomeCode();
  const codeHash = await hashWelcomeCode(code);

  const now = new Date().toISOString();

  const expiresAt = new Date(
    Date.now() + 24 * 60 * 60 * 1000,
  ).toISOString();

  // Save only the hash, never the raw code.
  const { error: codeError } = await admin
    .from("employee_registrations")
    .update({
      welcome_code_hash: codeHash,
      welcome_code_expires_at: expiresAt,
      welcome_code_used_at: null,
      updated_at: now,
    })
    .eq("id", registrationId)
    .eq("status", "pending");

  if (codeError) {
    throw new HttpError(codeError.message, 500);
  }

  // Approve the employee.
  const { data, error } = await admin
    .from("employee_registrations")
    .update({
      status: "approved",
      approved_by: user.id,
      approved_at: now,
      rejection_reason: null,
      updated_at: now,
    })
    .eq("id", registrationId)
    .eq("status", "pending")
    .select("*")
    .maybeSingle();

  if (error || !data) {
    // Clear the unused code if approval did not complete.
    await admin
      .from("employee_registrations")
      .update({
        welcome_code_hash: null,
        welcome_code_expires_at: null,
        welcome_code_used_at: null,
      })
      .eq("id", registrationId)
      .eq("status", "pending");

    throw new HttpError(
      error?.message || "Employee approval could not be completed.",
      500,
    );
  }

  // Return the raw code only to the authorized Admin.
  return json({
    success: true,
    message: "Employee approved. Welcome Code generated successfully.",
    registration: data,
    welcomeCode: code,
    expiresAt,
  });
}

      // --------------------------------------------------------
      // ADMIN: REJECT EMPLOYEE
      // --------------------------------------------------------

      case "reject-employee": {
        const registrationId = String(body.registrationId || "");
        const reason = String(body.reason || "").trim();

        if (!registrationId) {
          throw new HttpError("Registration ID is required.");
        }

        await getRegistrationForAdmin(
          registrationId,
          user.id,
        );

        const { data, error } = await admin
          .from("employee_registrations")
          .update({
            status: "rejected",
            rejection_reason:
              reason || "Registration rejected by Admin.",
            updated_at: new Date().toISOString(),
          })
          .eq("id", registrationId)
          .eq("status", "pending")
          .select("*")
          .single();

        if (error) {
          throw new HttpError(error.message, 500);
        }

        return json({
          success: true,
          registration: data,
        });
      }

      // --------------------------------------------------------
      // ADMIN: RESEND WELCOME CODE
      // --------------------------------------------------------
case "resend-code": {
  const registrationId = String(body.registrationId || "");

  if (!registrationId) {
    throw new HttpError("Registration ID is required.");
  }

  const registration = await getRegistrationForAdmin(
    registrationId,
    user.id,
  );

  if (registration.status !== "approved") {
    throw new HttpError(
      "Only approved employees can receive a replacement code.",
    );
  }

  const code = makeWelcomeCode();
  const codeHash = await hashWelcomeCode(code);

  const now = new Date().toISOString();

  const expiresAt = new Date(
    Date.now() + 24 * 60 * 60 * 1000,
  ).toISOString();

  const { data, error } = await admin
    .from("employee_registrations")
    .update({
      welcome_code_hash: codeHash,
      welcome_code_expires_at: expiresAt,
      welcome_code_used_at: null,
      updated_at: now,
    })
    .eq("id", registrationId)
    .eq("status", "approved")
    .select("id")
    .maybeSingle();

  if (error || !data) {
    throw new HttpError(
      error?.message || "Could not generate a replacement code.",
      500,
    );
  }

  return json({
    success: true,
    message: "Replacement Welcome Code generated successfully.",
    welcomeCode: code,
    expiresAt,
  });
}

case "verify-code": {
  const code = String(body.code || "").trim().toUpperCase();

  if (!/^[ABCDEFGHJKLMNPQRSTUVWXYZ23456789]{10}$/.test(code)) {
    throw new HttpError("Enter a valid 10-character Welcome Code.");
  }

  if (!user.email || !user.email_confirmed_at) {
    throw new HttpError(
      "Please sign in with your email-verified employee account first.",
      403,
    );
  }

  const { data: registration, error: registrationError } = await admin
    .from("employee_registrations")
    .select("*")
    .eq("user_id", user.id)
    .maybeSingle();

  if (registrationError) {
    throw new HttpError(registrationError.message, 500);
  }

  if (!registration) {
    throw new HttpError("Employee registration not found.", 404);
  }

  if (
    String(registration.email).toLowerCase() !==
    String(user.email).toLowerCase()
  ) {
    throw new HttpError(
      "Your signed-in email does not match your employee registration.",
      403,
    );
  }

  if (registration.status !== "approved") {
    throw new HttpError(
      "Your employee registration has not been approved.",
      403,
    );
  }

  if (!registration.business_id) {
    throw new HttpError(
      "Your registration has not been assigned to a business.",
      403,
    );
  }

  if (
    !registration.welcome_code_hash ||
    !registration.welcome_code_expires_at
  ) {
    throw new HttpError(
      "No active Welcome Code exists. Ask your Admin to generate a new one.",
    );
  }

  if (registration.welcome_code_used_at) {
    throw new HttpError("This Welcome Code has already been used.", 409);
  }

  if (
    new Date(registration.welcome_code_expires_at).getTime() <=
    Date.now()
  ) {
    throw new HttpError(
      "This Welcome Code has expired. Ask your Admin for a replacement.",
      410,
    );
  }

  const submittedHash = await hashWelcomeCode(code);

  if (submittedHash !== registration.welcome_code_hash) {
    throw new HttpError("The Welcome Code is incorrect.", 401);
  }

  const role = registration.requested_role;

  if (!["manager", "inventory_staff"].includes(role)) {
    throw new HttpError("Invalid employee role.", 403);
  }

  // Check whether the membership already exists.
  const { data: existingMember, error: memberLookupError } = await admin
    .from("business_members")
    .select("id, role")
    .eq("business_id", registration.business_id)
    .eq("user_id", user.id)
    .maybeSingle();

  if (memberLookupError) {
    throw new HttpError(memberLookupError.message, 500);
  }

  if (existingMember && existingMember.role !== role) {
    throw new HttpError(
      "Your existing business membership has a different role.",
      403,
    );
  }

  // Create the employee's business membership if needed.
  if (!existingMember) {
    const { error: memberInsertError } = await admin
      .from("business_members")
      .insert({
        business_id: registration.business_id,
        user_id: user.id,
        role,
      });

    if (memberInsertError) {
      throw new HttpError(memberInsertError.message, 500);
    }
  }

  const now = new Date().toISOString();

  // Consume the code. The conditional update prevents reuse.
  const { data: updatedRegistration, error: updateError } = await admin
    .from("employee_registrations")
    .update({
      status: "verified",
      verified_at: now,
      welcome_code_used_at: now,
      welcome_code_hash: null,
      welcome_code_expires_at: null,
      updated_at: now,
    })
    .eq("id", registration.id)
    .eq("status", "approved")
    .eq("welcome_code_hash", submittedHash)
    .is("welcome_code_used_at", null)
    .gt("welcome_code_expires_at", now)
    .select("id")
    .maybeSingle();

  if (updateError) {
    throw new HttpError(updateError.message, 500);
  }

  if (!updatedRegistration) {
    throw new HttpError(
      "This code has expired or has already been used. Ask your Admin for a replacement.",
      409,
    );
  }

  const { error: profileError } = await admin
    .from("profiles")
    .upsert({
      id: user.id,
      full_name: registration.full_name,
      role,
      status: "verified",
    });

 
  if (profileError) {
    throw new HttpError(profileError.message, 500);
  }

  // Notify the business Admins after successful activation.
  await notifyBusinessAdminsEmployeeJoined({
    businessId: registration.business_id,
    employeeId: user.id,
    employeeName: registration.full_name || user.email || "Employee",
    employeeRole: role,
  });

  return json({
    success: true,
    message: "Welcome Code accepted. Your employee account is verified.",
  });

}


      case "activate-after-recovery": {
  if (!user.email_confirmed_at) {
    throw new HttpError(
    "Password recovery alone cannot activate an employee account. Enter the Welcome Code provided by your business administrator.",
    403,
  );
  }

  const { data: registration, error: registrationError } =
    await admin
      .from("employee_registrations")
      .select("*")
      .eq("user_id", user.id)
      .maybeSingle();

  if (registrationError) {
    throw new HttpError(registrationError.message, 500);
  }

  if (!registration) {
    throw new HttpError(
      "Employee registration not found.",
      404,
    );
  }

  if (
    String(registration.email).toLowerCase() !==
    String(user.email || "").toLowerCase()
  ) {
    throw new HttpError(
      "Your account email does not match your employee registration.",
      403,
    );
  }

  if (registration.status !== "approved") {
    throw new HttpError(
      "Your employee registration has not been approved.",
      403,
    );
  }

  if (!registration.business_id) {
    throw new HttpError(
      "Your registration has not been assigned to a business.",
      403,
    );
  }

  if (
    !["manager", "inventory_staff"].includes(
      registration.requested_role,
    )
  ) {
    throw new HttpError("Invalid employee role.", 403);
  }

  const { data: existingMember, error: memberLookupError } =
    await admin
      .from("business_members")
      .select("id, role")
      .eq("business_id", registration.business_id)
      .eq("user_id", user.id)
      .maybeSingle();

  if (memberLookupError) {
    throw new HttpError(memberLookupError.message, 500);
  }

  if (existingMember) {
    if (existingMember.role !== registration.requested_role) {
      throw new HttpError(
        "Your existing business membership has a different role.",
        403,
      );
    }
  } else {
    const { error: memberInsertError } = await admin
      .from("business_members")
      .insert({
        business_id: registration.business_id,
        user_id: user.id,
        role: registration.requested_role,
      });

    if (memberInsertError) {
      throw new HttpError(memberInsertError.message, 500);
    }
  }

  const now = new Date().toISOString();

  const { error: profileError } = await admin
    .from("profiles")
    .upsert({
      id: user.id,
      full_name: registration.full_name,
      role: registration.requested_role,
      status: "verified",
    });

  if (profileError) {
    throw new HttpError(profileError.message, 500);
  }

  
  const { data: activatedRegistration, error: registrationUpdateError } =
    await admin
      .from("employee_registrations")
      .update({
        status: "verified",
        verified_at: now,
        updated_at: now,
      })
      .eq("id", registration.id)
      .eq("status", "approved")
      .select("id")
      .maybeSingle();

  if (registrationUpdateError) {
    throw new HttpError(
      registrationUpdateError.message,
      500,
    );
  }

  if (!activatedRegistration) {
    throw new HttpError(
      "Employee activation has already been completed or is no longer available.",
      409,
    );
  }

  // Notify Admins only when the registration changes
  // successfully from approved to verified.
  await notifyBusinessAdminsEmployeeJoined({
    businessId: registration.business_id,
    employeeId: user.id,
    employeeName: registration.full_name || user.email || "Employee",
    employeeRole: registration.requested_role,
  });


  return json({
    success: true,
    message: "Employee account activated successfully.",
  });
}

      // --------------------------------------------------------
      // ADMIN: LIST EMPLOYEES FOR SELECTED BUSINESS
      // --------------------------------------------------------

      case "list-employees": {
        const businessId = String(body.businessId || "");

        if (!businessId) {
          throw new HttpError("Business ID is required.");
        }

        await requireAdminOfBusiness(user.id, businessId);

        const { data, error } = await admin
          .from("employee_registrations")
          .select("*")
          .eq("business_id", businessId)
          .order("created_at", { ascending: false });

        if (error) {
          throw new HttpError(error.message, 500);
        }

        return json({
          success: true,
          employees: data || [],
        });
      }

      // --------------------------------------------------------
      // ADMIN: REMOVE EMPLOYEE ACCESS
      // --------------------------------------------------------

      case "remove-employee": {
        const registrationId = String(body.registrationId || "");

        if (!registrationId) {
          throw new HttpError("Registration ID is required.");
        }

        const registration = await getRegistrationForAdmin(
          registrationId,
          user.id,
        );

        if (registration.status !== "verified") {
          throw new HttpError(
            "Only verified employees can be removed.",
          );
        }

        const { error: memberDeleteError } = await admin
          .from("business_members")
          .delete()
          .eq("business_id", registration.business_id)
          .eq("user_id", registration.user_id);

        if (memberDeleteError) {
          throw new HttpError(memberDeleteError.message, 500);
        }

        const now = new Date().toISOString();

        const { error: inviteRevokeError } = await admin
          .from("business_invitations")
          .update({
            revoked_at: now,
          })
          .eq("employee_registration_id", registration.id)
          .is("redeemed_at", null)
          .is("revoked_at", null);

        if (inviteRevokeError) {
          throw new HttpError(inviteRevokeError.message, 500);
        }

        const { data, error } = await admin
          .from("employee_registrations")
          .update({
            status: "rejected",
            rejection_reason: "Employee access removed by Admin.",
            updated_at: now,
          })
          .eq("id", registrationId)
          .select("*")
          .single();

        if (error) {
          throw new HttpError(error.message, 500);
        }

        return json({
          success: true,
          message: "Employee business access has been removed.",
          registration: data,
        });
      }

      default:
        throw new HttpError(
          "Unknown account workflow action.",
          400,
        );
    }
  } catch (error) {
    const status =
      error instanceof HttpError ? error.status : 500;

    const message =
      error instanceof Error
        ? error.message
        : "Unexpected server error.";

    console.error("account-workflow error:", message);

    return json(
      {
        success: false,
        message,
        error: message,
      },
      status,
    );
  }
});

