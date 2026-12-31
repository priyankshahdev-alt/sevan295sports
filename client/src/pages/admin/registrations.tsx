import { useEffect, useMemo, useState } from "react";
import { AlertCircle, Check, Loader2, X } from "lucide-react";

import {
  AdminPageHeader,
  adminCardClass,
  adminFilterTabClass,
  adminTableHeadClass,
} from "@/components/admin/admin-ui";
import { adminButtonStyles as buttonStyles } from "@/components/admin/admin-ui";
import { api, type TournamentRegistration } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { formatDateTime, titleCase } from "@/lib/format";
import { cn } from "@/lib/utils";

const filters = ["all", "pending", "approved", "rejected"] as const;

function statusBadge(status: string) {
  if (status === "approved") return "bg-emerald-50 text-emerald-700 ring-emerald-200";
  if (status === "rejected") return "bg-red-50 text-red-700 ring-red-200";
  return "bg-amber-50 text-amber-700 ring-amber-200";
}

export function AdminRegistrationsPage() {
  const { token } = useAuth();
  const [rows, setRows] = useState<TournamentRegistration[]>([]);
  const [filter, setFilter] = useState<(typeof filters)[number]>("all");
  const [loading, setLoading] = useState(true);
  const [actionId, setActionId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    if (!token) return;
    setLoading(true);
    setError(null);
    api
      .tournamentRegistrations(token)
      .then((data) => {
        if (active) setRows(data);
      })
      .catch(() => {
        if (active) setRows([]);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [token]);

  const visible = useMemo(
    () => rows.filter((row) => filter === "all" || row.status === filter),
    [filter, rows],
  );

  const resolve = async (row: TournamentRegistration, status: "approved" | "rejected") => {
    if (!token) return;
    setActionId(row.id);
    setError(null);
    try {
      const updated = await api.resolveTournamentRegistration(token, row.tournamentId, row.id, { status });
      setRows((items) => items.map((item) => (item.id === updated.id ? { ...item, ...updated } : item)));
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Unable to update registration.");
    } finally {
      setActionId(null);
    }
  };

  return (
    <div className="mx-auto w-full max-w-[1500px]">
      <AdminPageHeader
        eyebrow="Management"
        title="Tournament Registrations"
        description="Approve or reject team registration requests submitted from the public tournament pages."
      />

      {error ? (
        <div className="mt-5 flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span className="flex-1">{error}</span>
        </div>
      ) : null}

      <div className="mt-6 flex flex-wrap gap-2">
        {filters.map((item) => (
          <button
            key={item}
            type="button"
            onClick={() => setFilter(item)}
            className={adminFilterTabClass(filter === item)}
          >
            {titleCase(item)}
            <span className={cn("ml-2 text-[11px] tabular-nums", filter === item ? "text-white/65" : "text-ink-soft")}>
              {item === "all" ? rows.length : rows.filter((row) => row.status === item).length}
            </span>
          </button>
        ))}
      </div>

      <div className={cn("mt-6 overflow-hidden", adminCardClass)}>
        {loading ? (
          <div className="flex items-center justify-center p-14 text-sm text-ink-soft">
            <Loader2 className="mr-2 h-5 w-5 animate-spin text-ink" />
            Loading registrations…
          </div>
        ) : visible.length === 0 ? (
          <div className="p-12 text-center">
            <p className="font-display text-2xl font-bold text-ink">No registrations found</p>
            <p className="mt-2 text-sm text-ink-soft">Team registration requests will appear here.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm md:min-w-[900px]">
              <thead className={adminTableHeadClass}>
                <tr>
                  <th className="px-5 py-3 font-semibold">Team</th>
                  <th className="px-3 py-3 font-semibold">Tournament</th>
                  <th className="hidden px-3 py-3 font-semibold md:table-cell">Requested by</th>
                  <th className="hidden px-3 py-3 font-semibold lg:table-cell">Requested</th>
                  <th className="px-3 py-3 font-semibold">Status</th>
                  <th className="px-5 py-3 text-right font-semibold">Action</th>
                </tr>
              </thead>
              <tbody>
                {visible.map((row) => (
                  <tr
                    key={row.id}
                    className={"transition-colors hover:bg-surface/60"}
                  >
                    <td className="px-5 py-4">
                      <p className="font-semibold text-ink">{row.teamName}</p>
                      {row.message ? <p className="mt-0.5 max-w-xs truncate text-xs text-ink-soft">{row.message}</p> : null}
                    </td>
                    <td className="px-3 py-4">
                      <p className="font-medium text-ink">{row.tournamentName}</p>
                      <p className="text-xs text-ink-soft">/{row.tournamentSlug}</p>
                    </td>
                    <td className="hidden px-3 py-4 md:table-cell">
                      <p className="text-ink">{row.userName}</p>
                      <p className="text-xs text-ink-soft">{row.userEmail}</p>
                    </td>
                    <td className="hidden px-3 py-4 text-ink-soft tabular-nums lg:table-cell">
                      {formatDateTime(row.requestedAt)}
                    </td>
                    <td className="px-3 py-4">
                      <span
                        className={cn(
                          "rounded-md px-2.5 py-1 text-[11px] font-semibold ring-1",
                          statusBadge(row.status),
                        )}
                      >
                        {titleCase(row.status)}
                      </span>
                    </td>
                    <td className="px-5 py-4">
                      {row.status === "pending" ? (
                        <div className="flex items-center justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => resolve(row, "approved")}
                            disabled={actionId === row.id}
                            className={buttonStyles({
                              size: "sm",
                              className: "bg-emerald-600 px-3 text-white hover:bg-emerald-700",
                            })}
                          >
                            {actionId === row.id ? (
                              <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            ) : (
                              <Check className="h-3.5 w-3.5" />
                            )}
                            Approve
                          </button>
                          <button
                            type="button"
                            onClick={() => resolve(row, "rejected")}
                            disabled={actionId === row.id}
                            className={buttonStyles({
                              variant: "outline",
                              size: "sm",
                              className: "border-red-200 px-3 text-red-600 hover:bg-red-50",
                            })}
                          >
                            <X className="h-3.5 w-3.5" />
                            Reject
                          </button>
                        </div>
                      ) : (
                        <p className="text-right text-xs text-ink-soft tabular-nums">
                          {row.resolvedAt ? formatDateTime(row.resolvedAt) : "Resolved"}
                        </p>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
