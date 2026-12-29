
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SUPABASE_ANON_KEY = Deno.env.get("SUPABASE_ANON_KEY")!;
const SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const RESEND_API_KEY = Deno.env.get("RESEND_API_KEY");
const EMAIL_FROM = Deno.env.get("EMAIL_FROM");

const admin = createClient(SUPABASE_URL, SERVICE_ROLE_KEY, {
  auth: {
    persistSession: false,
    autoRefreshToken: false,
  },
});

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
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
// WELCOME CODE
// ------------------------------------------------------------

function randomCode() {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const bytes = new Uint8Array(10);

  crypto.getRandomValues(bytes);

  return Array.from(
    bytes,
    (byte) => alphabet[byte % alphabet.length],
  ).join("");
}

async function hashCode(code: string) {
  const digest = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(code),
  );

  return Array.from(new Uint8Array(digest))
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("");
}

async function sendWelcomeEmail(
  email: string,
  code: string,
) {
  if (!RESEND_API_KEY || !EMAIL_FROM) {
    throw new HttpError(
      "Email service is not configured. Set RESEND_API_KEY and EMAIL_FROM.",
      500,
    );
  }

  const response = await fetch(
    "https://api.resend.com/emails",
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${RESEND_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: EMAIL_FROM,
        to: [email],
        subject: "Your Smart Inventory Welcome Code",
        html: `
          <div style="font-family:Arial,sans-serif;max-width:560px;margin:auto">
            <h2>Welcome to Smart Inventory</h2>
            <p>Your business administrator has approved your account.</p>
            <p>Enter this code the first time you sign in:</p>
            <div style="font-size:28px;font-weight:bold;letter-spacing:5px;padding:18px;background:#eef4ff;border-radius:10px">
              ${code}
            </div>
            <p>This code expires in 24 hours and can only be used once.</p>
            <p>If you did not request this account, contact your business administrator.</p>
          </div>
        `,
      }),
    },
  );

  if (!response.ok) {
    const details = await response.text();

    throw new HttpError(
      `Could not send Welcome Code email: ${details}`,
      502,
    );
  }
}

async function createAndSendInvitation(
  registration: Record<string, any>,
  adminUserId: string,
) {
  const code = randomCode();
  const codeHash = await hashCode(code);

  const now = new Date();
  const expiresAt = new Date(
    now.getTime() + 24 * 60 * 60 * 1000,
  );

  // Revoke previous active invitations.
  const { error: revokeError } = await admin
    .from("business_invitations")
    .update({
      revoked_at: now.toISOString(),
    })
    .eq("employee_registration_id", registration.id)
    .is("redeemed_at", null)
    .is("revoked_at", null);

  if (revokeError) {
    throw new HttpError(revokeError.message, 500);
  }

  const { data: invitation, error: insertError } = await admin
    .from("business_invitations")
    .insert({
      business_id: registration.business_id,
      email: registration.email,
      role: registration.requested_role,
      created_by: adminUserId,
      expires_at: expiresAt.toISOString(),
      employee_registration_id: registration.id,
      code_hash: codeHash,
      sent_at: null,
      invitation_code: null,
    })
    .select("id")
    .single();

  if (insertError) {
    throw new HttpError(insertError.message, 500);
  }

  try {
    await sendWelcomeEmail(registration.email, code);

    const { error: sentUpdateError } = await admin
      .from("business_invitations")
      .update({
        sent_at: new Date().toISOString(),
      })
      .eq("id", invitation.id);

    if (sentUpdateError) {
      throw new HttpError(sentUpdateError.message, 500);
    }
  } catch (error) {
    await admin
      .from("business_invitations")
      .update({
        revoked_at: new Date().toISOString(),
      })
      .eq("id", invitation.id);

    throw error;
  }

  // Never return the plaintext code to the browser.
  return invitation;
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

        await createAndSendInvitation(registration, user.id);

        const now = new Date().toISOString();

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
          .single();

        if (error) {
          throw new HttpError(error.message, 500);
        }

        return json({
          success: true,
          message: "Employee approved and Welcome Code emailed.",
          registration: data,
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

        await createAndSendInvitation(registration, user.id);

        return json({
          success: true,
          message: "A new Welcome Code has been emailed.",
        });
      }

      // --------------------------------------------------------
      // EMPLOYEE: VERIFY WELCOME CODE
      // --------------------------------------------------------

      case "verify-code": {
        if (!user.email_confirmed_at) {
          throw new HttpError(
            "Please verify your email before entering your Welcome Code.",
          );
        }

        const code = String(body.code || "")
          .trim()
          .toUpperCase();

        if (!code) {
          throw new HttpError("Welcome Code is required.");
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
          throw new HttpError("Employee registration not found.");
        }

        if (registration.status !== "approved") {
          throw new HttpError(
            "Your registration has not been approved.",
          );
        }

        if (!registration.business_id) {
          throw new HttpError(
            "Your registration has not been assigned to a business.",
          );
        }

        if (
          registration.email.toLowerCase() !==
          String(user.email || "").toLowerCase()
        ) {
          throw new HttpError(
            "The signed-in email does not match the registered email.",
            403,
          );
        }

        const { data: invitation, error: invitationError } =
          await admin
            .from("business_invitations")
            .select("*")
            .eq("employee_registration_id", registration.id)
            .eq("email", user.email)
            .is("redeemed_at", null)
            .is("revoked_at", null)
            .order("created_at", { ascending: false })
            .limit(1)
            .maybeSingle();

        if (invitationError) {
          throw new HttpError(invitationError.message, 500);
        }

        if (!invitation) {
          throw new HttpError(
            "No active Welcome Code was found. Ask your Admin to resend it.",
          );
        }

        if (new Date(invitation.expires_at).getTime() < Date.now()) {
          throw new HttpError(
            "Your Welcome Code has expired. Ask your Admin to resend it.",
          );
        }

        if (!invitation.code_hash) {
          throw new HttpError(
            "This invitation does not have a valid code. Ask your Admin to resend it.",
          );
        }

        const submittedHash = await hashCode(code);

        if (submittedHash !== invitation.code_hash) {
          throw new HttpError(
            "Incorrect Welcome Code. Please check and try again.",
          );
        }

        const { data: existingMember, error: memberLookupError } =
          await admin
            .from("business_members")
            .select("id")
            .eq("business_id", registration.business_id)
            .eq("user_id", user.id)
            .maybeSingle();

        if (memberLookupError) {
          throw new HttpError(memberLookupError.message, 500);
        }

        if (!existingMember) {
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

        const { error: registrationUpdateError } = await admin
          .from("employee_registrations")
          .update({
            status: "verified",
            verified_at: now,
            updated_at: now,
          })
          .eq("id", registration.id);

        if (registrationUpdateError) {
          throw new HttpError(registrationUpdateError.message, 500);
        }

        const { error: invitationUpdateError } = await admin
          .from("business_invitations")
          .update({
            redeemed_at: now,
            redeemed_by: user.id,
          })
          .eq("id", invitation.id)
          .is("redeemed_at", null);

        if (invitationUpdateError) {
          throw new HttpError(invitationUpdateError.message, 500);
        }

        return json({
          success: true,
          message: "Your account has been verified and added to the business.",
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
