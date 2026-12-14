import { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { useTranslation } from 'react-i18next';
import { Plus, MapPin, Trash2, Pencil, Warehouse, Building2, Navigation } from 'lucide-react';
import { MapContainer, TileLayer, Marker, Popup, useMapEvents, useMap } from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import client from '../../api/client';
import { Card, Button, Input, EmptyState, Spinner, Badge } from '../../components/ui';

// Leaflet's default marker icon paths don't resolve correctly through
// bundlers (Vite/webpack rewrite asset URLs) - point them at a CDN instead
// of shipping broken/missing marker images.
const markerIcon = new L.Icon({
  iconUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png',
  iconRetinaUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png',
  shadowUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png',
  iconSize: [25, 41], iconAnchor: [12, 41], popupAnchor: [1, -34], shadowSize: [41, 41],
});

const EMPTY_FORM = { name: '', address: '', latitude: '', longitude: '', parentId: '', locationType: 'site' };
const LOCATION_TYPES = ['site', 'building', 'floor', 'department', 'room', 'warehouse', 'store', 'zone', 'vehicle', 'other'];
function locationLabel(location, all) { const names = [location.name]; let parent = all.find((x) => x.id === location.parentId); let guard = 0; while (parent && guard++ < 10) { names.unshift(parent.name); parent = all.find((x) => x.id === parent.parentId); } return names.join(' / '); }

/** Click-to-place-pin picker used inside the Add/Edit location form - no geocoding API needed. */
function LocationPicker({ position, onPick }) {
  useMapEvents({ click(e) { onPick(e.latlng.lat, e.latlng.lng); } });
  return position ? <Marker position={position} icon={markerIcon} /> : null;
}

/** Gives the overview map a slow, living feel on load instead of sitting static - a gentle animated fly-in to the data's center. */
function IntroFlyIn({ center, zoom }) {
  const map = useMap();
  useEffect(() => {
    map.flyTo(center, zoom, { duration: 1.6 });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return null;
}

export default function LocationsPage() {
  const { t } = useTranslation();
  const [locations, setLocations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);

  const load = async () => {
    setLoading(true);
    try {
      const { data } = await client.get('/locations');
      setLocations(data.locations);
    } finally { setLoading(false); }
  };

  useEffect(() => { load(); }, []);

  const startAdd = () => {
    setEditingId(null);
    setForm(EMPTY_FORM);
    setShowForm(true);
  };

  const startEdit = (l) => {
    setEditingId(l.id);
    setForm({
      name: l.name, address: l.address || '', parentId: l.parentId || '', locationType: l.locationType || 'site',
      latitude: l.latitude != null ? String(l.latitude) : '', longitude: l.longitude != null ? String(l.longitude) : '',
    });
    setShowForm(true);
  };

  const onSubmit = async (e) => {
    e.preventDefault();
    const payload = {
      ...form, parentId: form.parentId || null,
      latitude: form.latitude === '' ? null : Number(form.latitude),
      longitude: form.longitude === '' ? null : Number(form.longitude),
    };
    try {
      if (editingId) {
        await client.patch(`/locations/${editingId}`, payload);
        toast.success('Location updated');
      } else {
        await client.post('/locations', payload);
        toast.success('Location added');
      }
      setForm(EMPTY_FORM);
      setEditingId(null);
      setShowForm(false);
      load();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Failed to save location');
    }
  };

  const remove = async (id) => {
    if (!confirm('Delete this location checkpoint?')) return;
    try {
      await client.delete(`/locations/${id}`);
      load();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Failed to delete');
    }
  };

  const withCoords = locations.filter((l) => l.latitude != null && l.longitude != null);
  // Default view: whole world (a genuinely global product shouldn't assume
  // any one region) - re-centers automatically once locations with real
  // coordinates exist.
  const mapCenter = withCoords.length > 0
    ? [withCoords.reduce((s, l) => s + l.latitude, 0) / withCoords.length, withCoords.reduce((s, l) => s + l.longitude, 0) / withCoords.length]
    : [15, 10];
  const mapZoom = withCoords.length > 0 ? 4 : 2;


  const demoLocations = [
    { name: 'Head Office', type: 'site', detail: 'Primary administration and operations', icon: Building2 },
    { name: 'Main Warehouse', type: 'warehouse', detail: 'Central inventory and dispatch', icon: Warehouse },
    { name: 'Accra Branch', type: 'site', detail: 'Regional operations hub', icon: MapPin },
  ];

  return (
    <div className="space-y-5">
      <section className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-[#102b50] via-[#174477] to-[#10233f] p-5 sm:p-7 text-white shadow-lg">
        <div className="pointer-events-none absolute -right-10 -top-20 h-64 w-64 rounded-full border border-white/10" />
        <div className="pointer-events-none absolute right-8 -top-10 h-48 w-48 rounded-full border border-emerald-300/20" />
        <div className="absolute right-16 top-12 h-2 w-2 rounded-full bg-emerald-300 shadow-[0_0_18px_5px_rgba(110,231,183,.4)] animate-pulse" />
        <div className="relative flex flex-wrap items-end justify-between gap-4">
          <div className="max-w-2xl">
            <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3 py-1 text-[11px] font-semibold uppercase tracking-[.16em] text-blue-100"><Navigation size={13} /> Asset geography · location intelligence</div>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">{t('locations.title')}</h1>
            <p className="mt-2 max-w-xl text-sm leading-6 text-blue-100/85">{t('locations.subtitle')}</p>
          </div>
          <Button onClick={startAdd}><Plus size={16} /> {t('locations.addLocation')}</Button>
        </div>
      </section>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[
          { label: 'Total locations', value: locations.length, icon: MapPin, note: 'Registered checkpoints' },
          { label: 'Sites', value: locations.filter((l) => l.locationType === 'site').length, icon: Building2, note: 'Operational locations' },
          { label: 'Warehouses', value: locations.filter((l) => l.locationType === 'warehouse').length, icon: Warehouse, note: 'Storage facilities' },
          { label: 'Mapped', value: withCoords.length, icon: Navigation, note: 'With GPS coordinates' },
        ].map((item) => {
          const Icon = item.icon;
          return <Card key={item.label} className="p-4 sm:p-5">
            <div className="flex items-center justify-between"><span className="text-xs font-medium text-ink/55">{item.label}</span><span className="rounded-xl bg-primary-50 p-2 text-link"><Icon size={17} /></span></div>
            <p className="mt-3 text-2xl font-bold tracking-tight text-ink">{item.value}</p><p className="mt-1 text-[11px] text-ink/45">{item.note}</p>
          </Card>;
        })}
      </div>

      {showForm && (
        <Card className="p-5">
          <h3 className="mb-4 font-semibold text-ink">{editingId ? 'Edit location' : 'New location'}</h3>
          <form onSubmit={onSubmit} className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <Input label={t('locations.locationName')} required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
              <Input label={t('locations.address')} value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} />
              <label className="block"><span className="mb-1.5 block text-sm font-medium text-ink/70">Location type</span><select className="w-full rounded-lg border border-primary-200 bg-white px-3 py-2.5 text-sm" value={form.locationType} onChange={(e) => setForm({ ...form, locationType: e.target.value })}>{LOCATION_TYPES.map((type) => <option key={type} value={type}>{type.charAt(0).toUpperCase() + type.slice(1)}</option>)}</select></label>
              <label className="block"><span className="mb-1.5 block text-sm font-medium text-ink/70">Parent location</span><select className="w-full rounded-lg border border-primary-200 bg-white px-3 py-2.5 text-sm" value={form.parentId} onChange={(e) => setForm({ ...form, parentId: e.target.value })}><option value="">None — top-level location</option>{locations.filter((item) => item.id !== editingId).map((item) => <option key={item.id} value={item.id}>{locationLabel(item, locations)}</option>)}</select></label>
              <Input label={t('locations.latitude')} type="number" step="any" placeholder="e.g. 5.6037" value={form.latitude} onChange={(e) => setForm({ ...form, latitude: e.target.value })} />
              <Input label={t('locations.longitude')} type="number" step="any" placeholder="e.g. -0.1870" value={form.longitude} onChange={(e) => setForm({ ...form, longitude: e.target.value })} />
            </div>
            <div>
              <p className="mb-1.5 text-sm font-medium text-ink/80">Or click the map to set coordinates</p>
              <div className="overflow-hidden rounded-lg border border-primary-100" style={{ height: 260 }}>
                <MapContainer center={form.latitude && form.longitude ? [Number(form.latitude), Number(form.longitude)] : [15, 10]} zoom={form.latitude && form.longitude ? 12 : 2} style={{ height: '100%', width: '100%' }}>
                  <TileLayer attribution='&copy; OpenStreetMap contributors' url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />
                  <LocationPicker position={form.latitude && form.longitude ? [Number(form.latitude), Number(form.longitude)] : null} onPick={(lat, lng) => setForm((f) => ({ ...f, latitude: lat.toFixed(6), longitude: lng.toFixed(6) }))} />
                </MapContainer>
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={() => { setShowForm(false); setEditingId(null); }}>{t('common.cancel')}</Button>
              <Button type="submit">{editingId ? 'Save changes' : 'Save location'}</Button>
            </div>
          </form>
        </Card>
      )}

      {loading ? <div className="flex justify-center py-16"><Spinner size={28} /></div> : locations.length === 0 ? (
        <div className="grid gap-5 lg:grid-cols-[1.1fr_.9fr]">
          <Card className="overflow-hidden p-0">
            <div className="flex items-center justify-between border-b border-primary-100 px-5 py-4"><div><h3 className="font-semibold text-ink">Location structure</h3><p className="mt-0.5 text-xs text-ink/50">An example of how your sites can be organised.</p></div><Badge tone="info">Preview</Badge></div>
            <div className="space-y-3 p-5">
              {demoLocations.map((item, index) => {
                const Icon = item.icon;
                return <div key={item.name} className="flex items-center gap-3 rounded-xl border border-primary-100 bg-primary-50/30 p-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-white text-link shadow-sm"><Icon size={18} /></div>
                  <div className="min-w-0 flex-1"><p className="text-sm font-semibold text-ink">{item.name}</p><p className="mt-0.5 text-xs text-ink/50">{item.detail}</p></div>
                  <span className="text-[10px] font-semibold uppercase tracking-wider text-ink/35">{item.type}</span>
                </div>;
              })}
            </div>
            <p className="px-5 pb-5 text-[10px] text-ink/45">Illustrative examples only. They are not saved to your company account.</p>
          </Card>
          <Card className="flex min-h-[300px] flex-col items-center justify-center overflow-hidden bg-gradient-to-br from-primary-50/70 to-white p-6 text-center">
            <div className="relative mb-5 flex h-36 w-36 items-center justify-center rounded-full border border-dashed border-primary-200">
              <div className="absolute inset-3 rounded-full border border-primary-200/80" /><div className="absolute inset-8 rounded-full border border-primary-200/70" />
              <MapPin size={32} className="relative text-link" />
              <span className="absolute right-5 top-7 h-2.5 w-2.5 rounded-full bg-emerald-400 shadow-[0_0_12px_3px_rgba(52,211,153,.4)]" />
              <span className="absolute bottom-7 left-6 h-2 w-2 rounded-full bg-blue-400" />
            </div>
            <h3 className="font-semibold text-ink">Your location map starts here</h3>
            <p className="mt-2 max-w-xs text-xs leading-5 text-ink/55">Add your first site and GPS coordinates to see your asset locations plotted on the live map.</p>
            <Button className="mt-4" onClick={startAdd}><Plus size={15} /> Add first location</Button>
          </Card>
        </div>
      ) : (
        <div className="grid gap-5 lg:grid-cols-2">
          <Card className="overflow-hidden p-0">
            <div className="border-b border-primary-100 px-5 py-4"><h3 className="font-semibold text-ink">Location register</h3><p className="mt-0.5 text-xs text-ink/50">Your registered sites and checkpoints.</p></div>
            <div className="divide-y divide-primary-50">
              {locations.map((l) => <div key={l.id} className="flex items-center justify-between px-5 py-4">
                <div className="flex min-w-0 items-center gap-3"><div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary-50 text-link"><MapPin size={16} /></div><div className="min-w-0"><p className="truncate font-medium text-ink">{locationLabel(l, locations)}</p><p className="truncate text-xs text-ink/50">{l.locationType || 'site'} · {l.address || 'No address set'}{l.latitude != null && ` · ${l.latitude.toFixed(4)}, ${l.longitude.toFixed(4)}`}</p></div></div>
                <div className="ml-2 flex shrink-0 items-center gap-1"><button onClick={() => startEdit(l)} className="rounded-md p-1.5 text-ink/40 hover:bg-primary-50 hover:text-link"><Pencil size={15} /></button><button onClick={() => remove(l.id)} className="rounded-md p-1.5 text-ink/40 hover:bg-primary-50 hover:text-red-600"><Trash2 size={15} /></button></div>
              </div>)}
            </div>
          </Card>
          <Card className="min-h-[320px] overflow-hidden p-0">
            <div className="border-b border-primary-100 px-5 py-4"><h3 className="font-semibold text-ink">Live location map</h3><p className="mt-0.5 text-xs text-ink/50">{withCoords.length} mapped checkpoints</p></div>
            <div style={{ height: 360 }}>
              <MapContainer center={mapCenter} zoom={mapZoom} style={{ height: '100%', width: '100%' }} worldCopyJump>
                <TileLayer attribution='&copy; OpenStreetMap contributors' url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />
                <IntroFlyIn center={mapCenter} zoom={mapZoom} />
                {withCoords.map((l) => <Marker key={l.id} position={[l.latitude, l.longitude]} icon={markerIcon}><Popup><strong>{l.name}</strong>{l.address && <><br />{l.address}</>}</Popup></Marker>)}
              </MapContainer>
            </div>
          </Card>
        </div>
      )}
    </div>
  );
}
