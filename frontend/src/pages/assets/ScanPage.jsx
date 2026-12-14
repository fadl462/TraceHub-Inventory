import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Html5Qrcode } from 'html5-qrcode';
import toast from 'react-hot-toast';
import {
  ScanLine, MapPin, CheckCircle2, Keyboard, ShieldCheck, Camera, QrCode,
  ArrowRight, CircleHelp, Clock3, Activity, RefreshCw, AlertTriangle,
  XCircle, Package, History, ExternalLink, Crosshair, Radio,
} from 'lucide-react';
import client from '../../api/client';
import { Card, Button, Select, Badge, statusTone, Spinner } from '../../components/ui';

const guide = [
  { icon: QrCode, title: 'Find the asset code', text: 'Use the QR label attached to the asset.' },
  { icon: Camera, title: 'Scan or enter the code', text: 'Use your camera or paste the asset token.' },
  { icon: MapPin, title: 'Record its movement', text: 'Choose a checkpoint if you want to update its location.' },
];

function getToken(value = '') {
  const raw = String(value).trim();
  if (!raw) return '';
  try {
    const url = new URL(raw);
    const token = url.searchParams.get('token') || url.searchParams.get('qrToken');
    if (token) return token.trim();
    const parts = url.pathname.split('/').filter(Boolean);
    return decodeURIComponent(parts[parts.length - 1] || raw);
  } catch {
    return raw;
  }
}

function timeLabel(value) {
  try {
    return new Intl.DateTimeFormat(undefined, { hour: 'numeric', minute: '2-digit' }).format(new Date(value));
  } catch {
    return 'Just now';
  }
}

function titleCase(value = '') {
  return String(value).replace(/_/g, ' ').replace(/\b\w/g, (letter) => letter.toUpperCase());
}

