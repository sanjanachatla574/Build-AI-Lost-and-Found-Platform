import React, { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  AlertTriangle,
  Calendar,
  MapPin,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Tag,
  XCircle,
} from 'lucide-react';
import { apiRequest } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { ConfidencePill, StatusBadge } from '../components/StatusBadge';

export default function MatchesPage() {
  const { user, aiStatus } = useAuth();
  const [searchParams] = useSearchParams();
  const highlightId = searchParams.get('highlight');
  const navigate = useNavigate();

  const [matches, setMatches] = useState([]);
  const [scope, setScope] = useState(user ? 'mine' : 'all');
  const [minConf, setMinConf] = useState(40);
  const [loading, setLoading] = useState(true);
  const [recomputing, setRecomputing] = useState(false);
  const [actionBusy, setActionBusy] = useState(null);
  const [error, setError] = useState('');

  const loadMatches = async () => {
    setLoading(true);
    setError('');
    try {
      const data = await apiRequest(`/matches?scope=${scope}&minConfidence=${minConf}`);
      setMatches(data.matches || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadMatches();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scope, minConf]);

  const handleRecompute = async () => {
    setRecomputing(true);
    try {
      await apiRequest('/matches/recompute', { method: 'POST' });
      await loadMatches();
    } catch (err) {
      setError(err.message);
    } finally {
      setRecomputing(false);
    }
  };

  const handleStartVerification = async (matchId) => {
    if (!user) {
      navigate('/auth');
      return;
    }
    setActionBusy(matchId);
    try {
      const res = await apiRequest('/claims', {
        method: 'POST',
        body: { match_id: matchId },
      });
      navigate(`/verification?claimId=${res.claim.id}`);
    } catch (err) {
      setError(err.message);
    } finally {
      setActionBusy(null);
    }
  };

  const handleDismiss = async (matchId) => {
    setActionBusy(matchId);
    try {
      await apiRequest(`/matches/${matchId}/dismiss`, { method: 'PATCH' });
      await loadMatches();
    } catch (err) {
      setError(err.message);
    } finally {
      setActionBusy(null);
    }
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8 space-y-6 animate-fade-up">
      {/* Header & AI Mode Banner */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-[#0F2942]">AI Matching Results</h1>
          <p className="mt-1 text-sm text-slate-600">
            Side-by-side multimodal comparison of image traits, descriptions, timestamps, and GPS distance.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {user && (
            <div className="inline-flex rounded-xl border border-slate-200 bg-white p-1">
              <button
                type="button"
                onClick={() => setScope('mine')}
                className={`rounded-lg px-3 py-1.5 text-xs font-bold ${
                  scope === 'mine' ? 'bg-[#0F2942] text-white' : 'text-slate-600'
                }`}
              >
                My Matches
              </button>
              <button
                type="button"
                onClick={() => setScope('all')}
                className={`rounded-lg px-3 py-1.5 text-xs font-bold ${
                  scope === 'all' ? 'bg-[#0F2942] text-white' : 'text-slate-600'
                }`}
              >
                All Platform Matches
              </button>
            </div>
          )}

          {user && (
            <button
              type="button"
              onClick={handleRecompute}
              disabled={recomputing}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#0D9488] px-4 py-2 text-xs font-bold text-white shadow-sm hover:bg-teal-700 disabled:opacity-60"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${recomputing ? 'animate-spin' : ''}`} />
              {recomputing ? 'Scanning...' : 'Re-run AI Scan'}
            </button>
          )}
        </div>
      </div>

      {/* Mode Transparency & Safety Disclaimer */}
      <div className="grid gap-3 md:grid-cols-2">
        <div
          className={`flex items-start gap-3 rounded-2xl border p-4 text-xs ${
            aiStatus?.isLiveAI
              ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
              : 'border-amber-200 bg-amber-50 text-amber-900'
          }`}
        >
          <Sparkles className="h-4 w-4 shrink-0 mt-0.5" />
          <div>
            <div className="font-bold">{aiStatus?.label}</div>
            <p className="mt-0.5 opacity-90">
              {aiStatus?.isLiveAI
                ? 'Live Vision-Language & Embeddings APIs are active for every upload.'
                : 'Demo Mode active: computes real pixel color histograms, TF-IDF description similarity, category alignment, time decay & Haversine GPS distance on your actual uploaded data. Set OPENAI_API_KEY or GEMINI_API_KEY in .env for Live VLM.'}
            </p>
          </div>
        </div>

        <div className="flex items-start gap-3 rounded-2xl border border-slate-200 bg-white p-4 text-xs text-slate-700">
          <AlertTriangle className="h-4 w-4 shrink-0 text-[#F97316] mt-0.5" />
          <div>
            <div className="font-bold text-[#0F2942]">Similarity Does Not Prove Ownership</div>
            <p className="mt-0.5">
              High match scores only identify likely candidates. Ownership must be verified privately via hidden
              characteristics and approved by the finder or an administrator.
            </p>
          </div>
        </div>
      </div>

      {/* Confidence Filter */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-white px-5 py-3">
        <div className="flex items-center gap-3">
          <label className="text-xs font-bold text-[#0F2942]">Minimum Match Confidence: {minConf}%</label>
          <input
            type="range"
            min={35}
            max={90}
            step={5}
            value={minConf}
            onChange={(e) => setMinConf(Number(e.target.value))}
            className="accent-[#0D9488]"
          />
        </div>
        <span className="text-xs font-medium text-slate-500">{matches.length} candidate(s) displayed</span>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700">{error}</div>
      )}

      {loading ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-12 text-center text-sm text-slate-500">
          Running multimodal AI matching queries...
        </div>
      ) : matches.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-12 text-center space-y-2">
          <p className="font-bold text-[#0F2942]">No matches above {minConf}% confidence.</p>
          <p className="text-xs text-slate-500">
            Try lowering the minimum confidence threshold or switch to &ldquo;All Platform Matches&rdquo;.
          </p>
        </div>
      ) : (
        <div className="space-y-6">
          {matches.map((m) => {
            const isHighlighted = String(m.id) === highlightId;
            return (
              <div
                key={m.id}
                className={`rounded-3xl border bg-white p-5 sm:p-6 shadow-sm transition ${
                  isHighlighted ? 'border-[#0D9488] ring-2 ring-teal-500/20' : 'border-slate-200'
                }`}
              >
                {/* Top Bar */}
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4 mb-5">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <ConfidencePill score={m.overall_confidence} />
                    <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold text-[#0F2942]">
                      <Tag className="h-3.5 w-3.5 text-[#0D9488]" />
                      {m.lost_item.category}
                    </span>
                    <span className="rounded-full border border-slate-200 px-2.5 py-0.5 text-[11px] font-medium text-slate-500">
                      {m.ai_mode === 'demo_heuristic' ? 'Demo Heuristic AI' : `Live ${m.ai_mode.toUpperCase()}`}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <StatusBadge status={m.claim_status || m.lost_item.status} />
                  </div>
                </div>

                {/* Side-by-Side Comparison */}
                <div className="grid gap-6 lg:grid-cols-12">
                  {/* Lost Item */}
                  <div className="lg:col-span-5 rounded-2xl border border-orange-100 bg-orange-50/30 p-4 space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="rounded-full bg-[#F97316] px-2.5 py-0.5 text-[11px] font-bold text-white">
                        LOST ITEM
                      </span>
                      <span className="text-xs text-slate-500">By {m.lost_item.reporter_name}</span>
                    </div>
                    <div className="h-44 rounded-xl bg-white border border-slate-200 overflow-hidden flex items-center justify-center">
                      {m.lost_item.photo_url ? (
                        <img
                          src={m.lost_item.photo_url}
                          alt={m.lost_item.title}
                          className="h-full w-full object-contain p-2"
                        />
                      ) : (
                        <span className="text-xs text-slate-400">No photograph uploaded</span>
                      )}
                    </div>
                    <h3 className="font-bold text-[#0F2942]">{m.lost_item.title}</h3>
                    <p className="text-xs text-slate-600 leading-relaxed">{m.lost_item.description}</p>
                    <div className="space-y-1 pt-1 text-xs text-slate-500">
                      <div className="flex items-center gap-1.5">
                        <Calendar className="h-3.5 w-3.5 text-[#F97316]" />
                        Lost: {m.lost_item.lost_date} {m.lost_item.lost_time}
                      </div>
                      <div className="flex items-center gap-1.5">
                        <MapPin className="h-3.5 w-3.5 text-[#F97316]" />
                        {m.lost_item.location_name}
                      </div>
                    </div>
                  </div>

                  {/* Score Breakdown Center */}
                  <div className="lg:col-span-2 flex flex-col justify-center space-y-3 rounded-2xl bg-slate-50 p-4 border border-slate-200">
                    <div className="text-center">
                      <div className="text-xs font-bold uppercase text-slate-500">Distance</div>
                      <div className="text-lg font-extrabold text-[#0F2942]">{m.distance_km} km</div>
                    </div>
                    {[
                      { label: 'Image', val: m.image_score },
                      { label: 'Description', val: m.description_score },
                      { label: 'Category', val: m.category_score },
                      { label: 'Location', val: m.location_score },
                      { label: 'Time', val: m.time_score },
                    ].map((bar) => (
                      <div key={bar.label} className="space-y-1">
                        <div className="flex justify-between text-[11px] font-semibold text-slate-600">
                          <span>{bar.label}</span>
                          <span>{Math.round(bar.val)}%</span>
                        </div>
                        <div className="h-1.5 w-full rounded-full bg-slate-200 overflow-hidden">
                          <div
                            className="h-full rounded-full bg-gradient-to-r from-[#0F2942] to-[#0D9488]"
                            style={{ width: `${Math.min(100, Math.round(bar.val))}%` }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* Found Item */}
                  <div className="lg:col-span-5 rounded-2xl border border-teal-100 bg-teal-50/30 p-4 space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="rounded-full bg-[#0D9488] px-2.5 py-0.5 text-[11px] font-bold text-white">
                        FOUND ITEM
                      </span>
                      <span className="text-xs text-slate-500">By {m.found_item.reporter_name}</span>
                    </div>
                    <div className="h-44 rounded-xl bg-white border border-slate-200 overflow-hidden flex items-center justify-center">
                      {m.found_item.photo_url ? (
                        <img
                          src={m.found_item.photo_url}
                          alt={m.found_item.title}
                          className="h-full w-full object-contain p-2"
                        />
                      ) : (
                        <span className="text-xs text-slate-400">No photograph uploaded</span>
                      )}
                    </div>
                    <h3 className="font-bold text-[#0F2942]">{m.found_item.title}</h3>
                    <p className="text-xs text-slate-600 leading-relaxed">{m.found_item.description}</p>
                    <div className="space-y-1 pt-1 text-xs text-slate-500">
                      <div className="flex items-center gap-1.5">
                        <Calendar className="h-3.5 w-3.5 text-[#0D9488]" />
                        Found: {m.found_item.found_date} {m.found_item.found_time}
                      </div>
                      <div className="flex items-center gap-1.5">
                        <MapPin className="h-3.5 w-3.5 text-[#0D9488]" />
                        {m.found_item.location_name}
                      </div>
                    </div>
                  </div>
                </div>

                {/* AI Explanation + Actions */}
                <div className="mt-5 flex flex-col md:flex-row md:items-center justify-between gap-4 rounded-2xl bg-slate-50 p-4 border border-slate-200">
                  <div className="text-xs text-slate-700 space-y-1 max-w-3xl">
                    <div className="font-bold text-[#0F2942]">AI Comparison Insights</div>
                    <p>{m.ai_explanation}</p>
                    {m.visual_comparison?.sharedColors?.length > 0 && (
                      <div className="flex flex-wrap gap-1.5 pt-1">
                        <span className="font-semibold text-slate-500">Matched Colors:</span>
                        {m.visual_comparison.sharedColors.map((c) => (
                          <span key={c} className="rounded-md bg-white border border-slate-200 px-2 py-0.5 text-[11px]">
                            {c}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    {m.claim_id ? (
                      <button
                        type="button"
                        onClick={() => navigate(`/verification?claimId=${m.claim_id}`)}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-[#0F2942] px-4 py-2.5 text-xs font-bold text-white hover:bg-[#173d61]"
                      >
                        <ShieldCheck className="h-4 w-4 text-teal-300" />
                        Open Verification
                      </button>
                    ) : (
                      m.status !== 'dismissed' && (
                        <>
                          <button
                            type="button"
                            disabled={actionBusy === m.id}
                            onClick={() => handleStartVerification(m.id)}
                            className="inline-flex items-center gap-1.5 rounded-xl bg-[#0D9488] px-4 py-2.5 text-xs font-bold text-white shadow-sm hover:bg-teal-700 disabled:opacity-60"
                          >
                            <ShieldCheck className="h-4 w-4" />
                            {actionBusy === m.id ? 'Starting...' : 'Start Ownership Verification'}
                          </button>
                          {m.is_user_involved && (
                            <button
                              type="button"
                              disabled={actionBusy === m.id}
                              onClick={() => handleDismiss(m.id)}
                              className="inline-flex items-center gap-1 rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-xs font-semibold text-slate-600 hover:bg-rose-50 hover:text-rose-700"
                            >
                              <XCircle className="h-4 w-4" />
                              Not a Match
                            </button>
                          )}
                        </>
                      )
                    )}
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
