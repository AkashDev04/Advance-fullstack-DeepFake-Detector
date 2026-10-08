import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { AppNav } from "../components/app/AppNav";
import {
  ApiRequestError,
  deleteAdminAnalysis,
  deleteAdminUserHistory,
  fetchAdminOverview,
  fetchAdminUsers,
  resetAdminUserQuota,
  updateAdminUserQuota,
  updateAdminUserStatus,
} from "../lib/api";
import type { AdminOverview, AdminUser } from "../types";
import "./Admin.css";

type AdminTab = "dashboard" | "users" | "analyses" | "quota" | "model" | "system";

const tabs: { id: AdminTab; label: string }[] = [
  { id: "dashboard", label: "Dashboard" },
  { id: "users", label: "Users" },
  { id: "analyses", label: "Analyses" },
  { id: "quota", label: "Quota management" },
  { id: "model", label: "Model information" },
  { id: "system", label: "System statistics" },
];

function formatDate(value?: string | null): string {
  if (!value) return "Never";
  return new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" }).format(new Date(value));
}

function StatTile({ label, value, tone }: { label: string; value: string | number; tone?: "green" | "amber" | "red" }) {
  return (
    <div className={`admin-stat ${tone ? `admin-stat--${tone}` : ""}`}>
      <span className="admin-stat__label">{label}</span>
      <strong>{value}</strong>
    </div>
  );
}

