import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  KeyRound,
  MapPin,
  PackageCheck,
  ShieldCheck,
} from 'lucide-react';
import { apiRequest } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { StatusBadge } from '../components/StatusBadge';

export default function RecoveryPage() {
  const { refreshUnreadCount } = useAuth();
  const [statuses, setStatuses] = useState([]);
  const [records, setRecords] = useState([]);
  const [loading, setLoading] = useState(true);
  const [scheduleForms, setScheduleForms] = useState({});
  const [codeInputs, setCodeInputs] = useState({});
  const [error, setError] = useState('');
  const [msg, setMsg] = useState('');

  const loadRecords = async () => {
    setLoading(true);
    try {
      const data = await apiRequest('/recovery');
      setStatuses(data.statuses || []);
      setRecords(data.records || []);
      const forms = {};
      for (const r of data.records || []) {
        forms[r.id] = {
          collection_method: r.collection_method || 'Safe Public Meetup',
          collection_location: r.collection_location || 'Civic Center Police Precinct / Public Lobby',
          collection_time: r.collection_time || '',
        };
      }
      setScheduleForms(forms);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadRecords();
  }, []);

  const updateRecovery = async (id, payload) => {
    setError('');
    setMsg('');
    try {
      await apiRequest(`/recovery/${id}`, {
        method: 'PATCH',
        body: payload,
      });
      await refreshUnreadCount();
      setMsg('Recovery timeline updated.');
      await loadRecords();
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:px-8 space-y-6 animate-fade-up">
      <div>
        <h1 className="text-2xl sm:text-3xl font-extrabold text-[#0F2942]">7-Stage Recovery Tracking</h1>
        <p className="mt-1 text-sm text-slate-600">
          Monitor every step from initial report through private verification, safe public meetup, and confirmed handover.
        </p>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-700">
          {error}
        </div>
      )}
      {msg && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-700">
          {msg}
        </div>
      )}

      {loading ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500">
          Loading recovery records...
        </div>
      ) : records.length === 0 ? (
        <div className="rounded-3xl border border-slate-200 bg-white p-12 text-center space-y-2">
          <PackageCheck className="mx-auto h-10 w-10 text-[#0D9488]" />
          <div className="font-bold text-[#0F2942]">No Recovery Records Found</div>
          <p className="text-xs text-slate-500">Submit a lost item report to start tracking its recovery lifecycle.</p>
        </div>
      ) : (
        <div className="space-y-6">
          {records.map((rec) => {
            const currentIdx = statuses.indexOf(rec.current_status);
            const isVerifiedOrLater = currentIdx >= 4;
            const form = scheduleForms[rec.id] || {};

            return (
              <div
                key={rec.id}
                className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm space-y-6"
              >
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
                  <div className="flex items-center gap-3">
                    {rec.lost_photo_url && (
                      <img
                        src={rec.lost_photo_url}
                        alt=""
                        className="h-14 w-14 rounded-xl border border-slate-200 bg-slate-50 object-contain p-1"
                      />
                    )}
                    <div>
                      <h2 className="text-lg font-extrabold text-[#0F2942]">{rec.lost_title}</h2>
                      <div className="text-xs text-slate-500">
                        Owner: {rec.owner_name}
                        {rec.finder_name ? ` • Finder: ${rec.finder_name}` : ''}
                      </div>
                    </div>
                  </div>
                  <StatusBadge status={rec.current_status} />
                </div>

                {/* 7-Stage Progress Stepper */}
                <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2">
                  {statuses.map((st, idx) => {
                    const done = idx < currentIdx || rec.current_status === 'Successfully Recovered';
                    const active = idx === currentIdx;
                    return (
                      <div
                        key={st}
                        className={`rounded-xl border p-2.5 text-center transition ${
                          done
                            ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                            : active
                              ? 'border-[#0D9488] bg-teal-50 text-[#0F2942] ring-2 ring-teal-500/20'
                              : 'border-slate-200 bg-slate-50 text-slate-400'
                        }`}
                      >
                        <div className="mx-auto mb-1 flex h-6 w-6 items-center justify-center rounded-full text-[11px] font-bold bg-white border border-current">
                          {done ? <CheckCircle2 className="h-3.5 w-3.5" /> : idx + 1}
                        </div>
                        <div className="text-[11px] font-bold leading-tight">{st}</div>
                      </div>
                    );
                  })}
                </div>

                {/* Safe Collection & Handover Section (Only unlocked after Ownership Verified) */}
                {isVerifiedOrLater && (
                  <div className="grid gap-5 lg:grid-cols-12 rounded-2xl border border-teal-200 bg-teal-50/40 p-5">
                    <div className="lg:col-span-5 space-y-3">
                      <div className="flex items-center gap-2 text-sm font-extrabold text-[#0F2942]">
                        <ShieldCheck className="h-4 w-4 text-[#0D9488]" />
                        Safe Item Collection Guide
                      </div>
                      <ul className="space-y-1.5 text-xs text-slate-700 list-disc pl-4">
                        <li>Meet only in well-lit public places (police safe-exchange zone, library desk, or transit kiosk).</li>
                        <li>Never share home addresses or send money upfront.</li>
                        <li>Confirm the 6-digit handover verification code together upon pickup.</li>
                      </ul>

                      {rec.handover_code && (
                        <div className="rounded-xl border border-teal-300 bg-white p-3 flex items-center justify-between">
                          <div className="flex items-center gap-2 text-xs font-bold text-[#0F2942]">
                            <KeyRound className="h-4 w-4 text-[#F97316]" />
                            Handover Code:
                          </div>
                          <span className="font-mono text-lg font-extrabold tracking-widest text-[#0D9488]">
                            {rec.handover_code}
                          </span>
                        </div>
                      )}

                      {(rec.lost_contact || rec.found_contact) && (
                        <div className="rounded-xl bg-white border border-slate-200 p-3 text-xs space-y-1">
                          <div className="font-bold text-[#0F2942]">Unlocked Verified Contacts</div>
                          {rec.lost_contact && <div>Owner Contact: {rec.lost_contact}</div>}
                          {rec.found_contact && <div>Finder Contact: {rec.found_contact}</div>}
                        </div>
                      )}
                    </div>

                    <div className="lg:col-span-7 space-y-3">
                      {rec.current_status !== 'Successfully Recovered' ? (
                        <>
                          <div className="grid gap-3 sm:grid-cols-2">
                            <div>
                              <label className="mb-1 block text-xs font-bold text-[#0F2942]">Collection Method</label>
                              <select
                                value={form.collection_method || ''}
                                onChange={(e) =>
                                  setScheduleForms({
                                    ...scheduleForms,
                                    [rec.id]: { ...form, collection_method: e.target.value },
                                  })
                                }
                                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs"
                              >
                                <option>Safe Public Meetup</option>
                                <option>Police / Campus Lost &amp; Found Desk</option>
                                <option>Authorized Courier Pickup</option>
                              </select>
                            </div>
                            <div>
                              <label className="mb-1 block text-xs font-bold text-[#0F2942]">Scheduled Date &amp; Time</label>
                              <input
                                type="datetime-local"
                                value={form.collection_time || ''}
                                onChange={(e) =>
                                  setScheduleForms({
                                    ...scheduleForms,
                                    [rec.id]: { ...form, collection_time: e.target.value },
                                  })
                                }
                                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs"
                              />
                            </div>
                          </div>

                          <div>
                            <label className="mb-1 flex items-center gap-1 text-xs font-bold text-[#0F2942]">
                              <MapPin className="h-3.5 w-3.5 text-[#0D9488]" /> Safe Pickup Location
                            </label>
                            <input
                              type="text"
                              value={form.collection_location || ''}
                              onChange={(e) =>
                                setScheduleForms({
                                  ...scheduleForms,
                                  [rec.id]: { ...form, collection_location: e.target.value },
                                })
                              }
                              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs"
                            />
                          </div>

                          <div className="flex flex-wrap items-center gap-2 pt-1">
                            <button
                              type="button"
                              onClick={() =>
                                updateRecovery(rec.id, {
                                  ...form,
                                  new_status: 'Ready for Collection',
                                  notes: `Collection scheduled at ${form.collection_location}`,
                                })
                              }
                              className="rounded-xl bg-[#0F2942] px-4 py-2 text-xs font-bold text-white hover:bg-[#173d61]"
                            >
                              Save &amp; Mark Ready for Collection
                            </button>

                            <div className="flex items-center gap-2 ml-auto">
                              <input
                                type="text"
                                placeholder="Enter 6-digit code"
                                value={codeInputs[rec.id] || ''}
                                onChange={(e) => setCodeInputs({ ...codeInputs, [rec.id]: e.target.value })}
                                className="w-36 rounded-xl border border-slate-300 bg-white px-3 py-2 font-mono text-xs"
                              />
                              <button
                                type="button"
                                onClick={() =>
                                  updateRecovery(rec.id, {
                                    new_status: 'Successfully Recovered',
                                    handover_code_input: codeInputs[rec.id] || '',
                                    notes: 'Handover verified and item safely returned.',
                                  })
                                }
                                className="rounded-xl bg-[#16A34A] px-4 py-2 text-xs font-bold text-white hover:bg-emerald-700"
                              >
                                Confirm Recovered
                              </button>
                            </div>
                          </div>
                        </>
                      ) : (
                        <div className="flex items-center gap-3 rounded-2xl bg-emerald-100/70 p-4 text-emerald-900">
                          <CheckCircle2 className="h-6 w-6 shrink-0 text-[#16A34A]" />
                          <div className="text-xs">
                            <div className="font-extrabold text-sm">Item Successfully Recovered!</div>
                            <p>Thank you for using FindIt AI for safe, verified community recovery.</p>
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                )}

                {/* Status History */}
                <div className="space-y-2">
                  <div className="text-xs font-bold uppercase tracking-wider text-slate-400">Audit Timeline</div>
                  <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                    {(rec.status_history || []).map((h, i) => (
                      <div key={i} className="flex items-start gap-2 rounded-xl border border-slate-100 bg-slate-50 p-2.5 text-xs">
                        <Clock className="h-3.5 w-3.5 text-[#0D9488] shrink-0 mt-0.5" />
                        <div>
                          <div className="font-bold text-[#0F2942]">{h.status}</div>
                          <div className="text-slate-600">{h.note}</div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
