import React, { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  AlertTriangle,
  CheckCircle2,
  Flag,
  Lock,
  ShieldAlert,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
import { apiRequest } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { StatusBadge } from '../components/StatusBadge';

export default function VerificationPage() {
  const { refreshUnreadCount } = useAuth();
  const [searchParams] = useSearchParams();
  const selectedClaimParam = searchParams.get('claimId');

  const [claims, setClaims] = useState([]);
  const [loading, setLoading] = useState(true);
  const [answersByClaim, setAnswersByClaim] = useState({});
  const [extraByClaim, setExtraByClaim] = useState({});
  const [notesByClaim, setNotesByClaim] = useState({});
  const [busyId, setBusyId] = useState(null);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  const loadClaims = async () => {
    setLoading(true);
    try {
      const data = await apiRequest('/claims');
      setClaims(data.claims || []);
      const initAns = {};
      for (const c of data.claims || []) {
        initAns[c.id] = (c.verification_questions || []).map((q, idx) => ({
          id: q.id,
          question: q.question,
          answer: c.claimant_answers?.[idx]?.answer || '',
        }));
      }
      setAnswersByClaim(initAns);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadClaims();
  }, []);

  const updateAnswer = (claimId, qIndex, value) => {
    setAnswersByClaim((prev) => {
      const arr = [...(prev[claimId] || [])];
      arr[qIndex] = { ...arr[qIndex], answer: value };
      return { ...prev, [claimId]: arr };
    });
  };

  const handleSubmitAnswers = async (claimId) => {
    setBusyId(claimId);
    setError('');
    setMessage('');
    try {
      await apiRequest(`/claims/${claimId}/answers`, {
        method: 'POST',
        body: {
          answers: answersByClaim[claimId] || [],
          extraDetails: extraByClaim[claimId] || '',
        },
      });
      await refreshUnreadCount();
      setMessage('Private verification answers submitted securely.');
      await loadClaims();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusyId(null);
    }
  };

  const handleDecision = async (claimId, decision) => {
    setBusyId(claimId);
    setError('');
    setMessage('');
    try {
      await apiRequest(`/claims/${claimId}/decision`, {
        method: 'POST',
        body: {
          decision,
          notes: notesByClaim[claimId] || '',
        },
      });
      await refreshUnreadCount();
      setMessage(`Claim updated (${decision}).`);
      await loadClaims();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:px-8 space-y-6 animate-fade-up">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-[#0F2942]">Private Ownership Verification</h1>
          <p className="mt-1 text-sm text-slate-600">
            Sensitive identifying details are protected and never exposed automatically. Human approval is required.
          </p>
        </div>
        <Link
          to="/matches"
          className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-bold text-[#0F2942] hover:bg-slate-50"
        >
          &larr; Back to AI Matches
        </Link>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-700">
          {error}
        </div>
      )}
      {message && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-700">
          {message}
        </div>
      )}

      {loading ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500">
          Loading verification workflows...
        </div>
      ) : claims.length === 0 ? (
        <div className="rounded-3xl border border-slate-200 bg-white p-12 text-center space-y-3">
          <ShieldCheck className="mx-auto h-10 w-10 text-[#0D9488]" />
          <h2 className="text-lg font-bold text-[#0F2942]">No Active Ownership Claims Yet</h2>
          <p className="text-sm text-slate-600 max-w-md mx-auto">
            Visit AI Matching Results and click &ldquo;Start Ownership Verification&rdquo; on a candidate match to begin.
          </p>
          <Link
            to="/matches"
            className="inline-block rounded-xl bg-[#0F2942] px-5 py-2.5 text-sm font-bold text-white"
          >
            Go to AI Matches
          </Link>
        </div>
      ) : (
        <div className="space-y-6">
          {claims.map((c) => {
            const isHighlighted = String(c.id) === selectedClaimParam;
            const isClaimant = c.viewer_role_in_claim === 'claimant';
            const isFinder = c.viewer_role_in_claim === 'finder';
            const isAdmin = c.viewer_role_in_claim === 'admin';

            return (
              <div
                key={c.id}
                className={`rounded-3xl border bg-white p-6 shadow-sm space-y-5 ${
                  isHighlighted ? 'border-[#0D9488] ring-2 ring-teal-500/20' : 'border-slate-200'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
                  <div className="flex items-center gap-3">
                    <span className="rounded-lg bg-slate-100 px-2.5 py-1 text-xs font-bold text-[#0F2942]">
                      Claim #{c.id}
                    </span>
                    <h2 className="text-lg font-extrabold text-[#0F2942]">
                      {c.found_item.title} &harr; {c.lost_item.title}
                    </h2>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    {c.is_suspicious && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-rose-100 px-2.5 py-0.5 text-xs font-bold text-rose-700">
                        <AlertTriangle className="h-3.5 w-3.5" /> Flagged for Review
                      </span>
                    )}
                    <StatusBadge status={c.status} />
                  </div>
                </div>

                {/* Item thumbnails & security notice */}
                <div className="grid gap-4 md:grid-cols-2">
                  <div className="flex items-center gap-3 rounded-2xl border border-slate-200 bg-slate-50 p-3">
                    {c.lost_item.photo_url && (
                      <img src={c.lost_item.photo_url} alt="" className="h-16 w-16 rounded-xl bg-white object-contain p-1" />
                    )}
                    <div className="text-xs space-y-0.5">
                      <div className="font-bold text-[#F97316]">CLAIMANT ({c.claimant_name})</div>
                      <div className="font-semibold text-[#0F2942]">{c.lost_item.title}</div>
                      <div className="text-slate-500">{c.lost_item.location_name}</div>
                    </div>
                  </div>
                  <div className="flex items-center gap-3 rounded-2xl border border-slate-200 bg-slate-50 p-3">
                    {c.found_item.photo_url && (
                      <img src={c.found_item.photo_url} alt="" className="h-16 w-16 rounded-xl bg-white object-contain p-1" />
                    )}
                    <div className="text-xs space-y-0.5">
                      <div className="font-bold text-[#0D9488]">FINDER ({c.finder_name})</div>
                      <div className="font-semibold text-[#0F2942]">{c.found_item.title}</div>
                      <div className="text-slate-500">{c.found_item.custody_note}</div>
                    </div>
                  </div>
                </div>

                {/* Suspicious warning */}
                {c.is_suspicious && (
                  <div className="flex items-start gap-2.5 rounded-2xl border border-rose-200 bg-rose-50 p-4 text-xs text-rose-800">
                    <ShieldAlert className="h-4 w-4 shrink-0 mt-0.5" />
                    <div>
                      <div className="font-bold">AI Security Flag</div>
                      <p>{c.suspicious_reason}</p>
                    </div>
                  </div>
                )}

                {/* Claimant Question Form */}
                {isClaimant && c.status === 'awaiting_answers' && (
                  <div className="space-y-4 rounded-2xl border border-teal-200 bg-teal-50/40 p-5">
                    <div className="flex items-center gap-2 text-sm font-bold text-[#0F2942]">
                      <Lock className="h-4 w-4 text-[#0D9488]" />
                      Answer Private Verification Questions
                    </div>
                    {(answersByClaim[c.id] || []).map((q, idx) => (
                      <div key={q.id || idx} className="space-y-1.5">
                        <label className="block text-xs font-bold text-[#0F2942]">
                          Q{idx + 1}. {q.question}
                        </label>
                        <textarea
                          rows={2}
                          value={q.answer}
                          onChange={(e) => updateAnswer(c.id, idx, e.target.value)}
                          placeholder="Provide specific non-public details..."
                          className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm outline-none focus:border-[#0D9488]"
                        />
                      </div>
                    ))}
                    <div>
                      <label className="block text-xs font-bold text-[#0F2942] mb-1">
                        Additional Proof Notes (optional)
                      </label>
                      <input
                        type="text"
                        value={extraByClaim[c.id] || ''}
                        onChange={(e) => setExtraByClaim({ ...extraByClaim, [c.id]: e.target.value })}
                        placeholder="Receipt detail, serial last digits, case accessory..."
                        className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm"
                      />
                    </div>
                    <button
                      type="button"
                      disabled={busyId === c.id}
                      onClick={() => handleSubmitAnswers(c.id)}
                      className="rounded-xl bg-[#0D9488] px-5 py-2.5 text-sm font-bold text-white hover:bg-teal-700 disabled:opacity-60"
                    >
                      {busyId === c.id ? 'Submitting...' : 'Submit Private Verification Answers'}
                    </button>
                  </div>
                )}

                {/* Submitted Answers Review (Finder / Admin / Claimant read-only) */}
                {c.claimant_answers?.length > 0 && (
                  <div className="space-y-4 rounded-2xl border border-slate-200 bg-slate-50 p-5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-sm font-bold text-[#0F2942]">Submitted Verification Answers</span>
                      {(isFinder || isAdmin) && (
                        <span className="rounded-full bg-white border border-slate-200 px-3 py-1 text-xs font-bold text-[#0F2942]">
                          AI Detail Overlap Score: {c.answer_match_score}%
                        </span>
                      )}
                    </div>

                    {(isFinder || isAdmin) && c.found_item.identifying_details && (
                      <div className="rounded-xl border border-teal-200 bg-teal-50 p-3 text-xs text-teal-950">
                        <span className="font-bold">Your Private Reference Notes (Hidden from Claimant): </span>
                        {c.found_item.identifying_details}
                      </div>
                    )}

                    <div className="space-y-2.5">
                      {c.claimant_answers.map((qa, idx) => (
                        <div key={idx} className="rounded-xl bg-white border border-slate-200 p-3 text-xs space-y-1">
                          <div className="font-semibold text-slate-500">Q{idx + 1}: {qa.question}</div>
                          <div className="font-bold text-[#0F2942]">{qa.answer}</div>
                        </div>
                      ))}
                      {c.claimant_extra_details && (
                        <div className="rounded-xl bg-white border border-slate-200 p-3 text-xs">
                          <span className="font-semibold text-slate-500">Extra Proof: </span>
                          <span className="font-bold text-[#0F2942]">{c.claimant_extra_details}</span>
                        </div>
                      )}
                    </div>

                    {/* Finder / Admin Approval Controls */}
                    {((isFinder && c.status === 'awaiting_finder') ||
                      (isAdmin && ['awaiting_finder', 'awaiting_admin', 'disputed'].includes(c.status))) && (
                      <div className="space-y-3 border-t border-slate-200 pt-4">
                        <input
                          type="text"
                          value={notesByClaim[c.id] || ''}
                          onChange={(e) => setNotesByClaim({ ...notesByClaim, [c.id]: e.target.value })}
                          placeholder="Add verification notes or reason for rejection/dispute..."
                          className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm"
                        />
                        <div className="flex flex-wrap gap-2.5">
                          <button
                            type="button"
                            disabled={busyId === c.id}
                            onClick={() => handleDecision(c.id, 'confirm')}
                            className="inline-flex items-center gap-1.5 rounded-xl bg-[#16A34A] px-4 py-2 text-xs font-bold text-white hover:bg-emerald-700"
                          >
                            <CheckCircle2 className="h-4 w-4" />
                            Confirm Ownership
                          </button>
                          <button
                            type="button"
                            disabled={busyId === c.id}
                            onClick={() => handleDecision(c.id, 'reject')}
                            className="inline-flex items-center gap-1.5 rounded-xl bg-rose-600 px-4 py-2 text-xs font-bold text-white hover:bg-rose-700"
                          >
                            <XCircle className="h-4 w-4" />
                            Reject Claim
                          </button>
                          <button
                            type="button"
                            disabled={busyId === c.id}
                            onClick={() => handleDecision(c.id, 'dispute')}
                            className="inline-flex items-center gap-1.5 rounded-xl border border-amber-300 bg-amber-50 px-4 py-2 text-xs font-bold text-amber-800 hover:bg-amber-100"
                          >
                            <Flag className="h-4 w-4" />
                            Flag Dispute for Admin
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {c.status === 'verified' && (
                  <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-xs text-emerald-900">
                    <div>
                      <div className="font-bold text-sm">Ownership Verified!</div>
                      <p className="mt-0.5">
                        Safe coordination unlocked. Proceed to Recovery Tracking to schedule meetup and view your
                        handover code.
                      </p>
                    </div>
                    <Link
                      to="/recovery"
                      className="rounded-xl bg-[#16A34A] px-4 py-2 font-bold text-white hover:bg-emerald-700"
                    >
                      Go to Recovery Tracking &rarr;
                    </Link>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
