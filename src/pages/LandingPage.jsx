import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Bot,
  CheckCircle2,
  Eye,
  Lock,
  MapPin,
  SearchCheck,
  ShieldCheck,
  Sparkles,
  Zap,
} from 'lucide-react';
import { apiRequest } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { StatusBadge } from '../components/StatusBadge';

const AGENT_STEPS = [
  '1. Monitor new lost & found reports',
  '2. Analyze photo & item metadata',
  '3. Scan opposite report pool',
  '4. Rank multimodal match candidates',
  '5. Request missing details if sparse',
  '6. Launch private ownership verification',
  '7. Alert owner & finder via app + email',
  '8. Unlock safe communication post-approval',
  '9. Guide safe public collection & code',
  '10. Update 7-stage recovery tracking',
];

export default function LandingPage() {
  const { user, aiStatus } = useAuth();
  const [stats, setStats] = useState({ lostCount: 0, foundCount: 0, matchesCount: 0, recoveredCount: 0 });
  const [recentLost, setRecentLost] = useState([]);
  const [recentFound, setRecentFound] = useState([]);

  useEffect(() => {
    apiRequest('/stats/public').then(setStats).catch(() => {});
    apiRequest('/items/lost').then((d) => setRecentLost((d.items || []).slice(0, 3))).catch(() => {});
    apiRequest('/items/found').then((d) => setRecentFound((d.items || []).slice(0, 3))).catch(() => {});
  }, []);

  return (
    <div className="animate-fade-up">
      {/* Hero Section */}
      <section className="relative overflow-hidden bg-gradient-to-br from-[#0F2942] via-[#133859] to-[#0D9488] text-white">
        <div className="absolute inset-0 opacity-15 bg-[radial-gradient(#ffffff_1px,transparent_1px)] [background-size:24px_24px]" />
        <div className="relative mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8 lg:py-24">
          <div className="grid items-center gap-12 lg:grid-cols-12">
            <div className="lg:col-span-7 space-y-6">
              <div className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-3.5 py-1.5 text-xs font-semibold backdrop-blur-sm">
                <Bot className="h-4 w-4 text-[#F97316]" />
                <span>Agentic AI Recovery Workflow • {aiStatus?.isLiveAI ? 'Live VLM Active' : 'Demo Heuristic AI Active'}</span>
              </div>

              <h1 className="text-4xl font-extrabold tracking-tight sm:text-5xl lg:text-6xl leading-[1.1]">
                Reuniting Lost Belongings with{' '}
                <span className="text-teal-300">Intelligent AI Precision</span>
              </h1>

              <p className="max-w-2xl text-base text-slate-200 sm:text-lg leading-relaxed">
                FindIt AI analyzes uploaded photographs, descriptions, timestamps, and GPS coordinates to surface
                high-confidence matches—then guides private ownership verification and safe, human-approved recovery.
              </p>

              <div className="flex flex-wrap gap-3 pt-2">
                <Link
                  to={user ? '/report-lost' : '/auth?tab=register'}
                  className="inline-flex items-center gap-2 rounded-xl bg-[#F97316] px-6 py-3.5 text-sm font-bold text-white shadow-lg shadow-orange-900/30 transition hover:bg-orange-600"
                >
                  <span>Report a Lost Item</span>
                  <ArrowRight className="h-4 w-4" />
                </Link>
                <Link
                  to={user ? '/report-found' : '/auth'}
                  className="inline-flex items-center gap-2 rounded-xl border border-white/25 bg-white/10 px-6 py-3.5 text-sm font-bold text-white backdrop-blur-sm transition hover:bg-white/20"
                >
                  <SearchCheck className="h-4 w-4 text-teal-300" />
                  <span>Report Found Item</span>
                </Link>
                <Link
                  to="/matches"
                  className="inline-flex items-center gap-2 rounded-xl bg-white px-5 py-3.5 text-sm font-bold text-[#0F2942] shadow-sm transition hover:bg-slate-100"
                >
                  <Sparkles className="h-4 w-4 text-[#0D9488]" />
                  <span>Explore AI Matches</span>
                </Link>
              </div>
            </div>

            {/* Live Metrics Card */}
            <div className="lg:col-span-5">
              <div className="rounded-3xl border border-white/15 bg-white/10 p-6 backdrop-blur-md shadow-2xl">
                <div className="mb-4 flex items-center justify-between">
                  <span className="text-xs font-bold uppercase tracking-wider text-teal-200">
                    Live Platform Telemetry
                  </span>
                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/20 px-2.5 py-0.5 text-xs font-semibold text-emerald-200">
                    <span className="h-2 w-2 rounded-full bg-emerald-400 animate-pulse" />
                    Agent Online
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div className="rounded-2xl bg-white/10 p-4">
                    <div className="text-3xl font-extrabold">{stats.lostCount}</div>
                    <div className="mt-1 text-xs text-slate-200">Lost Reports</div>
                  </div>
                  <div className="rounded-2xl bg-white/10 p-4">
                    <div className="text-3xl font-extrabold">{stats.foundCount}</div>
                    <div className="mt-1 text-xs text-slate-200">Found Reports</div>
                  </div>
                  <div className="rounded-2xl bg-white/10 p-4">
                    <div className="text-3xl font-extrabold text-orange-300">{stats.matchesCount}</div>
                    <div className="mt-1 text-xs text-slate-200">AI Matches Ranked</div>
                  </div>
                  <div className="rounded-2xl bg-white/10 p-4">
                    <div className="text-3xl font-extrabold text-emerald-300">{stats.recoveredCount}</div>
                    <div className="mt-1 text-xs text-slate-200">Items Recovered</div>
                  </div>
                </div>

                <div className="mt-5 rounded-2xl border border-white/10 bg-[#0F2942]/60 p-4 text-xs text-slate-200 space-y-1.5">
                  <div className="flex items-center gap-2 font-semibold text-white">
                    <Lock className="h-4 w-4 text-teal-300" />
                    Zero-Leak Ownership Protection
                  </div>
                  <p className="text-slate-300">
                    AI similarity scores never prove ownership automatically. Hidden identifiers stay encrypted from
                    public view until human verification passes.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Core Multimodal Pillars */}
      <section className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
        <div className="text-center max-w-2xl mx-auto mb-10">
          <span className="text-xs font-bold uppercase tracking-widest text-[#0D9488]">Multimodal Intelligence</span>
          <h2 className="mt-2 text-3xl font-extrabold text-[#0F2942]">
            How FindIt AI Matches &amp; Protects Belongings
          </h2>
        </div>

        <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-4">
          {[
            {
              icon: Eye,
              title: 'AI Vision Analysis',
              desc: 'Extracts dominant colors, aspect ratios, brands, and visual characteristics from uploaded photos.',
              color: 'bg-teal-50 text-[#0D9488]',
            },
            {
              icon: MapPin,
              title: 'Geo & Time Proximity',
              desc: 'Computes Haversine GPS distance and timestamp alignment between lost and found events.',
              color: 'bg-orange-50 text-[#F97316]',
            },
            {
              icon: ShieldCheck,
              title: 'Private Verification',
              desc: 'Generates hidden-detail questions for claimants and flags suspicious mismatches for Admin review.',
              color: 'bg-sky-50 text-[#0F2942]',
            },
            {
              icon: Zap,
              title: '10-Step Agent Workflow',
              desc: 'Monitors reports, notifies matches, coordinates safe public meetups, and tracks 7 recovery stages.',
              color: 'bg-emerald-50 text-[#16A34A]',
            },
          ].map((card) => {
            const Icon = card.icon;
            return (
              <div
                key={card.title}
                className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md"
              >
                <div className={`mb-4 inline-flex h-11 w-11 items-center justify-center rounded-xl ${card.color}`}>
                  <Icon className="h-5 w-5" />
                </div>
                <h3 className="text-base font-bold text-[#0F2942]">{card.title}</h3>
                <p className="mt-2 text-sm text-slate-600 leading-relaxed">{card.desc}</p>
              </div>
            );
          })}
        </div>
      </section>

      {/* 10-Step Agentic Workflow */}
      <section className="bg-white border-y border-slate-200 py-14">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col md:flex-row md:items-end justify-between mb-8 gap-4">
            <div>
              <span className="text-xs font-bold uppercase tracking-widest text-[#F97316]">Autonomous + Human-in-the-Loop</span>
              <h2 className="mt-1 text-2xl font-extrabold text-[#0F2942]">
                10-Step AI Agentic Recovery Pipeline
              </h2>
            </div>
            <p className="text-sm text-slate-600 max-w-md">
              Every sensitive decision—ownership approval, disputed claims, and final handover—requires explicit human verification.
            </p>
          </div>

          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
            {AGENT_STEPS.map((step) => (
              <div
                key={step}
                className="flex items-start gap-2.5 rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-xs font-semibold text-[#0F2942]"
              >
                <CheckCircle2 className="h-4 w-4 shrink-0 text-[#0D9488] mt-0.5" />
                <span>{step}</span>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Recent Community Reports Preview */}
      <section className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between mb-6">
          <div>
            <h2 className="text-2xl font-extrabold text-[#0F2942]">Recent Public Reports</h2>
            <p className="text-sm text-slate-500">Private identifying details and contact info remain hidden.</p>
          </div>
          <Link to="/matches" className="text-sm font-bold text-[#0D9488] hover:underline">
            View AI Matches &rarr;
          </Link>
        </div>

        <div className="grid gap-6 md:grid-cols-3">
          {[...recentLost, ...recentFound].slice(0, 6).map((item) => (
            <div
              key={`${item.report_type}-${item.id}`}
              className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm flex flex-col"
            >
              <div className="relative h-44 bg-slate-100">
                {item.photo_url ? (
                  <img
                    src={item.photo_url}
                    alt={item.title}
                    className="h-full w-full object-contain p-2"
                  />
                ) : (
                  <div className="flex h-full items-center justify-center text-xs text-slate-400">
                    No photo provided
                  </div>
                )}
                <span
                  className={`absolute left-3 top-3 rounded-full px-2.5 py-0.5 text-[11px] font-bold uppercase text-white ${
                    item.report_type === 'lost' ? 'bg-[#F97316]' : 'bg-[#0D9488]'
                  }`}
                >
                  {item.report_type}
                </span>
              </div>
              <div className="p-4 flex-1 flex flex-col justify-between space-y-3">
                <div>
                  <div className="text-xs font-semibold text-[#0D9488]">{item.category}</div>
                  <h3 className="mt-0.5 font-bold text-[#0F2942] line-clamp-1">{item.title}</h3>
                  <p className="mt-1 text-xs text-slate-600 line-clamp-2">{item.description}</p>
                </div>
                <div className="flex items-center justify-between pt-2 border-t border-slate-100">
                  <span className="text-[11px] text-slate-500 truncate max-w-[140px]">
                    {item.location_name}
                  </span>
                  <StatusBadge status={item.status} />
                </div>
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
