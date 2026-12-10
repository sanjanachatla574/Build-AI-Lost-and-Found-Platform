import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Bell, CheckCheck, Mail, Sparkles } from 'lucide-react';
import { apiRequest } from '../api/client';
import { useAuth } from '../context/AuthContext';

export default function NotificationsPage() {
  const { refreshUnreadCount } = useAuth();
  const [notifications, setNotifications] = useState([]);
  const [filter, setFilter] = useState('all');
  const [loading, setLoading] = useState(true);

  const loadNotifications = async () => {
    setLoading(true);
    try {
      const data = await apiRequest('/notifications');
      setNotifications(data.notifications || []);
      await refreshUnreadCount();
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadNotifications();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const markRead = async (id) => {
    await apiRequest(`/notifications/${id}/read`, { method: 'PATCH' });
    loadNotifications();
  };

  const markAllRead = async () => {
    await apiRequest('/notifications/read-all', { method: 'PATCH' });
    loadNotifications();
  };

  const filtered = notifications.filter((n) => {
    if (filter === 'unread') return !n.is_read;
    if (filter === 'matches') return n.type === 'potential_match';
    if (filter === 'verification') return n.type.includes('verification') || n.type.includes('ownership');
    return true;
  });

  return (
    <div className="mx-auto max-w-4xl px-4 py-8 sm:px-6 lg:px-8 space-y-6 animate-fade-up">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-[#0F2942]">Notifications &amp; Email Alerts</h1>
          <p className="mt-1 text-sm text-slate-600">
            Real-time alerts from the FindIt AI Agent for potential matches, verifications, and recovery updates.
          </p>
        </div>

        <button
          type="button"
          onClick={markAllRead}
          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-bold text-[#0F2942] hover:bg-slate-50"
        >
          <CheckCheck className="h-4 w-4 text-[#0D9488]" />
          Mark All Read
        </button>
      </div>

      <div className="flex flex-wrap gap-2">
        {[
          { id: 'all', label: 'All Alerts' },
          { id: 'unread', label: 'Unread' },
          { id: 'matches', label: 'AI Matches' },
          { id: 'verification', label: 'Verification' },
        ].map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setFilter(tab.id)}
            className={`rounded-xl px-3.5 py-1.5 text-xs font-bold transition ${
              filter === tab.id
                ? 'bg-[#0F2942] text-white'
                : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500">
          Loading notifications...
        </div>
      ) : filtered.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-12 text-center space-y-2">
          <Bell className="mx-auto h-8 w-8 text-slate-300" />
          <p className="text-sm font-bold text-[#0F2942]">No notifications in this view.</p>
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map((n) => (
            <div
              key={n.id}
              className={`rounded-2xl border p-4 sm:p-5 transition ${
                n.is_read ? 'border-slate-200 bg-white' : 'border-teal-200 bg-teal-50/40 shadow-sm'
              }`}
            >
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                <div className="space-y-1.5">
                  <div className="flex items-center gap-2">
                    {!n.is_read && <span className="h-2 w-2 rounded-full bg-[#F97316]" />}
                    <Sparkles className="h-4 w-4 text-[#0D9488]" />
                    <h3 className="text-sm font-bold text-[#0F2942]">{n.title}</h3>
                  </div>
                  <p className="text-xs text-slate-600 leading-relaxed">{n.message}</p>
                  {n.email_preview && (
                    <div className="inline-flex items-center gap-1.5 rounded-lg bg-slate-100 px-2.5 py-1 text-[11px] text-slate-600">
                      <Mail className="h-3.5 w-3.5 text-[#0F2942]" />
                      <span>{n.email_preview}</span>
                    </div>
                  )}
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  {n.link && (
                    <Link
                      to={n.link}
                      onClick={() => !n.is_read && markRead(n.id)}
                      className="rounded-lg bg-[#0F2942] px-3 py-1.5 text-xs font-bold text-white hover:bg-[#173d61]"
                    >
                      Open
                    </Link>
                  )}
                  {!n.is_read && (
                    <button
                      type="button"
                      onClick={() => markRead(n.id)}
                      className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-50"
                    >
                      Mark Read
                    </button>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
