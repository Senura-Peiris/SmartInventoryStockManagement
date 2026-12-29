
import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  Lock,
  Eye,
  EyeOff,
  LoaderCircle,
  CheckCircle2,
  AlertCircle,
} from "lucide-react";
import { supabase } from "../lib/supabase";

export default function ResetPasswordPage() {
  const navigate = useNavigate();

  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [checkingSession, setCheckingSession] = useState(true);
  const [validSession, setValidSession] = useState(false);
  const [message, setMessage] = useState("");
  const [success, setSuccess] = useState(false);

  useEffect(() => {
    let mounted = true;

    const checkRecoverySession = async () => {
      const { data, error } = await supabase.auth.getSession();

      if (!mounted) return;

      if (error || !data.session) {
        setValidSession(false);
        setMessage(
          "This password recovery link is invalid or expired. Please ask your administrator to send another email."
        );
      } else {
        setValidSession(true);
      }

      setCheckingSession(false);
    };

    checkRecoverySession();

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, session) => {
      if (!mounted) return;

      if (event === "PASSWORD_RECOVERY" && session) {
        setValidSession(true);
        setMessage("");
      }
    });

    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, []);

  const handleUpdatePassword = async (e) => {
    e.preventDefault();
    setMessage("");
    setSuccess(false);

    if (password.length < 8) {
      setMessage("Password must contain at least 8 characters.");
      return;
    }

    if (password !== confirmPassword) {
      setMessage("Passwords do not match.");
      return;
    }

    try {
      setLoading(true);

      const {
        data: { session },
        error: sessionError,
      } = await supabase.auth.getSession();

      if (sessionError || !session?.user) {
        throw new Error(
          "Your recovery session has expired. Please request another email."
        );
      }

      const { data: updatedData, error: passwordError } =
        await supabase.auth.updateUser({ password });

      if (passwordError) throw passwordError;

      const user = updatedData.user || session.user;

      // Activate an employee only after the backend verifies
      // their approved registration and assigned business.
      const { data: activation, error: activationError } =
        await supabase.functions.invoke("account-workflow", {
          body: {
            action: "activate-after-recovery",
          },
        });

      if (activationError) {
        let details = activationError.message;

        try {
          const response = activationError.context;
          if (response?.json) {
            const body = await response.json();
            details = body.error || body.message || details;
          }
        } catch {
          // Keep original error.
        }

        throw new Error(details);
      }

      if (!activation?.success) {
        throw new Error(
          activation?.error ||
          activation?.message ||
          "Your employee account could not be activated."
        );
      }

      setSuccess(true);
      setMessage("Your password has been updated and your account is ready.");

      // Keep the authenticated recovery session and sign in normally.
      await supabase.auth.signOut();

      const { error: loginError } =
        await supabase.auth.signInWithPassword({
          email: user.email,
          password,
        });

      if (loginError) throw loginError;

      setTimeout(() => {
        navigate("/dashboard", { replace: true });
      }, 1200);
    } catch (error) {
      setMessage(
        error.message ||
        "Unable to update your password. Please request another email."
      );
    } finally {
      setLoading(false);
    }
  };

  const inputClass =
    "w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] py-3.5 pl-11 pr-12 text-sm text-[var(--text)] outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/15";

  if (checkingSession) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[var(--bg)] text-[var(--text)]">
        <LoaderCircle className="animate-spin text-blue-600" size={32} />
      </div>
    );
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-[var(--bg)] px-5 py-12 text-[var(--text)]">
      <div className="w-full max-w-md rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-8 shadow-xl">
        <div className="mb-6 flex h-14 w-14 items-center justify-center rounded-2xl bg-blue-600/10 text-blue-600">
          <Lock size={27} />
        </div>

        <h1 className="text-2xl font-bold">
          {validSession ? "Set your password" : "Invalid recovery link"}
        </h1>

        <p className="mt-2 text-sm leading-6 text-[var(--muted)]">
          {validSession
            ? "Create a new password to complete your Smart Inventory account activation."
            : "Your recovery link cannot be used. Please request a new email."}
        </p>

        {message && (
          <div
            className={`mt-6 flex items-start gap-2 rounded-xl p-4 text-sm ${
              success
                ? "bg-green-500/10 text-green-700 dark:text-green-400"
                : "bg-red-500/10 text-red-600"
            }`}
          >
            {success ? (
              <CheckCircle2 size={18} className="shrink-0" />
            ) : (
              <AlertCircle size={18} className="shrink-0" />
            )}
            {message}
          </div>
        )}

        {validSession && (
          <form onSubmit={handleUpdatePassword} className="mt-7 space-y-5">
            <div>
              <label className="mb-2 block text-sm font-semibold">
                New Password
              </label>

              <div className="relative">
                <Lock
                  size={18}
                  className="absolute left-4 top-1/2 -translate-y-1/2 text-[var(--muted)]"
                />

                <input
                  type={showPassword ? "text" : "password"}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className={inputClass}
                  placeholder="Enter new password"
                  minLength={8}
                  autoComplete="new-password"
                  required
                  disabled={loading || success}
                />

                <button
                  type="button"
                  onClick={() => setShowPassword((value) => !value)}
                  className="absolute right-4 top-1/2 -translate-y-1/2 text-[var(--muted)]"
                  aria-label="Toggle password visibility"
                >
                  {showPassword ? (
                    <EyeOff size={18} />
                  ) : (
                    <Eye size={18} />
                  )}
                </button>
              </div>
            </div>

            <div>
              <label className="mb-2 block text-sm font-semibold">
                Confirm New Password
              </label>

              <input
                type="password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                className={`${inputClass} pl-4`}
                placeholder="Confirm new password"
                minLength={8}
                autoComplete="new-password"
                required
                disabled={loading || success}
              />
            </div>

            <button
              type="submit"
              disabled={loading || success}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-blue-600 py-4 font-bold text-white transition hover:bg-blue-700 disabled:opacity-60"
            >
              {loading ? (
                <LoaderCircle size={19} className="animate-spin" />
              ) : (
                "Update Password & Activate Account"
              )}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