function Distribution({ overview }: { overview: AdminOverview }) {
  const rows = [
    { label: "Real", value: overview.distribution.real, className: "real" },
    { label: "Fake", value: overview.distribution.fake, className: "fake" },
    { label: "Uncertain", value: overview.distribution.uncertain, className: "uncertain" },
  ];
  const total = rows.reduce((sum, row) => sum + row.value, 0) || 1;

  return (
    <div className="admin-panel admin-panel--distribution">
      <div className="admin-panel__head">
        <p>Real vs fake distribution</p>
        <span>{total} analyzed</span>
      </div>
      <div className="admin-distribution">
        {rows.map((row) => (
          <div className="admin-distribution__row" key={row.label}>
            <div>
              <span>{row.label}</span>
              <strong>{row.value}</strong>
            </div>
            <div className="admin-distribution__track" aria-label={`${row.label}: ${row.value}`}>
              <span className={row.className} style={{ width: `${Math.round((row.value / total) * 100)}%` }} />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export function Admin() {
  const [tab, setTab] = useState<AdminTab>("dashboard");
  const [overview, setOverview] = useState<AdminOverview | null>(null);
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [search, setSearch] = useState("");
  const [drafts, setDrafts] = useState<Record<string, { quotaLimit: string; quotaUnlimited: boolean }>>({});
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function loadOverview() {
    setOverview(await fetchAdminOverview());
  }

  const loadUsers = useCallback(async (nextSearch: string) => {
    const items = await fetchAdminUsers(nextSearch);
    setUsers(items);
    setDrafts((prev) => {
      const next = { ...prev };
      for (const user of items) {
        if (!next[user.id]) {
          next[user.id] = { quotaLimit: String(user.quotaLimit), quotaUnlimited: user.quotaUnlimited };
        }
      }
      return next;
    });
  }, []);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      setLoading(true);
      setError(null);
      try {
        const [overviewResult, usersResult] = await Promise.all([fetchAdminOverview(), fetchAdminUsers("")]);
        if (cancelled) return;
        setOverview(overviewResult);
        setUsers(usersResult);
        setDrafts(
          Object.fromEntries(
            usersResult.map((user) => [user.id, { quotaLimit: String(user.quotaLimit), quotaUnlimited: user.quotaUnlimited }])
          )
        );
      } catch (err) {
        if (cancelled) return;
        setError(err instanceof ApiRequestError ? err.message : "Could not load admin data.");
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    void load();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    const handle = window.setTimeout(() => {
      loadUsers(search).catch((err) => setError(err instanceof ApiRequestError ? err.message : "Could not search users."));
    }, 220);
    return () => window.clearTimeout(handle);
  }, [search, loadUsers]);

  const totalQuotaUsed = useMemo(() => users.reduce((sum, user) => sum + user.quotaUsedToday, 0), [users]);
  const unlimitedUsers = useMemo(() => users.filter((user) => user.quotaUnlimited).length, [users]);

  function replaceUser(nextUser: AdminUser) {
    setUsers((prev) => prev.map((user) => (user.id === nextUser.id ? nextUser : user)));
    setDrafts((prev) => ({
      ...prev,
      [nextUser.id]: { quotaLimit: String(nextUser.quotaLimit), quotaUnlimited: nextUser.quotaUnlimited },
    }));
  }

  async function saveQuota(user: AdminUser) {
    const draft = drafts[user.id] ?? { quotaLimit: String(user.quotaLimit), quotaUnlimited: user.quotaUnlimited };
    const parsedLimit = draft.quotaLimit.trim() === "" ? null : Number(draft.quotaLimit);
    if (parsedLimit !== null && (!Number.isFinite(parsedLimit) || parsedLimit < 0)) {
      setError("Quota must be a non-negative number.");
      return;
    }
    setBusyId(user.id);
    setError(null);
    try {
      replaceUser(await updateAdminUserQuota(user.id, { quotaLimit: parsedLimit, quotaUnlimited: draft.quotaUnlimited }));
      await loadOverview();
    } catch (err) {
      setError(err instanceof ApiRequestError ? err.message : "Could not update quota.");
    } finally {
      setBusyId(null);
    }
  }

  async function resetQuota(user: AdminUser) {
    setBusyId(user.id);
    setError(null);
    try {
      replaceUser(await resetAdminUserQuota(user.id));
      await loadOverview();
    } catch (err) {
      setError(err instanceof ApiRequestError ? err.message : "Could not reset quota.");
    } finally {
      setBusyId(null);
    }
  }

  async function toggleStatus(user: AdminUser) {
    setBusyId(user.id);
    setError(null);
    try {
      replaceUser(await updateAdminUserStatus(user.id, !user.disabled));
      await loadOverview();
    } catch (err) {
      setError(err instanceof ApiRequestError ? err.message : "Could not update user status.");
    } finally {
      setBusyId(null);
    }
  }

  async function clearHistory(user: AdminUser) {
    if (!window.confirm(`Delete all analysis history for ${user.email}?`)) return;
    setBusyId(user.id);
    setError(null);
    try {
      await deleteAdminUserHistory(user.id);
      await Promise.all([loadUsers(search), loadOverview()]);
    } catch (err) {
      setError(err instanceof ApiRequestError ? err.message : "Could not delete history.");
    } finally {
      setBusyId(null);
    }
  }

  async function removeAnalysis(id: string) {
    if (!window.confirm("Delete this analysis from history?")) return;
    setBusyId(id);
    setError(null);
    try {
      await deleteAdminAnalysis(id);
      await loadOverview();
    } catch (err) {
      setError(err instanceof ApiRequestError ? err.message : "Could not delete analysis.");
    } finally {
      setBusyId(null);
    }
  }

  const showUsers = tab === "dashboard" || tab === "users" || tab === "quota";
  const showAnalyses = tab === "dashboard" || tab === "analyses";
  const showModel = tab === "dashboard" || tab === "model";
  const showSystem = tab === "dashboard" || tab === "system";

  return (
    <div>
      <AppNav />
      <main className="admin">
        <section className="admin-hero">
          <div>
            <p className="admin-hero__eyebrow">Control center</p>
            <h1>Admin panel</h1>
            <p>Monitor the detector, manage user access, tune quotas, and clean analysis history from one fast operator view.</p>
          </div>
          <div className="admin-hero__signal" aria-hidden="true">
            <span />
            <strong>{overview?.totals.activeUsers ?? 0}</strong>
            <em>active now</em>
          </div>
        </section>

        <div className="admin-tabs" role="tablist" aria-label="Admin sections">
          {tabs.map((item) => (
            <button
              type="button"
              role="tab"
              aria-selected={tab === item.id}
              className={tab === item.id ? "is-active" : ""}
              onClick={() => setTab(item.id)}
              key={item.id}
            >
              {item.label}
            </button>
          ))}
        </div>

        {error && (
          <div className="admin-error">
            <span>{error}</span>
            {error.toLowerCase().includes("admin") || error.toLowerCase().includes("authentication") ? (
              <Link to="/login" className="btn btn--ghost">Log in</Link>
            ) : null}
          </div>
        )}

        {loading ? (
          <div className="admin-loading">Loading admin telemetry...</div>
        ) : overview ? (
          <>
            {(tab === "dashboard" || tab === "system") && (
              <section className="admin-stat-grid" aria-label="System statistics">
                <StatTile label="Total users" value={overview.totals.totalUsers} />
                <StatTile label="Total analyses" value={overview.totals.totalAnalyses} tone="green" />
                <StatTile label="Analyses today" value={overview.totals.analysesToday} tone="amber" />
                <StatTile label="Current active users" value={overview.totals.activeUsers} />
                <StatTile label="Failed inference count" value={overview.totals.failedInferenceCount} tone="red" />
              </section>
            )}

            {showSystem && (
              <section className="admin-grid admin-grid--two">
                <Distribution overview={overview} />
                <div className="admin-panel">
                  <div className="admin-panel__head">
                    <p>Quota pulse</p>
                    <span>{unlimitedUsers} unlimited</span>
                  </div>
                  <div className="admin-quota-pulse">
                    <strong>{totalQuotaUsed}</strong>
                    <span>analyses used today by listed users</span>
                  </div>
                </div>
              </section>
            )}

            {showModel && (
              <section className="admin-panel admin-model">
                <div className="admin-panel__head">
                  <p>Model information</p>
                  <span>{overview.model.versions.length || 1} version{overview.model.versions.length === 1 ? "" : "s"}</span>
                </div>
                <div className="admin-model__grid">
                  <div>
                    <span>ML model version</span>
                    <strong>{overview.model.currentVersion}</strong>
                  </div>
                  <div>
                    <span>Latest inference</span>
                    <strong>{overview.model.latestInferenceMs ? `${Math.round(overview.model.latestInferenceMs)} ms` : "No runs"}</strong>
                  </div>
                  <div>
                    <span>Last analysis</span>
                    <strong>{formatDate(overview.model.lastUpdatedAt)}</strong>
                  </div>
                </div>
              </section>
            )}

            {showUsers && (
              <section className="admin-panel admin-users">
                <div className="admin-panel__head admin-panel__head--search">
                  <div>
                    <p>User search</p>
                    <span>{users.length} matching users</span>
                  </div>
                  <input
                    type="search"
                    value={search}
                    placeholder="Search name or email"
                    onChange={(event) => setSearch(event.target.value)}
                  />
                </div>
                <div className="admin-user-list">
                  {users.map((user) => {
                    const draft = drafts[user.id] ?? { quotaLimit: String(user.quotaLimit), quotaUnlimited: user.quotaUnlimited };
                    const limit = user.quotaUnlimited ? "Unlimited" : `${user.quotaUsedToday}/${user.quotaLimit}`;
                    return (
                      <article className={`admin-user ${user.disabled ? "is-disabled" : ""}`} key={user.id}>
                        <div className="admin-user__identity">
                          <strong>{user.name || user.email}</strong>
                          <span>{user.name ? user.email : user.role}</span>
                        </div>
                        <div className="admin-user__meta">
                          <span>{limit}</span>
                          <span>{user.analysisCount} analyses</span>
                          <span>{formatDate(user.lastSeenAt)}</span>
                        </div>
                        <div className="admin-user__quota">
                          <label>
                            <span>User quota</span>
                            <input
                              type="number"
                              min="0"
                              value={draft.quotaLimit}
                              disabled={draft.quotaUnlimited}
                              onChange={(event) =>
                                setDrafts((prev) => ({
                                  ...prev,
                                  [user.id]: { ...draft, quotaLimit: event.target.value },
                                }))
                              }
                            />
                          </label>
                          <label className="admin-toggle">
                            <input
                              type="checkbox"
                              checked={draft.quotaUnlimited}
                              onChange={(event) =>
                                setDrafts((prev) => ({
                                  ...prev,
                                  [user.id]: { ...draft, quotaUnlimited: event.target.checked },
                                }))
                              }
                            />
                            <span>Unlimited</span>
                          </label>
                        </div>
                        <div className="admin-user__actions">
                          <button type="button" onClick={() => saveQuota(user)} disabled={busyId === user.id}>Save</button>
                          <button type="button" onClick={() => resetQuota(user)} disabled={busyId === user.id}>Reset quota</button>
                          <button type="button" onClick={() => toggleStatus(user)} disabled={busyId === user.id}>
                            {user.disabled ? "Enable" : "Disable"}
                          </button>
                          <button type="button" className="danger" onClick={() => clearHistory(user)} disabled={busyId === user.id}>
                            Delete history
                          </button>
                        </div>
                      </article>
                    );
                  })}
                </div>
              </section>
            )}

            {showAnalyses && (
              <section className="admin-panel">
                <div className="admin-panel__head">
                  <p>Recent activity</p>
                  <span>latest analyses</span>
                </div>
                <div className="admin-activity">
                  {overview.recentActivity.map((activity) => (
                    <article key={activity.id} className="admin-activity__item">
                      <div>
                        <strong>{activity.label}</strong>
                        <span>{activity.userEmail ?? "Unknown user"} - {formatDate(activity.createdAt)}</span>
                      </div>
                      <button type="button" className="danger" onClick={() => removeAnalysis(activity.id)} disabled={busyId === activity.id}>
                        Delete analysis
                      </button>
                    </article>
                  ))}
                  {overview.recentActivity.length === 0 && <p className="admin-empty">No analyses yet.</p>}
                </div>
              </section>
            )}
          </>
        ) : null}
      </main>
    </div>
  );
}
