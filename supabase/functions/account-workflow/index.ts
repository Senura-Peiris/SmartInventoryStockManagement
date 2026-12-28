import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SUPABASE_ANON_KEY = Deno.env.get("SUPABASE_ANON_KEY")!;
const SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const response = (data: unknown, status = 200) =>
  new Response(JSON.stringify(data), {
    status,
    headers: {
      ...corsHeaders,
      "Content-Type": "application/json",
    },
  });

const adminClient = createClient(
  SUPABASE_URL,
  SERVICE_ROLE_KEY,
  {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  },
);

async function sha256(value: string) {
  const data = new TextEncoder().encode(value);
  const hash = await crypto.subtle.digest("SHA-256", data);

  return Array.from(new Uint8Array(hash))
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("");
}

function generateWelcomeCode() {
  const bytes = crypto.getRandomValues(new Uint8Array(8));

  const value = Array.from(bytes)
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("")
    .toUpperCase();

  return `WELCOME-${value}`;
}

async function getAuthenticatedUser(req: Request) {
  const authorization = req.headers.get("Authorization");

  if (!authorization?.startsWith("Bearer ")) {
    throw new Error("Authentication required.");
  }

  const token = authorization.slice(7);

  const authClient = createClient(
    SUPABASE_URL,
    SUPABASE_ANON_KEY,
    {
      auth: {
        autoRefreshToken: false,
        persistSession: false,
      },
      global: {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      },
    },
  );

const { data, error } = await authClient.auth.getUser(token);

  if (error || !data.user) {
    throw new Error("Your session is invalid. Please log in again.");
  }

  return data.user;
}

async function getAdminBusiness(userId: string) {
  const { data: membership, error } = await adminClient
    .from("business_members")
    .select("business_id, role")
    .eq("user_id", userId)
    .eq("role", "admin")
    .maybeSingle();

  if (error || !membership) {
    throw new Error("Only a business Admin can perform this action.");
  }

  const { data: profile } = await adminClient
    .from("profiles")
    .select("role, status")
    .eq("id", userId)
    .maybeSingle();

  if (
    profile?.role !== "admin" ||
    profile?.status !== "verified"
  ) {
    throw new Error("Your Admin account is not verified.");
  }

  return membership.business_id as string;
}

