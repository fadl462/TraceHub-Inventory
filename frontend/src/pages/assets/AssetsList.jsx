import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  Plus, Search, Boxes, MapPin, SlidersHorizontal, RotateCcw,
  ArrowUpRight, AlertTriangle, ChevronLeft, ChevronRight, Activity,
  ShieldAlert, Sparkles, Layers3,
} from 'lucide-react';
import client from '../../api/client';
import { Card, Button, Select, Badge, statusTone, EmptyState, Spinner } from '../../components/ui';
import { formatMoney } from '../../utils/formatMoney';

// Keep the score bands aligned with the Asset Intelligence engine.
function healthColor(score) {
  if (score >= 90) return 'text-accent-dark';
  if (score >= 75) return 'text-emerald-600';
  if (score >= 60) return 'text-amber-600';
  if (score >= 40) return 'text-orange-600';
  return 'text-red-600';
}
function healthDot(score) {
  if (score >= 90) return '#15803D';
  if (score >= 75) return '#16A34A';
  if (score >= 60) return '#D97706';
  if (score >= 40) return '#EA580C';
  return '#DC2626';
}
function failureColor(pct) {
  if (pct < 20) return 'text-accent-dark';
  if (pct < 45) return 'text-amber-600';
  if (pct < 70) return 'text-orange-600';
  return 'text-red-600';
}
function recommendationTone(rec) {
  if (rec === 'KEEP') return 'success';
  if (rec === 'REPAIR') return 'warning';
  return 'danger';
}
function titleCase(value = '') {
  return String(value).replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
}
function Metric({ icon: Icon, label, value, tone = 'default' }) {
  const toneClass = tone === 'good' ? 'text-emerald-600' : tone === 'warning' ? 'text-amber-600' : 'text-ink';
  return (
    <div className="flex min-w-0 items-center gap-2.5">
      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg"
        style={{ background: 'rgb(var(--th-surface-alt))', color: 'rgb(var(--th-link))' }}>
        <Icon size={15} />
      </span>
      <div className="min-w-0">
        <p className="text-[10px] font-semibold uppercase tracking-wider text-ink/45">{label}</p>
        <p className={`truncate text-sm font-semibold tabular-nums ${toneClass}`}>{value}</p>
      </div>
    </div>
  );
}

