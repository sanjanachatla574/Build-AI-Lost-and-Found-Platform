import React, { useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { KeyRound, Lock, Mail, ShieldCheck, Sparkles, User, UserPlus } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { apiRequest } from '../api/client';

export default function AuthPage() {
  const [searchParams] = useSearchParams();
  const initialTab = searchParams.get('tab') === 'register' ? 'register' : 'login';
  const [mode, setMode] = useState(initialTab); // login | register | forgot
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const { login, register } = useAuth();
  const navigate = useNavigate();

  // Login / Register fields
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [locationCity, setLocationCity] = useState('');
  const [userType, setUserType] = useState('both');

  // Password reset fields
  const [resetStep, setResetStep] = useState(1);
  const [resetCode, setResetCode] = useState('');
  const [demoCodeHint, setDemoCodeHint] = useState('');
  const [newPassword, setNewPassword] = useState('');

  const handleLogin = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const user = await login(email, password);
      navigate(user.role === 'admin' ? '/admin' : '/dashboard');
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleRegister = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      await register({ name, email, password, phone, location_city: locationCity, user_type: userType });
      navigate('/dashboard');
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleForgotRequest = async (e) => {
    e.preventDefault();
    setError('');
    setInfo('');
    setSubmitting(true);
    try {
      const res = await apiRequest('/auth/forgot-password', {
        method: 'POST',
        body: { email },
      });
      setInfo(res.message);
      if (res.demoResetCode) setDemoCodeHint(res.demoResetCode);
      setResetStep(2);
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleResetSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setInfo('');
    setSubmitting(true);
    try {
      const res = await apiRequest('/auth/reset-password', {
        method: 'POST',
        body: { email, resetCode, newPassword },
      });
      setInfo(res.message);
      setMode('login');
      setResetStep(1);
      setDemoCodeHint('');
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const quickDemoLogin = async (demoEmail, demoPass) => {
    setError('');
    setSubmitting(true);
    try {
      const user = await login(demoEmail, demoPass);
      navigate(user.role === 'admin' ? '/admin' : '/dashboard');
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-5xl px-4 py-12 sm:px-6 lg:px-8 animate-fade-up">
      <div className="grid gap-8 lg:grid-cols-12 items-start">
        {/* Auth Card */}
        <div className="lg:col-span-7 rounded-3xl border border-slate-200 bg-white p-6 sm:p-8 shadow-sm">
          <div className="mb-6 flex gap-2 rounded-2xl bg-slate-100 p-1">
            {[
              { id: 'login', label: 'Sign In' },
              { id: 'register', label: 'Create Account' },
              { id: 'forgot', label: 'Reset Password' },
            ].map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => {
                  setMode(t.id);
                  setError('');
                  setInfo('');
                }}
                className={`flex-1 rounded-xl py-2 text-xs sm:text-sm font-bold transition ${
                  mode === t.id ? 'bg-[#0F2942] text-white shadow-sm' : 'text-slate-600 hover:text-[#0F2942]'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          {error && (
            <div className="mb-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-700">
              {error}
            </div>
          )}
          {info && (
            <div className="mb-4 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-700">
              {info}
            </div>
          )}

          {mode === 'login' && (
            <form onSubmit={handleLogin} className="space-y-4">
              <div>
                <label className="mb-1.5 block text-sm font-semibold text-[#0F2942]">Email Address</label>
                <div className="relative">
                  <Mail className="absolute left-3.5 top-3 h-4 w-4 text-slate-400" />
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@example.com"
                    className="w-full rounded-xl border border-slate-300 py-2.5 pl-10 pr-4 text-sm outline-none focus:border-[#0D9488] focus:ring-2 focus:ring-teal-500/20"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1.5 block text-sm font-semibold text-[#0F2942]">Password</label>
                <div className="relative">
                  <Lock className="absolute left-3.5 top-3 h-4 w-4 text-slate-400" />
                  <input
                    type="password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full rounded-xl border border-slate-300 py-2.5 pl-10 pr-4 text-sm outline-none focus:border-[#0D9488] focus:ring-2 focus:ring-teal-500/20"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full rounded-xl bg-[#0F2942] py-3 text-sm font-bold text-white shadow-sm transition hover:bg-[#173d61] disabled:opacity-60"
              >
                {submitting ? 'Signing in...' : 'Sign In to FindIt AI'}
              </button>
            </form>
          )}

          {mode === 'register' && (
            <form onSubmit={handleRegister} className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1.5 block text-sm font-semibold text-[#0F2942]">Full Name *</label>
                  <div className="relative">
                    <User className="absolute left-3.5 top-3 h-4 w-4 text-slate-400" />
                    <input
                      type="text"
                      required
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="Jordan Lee"
                      className="w-full rounded-xl border border-slate-300 py-2.5 pl-10 pr-3 text-sm outline-none focus:border-[#0D9488]"
                    />
                  </div>
                </div>

                <div>
                  <label className="mb-1.5 block text-sm font-semibold text-[#0F2942]">Primary Role</label>
                  <select
                    value={userType}
                    onChange={(e) => setUserType(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm outline-none focus:border-[#0D9488]"
                  >
                    <option value="both">Lost &amp; Found Community User</option>
                    <option value="lost">Looking for a Lost Item</option>
                    <option value="found">Reporting a Found Item</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="mb-1.5 block text-sm font-semibold text-[#0F2942]">Email Address *</label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="jordan@example.com"
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm outline-none focus:border-[#0D9488]"
                />
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1.5 block text-sm font-semibold text-[#0F2942]">Phone (optional)</label>
                  <input
                    type="text"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="+1 (555) 000-0000"
                    className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm outline-none focus:border-[#0D9488]"
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-sm font-semibold text-[#0F2942]">City</label>
                  <input
                    type="text"
                    value={locationCity}
                    onChange={(e) => setLocationCity(e.target.value)}
                    placeholder="San Francisco, CA"
                    className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm outline-none focus:border-[#0D9488]"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1.5 block text-sm font-semibold text-[#0F2942]">Password (min 6 chars) *</label>
                <input
                  type="password"
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Create a secure password"
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm outline-none focus:border-[#0D9488]"
                />
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#0D9488] py-3 text-sm font-bold text-white shadow-sm transition hover:bg-teal-700 disabled:opacity-60"
              >
                <UserPlus className="h-4 w-4" />
                {submitting ? 'Creating Account...' : 'Create Secure Account'}
              </button>
            </form>
          )}

          {mode === 'forgot' && (
            <div className="space-y-4">
              {resetStep === 1 ? (
                <form onSubmit={handleForgotRequest} className="space-y-4">
                  <p className="text-sm text-slate-600">
                    Enter your registered email to receive a 6-digit password recovery code.
                  </p>
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@example.com"
                    className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm outline-none focus:border-[#0D9488]"
                  />
                  <button
                    type="submit"
                    disabled={submitting}
                    className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#0F2942] py-3 text-sm font-bold text-white"
                  >
                    <KeyRound className="h-4 w-4" />
                    Send Recovery Code
                  </button>
                </form>
              ) : (
                <form onSubmit={handleResetSubmit} className="space-y-4">
                  {demoCodeHint && (
                    <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs font-semibold text-amber-900">
                      SMTP not configured — Demo Recovery Code: <span className="font-mono text-sm">{demoCodeHint}</span>
                    </div>
                  )}
                  <input
                    type="text"
                    required
                    value={resetCode}
                    onChange={(e) => setResetCode(e.target.value)}
                    placeholder="6-digit recovery code"
                    className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm outline-none focus:border-[#0D9488]"
                  />
                  <input
                    type="password"
                    required
                    minLength={6}
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="New password (min 6 chars)"
                    className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm outline-none focus:border-[#0D9488]"
                  />
                  <button
                    type="submit"
                    disabled={submitting}
                    className="w-full rounded-xl bg-[#0D9488] py-3 text-sm font-bold text-white"
                  >
                    Update Password
                  </button>
                </form>
              )}
            </div>
          )}
        </div>

        {/* Quick Demo Access */}
        <div className="lg:col-span-5 space-y-4 rounded-3xl border border-slate-200 bg-gradient-to-br from-slate-50 to-teal-50/40 p-6">
          <div className="flex items-center gap-2 text-sm font-extrabold text-[#0F2942]">
            <Sparkles className="h-4 w-4 text-[#0D9488]" />
            Instant Role Testing Accounts
          </div>
          <p className="text-xs text-slate-600 leading-relaxed">
            Test both sides of an AI match, private ownership verification, and admin moderation in one click, or register your own account.
          </p>

          <div className="space-y-2.5">
            <button
              type="button"
              onClick={() => quickDemoLogin('maya@findit.ai', 'User@1234')}
              className="w-full rounded-2xl border border-slate-200 bg-white p-3.5 text-left transition hover:border-[#F97316] hover:shadow-sm"
            >
              <div className="flex items-center justify-between">
                <span className="text-sm font-bold text-[#0F2942]">Maya Patel (Lost User)</span>
                <span className="rounded-full bg-orange-100 px-2 py-0.5 text-[10px] font-bold text-orange-700">LOST</span>
              </div>
              <div className="mt-1 text-xs text-slate-500">maya@findit.ai • Has lost wallet &amp; AirPods matches</div>
            </button>

            <button
              type="button"
              onClick={() => quickDemoLogin('liam@findit.ai', 'User@1234')}
              className="w-full rounded-2xl border border-slate-200 bg-white p-3.5 text-left transition hover:border-[#0D9488] hover:shadow-sm"
            >
              <div className="flex items-center justify-between">
                <span className="text-sm font-bold text-[#0F2942]">Liam Carter (Found User)</span>
                <span className="rounded-full bg-teal-100 px-2 py-0.5 text-[10px] font-bold text-teal-700">FOUND</span>
              </div>
              <div className="mt-1 text-xs text-slate-500">liam@findit.ai • Reviews ownership verification answers</div>
            </button>

            <button
              type="button"
              onClick={() => quickDemoLogin('admin@findit.ai', 'Admin@1234')}
              className="w-full rounded-2xl border border-slate-200 bg-white p-3.5 text-left transition hover:border-[#0F2942] hover:shadow-sm"
            >
              <div className="flex items-center justify-between">
                <span className="text-sm font-bold text-[#0F2942]">Elena Vance (Administrator)</span>
                <span className="rounded-full bg-[#0F2942] px-2 py-0.5 text-[10px] font-bold text-white flex items-center gap-1">
                  <ShieldCheck className="h-3 w-3" /> ADMIN
                </span>
              </div>
              <div className="mt-1 text-xs text-slate-500">admin@findit.ai • Full platform &amp; dispute control</div>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