async function createOrReplaceWelcomeCode(
  registration: {
    id: string;
    user_id: string;
    business_id: string;
    email: string;
    requested_role: string;
  },
  adminId: string,
) {
  const welcomeCode = generateWelcomeCode();
  const codeHash = await sha256(welcomeCode);

  const now = new Date();
  const expiresAt = new Date(
    now.getTime() + 24 * 60 * 60 * 1000,
  ).toISOString();

  // Revoke previous unused codes.
  const { error: revokeError } = await adminClient
    .from("business_invitations")
    .update({ revoked_at: now.toISOString() })
    .eq("employee_registration_id", registration.id)
    .is("redeemed_at", null)
    .is("revoked_at", null);

  if (revokeError) throw revokeError;

  const { error: insertError } = await adminClient
    .from("business_invitations")
    .insert({
      business_id: registration.business_id,
      email: registration.email,
      role: registration.requested_role,
      invitation_code: null,
      code_hash: codeHash,
      employee_registration_id: registration.id,
      created_by: adminId,
      expires_at: expiresAt,
    });

  if (insertError) throw insertError;

  const { error: registrationError } = await adminClient
    .from("employee_registrations")
    .update({
      status: "approved",
      approved_by: adminId,
      approved_at: now.toISOString(),
    })
    .eq("id", registration.id);

  if (registrationError) throw registrationError;

  const { error: profileError } = await adminClient
    .from("profiles")
    .update({ status: "approved" })
    .eq("id", registration.user_id);

  if (profileError) throw profileError;

  // The original code is returned only to the Admin.
  // It is never stored in the database.
  return {
    welcomeCode,
    expiresAt,
    email: registration.email,
  };
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  if (req.method !== "POST") {
    return response({ error: "Method not allowed." }, 405);
  }

  try {
    const user = await getAuthenticatedUser(req);
    const body = await req.json();
    const action = body.action;

    // -----------------------------------------------------
    // ADMIN: REGISTER BUSINESS
    // -----------------------------------------------------

    if (action === "register-business") {
      const companyName = String(body.companyName ?? "").trim();
      const fullName = String(body.fullName ?? "").trim();

      if (!companyName || !fullName) {
        throw new Error("Full name and business name are required.");
      }

      const { data: existingBusiness } = await adminClient
        .from("businesses")
        .select("id, name, business_registration_id")
        .eq("owner_id", user.id)
        .maybeSingle();

      if (existingBusiness) {
        const { data: existingMembership } = await adminClient
          .from("business_members")
          .select("id")
          .eq("business_id", existingBusiness.id)
          .eq("user_id", user.id)
          .eq("role", "admin")
          .maybeSingle();

        if (existingMembership) {
          return response({
            success: true,
            business: existingBusiness,
            message: "Your business is already registered.",
          });
        }

        throw new Error(
          "A business already exists for this account. Please contact support.",
        );
      }

      const { data: profile } = await adminClient
        .from("profiles")
        .select("status")
        .eq("id", user.id)
        .maybeSingle();

      if (!profile || profile.status !== "pending") {
        throw new Error("This account cannot register a new business.");
      }

      const { data: business, error: businessError } = await adminClient
        .from("businesses")
        .insert({
          name: companyName,
          owner_id: user.id,
        })
        .select("id, name, business_registration_id")
        .single();

      if (businessError) throw businessError;

      const { error: profileError } = await adminClient
        .from("profiles")
        .update({
          full_name: fullName,
          company_name: companyName,
          role: "admin",
          status: "verified",
        })
        .eq("id", user.id);

      if (profileError) throw profileError;

      const { error: membershipError } = await adminClient
        .from("business_members")
        .insert({
          business_id: business.id,
          user_id: user.id,
          role: "admin",
        });

      if (membershipError) throw membershipError;

      return response({
        success: true,
        business,
        message: "Business registered successfully.",
      });
    }

    // -----------------------------------------------------
    // EMPLOYEE: REGISTER
    // -----------------------------------------------------

    if (action === "register-employee") {
      const fullName = String(body.fullName ?? "").trim();
      const businessRegistrationId = String(
        body.businessRegistrationId ?? "",
      ).trim().toUpperCase();

      const requestedRole = String(body.role ?? "");

      if (!fullName || !businessRegistrationId) {
        throw new Error(
          "Full name and Business Registration ID are required.",
        );
      }

      if (!["manager", "inventory_staff"].includes(requestedRole)) {
        throw new Error("Invalid employee role.");
      }

      const { data: authData, error: authError } =
        await adminClient.auth.admin.getUserById(user.id);

      if (authError || !authData.user?.email) {
        throw new Error("Unable to verify your email address.");
      }

      if (!authData.user.email_confirmed_at) {
        throw new Error(
          "Please verify your email address before submitting your registration.",
        );
      }

      const { data: business, error: businessError } = await adminClient
        .from("businesses")
        .select("id, name")
        .eq("business_registration_id", businessRegistrationId)
        .maybeSingle();

      if (businessError || !business) {
        throw new Error("Business Registration ID was not found.");
      }

      const { data: existingMembership } = await adminClient
        .from("business_members")
        .select("id")
        .eq("user_id", user.id)
        .maybeSingle();

      if (existingMembership) {
        throw new Error(
          "This account already belongs to a business.",
        );
      }

      const { data: existingRegistration } = await adminClient
        .from("employee_registrations")
        .select("id, status")
        .eq("user_id", user.id)
        .maybeSingle();

      if (existingRegistration) {
        throw new Error(
          `Your registration already exists with status: ${existingRegistration.status}.`,
        );
      }

      const email = authData.user.email.toLowerCase();

      const { error: profileError } = await adminClient
        .from("profiles")
        .update({
          full_name: fullName,
          company_name: business.name,
          role: requestedRole,
          status: "pending",
        })
        .eq("id", user.id);

      if (profileError) throw profileError;

      const { error: registrationError } = await adminClient
        .from("employee_registrations")
        .insert({
          user_id: user.id,
          business_id: business.id,
          full_name: fullName,
          email,
          requested_role: requestedRole,
          status: "pending",
        });

      if (registrationError) throw registrationError;

      return response({
        success: true,
        status: "pending",
        message: "Your registration has been submitted for Admin approval.",
      });
    }

    // -----------------------------------------------------
    // ADMIN ACTIONS
    // -----------------------------------------------------

    if (
      [
        "list-employees",
        "approve-employee",
        "reject-employee",
        "resend-code",
        "remove-employee",
      ].includes(action)
    ) {
      const businessId = await getAdminBusiness(user.id);

      // LIST EMPLOYEES
      if (action === "list-employees") {
        const { data, error } = await adminClient
          .from("employee_registrations")
          .select("*")
          .eq("business_id", businessId)
          .order("created_at", { ascending: false });

        if (error) throw error;

        return response({
          success: true,
          employees: data ?? [],
        });
      }

      const registrationId = String(
        body.registrationId ?? "",
      ).trim();

      if (!registrationId) {
        throw new Error("Employee registration ID is required.");
      }

      const { data: registration, error: registrationError } =
        await adminClient
          .from("employee_registrations")
          .select("*")
          .eq("id", registrationId)
          .eq("business_id", businessId)
          .maybeSingle();

      if (registrationError) throw registrationError;

      if (!registration) {
        throw new Error("Employee registration was not found.");
      }

      // APPROVE EMPLOYEE
      if (action === "approve-employee") {
        if (registration.status !== "pending") {
          throw new Error("Only pending registrations can be approved.");
        }

        const result = await createOrReplaceWelcomeCode(
          registration,
          user.id,
        );

        return response({
          success: true,
          status: "approved",
          ...result,
          message:
            "Employee approved. Share this welcome code securely with the employee.",
        });
      }

      // RESEND / REPLACE CODE
      if (action === "resend-code") {
        if (registration.status !== "approved") {
          throw new Error("Only approved employees can receive a code.");
        }

        const result = await createOrReplaceWelcomeCode(
          registration,
          user.id,
        );

        return response({
          success: true,
          ...result,
          message: "A replacement welcome code has been generated.",
        });
      }

      // REJECT EMPLOYEE
      if (action === "reject-employee") {
        if (registration.status === "verified") {
          throw new Error("A verified employee cannot be rejected here.");
        }

        const { error: updateError } = await adminClient
          .from("employee_registrations")
          .update({
            status: "rejected",
            rejection_reason: String(body.reason ?? "").trim() || null,
          })
          .eq("id", registration.id);

        if (updateError) throw updateError;

        await adminClient
          .from("business_invitations")
          .update({ revoked_at: new Date().toISOString() })
          .eq("employee_registration_id", registration.id)
          .is("redeemed_at", null);

        const { error: profileError } = await adminClient
          .from("profiles")
          .update({ status: "rejected" })
          .eq("id", registration.user_id);

        if (profileError) throw profileError;

        return response({
          success: true,
          message: "Employee registration rejected.",
        });
      }

      // REMOVE EMPLOYEE
      if (action === "remove-employee") {
        if (registration.status !== "verified") {
          throw new Error("Only verified employees can be removed.");
        }

        const { error: membershipError } = await adminClient
          .from("business_members")
          .delete()
          .eq("business_id", businessId)
          .eq("user_id", registration.user_id)
          .in("role", ["manager", "inventory_staff"]);

        if (membershipError) throw membershipError;

        const { error: registrationUpdateError } = await adminClient
          .from("employee_registrations")
          .update({ status: "rejected" })
          .eq("id", registration.id);

        if (registrationUpdateError) throw registrationUpdateError;

        const { error: profileUpdateError } = await adminClient
          .from("profiles")
          .update({ status: "rejected" })
          .eq("id", registration.user_id);

        if (profileUpdateError) throw profileUpdateError;

        return response({
          success: true,
          message: "Employee removed from the business.",
        });
      }
    }

    // -----------------------------------------------------
    // EMPLOYEE: VERIFY FIRST-LOGIN CODE
    // -----------------------------------------------------

    if (action === "verify-code") {
      const welcomeCode = String(body.welcomeCode ?? "")
        .trim()
        .toUpperCase();

      if (!welcomeCode) {
        throw new Error("Please enter your welcome code.");
      }

      const { data: registration, error: registrationError } =
        await adminClient
          .from("employee_registrations")
          .select("id, status")
          .eq("user_id", user.id)
          .maybeSingle();

      if (registrationError) throw registrationError;

      if (!registration || registration.status !== "approved") {
        throw new Error(
          "Your employee registration has not been approved.",
        );
      }

      const codeHash = await sha256(welcomeCode);

      const { data: invitation, error: invitationError } =
        await adminClient
          .from("business_invitations")
          .select("id")
          .eq("employee_registration_id", registration.id)
          .eq("code_hash", codeHash)
          .is("redeemed_at", null)
          .is("revoked_at", null)
          .gt("expires_at", new Date().toISOString())
          .maybeSingle();

      if (invitationError) throw invitationError;

      if (!invitation) {
        throw new Error("Invalid, expired or already-used welcome code.");
      }

      const { data: result, error: redeemError } =
        await adminClient.rpc("complete_employee_invitation", {
          p_invitation_id: invitation.id,
          p_user_id: user.id,
          p_code_hash: codeHash,
        });

      if (redeemError) throw redeemError;

      return response({
        success: true,
        ...result,
        message: "Your account has been verified successfully.",
      });
    }

    return response({ error: "Unknown account workflow action." }, 400);
  } catch (error) {
    console.error("Account workflow error:", error);

    return response({
      error: error instanceof Error
        ? error.message
        : "An unexpected error occurred.",
    }, 400);
  }
});