export default function AssetsList() {
  const { t } = useTranslation();
  const [searchParams] = useSearchParams();
  const [assets, setAssets] = useState([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState(searchParams.get('status') || '');
  const [health] = useState(searchParams.get('health') || '');
  const [categoryId, setCategoryId] = useState('');
  const [locationId, setLocationId] = useState('');
  const [categories, setCategories] = useState([]);
  const [locations, setLocations] = useState([]);
  const [page, setPage] = useState(1);

  const load = async () => {
    setLoading(true);
    try {
      setLoadError('');
      const { data } = await client.get('/assets', {
        params: { search, status, categoryId, locationId, health, page, pageSize: 20 },
      });
      setAssets(Array.isArray(data.assets) ? data.assets : []);
      setTotal(Number(data.total || 0));
    } catch (error) {
      setAssets([]);
      setTotal(0);
      setLoadError(error.response?.data?.error || error.message || 'Unable to load assets. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    client.get('/categories').then(({ data }) => setCategories(data.categories || [])).catch(() => {});
    client.get('/locations').then(({ data }) => setLocations(data.locations || [])).catch(() => {});
  }, []);

  useEffect(() => { load(); }, [status, categoryId, locationId, page]);
  useEffect(() => {
    const timer = setTimeout(() => {
      if (page !== 1) setPage(1);
      else load();
    }, 350);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search]);

  const hasFilters = Boolean(search || status || categoryId || locationId);
  const clearFilters = () => {
    setSearch('');
    setStatus('');
    setCategoryId('');
    setLocationId('');
    setPage(1);
  };
  const firstItem = total === 0 ? 0 : (page - 1) * 20 + 1;
  const lastItem = Math.min(page * 20, total);

  return (
    <div className="space-y-4 pb-24 sm:space-y-5">
      <section className="relative isolate overflow-hidden rounded-2xl border p-5 shadow-card sm:p-6"
        style={{
          background: 'linear-gradient(115deg, rgb(var(--th-surface)) 0%, rgb(var(--th-surface-alt)) 100%)',
          borderColor: 'rgb(var(--th-border))',
        }}>
        <div aria-hidden="true" className="pointer-events-none absolute -right-12 -top-24 -z-10 h-64 w-64 rounded-full opacity-20 blur-3xl"
          style={{ background: '#4792CF' }} />
        <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
          <div className="min-w-0">
            <div className="mb-2 inline-flex items-center gap-2 rounded-full border px-2.5 py-1 text-[10px] font-bold tracking-[0.14em] text-ink/55"
              style={{ borderColor: 'rgb(var(--th-border))' }}>
              <Boxes size={13} className="text-link" /> INVENTORY MANAGEMENT
            </div>
            <h1 className="font-display text-2xl font-bold tracking-tight text-ink sm:text-3xl">{t('assets.title')}</h1>
            <p className="mt-1 max-w-xl text-sm text-ink/60">A clear, searchable register of your organisation’s assets and their current condition.</p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <div className="min-w-32 rounded-xl border px-4 py-2.5"
              style={{ background: 'rgb(var(--th-surface))', borderColor: 'rgb(var(--th-border))' }}>
              <div className="text-2xl font-bold leading-none tabular-nums text-ink">{total.toLocaleString('en-US')}</div>
              <div className="mt-1 text-xs text-ink/55">Registered assets</div>
            </div>
            <Link to="/assets/new">
              <Button className="h-11 px-5 shadow-md"><Plus size={17} /> {t('assets.addAsset')}</Button>
            </Link>
          </div>
        </div>
      </section>

      <Card className="p-4 shadow-card sm:p-5">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <SlidersHorizontal size={16} className="text-link" />
            <h2 className="text-sm font-semibold text-ink">Find an asset</h2>
            {hasFilters && <span className="rounded-full px-2 py-0.5 text-[10px] font-semibold text-link" style={{ background: 'rgb(var(--th-surface-alt))' }}>FILTERED</span>}
          </div>
          {hasFilters && (
            <button type="button" onClick={clearFilters} className="inline-flex items-center gap-1.5 text-xs font-semibold text-link hover:underline">
              <RotateCcw size={13} /> Clear filters
            </button>
          )}
        </div>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-[minmax(240px,1.7fr)_repeat(3,minmax(145px,1fr))]">
          <div className="relative">
            <Search size={17} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-ink/40" />
            <input
              aria-label="Search assets"
              className="w-full rounded-lg border py-2.5 pl-10 pr-3 text-sm outline-none transition focus:border-secondary focus:ring-2 focus:ring-secondary/15"
              style={{ background: 'rgb(var(--th-surface))', color: 'rgb(var(--th-text))', borderColor: 'rgb(var(--th-border))' }}
              placeholder={t('assets.searchPlaceholder')}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <Select aria-label="Filter by status" value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }}>
            <option value="">{t('assets.allStatuses')}</option>
            <option value="available">{t('dashboard.statusAvailable')}</option>
            <option value="assigned">{t('dashboard.statusAssigned')}</option>
            <option value="in_maintenance">{t('assets.statusInMaintenance')}</option>
            <option value="reserved">{t('assets.statusReserved')}</option>
            <option value="disposed">{t('dashboard.statusDisposed')}</option>
            <option value="lost">{t('assets.statusLost')}</option>
          </Select>
          <Select aria-label="Filter by category" value={categoryId} onChange={(e) => { setCategoryId(e.target.value); setPage(1); }}>
            <option value="">{t('assets.allCategories')}</option>
            {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </Select>
          <Select aria-label="Filter by location" value={locationId} onChange={(e) => { setLocationId(e.target.value); setPage(1); }}>
            <option value="">{t('assets.allLocations')}</option>
            {locations.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}
          </Select>
        </div>
      </Card>

      <section className="overflow-hidden rounded-2xl border shadow-card"
        style={{ background: 'rgb(var(--th-surface))', borderColor: 'rgb(var(--th-border))' }}>
        <div className="flex flex-col gap-1 border-b px-5 py-4 sm:flex-row sm:items-center sm:justify-between"
          style={{ borderColor: 'rgb(var(--th-border))' }}>
          <div>
            <h2 className="font-display text-base font-semibold text-ink">Asset register</h2>
            <p className="mt-0.5 text-xs text-ink/50">Asset identity, operational status and intelligence at a glance.</p>
          </div>
          {!loading && !loadError && total > 0 && (
            <span className="text-xs font-medium text-ink/55">Showing {firstItem}–{lastItem} of {total.toLocaleString('en-US')}</span>
          )}
        </div>

        {loading ? (
          <div className="flex justify-center py-20"><Spinner size={28} /></div>
        ) : loadError ? (
          <div className="px-6 py-16 text-center">
            <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-red-500/10 text-red-500"><AlertTriangle size={22} /></div>
            <div className="text-sm font-semibold text-ink">We couldn’t load your assets</div>
            <p className="mt-2 text-sm text-ink/60">{loadError}</p>
            <Button className="mt-4" onClick={load}>Try again</Button>
          </div>
        ) : assets.length === 0 ? (
          <EmptyState
            icon={Boxes}
            title={hasFilters ? 'No matching assets' : t('assets.noAssetsYet')}
            description={hasFilters ? 'Try adjusting your search or filters.' : t('assets.noAssetsDesc')}
            action={hasFilters
              ? <Button variant="outline" onClick={clearFilters}><RotateCcw size={15} /> Clear filters</Button>
              : <Link to="/assets/new"><Button><Plus size={16} /> Add your first asset</Button></Link>}
          />
        ) : (
          <div className="grid grid-cols-1 gap-2.5 p-3 sm:gap-3 sm:p-4 2xl:grid-cols-2">
            {assets.map((a) => (
              <article key={a.id} className="group min-w-0 rounded-xl border p-3.5 transition duration-200 hover:-translate-y-0.5 hover:shadow-lg sm:p-4"
                style={{ background: 'rgb(var(--th-page-bg))', borderColor: 'rgb(var(--th-border))' }}>
                <div className="flex min-w-0 items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="mb-1 flex flex-wrap items-center gap-2">
                      <span className="rounded-md px-2 py-1 font-mono text-[10px] font-semibold tracking-wide text-link"
                        style={{ background: 'rgb(var(--th-surface-alt))' }}>{a.assetTag || 'TAG PENDING'}</span>
                      <Badge tone={statusTone(a.status)}>{titleCase(a.status)}</Badge>
                    </div>
                    <Link to={`/assets/${a.id}`} className="block truncate font-semibold text-ink transition-colors group-hover:text-link" title={a.name}>{a.name}</Link>
                    <p className="mt-0.5 truncate text-xs text-ink/50" title={[a.brand, a.model].filter(Boolean).join(' ')}>
                      {[a.brand, a.model].filter(Boolean).join(' ') || 'Brand / model not specified'}
                    </p>
                  </div>
                  <Link to={`/assets/${a.id}`} aria-label={`View ${a.name}`} className="inline-flex shrink-0 items-center gap-1 rounded-lg border px-3 py-2 text-xs font-semibold text-link transition hover:bg-primary-50"
                    style={{ borderColor: 'rgb(var(--th-border))' }}>
                    View <ArrowUpRight size={14} />
                  </Link>
                </div>

                <div className="mt-3 grid grid-cols-2 gap-x-3 gap-y-2.5 border-t pt-3 sm:grid-cols-4"
                  style={{ borderColor: 'rgb(var(--th-border))' }}>
                  <Metric icon={Layers3} label="Category" value={a.AssetCategory?.name || '—'} />
                  <Metric icon={MapPin} label="Location" value={a.Location?.name || a.freeTextLocation || '—'} />
                  <Metric icon={Activity} label="Health score" value={a.healthScore != null ? `${a.healthScore}%` : 'Not assessed'}
                    tone={a.healthScore != null && a.healthScore >= 75 ? 'good' : a.healthScore != null && a.healthScore < 60 ? 'warning' : 'default'} />
                  <Metric icon={ShieldAlert} label="Failure risk" value={a.failureProbability180d != null ? `${a.failureProbability180d}%` : 'Not assessed'}
                    tone={a.failureProbability180d != null && a.failureProbability180d >= 45 ? 'warning' : 'default'} />
                </div>

                <div className="mt-3 flex flex-wrap items-center justify-between gap-3 border-t pt-3"
                  style={{ borderColor: 'rgb(var(--th-border))' }}>
                  <div className="flex min-w-0 items-center gap-2">
                    <Sparkles size={14} className="shrink-0 text-link" />
                    <span className="text-[10px] font-semibold uppercase tracking-wider text-ink/45">AI recommendation</span>
                    {a.disposalRecommendation
                      ? <Badge tone={recommendationTone(a.disposalRecommendation)}>{a.disposalRecommendation}</Badge>
                      : <span className="text-xs text-ink/35">Not available</span>}
                  </div>
                  <div className="text-right">
                    <p className="text-[10px] font-semibold uppercase tracking-wider text-ink/45">Current estimated value</p>
                    <p className="whitespace-nowrap text-base font-bold tabular-nums text-ink">
                      {a.aiEstimatedCurrentValue != null ? `${a.currency || 'USD'} ${formatMoney(a.aiEstimatedCurrentValue)}` : '—'}
                    </p>
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      {total > 20 && (
        <div className="flex flex-col items-center justify-between gap-3 sm:flex-row">
          <p className="text-xs text-ink/50">Showing {firstItem}–{lastItem} of {total.toLocaleString('en-US')} assets</p>
          <div className="flex items-center gap-2">
            <Button variant="outline" className="px-3" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>
              <ChevronLeft size={16} /> Previous
            </Button>
            <span className="min-w-20 text-center text-xs font-medium text-ink/60">Page {page} of {Math.ceil(total / 20)}</span>
            <Button variant="outline" className="px-3" disabled={page * 20 >= total} onClick={() => setPage((p) => p + 1)}>
              Next <ChevronRight size={16} />
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
