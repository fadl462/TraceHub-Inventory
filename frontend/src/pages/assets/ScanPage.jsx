import { useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Html5Qrcode } from 'html5-qrcode';
import toast from 'react-hot-toast';
import { ScanLine, MapPin, CheckCircle2, Keyboard, ShieldCheck, Camera, QrCode, ArrowRight, CircleHelp } from 'lucide-react';
import client from '../../api/client';
import { Card, Button, Select, Badge, statusTone } from '../../components/ui';

const steps = [
  { icon: QrCode, title: 'Find the asset code', text: 'Use the QR label attached to the asset.' },
  { icon: Camera, title: 'Scan or enter the code', text: 'Use your camera or paste the asset token.' },
  { icon: MapPin, title: 'Record its movement', text: 'Choose a checkpoint to update its location.' },
];

export default function ScanPage() {
  const { t } = useTranslation();
  const [searchParams] = useSearchParams();
  const [scanning, setScanning] = useState(false);
  const [manualToken, setManualToken] = useState('');
  const [locations, setLocations] = useState([]);
  const [locationId, setLocationId] = useState('');
  const [result, setResult] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const scannerRef = useRef(null);
  const containerId = 'th-qr-reader';

  useEffect(() => {
    client.get('/locations').then(({ data }) => setLocations(data.locations || [])).catch(() => {});
    const incomingToken = searchParams.get('token');
    if (incomingToken) submitScan(incomingToken);
    return () => stopScanner();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const stopScanner = () => {
    if (scannerRef.current) {
      scannerRef.current.stop().catch(() => {});
      scannerRef.current = null;
    }
    setScanning(false);
  };

  const extractToken = (decodedText) => decodedText.split('/').filter(Boolean).pop();
  const handleScanSuccess = async (decodedText) => {
    stopScanner();
    await submitScan(extractToken(decodedText));
  };

  const startScanner = async () => {
    setResult(null);
    try {
      const scanner = new Html5Qrcode(containerId);
      scannerRef.current = scanner;
      setScanning(true);
      await scanner.start({ facingMode: 'environment' }, { fps: 10, qrbox: { width: 250, height: 250 } }, handleScanSuccess, () => {});
    } catch (err) {
      toast.error(t('scan.cameraAccessError'));
      setScanning(false);
      scannerRef.current = null;
    }
  };

  const submitScan = async (qrToken) => {
    if (!qrToken?.trim() || submitting) return;
    setSubmitting(true);
    try {
      const { data } = await client.post('/locations/scan', {
        qrToken: qrToken.trim(), locationId: locationId || undefined, eventType: 'scan_in',
      });
      setResult(data.asset);
      setManualToken('');
      toast.success(t('scan.scanRecorded'));
    } catch (err) {
      toast.error(err.response?.data?.error || t('scan.scanFailed'));
    } finally { setSubmitting(false); }
  };

  return (
    <div className="space-y-5">
      <section className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-[#102b50] via-[#174477] to-[#10233f] p-5 sm:p-7 text-white shadow-lg">
        <div className="pointer-events-none absolute -right-10 -top-24 h-72 w-72 rounded-full border border-white/10" />
        <div className="pointer-events-none absolute -right-2 -top-16 h-56 w-56 rounded-full border border-white/10" />
        <div className="pointer-events-none absolute right-12 top-8 h-36 w-36 rounded-full border border-emerald-300/20" />
        <div className="absolute right-16 top-14 h-2 w-2 rounded-full bg-emerald-300 shadow-[0_0_18px_5px_rgba(110,231,183,.45)] animate-pulse" />
        <div className="relative max-w-2xl">
          <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3 py-1 text-[11px] font-semibold uppercase tracking-[.16em] text-blue-100">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-300" /> Asset intelligence · live scan
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">{t('scan.title')}</h1>
          <p className="mt-2 max-w-xl text-sm leading-6 text-blue-100/85">{t('scan.subtitle')}</p>
          <div className="mt-5 flex flex-wrap gap-2 text-xs text-blue-50/90">
            <span className="rounded-lg border border-white/15 bg-white/10 px-3 py-2"><ShieldCheck size={14} className="mr-1.5 inline" /> Secure asset lookup</span>
            <span className="rounded-lg border border-white/15 bg-white/10 px-3 py-2"><MapPin size={14} className="mr-1.5 inline" /> Optional checkpoint update</span>
          </div>
        </div>
      </section>

      <div className="grid gap-5 xl:grid-cols-[1.25fr_.75fr]">
        <div className="space-y-5">
          <Card className="overflow-hidden p-0">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-primary-100 px-5 py-4">
              <div>
                <p className="font-semibold text-ink">Scan an asset</p>
                <p className="mt-0.5 text-xs text-ink/50">Position the QR code inside the frame.</p>
              </div>
              <Badge tone="info">Camera ready</Badge>
            </div>
            <div className="p-5">
              <Select label={t('scan.checkpointLabel')} value={locationId} onChange={(e) => setLocationId(e.target.value)}>
                <option value="">{t('scan.dontUpdateLocation')}</option>
                {locations.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}
              </Select>
              <div className="relative mt-4 overflow-hidden rounded-xl border border-primary-100 bg-[#0b1b30] p-3">
                <div id={containerId} className="flex min-h-[260px] items-center justify-center overflow-hidden rounded-lg">
                  {!scanning && (
                    <div className="py-8 text-center text-white/75">
                      <div className="mx-auto mb-3 flex h-16 w-16 items-center justify-center rounded-2xl border border-white/15 bg-white/10"><ScanLine size={30} /></div>
                      <p className="text-sm font-semibold text-white">Camera preview</p>
                      <p className="mt-1 text-xs text-white/50">Start scanning to activate your camera.</p>
                    </div>
                  )}
                </div>
                {scanning && <div className="pointer-events-none absolute inset-x-8 top-1/2 h-px animate-pulse bg-emerald-300/80 shadow-[0_0_12px_2px_rgba(110,231,183,.6)]" />}
              </div>
              <div className="mt-4 flex flex-wrap gap-2">
                {!scanning ? (
                  <Button className="flex-1" onClick={startScanner}><ScanLine size={16} /> {t('scan.startCameraScan')}</Button>
                ) : (
                  <Button variant="outline" className="flex-1" onClick={stopScanner}>Stop scanning</Button>
                )}
              </div>
            </div>
          </Card>

          <Card className="p-5">
            <div className="mb-3 flex items-center gap-2"><Keyboard size={17} className="text-link" /><h3 className="font-semibold text-ink">{t('scan.enterCodeManually')}</h3></div>
            <div className="flex flex-col gap-2 sm:flex-row">
              <input
                className="min-w-0 flex-1 rounded-lg border border-primary-100 px-3.5 py-2.5 text-sm focus-ring"
                placeholder={t('scan.pasteTokenPlaceholder')}
                value={manualToken} onChange={(e) => setManualToken(e.target.value)}
                onKeyDown={(e) => { if (e.key === 'Enter') submitScan(manualToken); }}
              />
              <Button disabled={!manualToken.trim() || submitting} onClick={() => submitScan(manualToken)}>{submitting ? 'Checking…' : t('scan.submit')} <ArrowRight size={15} /></Button>
            </div>
          </Card>

          {result && (
            <Card className="border-emerald-300/50 bg-emerald-50/60 p-5">
              <div className="flex items-start gap-3">
                <CheckCircle2 className="mt-0.5 shrink-0 text-emerald-600" size={22} />
                <div className="min-w-0 flex-1">
                  <p className="font-semibold text-ink">Asset located</p>
                  <p className="mt-1 font-semibold text-ink">{result.name}</p>
                  <p className="font-mono text-xs text-ink/55">{result.assetTag}</p>
                  <div className="mt-2 flex flex-wrap items-center gap-2">
                    <Badge tone={statusTone(result.status)}>{result.status}</Badge>
                    {result.Location && <span className="flex items-center gap-1 text-xs text-ink/60"><MapPin size={12} />{result.Location.name}</span>}
                  </div>
                </div>
              </div>
            </Card>
          )}
        </div>

        <aside className="space-y-4">
          <Card className="p-5">
            <div className="mb-4 flex items-center justify-between">
              <div><p className="text-xs font-semibold uppercase tracking-[.15em] text-link">Quick guide</p><h3 className="mt-1 font-semibold text-ink">Three simple steps</h3></div>
              <CircleHelp size={19} className="text-ink/35" />
            </div>
            <div className="space-y-4">
              {steps.map((step, index) => {
                const Icon = step.icon;
                return <div key={step.title} className="flex gap-3">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-primary-50 text-link"><Icon size={17} /></div>
                  <div><p className="text-sm font-semibold text-ink">{index + 1}. {step.title}</p><p className="mt-0.5 text-xs leading-5 text-ink/55">{step.text}</p></div>
                </div>;
              })}
            </div>
          </Card>
          <div className="rounded-xl border border-primary-100 bg-primary-50/60 p-4">
            <p className="text-xs font-semibold text-ink">Good to know</p>
            <p className="mt-1 text-xs leading-5 text-ink/60">A successful scan records an asset event. Choose a checkpoint first if you also want to update where the asset is located.</p>
          </div>
        </aside>
      </div>
    </div>
  );
}
