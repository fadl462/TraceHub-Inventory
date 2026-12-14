import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import toast from 'react-hot-toast';
import { Trash2, ArrowRight, CheckCircle2, XCircle, ShieldCheck, Clock3, Recycle, Sparkles } from 'lucide-react';
import client from '../../api/client';
import { Card, Badge, Spinner, EmptyState, Select, Button } from '../../components/ui';
import { formatMoney } from '../../utils/formatMoney';

const STAGE_KEYS = {
  flagged: 'stageFlagged', manager_review: 'stageManagerReview', finance_review: 'stageFinanceReview',
  approved: 'stageApproved', auctioning: 'stageAuctioning', selling: 'stageSelling', donating: 'stageDonating',
  scrapping: 'stageScrapping', recycling: 'stageRecycling', disposed: 'stageDisposed', rejected: 'stageRejected',
};
const STAGE_TONE = {
  flagged: 'warning', manager_review: 'info', finance_review: 'info', approved: 'success',
  auctioning: 'default', selling: 'default', donating: 'default', scrapping: 'default', recycling: 'default',
  disposed: 'success', rejected: 'danger',
};
const NEXT_STEP_KEYS = {
  flagged: [{ to: 'manager_review', labelKey: 'nextStepManagerReview' }],
  manager_review: [{ to: 'finance_review', labelKey: 'nextStepFinanceReview' }],
  finance_review: [{ to: 'approved', labelKey: 'nextStepApprove' }],
  approved: [
    { to: 'auctioning', labelKey: 'nextStepAuction' }, { to: 'selling', labelKey: 'nextStepSell' },
    { to: 'donating', labelKey: 'nextStepDonate' }, { to: 'scrapping', labelKey: 'nextStepScrap' }, { to: 'recycling', labelKey: 'nextStepRecycle' },
  ],
  auctioning: [{ to: 'disposed', labelKey: 'nextStepMarkDisposed' }],
  selling: [{ to: 'disposed', labelKey: 'nextStepMarkDisposed' }],
  donating: [{ to: 'disposed', labelKey: 'nextStepMarkDisposed' }],
  scrapping: [{ to: 'disposed', labelKey: 'nextStepMarkDisposed' }],
  recycling: [{ to: 'disposed', labelKey: 'nextStepMarkDisposed' }],
};

const DEMO_CASES = [
  { id: 'demo-1', assetName: 'Dell Latitude 5420', assetTag: 'TH-DEMO-001', status: 'flagged', reason: 'Age and declining performance', score: 92, date: '14 Dec 2026' },
  { id: 'demo-2', assetName: 'HP LaserJet Pro M404', assetTag: 'TH-DEMO-002', status: 'manager_review', reason: 'Repeated maintenance incidents', score: 84, date: '12 Dec 2026' },
  { id: 'demo-3', assetName: 'Toyota Hilux 2.4D', assetTag: 'TH-DEMO-003', status: 'approved', reason: 'Replacement programme', score: 78, date: '09 Dec 2026' },
];

