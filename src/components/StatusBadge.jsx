import React from 'react';
import {
  CheckCircle2,
  Clock,
  Search,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  PackageCheck,
  AlertTriangle,
} from 'lucide-react';

const STATUS_STYLES = {
  'Report Submitted': {
    cls: 'bg-slate-100 text-slate-700 border-slate-200',
    icon: Clock,
  },
  'Searching for Match': {
    cls: 'bg-sky-50 text-sky-700 border-sky-200',
    icon: Search,
  },
  'Potential Match Found': {
    cls: 'bg-orange-50 text-orange-700 border-orange-200',
    icon: Sparkles,
  },
  'Verification Pending': {
    cls: 'bg-amber-50 text-amber-800 border-amber-200',
    icon: ShieldAlert,
  },
  'Ownership Verified': {
    cls: 'bg-teal-50 text-teal-700 border-teal-200',
    icon: ShieldCheck,
  },
  'Ready for Collection': {
    cls: 'bg-indigo-50 text-indigo-700 border-indigo-200',
    icon: PackageCheck,
  },
  'Successfully Recovered': {
    cls: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    icon: CheckCircle2,
  },
  awaiting_answers: { cls: 'bg-amber-50 text-amber-800 border-amber-200', icon: Clock },
  awaiting_finder: { cls: 'bg-sky-50 text-sky-700 border-sky-200', icon: ShieldAlert },
  awaiting_admin: { cls: 'bg-orange-50 text-orange-800 border-orange-200', icon: AlertTriangle },
  verified: { cls: 'bg-emerald-50 text-emerald-700 border-emerald-200', icon: ShieldCheck },
  rejected: { cls: 'bg-rose-50 text-rose-700 border-rose-200', icon: AlertTriangle },
  disputed: { cls: 'bg-rose-50 text-rose-700 border-rose-200', icon: AlertTriangle },
};

const LABEL_OVERRIDES = {
  awaiting_answers: 'Awaiting Claimant Answers',
  awaiting_finder: 'Awaiting Finder Review',
  awaiting_admin: 'Admin Review Required',
  verified: 'Ownership Verified',
  rejected: 'Claim Declined',
  disputed: 'Disputed (Escalated)',
};

export function StatusBadge({ status }) {
  const cfg = STATUS_STYLES[status] || {
    cls: 'bg-slate-100 text-slate-700 border-slate-200',
    icon: Clock,
  };
  const Icon = cfg.icon;
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold ${cfg.cls}`}
    >
      <Icon className="h-3.5 w-3.5 shrink-0" />
      <span>{LABEL_OVERRIDES[status] || status}</span>
    </span>
  );
}

export function ConfidencePill({ score }) {
  const val = Number(score || 0);
  let color = 'bg-slate-100 text-slate-700 border-slate-200';
  if (val >= 75) color = 'bg-emerald-50 text-emerald-700 border-emerald-200';
  else if (val >= 55) color = 'bg-teal-50 text-teal-700 border-teal-200';
  else if (val >= 40) color = 'bg-orange-50 text-orange-700 border-orange-200';

  return (
    <span className={`inline-flex items-center gap-1 rounded-full border px-3 py-1 text-xs font-bold ${color}`}>
      <Sparkles className="h-3.5 w-3.5" />
      {val}% Match Score
    </span>
  );
}
