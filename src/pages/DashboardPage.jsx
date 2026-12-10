import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Bot,
  Compass,
  PackageCheck,
  Plus,
  SearchCheck,
  Settings,
  ShieldCheck,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { apiRequest } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { StatusBadge } from '../components/StatusBadge';

export default function DashboardPage() {
  const { user, setUser } = useAuth();
  const [lostItems, setLostItems] = useState([]);
  const [foundItems, setFoundItems] = useState([]);
  const [matches, setMatches] = useState([]);
  const [activities, setActivities] = useState([]);
  const [loading, setLoading] = useState(true);
  const [profileOpen, setProfileOpen] = useState(false);

  const [profileForm, setProfileForm] = useState({
    name: user?.name || '',
    phone: user?.phone || '',
    location_city: user?.location_city || '',
    bio: user?.bio || '',
    user_type: user?.user_type || 'both',
  });
  const [profileMsg, setProfileMsg] = useState('');

  const loadData = async () => {
    setLoading(true);
    try {
      const [l, f, m, a] = await Promise.all([
        apiRequest('/items/lost?mine=true'),
        apiRequest('/items/found?mine=true'),
        apiRequest('/matches?scope=mine'),
        apiRequest('/agent-activities'),
      ]);
      setLostItems(l.items || []);
      setFoundItems(f.items || []);
      setMatches(m.matches || []);
      setActivities((a.activities || []).slice(0, 12));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleDelete = async (type, id) => {
    if (!window.confirm('Delete this report permanently?')) return;
    await apiRequest(`/items/${type}/${id}`, { method: 'DELETE' });
    loadData();
  };

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    setProfileMsg('');
    const res = await apiRequest('/auth/profile', {
      method: 'PUT',
      body: profileForm,
    });
    setUser(res.user);
    setProfileMsg('Profile saved.');
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8 space-y-8 animate-fade-up">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-[#0F2942]">
            Welcome back, {user?.name}
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Track your lost &amp; found submissions, active AI matches, and agentic verification steps.
          </p>
        </div>

        <div className="flex flex-wrap gap-2.5">
          <Link
            to="/report-lost"
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#F97316] px-4 py-2.5 text-sm font-bold text-white shadow-sm hover:bg-orange-600"
          >
            <Plus className="h-4 w-4" /> Report Lost
          </Link>
          <Link
            to="/report-found"
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#0D9488] px-4 py-2.5 text-sm font-bold text-white shadow-sm hover:bg-teal-700"
          >
            <Plus className="h-4 w-4" /> Report Found
          </Link>
          <button
            type="button"
            onClick={() => setProfileOpen(!profileOpen)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-[#0F2942] hover:bg-slate-50"
          >
            <Settings className="h-4 w-4" /> Profile
          </button>
        </div>
      </div>

      {/* Profile Drawer */}
      {profileOpen && (
        <form
          onSubmit={handleSaveProfile}
          className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm space-y-4"
        >
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-bold text-[#0F2942]">Profile Management</h2>
            {profileMsg && <span className="text-xs font-bold text-[#16A34A]">{profileMsg}</span>}
          </div>
          <div className="grid gap-4 sm:grid-cols-3">
            <input
              type="text"
              required
              value={profileForm.name}
              onChange={(e) => setProfileForm({ ...profileForm, name: e.target.value })}
              placeholder="Full Name"
              className="rounded-xl border border-slate-300 px-3.5 py-2 text-sm"
            />
            <input
              type="text"
              value={profileForm.phone}
              onChange={(e) => setProfileForm({ ...profileForm, phone: e.target.value })}
              placeholder="Phone Number"
              className="rounded-xl border border-slate-300 px-3.5 py-2 text-sm"
            />
            <input
              type="text"
              value={profileForm.location_city}
              onChange={(e) => setProfileForm({ ...profileForm, location_city: e.target.value })}
              placeholder="City"
              className="rounded-xl border border-slate-300 px-3.5 py-2 text-sm"
            />
          </div>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <input
              type="text"
              value={profileForm.bio}
              onChange={(e) => setProfileForm({ ...profileForm, bio: e.target.value })}
              placeholder="Short bio / preferred safe meetup neighborhood"
              className="flex-1 min-w-[240px] rounded-xl border border-slate-300 px-3.5 py-2 text-sm"
            />
            <button
              type="submit"
              className="rounded-xl bg-[#0F2942] px-5 py-2 text-sm font-bold text-white hover:bg-[#173d61]"
            >
              Save Profile
            </button>
          </div>
        </form>
      )}

      {/* Stat Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between text-slate-500 text-xs font-bold uppercase">
            <span>My Lost Reports</span>
            <Compass className="h-4 w-4 text-[#F97316]" />
          </div>
          <div className="mt-2 text-3xl font-extrabold text-[#0F2942]">{lostItems.length}</div>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between text-slate-500 text-xs font-bold uppercase">
            <span>My Found Reports</span>
            <SearchCheck className="h-4 w-4 text-[#0D9488]" />
          </div>
          <div className="mt-2 text-3xl font-extrabold text-[#0F2942]">{foundItems.length}</div>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between text-slate-500 text-xs font-bold uppercase">
            <span>Potential AI Matches</span>
            <Sparkles className="h-4 w-4 text-[#0D9488]" />
          </div>
          <div className="mt-2 text-3xl font-extrabold text-[#0F2942]">{matches.length}</div>
        </div>
        <Link
          to="/recovery"
          className="rounded-2xl border border-teal-200 bg-gradient-to-br from-[#0F2942] to-[#0D9488] p-5 text-white shadow-sm transition hover:shadow-md"
        >
          <div className="flex items-center justify-between text-xs font-bold uppercase text-teal-100">
            <span>Verification &amp; Recovery</span>
            <PackageCheck className="h-4 w-4" />
          </div>
          <div className="mt-2 text-lg font-bold">Open Recovery Tracker &rarr;</div>
        </Link>
      </div>

      {loading ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500">
          Loading your dashboard...
        </div>
      ) : (
        <div className="grid gap-8 lg:grid-cols-12">
          {/* Reports Column */}
          <div className="lg:col-span-8 space-y-6">
            <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
              <div className="mb-4 flex items-center justify-between">
                <h2 className="text-lg font-extrabold text-[#0F2942]">My Lost Item Reports</h2>
                <Link to="/report-lost" className="text-xs font-bold text-[#F97316] hover:underline">
                  + New Lost Report
                </Link>
              </div>

              {lostItems.length === 0 ? (
                <p className="text-sm text-slate-500">You have not reported any lost items.</p>
              ) : (
                <div className="space-y-3">
                  {lostItems.map((item) => (
                    <div
                      key={item.id}
                      className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-xl border border-slate-200 p-3.5"
                    >
                      <div className="flex items-center gap-3.5">
                        <img
                          src={item.photo_url || 'data:image/svg+xml,<svg xmlns="http://www.w3.org/2000/svg"/>'}
                          alt={item.title}
                          className="h-14 w-14 rounded-lg bg-slate-100 object-contain p-1 shrink-0"
                        />
                        <div>
                          <div className="font-bold text-sm text-[#0F2942]">{item.title}</div>
                          <div className="text-xs text-slate-500">
                            {item.category} • {item.lost_date} • {item.location_name}
                          </div>
                        </div>
                      </div>
                      <div className="flex items-center gap-2 self-end sm:self-center">
                        <StatusBadge status={item.status} />
                        <button
                          type="button"
                          onClick={() => handleDelete('lost', item.id)}
                          className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                          title="Delete report"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
              <div className="mb-4 flex items-center justify-between">
                <h2 className="text-lg font-extrabold text-[#0F2942]">My Found Item Reports</h2>
                <Link to="/report-found" className="text-xs font-bold text-[#0D9488] hover:underline">
                  + New Found Report
                </Link>
              </div>

              {foundItems.length === 0 ? (
                <p className="text-sm text-slate-500">You have not reported any found items.</p>
              ) : (
                <div className="space-y-3">
                  {foundItems.map((item) => (
                    <div
                      key={item.id}
                      className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-xl border border-slate-200 p-3.5"
                    >
                      <div className="flex items-center gap-3.5">
                        <img
                          src={item.photo_url || 'data:image/svg+xml,<svg xmlns="http://www.w3.org/2000/svg"/>'}
                          alt={item.title}
                          className="h-14 w-14 rounded-lg bg-slate-100 object-contain p-1 shrink-0"
                        />
                        <div>
                          <div className="font-bold text-sm text-[#0F2942]">{item.title}</div>
                          <div className="text-xs text-slate-500">
                            {item.category} • {item.found_date} • {item.location_name}
                          </div>
                        </div>
                      </div>
                      <div className="flex items-center gap-2 self-end sm:self-center">
                        <StatusBadge status={item.status} />
                        <button
                          type="button"
                          onClick={() => handleDelete('found', item.id)}
                          className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                          title="Delete report"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Agentic AI Activity Feed */}
          <div className="lg:col-span-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm h-fit">
            <div className="mb-4 flex items-center gap-2">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-teal-50 text-[#0D9488]">
                <Bot className="h-4 w-4" />
              </div>
              <div>
                <h2 className="text-base font-extrabold text-[#0F2942]">AI Agent Live Log</h2>
                <p className="text-[11px] text-slate-500">Autonomous monitoring &amp; matching steps</p>
              </div>
            </div>

            <div className="space-y-3 max-h-[520px] overflow-y-auto pr-1">
              {activities.map((act) => (
                <div key={act.id} className="rounded-xl border border-slate-100 bg-slate-50 p-3 text-xs space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-[#0F2942]">
                      Step {act.step_number}: {act.step_name}
                    </span>
                    {Boolean(act.requires_human_approval) && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-800">
                        <ShieldCheck className="h-3 w-3" /> Human Gate
                      </span>
                    )}
                  </div>
                  <p className="text-slate-600 leading-relaxed">{act.action_summary}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
