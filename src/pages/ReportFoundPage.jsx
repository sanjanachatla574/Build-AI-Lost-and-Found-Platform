import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AlertCircle, Camera, CheckCircle2, Lock, Sparkles, UploadCloud } from 'lucide-react';
import { apiRequest } from '../api/client';
import { useAuth } from '../context/AuthContext';
import LocationPicker from '../components/LocationPicker';

const CATEGORIES = [
  'Electronics',
  'Wallets & Bags',
  'Keys & Access Cards',
  'Jewelry & Watches',
  'Documents & IDs',
  'Eyewear & Accessories',
  'Clothing',
  'Pets & Collars',
  'Sports & Gear',
  'Other',
];

export default function ReportFoundPage() {
  const { user, refreshUnreadCount } = useAuth();
  const navigate = useNavigate();

  const [form, setForm] = useState({
    title: '',
    category: 'Electronics',
    description: '',
    found_date: new Date().toISOString().slice(0, 10),
    found_time: '15:00',
    location_name: 'Main Public Library, San Francisco',
    latitude: 37.7791,
    longitude: -122.4158,
    identifying_details: '',
    contact_info: user?.email || '',
    custody_note: 'Held safely with me',
  });
  const [photoFile, setPhotoFile] = useState(null);
  const [photoPreview, setPhotoPreview] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState(null);

  const handlePhotoChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setPhotoFile(file);
    setPhotoPreview(URL.createObjectURL(file));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const fd = new FormData();
      Object.entries(form).forEach(([k, v]) => fd.append(k, String(v ?? '')));
      if (photoFile) fd.append('photo', photoFile);

      const res = await apiRequest('/items/found', {
        method: 'POST',
        body: fd,
        isFormData: true,
      });
      await refreshUnreadCount();
      setResult(res);
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  if (result) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-14 animate-fade-up">
        <div className="rounded-3xl border border-teal-200 bg-white p-8 text-center shadow-sm space-y-5">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-teal-50 text-[#0D9488]">
            <CheckCircle2 className="h-8 w-8" />
          </div>
          <h1 className="text-2xl font-extrabold text-[#0F2942]">Found Item Report Submitted!</h1>
          <p className="text-sm text-slate-600">
            Thank you for helping reunite <strong>{result.item.title}</strong>! FindIt AI scanned all active lost reports
            {result.matchesFound > 0
              ? ` and discovered ${result.matchesFound} potential owner match(es).`
              : ' and will alert you as soon as a matching lost report is filed.'}
          </p>
          <div className="flex flex-wrap justify-center gap-3 pt-2">
            <button
              onClick={() => navigate('/matches')}
              className="inline-flex items-center gap-2 rounded-xl bg-[#0D9488] px-5 py-2.5 text-sm font-bold text-white hover:bg-teal-700"
            >
              <Sparkles className="h-4 w-4" />
              View AI Matches ({result.matchesFound})
            </button>
            <button
              onClick={() => navigate('/dashboard')}
              className="rounded-xl border border-slate-300 px-5 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
            >
              Go to Dashboard
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-4xl px-4 py-8 sm:px-6 lg:px-8 animate-fade-up">
      <div className="mb-6">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-teal-50 px-3 py-1 text-xs font-bold text-[#0D9488]">
          Found Item Report
        </span>
        <h1 className="mt-2 text-2xl sm:text-3xl font-extrabold text-[#0F2942]">Report a Found Item</h1>
        <p className="mt-1 text-sm text-slate-600">
          Keep private identifying details hidden below so only the true owner can verify ownership.
        </p>
      </div>

      {error && (
        <div className="mb-6 flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-700">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-6 rounded-3xl border border-slate-200 bg-white p-6 sm:p-8 shadow-sm">
        <div className="grid gap-5 sm:grid-cols-2">
          <div>
            <label className="mb-1.5 block text-sm font-semibold text-[#0F2942]">Found Item Name *</label>
            <input
              type="text"
              required
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              placeholder="e.g., Dark Navy Leather Wallet"
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm outline-none focus:border-[#0D9488]"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-sm font-semibold text-[#0F2942]">Category *</label>
            <select
              value={form.category}
              onChange={(e) => setForm({ ...form, category: e.target.value })}
              className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm outline-none focus:border-[#0D9488]"
            >
              {CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Photo Upload */}
        <div>
          <label className="mb-1.5 flex items-center gap-1.5 text-sm font-semibold text-[#0F2942]">
            <Camera className="h-4 w-4 text-[#0D9488]" />
            Found Item Photograph
          </label>
          <div className="flex flex-col sm:flex-row items-center gap-4 rounded-2xl border-2 border-dashed border-slate-300 bg-slate-50 p-4">
            {photoPreview ? (
              <img
                src={photoPreview}
                alt="Preview"
                className="h-28 w-28 rounded-xl border border-slate-200 bg-white object-contain p-1"
              />
            ) : (
              <div className="flex h-28 w-28 shrink-0 items-center justify-center rounded-xl bg-white text-slate-400 border border-slate-200">
                <UploadCloud className="h-8 w-8" />
              </div>
            )}
            <div className="flex-1 text-center sm:text-left">
              <input
                type="file"
                accept="image/*"
                onChange={handlePhotoChange}
                className="block w-full text-xs text-slate-600 file:mr-3 file:rounded-xl file:border-0 file:bg-[#0D9488] file:px-4 file:py-2 file:text-xs file:font-bold file:text-white hover:file:bg-teal-700"
              />
              <p className="mt-2 text-xs text-slate-500">
                Tip: Photograph the exterior only—avoid showing ID numbers, cards, or private contents in the photo.
              </p>
            </div>
          </div>
        </div>

        <div>
          <label className="mb-1.5 block text-sm font-semibold text-[#0F2942]">Public Description *</label>
          <textarea
            rows={3}
            required
            value={form.description}
            onChange={(e) => setForm({ ...form, description: e.target.value })}
            placeholder="Describe visible color, shape, and where it was found..."
            className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm outline-none focus:border-[#0D9488]"
          />
        </div>

        <div className="grid gap-5 sm:grid-cols-2">
          <div>
            <label className="mb-1.5 block text-sm font-semibold text-[#0F2942]">Found Date *</label>
            <input
              type="date"
              required
              value={form.found_date}
              onChange={(e) => setForm({ ...form, found_date: e.target.value })}
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm outline-none focus:border-[#0D9488]"
            />
          </div>
          <div>
            <label className="mb-1.5 block text-sm font-semibold text-[#0F2942]">Found Time</label>
            <input
              type="time"
              value={form.found_time}
              onChange={(e) => setForm({ ...form, found_time: e.target.value })}
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm outline-none focus:border-[#0D9488]"
            />
          </div>
        </div>

        <LocationPicker
          locationName={form.location_name}
          latitude={form.latitude}
          longitude={form.longitude}
          onChange={({ locationName, latitude, longitude }) =>
            setForm((prev) => ({ ...prev, location_name: locationName, latitude, longitude }))
          }
        />

        <div className="rounded-2xl border border-teal-200 bg-teal-50/50 p-4 space-y-3">
          <div className="flex items-center gap-2 text-sm font-bold text-[#0F2942]">
            <Lock className="h-4 w-4 text-[#0D9488]" />
            Hidden Identifying Details (Never Shown to Claimants)
          </div>
          <p className="text-xs text-slate-600">
            Note inner contents, engravings, serial digits, or hidden scratches. Only you and administrators can see this
            to verify claimants.
          </p>
          <textarea
            rows={2}
            value={form.identifying_details}
            onChange={(e) => setForm({ ...form, identifying_details: e.target.value })}
            placeholder="e.g., Embossed initials M.P., transit card inside, mountain sticker detail..."
            className="w-full rounded-xl border border-teal-200 bg-white px-3.5 py-2.5 text-sm outline-none focus:border-[#0D9488]"
          />
        </div>

        <div className="grid gap-5 sm:grid-cols-2">
          <div>
            <label className="mb-1.5 block text-sm font-semibold text-[#0F2942]">Item Custody Status</label>
            <input
              type="text"
              value={form.custody_note}
              onChange={(e) => setForm({ ...form, custody_note: e.target.value })}
              placeholder="e.g., With Finder / Turned in to Library Desk"
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm outline-none focus:border-[#0D9488]"
            />
          </div>
          <div>
            <label className="mb-1.5 block text-sm font-semibold text-[#0F2942]">Contact Information *</label>
            <input
              type="text"
              required
              value={form.contact_info}
              onChange={(e) => setForm({ ...form, contact_info: e.target.value })}
              placeholder="Email or phone number"
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm outline-none focus:border-[#0D9488]"
            />
          </div>
        </div>

        <button
          type="submit"
          disabled={submitting}
          className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#0D9488] py-3.5 text-sm font-bold text-white shadow-sm transition hover:bg-teal-700 disabled:opacity-60"
        >
          <Sparkles className="h-4 w-4" />
          {submitting ? 'AI Agent Analyzing & Scanning Lost Pool...' : 'Submit Found Report & Run AI Match'}
        </button>
      </form>
    </div>
  );
}
