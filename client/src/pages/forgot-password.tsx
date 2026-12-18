import { AlertCircle, ArrowLeft, ArrowRight, CheckCircle2, Loader2, Mail } from "lucide-react";
import { useState, type FormEvent } from "react";
import { Link } from "react-router-dom";

import { AuthShell } from "@/components/auth/auth-shell";
import { buttonStyles } from "@/components/ui/button";
import { api } from "@/lib/api";

const fieldClass =
  "h-11 w-full rounded-xl border border-line bg-white pl-10 pr-3.5 text-sm text-ink outline-none transition placeholder:text-ink-soft/60 focus:border-ink";

export function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      await api.forgotPassword(email.trim());
      setSent(true);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Unable to send the reset email. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthShell
      eyebrow="Account recovery"
      title="Forgot password?"
      subtitle="Enter the email address linked to your ACTICOS account and we will send you a secure link to change your password."
      footer={
        <p>
          <Link
            to="/login"
            className="inline-flex items-center gap-1.5 font-semibold text-ink underline-offset-4 hover:underline"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to sign in
          </Link>
        </p>
      }
    >
      {sent ? (
        <div className="rounded-2xl border border-ink/15 bg-accent/25 p-5 text-sm text-ink">
          <span className="grid h-10 w-10 place-items-center rounded-xl bg-ink text-accent">
            <CheckCircle2 className="h-5 w-5" />
          </span>
          <p className="mt-3 font-display text-xl font-bold">Check your inbox</p>
          <p className="mt-1.5 leading-relaxed text-ink-soft">
            If an account exists for <span className="font-semibold text-ink">{email.trim()}</span>, we have sent a
            password reset link. The link is valid for 30 minutes.
          </p>
          <p className="mt-3 text-xs text-ink-soft">
            Did not receive it? Check spam or promotions, or{" "}
            <button
              type="button"
              onClick={() => setSent(false)}
              className="font-semibold text-ink underline-offset-2 hover:underline"
            >
              try another email
            </button>
            .
          </p>
        </div>
      ) : (
        <>
          {error ? (
            <div className="mb-4 flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              {error}
            </div>
          ) : null}

          <form className="space-y-4" onSubmit={handleSubmit}>
            <div>
              <label htmlFor="forgot-email" className="mb-1.5 block text-xs font-semibold text-ink">
                Email address
              </label>
              <div className="relative">
                <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-soft" />
                <input
                  id="forgot-email"
                  type="email"
                  required
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  placeholder="you@example.com"
                  autoComplete="email"
                  className={fieldClass}
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className={buttonStyles({ size: "md", className: "w-full justify-center" })}
            >
              {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Mail className="h-4 w-4" />}
              {submitting ? "Sending reset link…" : "Send reset link"}
              {!submitting ? <ArrowRight className="h-4 w-4" /> : null}
            </button>
          </form>
        </>
      )}
    </AuthShell>
  );
}
