import { AlertCircle, ArrowRight, Eye, EyeOff, Loader2, Lock, Mail, ShieldCheck } from "lucide-react";
import { useState, type FormEvent } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";

import { AuthSuccessOverlay } from "@/components/animations/auth-success-overlay";
import { AuthShell } from "@/components/auth/auth-shell";
import { buttonStyles } from "@/components/ui/button";
import { useAuth } from "@/lib/auth";
import { isStaffRole } from "@/lib/format";

const fieldClass =
  "h-11 w-full rounded-xl border border-line bg-white pl-10 pr-11 text-sm text-ink outline-none transition placeholder:text-ink-soft/60 focus:border-ink";

export function AdminLoginPage() {
  const { login, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const from = (location.state as { from?: string } | null)?.from;

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [remember, setRemember] = useState(true);
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [transition, setTransition] = useState<{ name: string; destination: string } | null>(null);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);
    const trimmedEmail = email.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      setError("Enter a valid email address, for example admin@seven295sports.com.");
      return;
    }
    if (!password) {
      setError("Enter your password.");
      return;
    }
    setSubmitting(true);
    try {
      const user = await login(trimmedEmail, password, remember);
      if (!user.roles.some(isStaffRole)) {
        logout();
        setError("This account does not have admin access. Please use the user login instead.");
        return;
      }
      setTransition({ name: user.name, destination: from ?? "/admin" });
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Unable to sign in. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthShell
      eyebrow="Admin access"
      title="Admin login"
      subtitle="Secure entry point for tournament admins and operations staff."
      footer={
        <div className="space-y-2">
          <p>
            Not staff?{" "}
            <Link to="/login" className="font-semibold text-ink underline-offset-4 hover:underline">
              User login
            </Link>
          </p>
          <p className="inline-flex items-center gap-1.5 text-xs text-ink-soft">
            <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" />
            All admin actions are recorded in the audit log.
          </p>
          <p>
            <Link to="/" className="text-xs font-medium text-ink-soft transition hover:text-ink">
              ← Back to website
            </Link>
          </p>
        </div>
      }
    >
      {error ? (
        <div className="mb-4 flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          {error}
        </div>
      ) : null}

      <form className="space-y-4" onSubmit={handleSubmit} noValidate>
        <div>
          <label htmlFor="adminEmail" className="mb-1.5 block text-xs font-semibold text-ink">
            Email address
          </label>
          <div className="relative">
            <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-soft" />
            <input
              id="adminEmail"
              type="email"
              required
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              placeholder="admin@seven295sports.com"
              autoComplete="email"
              className={fieldClass}
            />
          </div>
        </div>

        <div>
          <label htmlFor="adminPassword" className="mb-1.5 block text-xs font-semibold text-ink">
            Password
          </label>
          <div className="relative">
            <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-soft" />
            <input
              id="adminPassword"
              type={showPassword ? "text" : "password"}
              required
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              placeholder="Enter admin password"
              autoComplete="current-password"
              className={fieldClass}
            />
            <button
              type="button"
              onClick={() => setShowPassword((value) => !value)}
              aria-label={showPassword ? "Hide password" : "Show password"}
              className="absolute right-2 top-1/2 grid h-8 w-8 -translate-y-1/2 place-items-center rounded-lg text-ink-soft transition hover:bg-surface hover:text-ink"
            >
              {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>
        </div>

        <div className="flex items-center justify-between gap-3 text-xs">
          <label className="inline-flex items-center gap-2 text-ink-soft">
            <input
              type="checkbox"
              checked={remember}
              onChange={(event) => setRemember(event.target.checked)}
              className="h-4 w-4 rounded border-line accent-ink"
            />
            Keep me signed in
          </label>
          <span className="inline-flex items-center gap-1 font-medium text-emerald-700">
            <ShieldCheck className="h-3.5 w-3.5" />
            Secure
          </span>
        </div>

        <button
          type="submit"
          disabled={submitting}
          className={buttonStyles({ size: "md", className: "w-full justify-center" })}
        >
          {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
          {submitting ? "Verifying…" : "Enter dashboard"}
          {!submitting ? <ArrowRight className="h-4 w-4" /> : null}
        </button>
      </form>

      <div className="mt-5 rounded-xl border border-line bg-surface p-4 text-xs text-ink-soft">
        <p className="font-semibold text-ink">Need staff access?</p>
        <p className="mt-1 leading-relaxed">
          Admin accounts are provisioned by the platform owner.{" "}
          <Link to="/contact" className="font-semibold text-ink underline-offset-4 hover:underline">
            Contact us
          </Link>{" "}
          for access.
        </p>
      </div>

      {transition ? (
        <AuthSuccessOverlay
          name={transition.name}
          mode="admin"
          onComplete={() => navigate(transition.destination, { replace: true })}
        />
      ) : null}
    </AuthShell>
  );
}