export default function ScanPage() {
  const { t } = useTranslation();
  const [searchParams] = useSearchParams();
  const [scanning, setScanning] = useState(false);
  const [cameraStarting, setCameraStarting] = useState(false);
  const [cameraError, setCameraError] = useState('');
  const [manualToken, setManualToken] = useState('');
  const [locations, setLocations] = useState([]);
  const [locationId, setLocationId] = useState('');
  const [locationsLoading, setLocationsLoading] = useState(true);
  const [locationsError, setLocationsError] = useState('');
  const [result, setResult] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [recentScans, setRecentScans] = useState([]);
  const scannerRef = useRef(null);
  const submittingRef = useRef(false);
  const containerId = 'th-qr-reader';

  const selectedLocation = useMemo(
    () => locations.find((item) => String(item.id) === String(locationId)),
    [locations, locationId]
  );

  const loadLocations = useCallback(async () => {
    setLocationsLoading(true);
    setLocationsError('');
    try {
      const { data } = await client.get('/locations');
      setLocations((data.locations || []).filter((item) => item.isActive !== false));
    } catch (error) {
      setLocationsError(error.response?.data?.error || 'Checkpoints could not be loaded. You can still scan without changing the location.');
    } finally {
      setLocationsLoading(false);
    }
  }, []);

  const stopScanner = useCallback(async () => {
    const scanner = scannerRef.current;
    scannerRef.current = null;
    if (scanner) {
      try {
        if (scanner.isScanning) await scanner.stop();
        scanner.clear();
      } catch {
        // A decoded QR can stop the camera before this cleanup runs.
      }
    }
    setScanning(false);
    setCameraStarting(false);
  }, []);

  const submitScan = useCallback(async (rawValue) => {
    const qrToken = getToken(rawValue);
    if (!qrToken || submittingRef.current) return;
    submittingRef.current = true;
    setSubmitting(true);
    setCameraError('');
    setResult(null);
    try {
      const { data } = await client.post('/locations/scan', {
        qrToken,
        locationId: locationId || undefined,
        eventType: 'scan_in',
      });

      let asset = data.asset || {};
      // The scan endpoint returns the asset record. Hydrate its related
      // location/category from the regular detail endpoint when available.
      if (asset.id) {
        try {
          const detail = await client.get(`/assets/${asset.id}`);
          asset = detail.data?.asset || asset;
        } catch {
          // Keep the successful scan even if optional detail hydration fails.
        }
      }

      const scannedAt = data.event?.createdAt || new Date().toISOString();
      const record = {
        id: data.event?.id || `${asset.id || qrToken}-${scannedAt}`,
        assetId: asset.id,
        name: asset.name || 'Asset located',
        assetTag: asset.assetTag || qrToken,
        location: asset.Location?.name || selectedLocation?.name || 'Location unchanged',
        scannedAt,
      };
      setResult(asset);
      setRecentScans((items) => [record, ...items].slice(0, 6));
      setManualToken('');
      toast.success(t('scan.scanRecorded'));
    } catch (error) {
      const message = error.response?.data?.error || t('scan.scanFailed');
      setCameraError(message);
      toast.error(message);
    } finally {
      submittingRef.current = false;
      setSubmitting(false);
    }
  }, [locationId, selectedLocation, t]);

  const onQrDecoded = useCallback(async (decodedText) => {
    await stopScanner();
    await submitScan(decodedText);
  }, [stopScanner, submitScan]);

  const startScanner = async () => {
    if (cameraStarting || scanning || submitting) return;
    setResult(null);
    setCameraError('');
    setCameraStarting(true);
    try {
      const scanner = new Html5Qrcode(containerId, { verbose: false });
      scannerRef.current = scanner;
      await scanner.start(
        { facingMode: 'environment' },
        { fps: 10, qrbox: { width: 240, height: 240 }, aspectRatio: 1 },
        onQrDecoded,
        () => {}
      );
      setScanning(true);
    } catch (error) {
      const denied = /permission|denied|notallowed/i.test(error?.message || '');
      const message = denied
        ? 'Camera access was blocked. Allow camera permission in your browser and try again.'
        : 'The camera could not start. Check that your device has a camera and that this page is using HTTPS.';
      setCameraError(message);
      toast.error(message);
      if (scannerRef.current) {
        try { scannerRef.current.clear(); } catch {}
        scannerRef.current = null;
      }
      setScanning(false);
    } finally {
      setCameraStarting(false);
    }
  };

  useEffect(() => {
    loadLocations();
    const incomingToken = searchParams.get('token');
    if (incomingToken) submitScan(incomingToken);
    return () => {
      const scanner = scannerRef.current;
      scannerRef.current = null;
      if (scanner) {
        const stopped = scanner.isScanning ? scanner.stop() : Promise.resolve();
        stopped.then(() => scanner.clear()).catch(() => {});
      }
    };
    // Process a QR token passed in the route only once, on page entry.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const resetResult = () => {
    setResult(null);
    setCameraError('');
  };

  return (
    <div className="space-y-5 pb-24 sm:space-y-6">
      <section className="relative isolate overflow-hidden rounded-2xl p-5 text-white shadow-lg sm:p-7"
        style={{ background: 'linear-gradient(112deg, #102b50 0%, #174477 54%, #10233f 100%)' }}>
        <div aria-hidden="true" className="pointer-events-none absolute -right-12 -top-24 h-72 w-72 rounded-full border border-white/10" />
        <div aria-hidden="true" className="pointer-events-none absolute right-0 -top-14 h-56 w-56 rounded-full border border-white/10" />
        <div aria-hidden="true" className="pointer-events-none absolute right-12 top-8 h-36 w-36 rounded-full border border-emerald-300/20" />
        <div aria-hidden="true" className="pointer-events-none absolute right-28 top-16 h-2 w-2 rounded-full bg-emerald-300 shadow-[0_0_18px_5px_rgba(110,231,183,.45)] animate-pulse" />
        <div className="relative flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
          <div className="max-w-2xl">
            <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3 py-1 text-[10px] font-bold uppercase tracking-[.16em] text-blue-100">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-300" /> Asset intelligence · live scan
            </div>
            <h1 className="font-display text-2xl font-bold tracking-tight sm:text-3xl">{t('scan.title')}</h1>
            <p className="mt-2 max-w-xl text-sm leading-6 text-blue-100/85">{t('scan.subtitle')}</p>
            <div className="mt-5 flex flex-wrap gap-2 text-xs text-blue-50/90">
              <span className="rounded-lg border border-white/15 bg-white/10 px-3 py-2"><ShieldCheck size={14} className="mr-1.5 inline" /> Secure asset lookup</span>
              <span className="rounded-lg border border-white/15 bg-white/10 px-3 py-2"><MapPin size={14} className="mr-1.5 inline" /> Checkpoint update is optional</span>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-2 sm:min-w-[230px]">
            <div className="rounded-xl border border-white/15 bg-white/10 p-3 backdrop-blur-sm">
              <p className="text-[10px] font-semibold uppercase tracking-wider text-blue-100/65">This session</p>
              <p className="mt-1 text-2xl font-bold tabular-nums">{recentScans.length}</p>
              <p className="text-[10px] text-blue-100/65">Successful scans</p>
            </div>
            <div className="rounded-xl border border-white/15 bg-white/10 p-3 backdrop-blur-sm">
              <p className="text-[10px] font-semibold uppercase tracking-wider text-blue-100/65">Scanner</p>
              <div className="mt-2 flex items-center gap-1.5 text-sm font-semibold">
                <span className={`h-2 w-2 rounded-full ${scanning ? 'bg-emerald-300 animate-pulse' : 'bg-blue-200/70'}`} />
                {scanning ? 'Active' : 'Standby'}
              </div>
              <p className="text-[10px] text-blue-100/65">Camera status</p>
            </div>
          </div>
        </div>
      </section>

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1.35fr)_minmax(300px,.75fr)]">
        <div className="min-w-0 space-y-5">
          <Card className="overflow-hidden p-0 shadow-card">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b px-5 py-4" style={{ borderColor: 'rgb(var(--th-border))' }}>
              <div className="flex items-center gap-3">
                <span className="flex h-10 w-10 items-center justify-center rounded-xl text-link" style={{ background: 'rgb(var(--th-surface-alt))' }}><ScanLine size={19} /></span>
                <div><p className="font-semibold text-ink">Scan an asset</p><p className="mt-0.5 text-xs text-ink/50">Position the asset QR code inside the scanning frame.</p></div>
              </div>
              <Badge tone={scanning ? 'success' : 'info'}>{scanning ? 'Camera active' : cameraStarting ? 'Connecting…' : 'Camera ready'}</Badge>
            </div>

            <div className="p-4 sm:p-5">
              <div className="mb-4">
                <Select label="Checkpoint / location for this scan" value={locationId} onChange={(event) => setLocationId(event.target.value)}>
                  <option value="">Don't update location (just look up)</option>
                  {locations.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
                </Select>
                <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
                  <p className="text-[11px] text-ink/45">
                    {selectedLocation ? `This scan will move the asset to ${selectedLocation.name}.` : 'A scan without a checkpoint records the event but leaves the asset location unchanged.'}
                  </p>
                  <button type="button" onClick={loadLocations} disabled={locationsLoading} className="inline-flex items-center gap-1 text-[11px] font-semibold text-link hover:underline disabled:opacity-50">
                    <RefreshCw size={12} className={locationsLoading ? 'animate-spin' : ''} /> Refresh checkpoints
                  </button>
                </div>
                {locationsError && <p className="mt-2 flex items-start gap-1.5 text-[11px] text-amber-700"><AlertTriangle size={13} className="mt-0.5 shrink-0" />{locationsError}</p>}
              </div>

              <div className="relative overflow-hidden rounded-2xl border border-slate-700 bg-[#07182d] p-2 sm:p-3">
                <div aria-hidden="true" className="pointer-events-none absolute inset-0 opacity-[.16]" style={{ backgroundImage: 'linear-gradient(rgba(255,255,255,.12) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,.12) 1px, transparent 1px)', backgroundSize: '32px 32px' }} />
                <div className="relative mx-auto max-w-[620px]">
                  <div id={containerId} className="flex min-h-[280px] items-center justify-center overflow-hidden rounded-xl sm:min-h-[330px]">
                    {!scanning && (
                      <div className="px-5 py-10 text-center text-white/75">
                        <div className="relative mx-auto mb-4 flex h-20 w-20 items-center justify-center rounded-2xl border border-white/15 bg-white/[.07] text-emerald-200">
                          <Crosshair size={35} strokeWidth={1.4} />
                          <span className="absolute -right-1 -top-1 h-3 w-3 rounded-full bg-emerald-300 shadow-[0_0_12px_3px_rgba(110,231,183,.5)]" />
                        </div>
                        <p className="text-sm font-semibold text-white">{cameraStarting ? 'Connecting to camera…' : 'Camera preview'}</p>
                        <p className="mt-1 text-xs text-white/50">{cameraStarting ? 'Please allow camera access if your browser asks.' : 'Start the camera to scan an asset QR label.'}</p>
                      </div>
                    )}
                  </div>
                  {scanning && <div className="pointer-events-none absolute inset-0 flex items-center justify-center"><div className="relative h-[245px] w-[245px] max-h-[78%] max-w-[78%] rounded-2xl border-2 border-emerald-300/75 shadow-[0_0_0_999px_rgba(3,12,25,.12)]"><span className="absolute -left-0.5 -top-0.5 h-5 w-5 rounded-tl-lg border-l-[3px] border-t-[3px] border-emerald-200" /><span className="absolute -right-0.5 -top-0.5 h-5 w-5 rounded-tr-lg border-r-[3px] border-t-[3px] border-emerald-200" /><span className="absolute -bottom-0.5 -left-0.5 h-5 w-5 rounded-bl-lg border-b-[3px] border-l-[3px] border-emerald-200" /><span className="absolute -bottom-0.5 -right-0.5 h-5 w-5 rounded-br-lg border-b-[3px] border-r-[3px] border-emerald-200" /></div></div>}
                </div>
                <div className="relative flex items-center justify-between gap-3 px-2 pb-1 pt-3 text-[10px] text-blue-100/55">
                  <span className="inline-flex items-center gap-1.5"><Radio size={12} className={scanning ? 'text-emerald-300' : ''} /> {scanning ? 'Searching for QR code' : 'Scanner on standby'}</span>
                  <span>Keep the code within the frame</span>
                </div>
              </div>

              {cameraError && <div className="mt-3 flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-3.5 py-3 text-xs text-red-700"><XCircle size={15} className="mt-0.5 shrink-0" /><span>{cameraError}</span></div>}

              <div className="mt-4 flex flex-col gap-2 sm:flex-row">
                {!scanning ? (
                  <Button className="h-11 flex-1 justify-center" disabled={cameraStarting || submitting} onClick={startScanner}>
                    {cameraStarting ? <Spinner size={16} /> : <Camera size={16} />}
                    {cameraStarting ? 'Starting camera…' : t('scan.startCameraScan')}
                  </Button>
                ) : <Button variant="outline" className="h-11 flex-1 justify-center" onClick={stopScanner}><XCircle size={16} /> Stop scanning</Button>}
                <Button variant="outline" className="h-11 justify-center" onClick={resetResult} disabled={!result && !cameraError}><RefreshCw size={15} /> Reset</Button>
              </div>
            </div>
          </Card>

          <Card className="p-4 shadow-card sm:p-5">
            <div className="mb-3 flex items-center gap-2">
              <span className="flex h-9 w-9 items-center justify-center rounded-lg text-link" style={{ background: 'rgb(var(--th-surface-alt))' }}><Keyboard size={17} /></span>
              <div><h3 className="font-semibold text-ink">{t('scan.enterCodeManually')}</h3><p className="mt-0.5 text-xs text-ink/50">Enter the QR token or paste the complete QR link.</p></div>
            </div>
            <form className="flex flex-col gap-2 sm:flex-row" onSubmit={(event) => { event.preventDefault(); submitScan(manualToken); }}>
              <input aria-label="Asset QR token or code" autoComplete="off"
                className="min-w-0 flex-1 rounded-lg border px-3.5 py-3 text-sm outline-none transition focus:border-secondary focus:ring-2 focus:ring-secondary/15"
                style={{ background: 'rgb(var(--th-surface))', color: 'rgb(var(--th-text))', borderColor: 'rgb(var(--th-border))' }}
                placeholder={t('scan.pasteTokenPlaceholder')} value={manualToken} onChange={(event) => setManualToken(event.target.value)} />
              <Button type="submit" className="h-11 justify-center sm:min-w-[135px]" disabled={!manualToken.trim() || submitting}>
                {submitting ? <Spinner size={15} /> : <ArrowRight size={15} />}{submitting ? 'Checking…' : t('scan.submit')}
              </Button>
            </form>
          </Card>

          {result && (
            <Card className="overflow-hidden border-emerald-300/60 p-0 shadow-card">
              <div className="flex items-center gap-2 border-b border-emerald-200 bg-emerald-50 px-5 py-3 text-emerald-800">
                <CheckCircle2 size={18} /><p className="text-sm font-semibold">Asset successfully located</p><span className="ml-auto text-[10px] font-semibold uppercase tracking-wider">Scan recorded</span>
              </div>
              <div className="p-5">
                <div className="flex flex-col gap-4 sm:flex-row sm:items-start">
                  <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-xl bg-primary-50 text-link"><Package size={25} /></div>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2"><h3 className="text-lg font-bold text-ink">{result.name || 'Asset'}</h3>{result.status && <Badge tone={statusTone(result.status)}>{titleCase(result.status)}</Badge>}</div>
                    <p className="mt-1 font-mono text-xs text-ink/50">{result.assetTag || result.qrToken || 'Asset code verified'}</p>
                    <div className="mt-4 grid gap-3 sm:grid-cols-3">
                      <div><p className="text-[10px] font-semibold uppercase tracking-wider text-ink/40">Category</p><p className="mt-1 text-sm font-medium text-ink">{result.AssetCategory?.name || 'Not specified'}</p></div>
                      <div><p className="text-[10px] font-semibold uppercase tracking-wider text-ink/40">Current location</p><p className="mt-1 flex items-center gap-1 text-sm font-medium text-ink"><MapPin size={13} className="text-link" />{result.Location?.name || selectedLocation?.name || 'Unchanged'}</p></div>
                      <div><p className="text-[10px] font-semibold uppercase tracking-wider text-ink/40">Condition</p><p className="mt-1 text-sm font-medium capitalize text-ink">{String(result.condition || 'Not assessed').replace(/_/g, ' ')}</p></div>
                    </div>
                  </div>
                </div>
                {result.id && <div className="mt-4 flex justify-end border-t pt-3" style={{ borderColor: 'rgb(var(--th-border))' }}><Link to={`/assets/${result.id}`} className="inline-flex items-center gap-1 text-xs font-semibold text-link hover:underline">Open asset record <ExternalLink size={13} /></Link></div>}
              </div>
            </Card>
          )}

          {recentScans.length > 0 && (
            <Card className="overflow-hidden p-0 shadow-card">
              <div className="flex items-center justify-between gap-3 border-b px-5 py-4" style={{ borderColor: 'rgb(var(--th-border))' }}>
                <div className="flex items-center gap-2"><History size={17} className="text-link" /><div><h3 className="font-semibold text-ink">Recent scans</h3><p className="mt-0.5 text-[11px] text-ink/45">Successful scans from this page session.</p></div></div>
                <Badge tone="info">{recentScans.length} recorded</Badge>
              </div>
              <div className="divide-y" style={{ borderColor: 'rgb(var(--th-border))' }}>
                {recentScans.map((scan) => <div key={scan.id} className="flex items-center gap-3 px-5 py-3">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-emerald-600" style={{ background: 'rgba(16,185,129,.10)' }}><CheckCircle2 size={17} /></span>
                  <div className="min-w-0 flex-1"><p className="truncate text-sm font-semibold text-ink">{scan.name}</p><p className="truncate font-mono text-[10px] text-ink/45">{scan.assetTag} · {scan.location}</p></div>
                  <div className="shrink-0 text-right"><p className="text-[11px] font-medium text-ink/65">{timeLabel(scan.scannedAt)}</p>{scan.assetId && <Link to={`/assets/${scan.assetId}`} className="text-[10px] font-semibold text-link hover:underline">View</Link>}</div>
                </div>)}
              </div>
            </Card>
          )}
        </div>

        <aside className="space-y-4">
          <Card className="p-5 shadow-card">
            <div className="mb-4 flex items-center justify-between">
              <div><p className="text-[10px] font-bold uppercase tracking-[.16em] text-link">Quick guide</p><h3 className="mt-1 font-display font-semibold text-ink">Three simple steps</h3></div>
              <CircleHelp size={19} className="text-ink/35" />
            </div>
            <div className="space-y-4">
              {guide.map((step, index) => {
                const Icon = step.icon;
                return <div key={step.title} className="flex gap-3">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-link" style={{ background: 'rgb(var(--th-surface-alt))' }}><Icon size={18} /></div>
                  <div className="pt-0.5"><p className="text-sm font-semibold text-ink">{index + 1}. {step.title}</p><p className="mt-1 text-xs leading-5 text-ink/55">{step.text}</p></div>
                </div>;
              })}
            </div>
          </Card>

          <Card className="overflow-hidden p-0 shadow-card">
            <div className="border-b px-5 py-4" style={{ borderColor: 'rgb(var(--th-border))' }}>
              <div className="flex items-center gap-2"><Activity size={16} className="text-link" /><h3 className="text-sm font-semibold text-ink">Scan integrity</h3></div>
              <p className="mt-1 text-xs text-ink/50">Every successful lookup is recorded against the asset.</p>
            </div>
            <div className="space-y-3 p-5">
              <div className="flex items-start gap-2.5"><ShieldCheck size={16} className="mt-0.5 shrink-0 text-emerald-600" /><div><p className="text-xs font-semibold text-ink">Secure asset lookup</p><p className="mt-0.5 text-[11px] leading-5 text-ink/50">The QR token is verified against your organisation’s asset register.</p></div></div>
              <div className="flex items-start gap-2.5"><MapPin size={16} className="mt-0.5 shrink-0 text-link" /><div><p className="text-xs font-semibold text-ink">Location-aware tracking</p><p className="mt-0.5 text-[11px] leading-5 text-ink/50">A checkpoint is optional. Without one, the asset’s current location is left unchanged.</p></div></div>
              <div className="flex items-start gap-2.5"><Clock3 size={16} className="mt-0.5 shrink-0 text-link" /><div><p className="text-xs font-semibold text-ink">Auditable activity</p><p className="mt-0.5 text-[11px] leading-5 text-ink/50">The scan event is saved with its time and signed-in staff account.</p></div></div>
            </div>
          </Card>

          <div className="rounded-xl border p-4" style={{ borderColor: 'rgb(var(--th-border))', background: 'rgb(var(--th-surface-alt))' }}>
            <p className="text-xs font-semibold text-ink">Camera tip</p>
            <p className="mt-1 text-xs leading-5 text-ink/55">For the fastest scan, use good lighting, keep the QR label flat, and hold your device steady until the code is recognised.</p>
            <div className="mt-3 flex items-center gap-1.5 text-[10px] font-semibold text-ink/45"><Camera size={12} /> Camera access requires a secure HTTPS connection.</div>
          </div>
        </aside>
      </div>
    </div>
  );
}
