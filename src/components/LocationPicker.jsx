import React, { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import { LocateFixed, MapPin } from 'lucide-react';

const PRESET_SPOTS = [
  { name: 'Civic Center Plaza & BART, SF', lat: 37.7793, lng: -122.4193 },
  { name: 'SF Main Public Library', lat: 37.7791, lng: -122.4158 },
  { name: 'Ferry Building Embarcadero', lat: 37.7955, lng: -122.3937 },
  { name: 'Dolores Park', lat: 37.7596, lng: -122.4269 },
  { name: 'Golden Gate Park Panhandle', lat: 37.7726, lng: -122.4425 },
];

export default function LocationPicker({
  locationName,
  latitude,
  longitude,
  onChange,
}) {
  const mapContainerRef = useRef(null);
  const mapInstanceRef = useRef(null);
  const markerRef = useRef(null);
  const [locating, setLocating] = useState(false);

  const lat = Number(latitude) || 37.7793;
  const lng = Number(longitude) || -122.4193;

  useEffect(() => {
    if (!mapContainerRef.current || mapInstanceRef.current) return;

    const map = L.map(mapContainerRef.current, {
      center: [lat, lng],
      zoom: 13,
      zoomControl: true,
    });

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 19,
    }).addTo(map);

    const pinIcon = L.divIcon({
      className: 'custom-findit-pin',
      html: `<div style="width:28px;height:28px;border-radius:9999px;background:#0D9488;border:3px solid #ffffff;box-shadow:0 4px 10px rgba(15,41,66,0.35);display:flex;align-items:center;justify-content:center;"><div style="width:8px;height:8px;border-radius:9999px;background:#fff;"></div></div>`,
      iconSize: [28, 28],
      iconAnchor: [14, 14],
    });

    const marker = L.marker([lat, lng], { draggable: true, icon: pinIcon }).addTo(map);

    marker.on('dragend', () => {
      const pos = marker.getLatLng();
      onChange({
        locationName,
        latitude: Number(pos.lat.toFixed(5)),
        longitude: Number(pos.lng.toFixed(5)),
      });
    });

    map.on('click', (e) => {
      marker.setLatLng(e.latlng);
      onChange({
        locationName,
        latitude: Number(e.latlng.lat.toFixed(5)),
        longitude: Number(e.latlng.lng.toFixed(5)),
      });
    });

    mapInstanceRef.current = map;
    markerRef.current = marker;

    return () => {
      map.remove();
      mapInstanceRef.current = null;
      markerRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (mapInstanceRef.current && markerRef.current) {
      markerRef.current.setLatLng([lat, lng]);
      mapInstanceRef.current.panTo([lat, lng]);
    }
  }, [lat, lng]);

  const handleUseMyLocation = () => {
    if (!navigator.geolocation) return;
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        onChange({
          locationName: locationName || 'Current GPS Location',
          latitude: Number(pos.coords.latitude.toFixed(5)),
          longitude: Number(pos.coords.longitude.toFixed(5)),
        });
        setLocating(false);
      },
      () => setLocating(false),
      { timeout: 6000 }
    );
  };

  return (
    <div className="space-y-3 rounded-2xl border border-slate-200 bg-slate-50/70 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <label className="flex items-center gap-1.5 text-sm font-semibold text-[#0F2942]">
          <MapPin className="h-4 w-4 text-[#0D9488]" />
          Location Name &amp; Map Pin *
        </label>
        <button
          type="button"
          onClick={handleUseMyLocation}
          disabled={locating}
          className="inline-flex items-center gap-1.5 rounded-lg border border-teal-200 bg-white px-2.5 py-1 text-xs font-semibold text-[#0D9488] transition hover:bg-teal-50 disabled:opacity-60"
        >
          <LocateFixed className="h-3.5 w-3.5" />
          {locating ? 'Locating...' : 'Use Current GPS'}
        </button>
      </div>

      <input
        type="text"
        required
        value={locationName}
        onChange={(e) =>
          onChange({
            locationName: e.target.value,
            latitude: lat,
            longitude: lng,
          })
        }
        placeholder="e.g., Central Library 2nd Floor, Civic Center BART Station"
        className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm outline-none transition focus:border-[#0D9488] focus:ring-2 focus:ring-teal-500/20"
      />

      <div className="flex flex-wrap gap-1.5">
        <span className="text-[11px] font-medium text-slate-500 self-center mr-1">Quick landmarks:</span>
        {PRESET_SPOTS.map((spot) => (
          <button
            key={spot.name}
            type="button"
            onClick={() =>
              onChange({
                locationName: spot.name,
                latitude: spot.lat,
                longitude: spot.lng,
              })
            }
            className="rounded-lg border border-slate-200 bg-white px-2 py-1 text-[11px] font-medium text-slate-600 transition hover:border-[#0D9488] hover:text-[#0D9488]"
          >
            {spot.name}
          </button>
        ))}
      </div>

      <div
        ref={mapContainerRef}
        className="h-56 w-full overflow-hidden rounded-xl border border-slate-200 bg-slate-200/70"
      />

      <div className="grid grid-cols-2 gap-3 text-xs">
        <div>
          <label className="mb-1 block font-medium text-slate-500">Latitude</label>
          <input
            type="number"
            step="0.00001"
            value={lat}
            onChange={(e) =>
              onChange({
                locationName,
                latitude: parseFloat(e.target.value) || 0,
                longitude: lng,
              })
            }
            className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 font-mono text-xs text-slate-700"
          />
        </div>
        <div>
          <label className="mb-1 block font-medium text-slate-500">Longitude</label>
          <input
            type="number"
            step="0.00001"
            value={lng}
            onChange={(e) =>
              onChange({
                locationName,
                latitude: lat,
                longitude: parseFloat(e.target.value) || 0,
                })
            }
            className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 font-mono text-xs text-slate-700"
          />
        </div>
      </div>
      <p className="text-[11px] text-slate-500">
        Click anywhere on the map or drag the teal pin to adjust exact coordinates used for AI geographical distance scoring.
      </p>
    </div>
  );
}
