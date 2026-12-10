import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  BarChart3,
  CheckCircle2,
  Flag,
  PackageCheck,
  Shield,
  Trash2,
  Users,
  XCircle,
} from 'lucide-react';
import { apiRequest } from '../api/client';
import { StatusBadge } from '../components/StatusBadge';

export default function AdminDashboardPage() {
  const [data, setData] = useState(null);
  const [tab, setTab] = useState('claims');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadOverview = async () => {
    setLoading(true);
    try {
      const res = await apiRequest('/admin/overview');
      setData(res);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadOverview();
  }, []);

  const handleToggleUser = async (userId, patch) => {
    await apiRequest(`/admin/users/${userId}`, { method: 'PATCH', body: patch });
    loadOverview();
  };

  const handleFlagReport = async (type, id, is_flagged) => {
    await apiRequest(`/admin/reports/${type}/${id}/flag`, {
      method: 'PATCH',
      body: { is_flagged, flag_reason: is_flagged ? 'Flagged by administrator for review' : '' },
    });
    loadOverview();
  };

  const handleDeleteReport = async (type, id) => {
    if (!window.confirm('Remove this report permanently?')) return;
    await apiRequest(`/items/${type}/${id}`, { method: 'DELETE' });
    loadOverview();
  };

  const handleAdminClaimDecision = async (claimId, decision) => {
    await apiRequest(`/claims/${claimId}/decision`, {
      method: 'POST',
      body: { decision, notes: `Administrator action: ${decision}` },
    });
    loadOverview();
  };

  if (loading) {
    return (
      <div className="mx-auto max-w-7xl px-4 py-12 text-center text-sm text-slate-500">
        Loading Administrator Command Center...
      </div>
    );
  }

  if (error) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-12">
        <div className="rounded-2xl border border-rose-200 bg-rose-50 p-6 text-sm font-bold text-rose-700">
          {error}
        </div>
      </div>
    );
  }

  const { stats, users, lostItems, foundItems, claims, recoveries } = data;

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8 space-y-6 animate-fade-up">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#0F2942] px-3 py-1 text-xs font-bold text-white">
            <Shield className="h-3.5 w-3.5 text-teal-300" /> Administrator Governance
          </span>
          <h1 className="mt-2 text-2xl sm:text-3xl font-extrabold text-[#0F2942]">Admin Dashboard</h1>
          <p className="text-sm text-slate-600">
            Manage users, review suspicious claims &amp; disputes, moderate reports, and monitor recoveries.
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white px-4 py-2.5 text-xs">
          <div className="font-bold text-[#0F2942]">AI Engine Status</div>
          <div className="text-[#0D9488] font-semibold">{stats.aiStatus?.label}</div>
        </div>
      </div>

      {/* Top Metrics */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        {[
          { label: 'Registered Users', val: stats.totalUsers, sub: `${stats.activeUsers} active`, color: 'text-[#0F2942]' },
          { label: 'Active Reports', val: stats.totalLost + stats.totalFound, sub: `${stats.totalLost} Lost / ${stats.totalFound} Found`, color: 'text-[#0D9488]' },
          { label: 'AI Matches', val: stats.totalMatches, sub: 'Scored pairs', color: 'text-[#0F2942]' },
          { label: 'Disputes / Suspicious', val: stats.suspiciousOrDisputed, sub: `${stats.pendingClaims} pending claims`, color: 'text-[#F97316]' },
          { label: 'Recovered Items', val: stats.recoveredCount, sub: 'Completed safely', color: 'text-[#16A34A]' },
        ].map((card) => (
          <div key={card.label} className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
            <div className="text-[11px] font-bold uppercase text-slate-500">{card.label}</div>
            <div className={`mt-1 text-3xl font-extrabold ${card.color}`}>{card.val}</div>
            <div className="mt-1 text-xs text-slate-500">{card.sub}</div>
          </div>
        ))}
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-3">
        {[
          { id: 'claims', label: `Claims & Disputes (${claims.length})`, icon: AlertTriangle },
          { id: 'reports', label: `Lost & Found Reports (${lostItems.length + foundItems.length})`, icon: Flag },
          { id: 'users', label: `Users (${users.length})`, icon: Users },
          { id: 'recoveries', label: `Recoveries (${recoveries.length})`, icon: PackageCheck },
          { id: 'analytics', label: 'Platform Analytics', icon: BarChart3 },
        ].map((t) => {
          const Icon = t.icon;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold transition ${
                tab === t.id
                  ? 'bg-[#0F2942] text-white shadow-sm'
                  : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-50'
              }`}
            >
              <Icon className="h-4 w-4" />
              {t.label}
            </button>
          );
        })}
      </div>

      {/* Claims & Disputes */}
      {tab === 'claims' && (
        <div className="space-y-4">
          {claims.length === 0 ? (
            <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
              No ownership claims submitted yet.
            </div>
          ) : (
            claims.map((c) => (
              <div key={c.id} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <span className="font-bold text-[#0F2942]">
                      Claim #{c.id}: {c.found_title}
                    </span>
                    <div className="text-xs text-slate-500">
                      Claimant: {c.claimant_name} ({c.claimant_email}) • Finder: {c.finder_name} • Confidence: {c.overall_confidence}% • Answer Score: {c.answer_match_score}%
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    {Boolean(c.is_suspicious) && (
                      <span className="rounded-full bg-rose-100 px-2.5 py-0.5 text-xs font-bold text-rose-700">
                        Suspicious
                      </span>
                    )}
                    <StatusBadge status={c.status} />
                  </div>
                </div>

                {c.suspicious_reason && (
                  <div className="rounded-xl bg-rose-50 border border-rose-200 p-3 text-xs text-rose-800">
                    <strong>Alert Reason:</strong> {c.suspicious_reason}
                  </div>
                )}

                <div className="flex flex-wrap gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => handleAdminClaimDecision(c.id, 'confirm')}
                    className="inline-flex items-center gap-1 rounded-xl bg-[#16A34A] px-3.5 py-1.5 text-xs font-bold text-white"
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" /> Approve Claim
                  </button>
                  <button
                    type="button"
                    onClick={() => handleAdminClaimDecision(c.id, 'reject')}
                    className="inline-flex items-center gap-1 rounded-xl bg-rose-600 px-3.5 py-1.5 text-xs font-bold text-white"
                  >
                    <XCircle className="h-3.5 w-3.5" /> Reject Claim
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* Reports Management */}
      {tab === 'reports' && (
        <div className="grid gap-6 lg:grid-cols-2">
          {[
            { title: 'Lost Reports', list: lostItems, type: 'lost' },
            { title: 'Found Reports', list: foundItems, type: 'found' },
          ].map((group) => (
            <div key={group.type} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-3">
              <h2 className="text-base font-extrabold text-[#0F2942]">{group.title}</h2>
              <div className="space-y-2.5 max-h-[540px] overflow-y-auto">
                {group.list.map((item) => (
                  <div key={item.id} className="rounded-xl border border-slate-200 p-3 text-xs space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="font-bold text-[#0F2942]">{item.title}</div>
                        <div className="text-slate-500">
                          {item.category} • By {item.reporter_name} • {item.location_name}
                        </div>
                      </div>
                      <StatusBadge status={item.status} />
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => handleFlagReport(group.type, item.id, !item.is_flagged)}
                        className={`rounded-lg px-2.5 py-1 font-semibold ${
                          item.is_flagged
                            ? 'bg-amber-100 text-amber-800'
                            : 'border border-slate-200 text-slate-600 hover:bg-slate-50'
                        }`}
                      >
                        {item.is_flagged ? 'Unflag Report' : 'Flag Suspicious'}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteReport(group.type, item.id)}
                        className="inline-flex items-center gap-1 rounded-lg border border-rose-200 px-2.5 py-1 font-semibold text-rose-600 hover:bg-rose-50"
                      >
                        <Trash2 className="h-3.5 w-3.5" /> Remove
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Users Management */}
      {tab === 'users' && (
        <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-sm">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 text-slate-500 uppercase">
              <tr>
                <th className="px-4 py-3">User</th>
                <th className="px-4 py-3">Email</th>
                <th className="px-4 py-3">Role</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {users.map((u) => (
                <tr key={u.id}>
                  <td className="px-4 py-3 font-bold text-[#0F2942]">{u.name}</td>
                  <td className="px-4 py-3 text-slate-600">{u.email}</td>
                  <td className="px-4 py-3">
                    <span className="rounded-full bg-slate-100 px-2.5 py-0.5 font-bold uppercase text-[#0F2942]">
                      {u.role}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    <span
                      className={`rounded-full px-2.5 py-0.5 font-bold ${
                        u.is_active ? 'bg-emerald-50 text-emerald-700' : 'bg-rose-50 text-rose-700'
                      }`}
                    >
                      {u.is_active ? 'Active' : 'Suspended'}
                    </span>
                  </td>
                  <td className="px-4 py-3 flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => handleToggleUser(u.id, { is_active: !u.is_active })}
                      className="rounded-lg border border-slate-200 px-2.5 py-1 font-semibold hover:bg-slate-50"
                    >
                      {u.is_active ? 'Suspend' : 'Activate'}
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        handleToggleUser(u.id, { role: u.role === 'admin' ? 'user' : 'admin' })
                      }
                      className="rounded-lg border border-slate-200 px-2.5 py-1 font-semibold hover:bg-slate-50"
                    >
                      {u.role === 'admin' ? 'Set User' : 'Make Admin'}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Recoveries */}
      {tab === 'recoveries' && (
        <div className="space-y-3">
          {recoveries.map((r) => (
            <div key={r.id} className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 text-xs">
              <div>
                <div className="font-bold text-sm text-[#0F2942]">{r.lost_title}</div>
                <div className="text-slate-500">
                  Method: {r.collection_method} • Location: {r.collection_location || 'Pending schedule'}
                </div>
              </div>
              <StatusBadge status={r.current_status} />
            </div>
          ))}
        </div>
      )}

      {/* Analytics */}
      {tab === 'analytics' && (
        <div className="grid gap-6 md:grid-cols-2">
          <div className="rounded-2xl border border-slate-200 bg-white p-6 space-y-4">
            <h3 className="text-base font-extrabold text-[#0F2942]">Reports by Category</h3>
            {Object.entries(
              [...lostItems, ...foundItems].reduce((acc, item) => {
                acc[item.category] = (acc[item.category] || 0) + 1;
                return acc;
              }, {})
            ).map(([cat, cnt]) => (
              <div key={cat} className="space-y-1 text-xs">
                <div className="flex justify-between font-semibold">
                  <span>{cat}</span>
                  <span>{cnt}</span>
                </div>
                <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
                  <div
                    className="h-full bg-[#0D9488]"
                    style={{
                      width: `${Math.min(100, (cnt / Math.max(1, lostItems.length + foundItems.length)) * 100)}%`,
                    }}
                  />
                </div>
              </div>
            ))}
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-6 space-y-3 text-xs text-slate-700">
            <h3 className="text-base font-extrabold text-[#0F2942]">Platform Configuration Summary</h3>
            <p>
              <strong>AI Matching Engine:</strong> {stats.aiStatus?.label}
            </p>
            <p>
              <strong>Database Engine:</strong> SQLite persistent store (<code>data/findit.db</code>)
            </p>
            <p>
              <strong>Flagged Reports:</strong> {stats.flaggedReports}
            </p>
            <p>
              <strong>Verification Success Rate:</strong>{' '}
              {recoveries.length ? Math.round((stats.recoveredCount / recoveries.length) * 100) : 0}%
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