export default function DisposalCases() {
  const { t } = useTranslation();
  const stageLabel = (status) => t(`disposal.${STAGE_KEYS[status]}`);
  const [cases, setCases] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState('');
  const [saleAmount, setSaleAmount] = useState({});

  const load = async () => {
    setLoading(true);
    try {
      const { data } = await client.get('/disposal-cases', { params: filter ? { status: filter } : {} });
      setCases(data.cases || []);
    } catch (err) {
      toast.error(err.response?.data?.error || 'Could not load disposal cases');
    } finally { setLoading(false); }
  };
  useEffect(() => { load(); }, [filter]);

  const transition = async (id, toStatus) => {
    const payload = { toStatus };
    if (toStatus === 'disposed' && saleAmount[id]) payload.finalSaleAmount = Number(saleAmount[id]);
    try {
      await client.post(`/disposal-cases/${id}/transition`, payload);
      toast.success(t('disposal.movedTo', { stage: stageLabel(toStatus) }));
      load();
    } catch (err) { toast.error(err.response?.data?.error || 'Failed to update'); }
  };

  const reject = async (id) => {
    const reason = prompt('Reason for rejecting this disposal case?');
    if (reason === null) return;
    try {
      await client.post(`/disposal-cases/${id}/transition`, { toStatus: 'rejected', rejectionReason: reason });
      toast.success('Case rejected');
      load();
    } catch (err) { toast.error(err.response?.data?.error || 'Failed to reject'); }
  };

  const activeCount = cases.filter((c) => !['disposed', 'rejected'].includes(c.status)).length;
  const reviewCount = cases.filter((c) => ['flagged', 'manager_review', 'finance_review'].includes(c.status)).length;
  const completedCount = cases.filter((c) => c.status === 'disposed').length;
  const demoMode = !loading && cases.length === 0 && !filter;

  return (
    <div className="space-y-5">
      <section className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-[#102b50] via-[#174477] to-[#10233f] p-5 sm:p-7 text-white shadow-lg">
        <div className="pointer-events-none absolute -right-8 -top-20 h-64 w-64 rounded-full border border-white/10" />
        <div className="pointer-events-none absolute right-8 -top-12 h-48 w-48 rounded-full border border-emerald-300/20" />
        <div className="absolute right-16 top-12 h-2 w-2 rounded-full bg-emerald-300 shadow-[0_0_18px_5px_rgba(110,231,183,.4)] animate-pulse" />
        <div className="relative flex flex-wrap items-end justify-between gap-4">
          <div className="max-w-2xl">
            <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3 py-1 text-[11px] font-semibold uppercase tracking-[.16em] text-blue-100"><Recycle size={13} /> Asset lifecycle · governance</div>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">{t('disposal.title')}</h1>
            <p className="mt-2 max-w-xl text-sm leading-6 text-blue-100/85">{t('disposal.subtitle')}</p>
          </div>
          <div className="rounded-xl border border-white/15 bg-white/10 px-4 py-3 backdrop-blur-sm">
            <p className="text-[10px] uppercase tracking-[.16em] text-blue-100/70">Workflow stages</p>
            <p className="mt-1 text-2xl font-bold">11 <span className="text-xs font-medium text-blue-100/70">stages</span></p>
          </div>
        </div>
      </section>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[
          { label: 'Total cases', value: cases.length, icon: Trash2, tone: 'text-blue-500', note: 'All recorded cases' },
          { label: 'In progress', value: activeCount, icon: Clock3, tone: 'text-amber-500', note: 'Awaiting next action' },
          { label: 'Need review', value: reviewCount, icon: ShieldCheck, tone: 'text-violet-500', note: 'Approval checkpoints' },
          { label: 'Completed', value: completedCount, icon: CheckCircle2, tone: 'text-emerald-500', note: 'Successfully disposed' },
        ].map((item) => {
          const Icon = item.icon;
          return <Card key={item.label} className="p-4 sm:p-5">
            <div className="flex items-center justify-between"><span className="text-xs font-medium text-ink/55">{item.label}</span><span className={`rounded-xl bg-primary-50 p-2 ${item.tone}`}><Icon size={17} /></span></div>
            <p className="mt-3 text-2xl font-bold tracking-tight text-ink">{item.value}</p>
            <p className="mt-1 text-[11px] text-ink/45">{item.note}</p>
          </Card>;
        })}
      </div>

      <Card className="overflow-hidden p-0">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-primary-100 px-5 py-4">
          <div><h2 className="font-semibold text-ink">Disposal register</h2><p className="mt-0.5 text-xs text-ink/50">Review cases and move each item through its approval journey.</p></div>
          <div className="flex items-center gap-2">
            <span className="hidden text-xs text-ink/45 sm:inline">Filter stage</span>
            <Select value={filter} onChange={(e) => setFilter(e.target.value)} className="w-48">
              <option value="">{t('disposal.allStages')}</option>
              {Object.keys(STAGE_KEYS).map((k) => <option key={k} value={k}>{stageLabel(k)}</option>)}
            </Select>
          </div>
        </div>
        {loading ? <div className="flex justify-center py-16"><Spinner size={28} /></div> : cases.length === 0 ? (
          <div className="p-5">
            <EmptyState icon={Trash2} title={t('disposal.noCases')} description={t('disposal.noCasesDesc')} />
            {demoMode && <div className="mt-5 rounded-xl border border-dashed border-primary-200 bg-primary-50/40 p-4">
              <div className="mb-3 flex items-center justify-between gap-2"><div className="flex items-center gap-2 text-sm font-semibold text-ink"><Sparkles size={15} className="text-link" /> Example workflow preview</div><Badge tone="info">Illustrative only</Badge></div>
              <div className="grid gap-3 lg:grid-cols-3">
                {DEMO_CASES.map((item) => <div key={item.id} className="rounded-lg border border-primary-100 bg-white/70 p-3">
                  <div className="flex items-center justify-between gap-2"><span className="font-mono text-[10px] text-ink/45">{item.assetTag}</span><Badge tone={STAGE_TONE[item.status]}>{stageLabel(item.status)}</Badge></div>
                  <p className="mt-2 text-sm font-semibold text-ink">{item.assetName}</p><p className="mt-1 text-xs text-ink/55">{item.reason}</p>
                  <div className="mt-3 flex items-center justify-between text-[10px] text-ink/45"><span>Readiness {item.score}/100</span><span>{item.date}</span></div>
                </div>)}
              </div>
              <p className="mt-3 text-[10px] text-ink/45">These examples are not saved records. Real cases will appear here when created.</p>
            </div>}
          </div>
        ) : (
          <div className="divide-y divide-primary-50">
            {cases.map((c) => {
              const nextSteps = NEXT_STEP_KEYS[c.status] || [];
              const isFinal = c.status === 'disposed' || c.status === 'rejected';
              return <div key={c.id} className="p-5 transition-colors hover:bg-primary-50/20">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div><Link to={`/assets/${c.assetId}`} className="font-semibold text-ink hover:text-link">{c.Asset?.name}</Link><p className="font-mono text-[11px] text-ink/45">{c.Asset?.assetTag}</p>
                    {c.engineRecommendation && <p className="mt-2 text-xs text-ink/55">System recommendation: <span className="font-medium text-ink">{c.engineRecommendation}</span> · {c.engineScore}{t('disposal.readinessSuffix')}</p>}
                    <p className="mt-1 text-[11px] text-ink/40">{t('disposal.openedBy')} {c.initiatedBy ? `${c.initiatedBy.firstName} ${c.initiatedBy.lastName}` : t('disposal.system')} · {new Date(c.createdAt).toLocaleDateString()}</p>
                  </div>
                  <Badge tone={STAGE_TONE[c.status]}>{stageLabel(c.status)}</Badge>
                </div>
                {!isFinal && <div className="mt-4 flex flex-wrap items-center gap-2">
                  {c.status === 'approved' && nextSteps.length > 0 && <p className="w-full mb-1 text-xs text-ink/50">{t('disposal.chooseDisposalMethod')}</p>}
                  {nextSteps.map((step) => <Button key={step.to} variant="outline" onClick={() => transition(c.id, step.to)}>{t(`disposal.${step.labelKey}`)} <ArrowRight size={14} /></Button>)}
                  {['auctioning', 'selling', 'donating', 'scrapping', 'recycling'].includes(c.status) && <input type="number" placeholder={t('disposal.finalSaleAmountPlaceholder')} value={saleAmount[c.id] || ''} onChange={(e) => setSaleAmount({ ...saleAmount, [c.id]: e.target.value })} className="w-56 rounded-lg border border-primary-100 px-3 py-2 text-sm" />}
                  {['flagged', 'manager_review', 'finance_review'].includes(c.status) && <button onClick={() => reject(c.id)} className="ml-1 inline-flex items-center gap-1 text-xs text-red-600 hover:underline"><XCircle size={13} /> {t('disposal.reject')}</button>}
                </div>}
                {c.status === 'disposed' && <p className="mt-3 flex items-center gap-1 text-xs text-emerald-600"><CheckCircle2 size={13} /> {t('disposal.disposedOn')} {new Date(c.disposedAt).toLocaleDateString()}{c.finalSaleAmount != null && ` — ${c.finalSaleCurrency || ''} ${formatMoney(c.finalSaleAmount)}`}</p>}
                {c.status === 'rejected' && c.rejectionReason && <p className="mt-3 text-xs text-red-600">{t('disposal.rejectedLabel')} {c.rejectionReason}</p>}
              </div>;
            })}
          </div>
        )}
      </Card>
    </div>
  );
}
