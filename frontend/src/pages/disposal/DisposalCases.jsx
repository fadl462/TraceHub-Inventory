import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import toast from 'react-hot-toast';
import {
  Trash2, ArrowRight, CheckCircle2, XCircle, ShieldCheck, Clock3,
  Recycle, Sparkles, Search, CalendarDays, ChevronRight, CircleDot,
  ClipboardCheck, Wallet, RefreshCw,
} from 'lucide-react';
import client from '../../api/client';
import { Card, Badge, Spinner, EmptyState, Select, Button } from '../../components/ui';
import { formatMoney } from '../../utils/formatMoney';

const STAGE_KEYS = {
  flagged: 'stageFlagged',
  manager_review: 'stageManagerReview',
  finance_review: 'stageFinanceReview',
  approved: 'stageApproved',
  auctioning: 'stageAuctioning',
  selling: 'stageSelling',
  donating: 'stageDonating',
  scrapping: 'stageScrapping',
  recycling: 'stageRecycling',
  disposed: 'stageDisposed',
  rejected: 'stageRejected',
};
const STAGE_TONE = {
  flagged: 'warning', manager_review: 'info', finance_review: 'info',
  approved: 'success', auctioning: 'default', selling: 'default',
  donating: 'default', scrapping: 'default', recycling: 'default',
  disposed: 'success', rejected: 'danger',
};
const NEXT_STEP_KEYS = {
  flagged: [{ to: 'manager_review', labelKey: 'nextStepManagerReview' }],
  manager_review: [{ to: 'finance_review', labelKey: 'nextStepFinanceReview' }],
  finance_review: [{ to: 'approved', labelKey: 'nextStepApprove' }],
  approved: [
    { to: 'auctioning', labelKey: 'nextStepAuction' },
    { to: 'selling', labelKey: 'nextStepSell' },
    { to: 'donating', labelKey: 'nextStepDonate' },
    { to: 'scrapping', labelKey: 'nextStepScrap' },
    { to: 'recycling', labelKey: 'nextStepRecycle' },
  ],
  auctioning: [{ to: 'disposed', labelKey: 'nextStepMarkDisposed' }],
  selling: [{ to: 'disposed', labelKey: 'nextStepMarkDisposed' }],
  donating: [{ to: 'disposed', labelKey: 'nextStepMarkDisposed' }],
  scrapping: [{ to: 'disposed', labelKey: 'nextStepMarkDisposed' }],
  recycling: [{ to: 'disposed', labelKey: 'nextStepMarkDisposed' }],
};

const CORE_STAGES = [
  { key: 'flagged', label: 'Flagged' },
  { key: 'manager_review', label: 'Manager review' },
  { key: 'finance_review', label: 'Finance review' },
  { key: 'approved', label: 'Approved' },
  { key: 'disposed', label: 'Disposed' },
];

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
  const [search, setSearch] = useState('');
  const [saleAmount, setSaleAmount] = useState({});

  const load = async () => {
    setLoading(true);
    try {
      const { data } = await client.get('/disposal-cases', { params: filter ? { status: filter } : {} });
      setCases(data.cases || []);
    } catch (err) {
      toast.error(err.response?.data?.error || 'Could not load disposal cases');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, [filter]);

  const transition = async (id, toStatus) => {
    const payload = { toStatus };
    if (toStatus === 'disposed' && saleAmount[id]) payload.finalSaleAmount = Number(saleAmount[id]);
    try {
      await client.post(`/disposal-cases/${id}/transition`, payload);
      toast.success(t('disposal.movedTo', { stage: stageLabel(toStatus) }));
      load();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Failed to update');
    }
  };

  const reject = async (id) => {
    const reason = prompt('Reason for rejecting this disposal case?');
    if (reason === null) return;
    if (!reason.trim()) {
      toast.error('Please provide a reason for rejection.');
      return;
    }
    try {
      await client.post(`/disposal-cases/${id}/transition`, { toStatus: 'rejected', rejectionReason: reason.trim() });
      toast.success('Case rejected');
      load();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Failed to reject');
    }
  };

  const visibleCases = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return cases;
    return cases.filter((c) => [
      c.Asset?.name, c.Asset?.assetTag, c.initiatedBy?.firstName,
      c.initiatedBy?.lastName, c.engineRecommendation, c.status,
    ].filter(Boolean).join(' ').toLowerCase().includes(q));
  }, [cases, search]);

  const activeCount = cases.filter((c) => !['disposed', 'rejected'].includes(c.status)).length;
  const reviewCount = cases.filter((c) => ['flagged', 'manager_review', 'finance_review'].includes(c.status)).length;
  const completedCount = cases.filter((c) => c.status === 'disposed').length;
  const demoMode = !loading && cases.length === 0 && !filter && !search;

  const kpis = [
    { label: 'Total cases', value: cases.length, note: 'All recorded cases', icon: Trash2, tone: 'blue' },
    { label: 'In progress', value: activeCount, note: 'Awaiting next action', icon: Clock3, tone: 'amber' },
    { label: 'Need review', value: reviewCount, note: 'Approval checkpoints', icon: ShieldCheck, tone: 'violet' },
    { label: 'Completed', value: completedCount, note: 'Successfully disposed', icon: CheckCircle2, tone: 'green' },
  ];

  return (
    <div className="space-y-5 pb-3">
      <section className="relative isolate overflow-hidden rounded-2xl bg-gradient-to-br from-[#102b50] via-[#174477] to-[#10233f] p-5 text-white shadow-[0_14px_35px_rgba(15,39,72,.16)] sm:p-7">
        <div className="pointer-events-none absolute -right-12 -top-28 h-72 w-72 rounded-full border border-white/[.08]" />
        <div className="pointer-events-none absolute right-5 -top-16 h-56 w-56 rounded-full border border-emerald-300/[.15]" />
        <div className="pointer-events-none absolute right-16 top-8 h-36 w-36 rounded-full border border-emerald-300/[.14]" />
        <div className="pointer-events-none absolute right-[6.8rem] top-[4.4rem] h-2 w-2 rounded-full bg-emerald-300 shadow-[0_0_18px_5px_rgba(110,231,183,.45)] animate-pulse" />
        <div className="relative flex flex-wrap items-end justify-between gap-5">
          <div className="max-w-2xl">
            <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3 py-1 text-[10px] font-bold uppercase tracking-[.17em] text-blue-100">
              <Recycle size={13} /> Asset lifecycle · governance
            </div>
            <h1 className="text-2xl font-bold tracking-tight sm:text-[30px]">{t('disposal.title')}</h1>
            <p className="mt-2 max-w-xl text-sm leading-6 text-blue-100/85">{t('disposal.subtitle')}</p>
            <div className="mt-5 flex flex-wrap items-center gap-2 text-[11px] font-medium text-blue-100/80">
              <span className="rounded-full border border-white/15 bg-white/[.07] px-3 py-1.5">Structured approvals</span>
              <span className="rounded-full border border-white/15 bg-white/[.07] px-3 py-1.5">Auditable decisions</span>
              <span className="rounded-full border border-white/15 bg-white/[.07] px-3 py-1.5">Asset lifecycle control</span>
            </div>
          </div>
          <div className="min-w-[145px] rounded-xl border border-white/15 bg-white/[.09] px-4 py-3 backdrop-blur-md">
            <p className="text-[10px] font-semibold uppercase tracking-[.16em] text-blue-100/70">Workflow stages</p>
            <p className="mt-1 text-2xl font-bold">11 <span className="text-xs font-medium text-blue-100/70">stages</span></p>
            <p className="mt-1 text-[10px] text-blue-100/65">From flagging to closure</p>
          </div>
        </div>
      </section>

      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        {kpis.map((item) => {
          const Icon = item.icon;
          const tones = {
            blue: 'bg-blue-500/10 text-blue-600 dark:text-blue-300',
            amber: 'bg-amber-500/10 text-amber-600 dark:text-amber-300',
            violet: 'bg-violet-500/10 text-violet-600 dark:text-violet-300',
            green: 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-300',
          };
          return (
            <Card key={item.label} className="group relative overflow-hidden p-4 transition-all duration-200 hover:-translate-y-0.5 hover:shadow-lg sm:p-5">
              <div className="absolute -right-7 -top-8 h-24 w-24 rounded-full bg-primary-50/70 opacity-70 transition-transform duration-300 group-hover:scale-125 dark:bg-white/[.03]" />
              <div className="relative flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-ink/55">{item.label}</span>
                <span className={`rounded-xl p-2.5 ${tones[item.tone]}`}><Icon size={17} /></span>
              </div>
              <p className="relative mt-3 text-[28px] font-bold leading-none tracking-tight text-ink">{item.value}</p>
              <p className="relative mt-2 text-[11px] text-ink/45">{item.note}</p>
            </Card>
          );
        })}
      </div>

      <Card className="overflow-hidden p-0">
        <div className="border-b border-primary-100/80 px-5 py-4 sm:px-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="flex items-center gap-2">
                <span className="rounded-lg bg-primary-50 p-2 text-link"><ClipboardCheck size={16} /></span>
                <h2 className="text-base font-bold text-ink">Disposal register</h2>
                <span className="rounded-full bg-primary-50 px-2 py-0.5 text-[10px] font-bold text-ink/55">{cases.length}</span>
              </div>
              <p className="mt-2 text-xs text-ink/50">Review cases, monitor approvals and manage each asset's disposal journey.</p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative">
                <Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink/35" />
                <input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search asset or owner..."
                  aria-label="Search disposal cases"
                  className="h-10 w-[210px] rounded-xl border border-primary-100 bg-transparent pl-9 pr-3 text-xs text-ink outline-none transition focus:border-link focus:ring-2 focus:ring-link/10"
                />
              </div>
              <Select value={filter} onChange={(e) => setFilter(e.target.value)} className="h-10 w-40">
                <option value="">{t('disposal.allStages')}</option>
                {Object.keys(STAGE_KEYS).map((k) => <option key={k} value={k}>{stageLabel(k)}</option>)}
              </Select>
              <Button variant="outline" onClick={load} className="!h-10 !px-3" aria-label="Refresh disposal cases">
                <RefreshCw size={14} />
              </Button>
            </div>
          </div>
        </div>

        <div className="hidden grid-cols-[minmax(220px,1.5fr)_minmax(150px,1fr)_minmax(130px,.8fr)_minmax(210px,1.3fr)] gap-4 border-b border-primary-100 bg-primary-50/50 px-6 py-3 text-[10px] font-bold uppercase tracking-[.12em] text-ink/45 lg:grid">
          <span>Asset / case</span><span>Opened by</span><span>Current stage</span><span>Next action</span>
        </div>

        {loading ? (
          <div className="flex justify-center py-16"><Spinner size={28} /></div>
        ) : visibleCases.length === 0 ? (
          <div className="p-5 sm:p-6">
            {cases.length === 0 ? (
              <EmptyState icon={Trash2} title={t('disposal.noCases')} description={t('disposal.noCasesDesc')} />
            ) : (
              <div className="py-10 text-center">
                <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-primary-50 text-ink/40"><Search size={20} /></div>
                <p className="mt-3 text-sm font-semibold text-ink">No matching disposal cases</p>
                <p className="mt-1 text-xs text-ink/45">Try another asset name, owner or workflow stage.</p>
              </div>
            )}

            {demoMode && (
              <div className="mt-6 rounded-2xl border border-dashed border-primary-200 bg-gradient-to-br from-primary-50/70 to-white/50 p-4 sm:p-5 dark:from-white/[.035] dark:to-white/[.015]">
                <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-sm font-bold text-ink"><Sparkles size={16} className="text-link" /> Example workflow preview</div>
                  <Badge tone="info">Illustrative only</Badge>
                </div>
                <div className="mb-4 hidden items-center gap-1 md:flex">
                  {CORE_STAGES.map((stage, index) => (
                    <div key={stage.key} className="flex min-w-0 flex-1 items-center">
                      <div className="flex min-w-0 items-center gap-2">
                        <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-primary-200 bg-white text-[10px] font-bold text-link dark:bg-slate-900">{index + 1}</span>
                        <span className="truncate text-[10px] font-semibold text-ink/55">{stage.label}</span>
                      </div>
                      {index < CORE_STAGES.length - 1 && <span className="mx-2 h-px flex-1 bg-primary-200" />}
                    </div>
                  ))}
                </div>
                <div className="grid gap-3 lg:grid-cols-3">
                  {DEMO_CASES.map((item) => (
                    <div key={item.id} className="rounded-xl border border-primary-100 bg-white/80 p-4 shadow-sm dark:bg-slate-900/50">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono text-[10px] font-semibold text-ink/40">{item.assetTag}</span>
                        <Badge tone={STAGE_TONE[item.status]}>{stageLabel(item.status)}</Badge>
                      </div>
                      <p className="mt-3 text-sm font-bold text-ink">{item.assetName}</p>
                      <p className="mt-1 min-h-[32px] text-xs leading-5 text-ink/55">{item.reason}</p>
                      <div className="mt-4 flex items-center justify-between border-t border-primary-100 pt-3 text-[10px] text-ink/45">
                        <span className="font-semibold">Readiness <strong className="text-ink">{item.score}/100</strong></span>
                        <span className="inline-flex items-center gap-1"><CalendarDays size={11} /> {item.date}</span>
                      </div>
                    </div>
                  ))}
                </div>
                <p className="mt-4 text-[10px] leading-5 text-ink/45">These examples are presentation-only. They are not saved records, do not affect totals and cannot be actioned. Actual cases will appear here when created from an asset.</p>
              </div>
            )}
          </div>
        ) : (
          <div className="divide-y divide-primary-100/70">
            {visibleCases.map((c) => {
              const nextSteps = NEXT_STEP_KEYS[c.status] || [];
              const isFinal = c.status === 'disposed' || c.status === 'rejected';
              return (
                <div key={c.id} className="group px-5 py-5 transition-colors hover:bg-primary-50/25 sm:px-6">
                  <div className="grid gap-4 lg:grid-cols-[minmax(220px,1.5fr)_minmax(150px,1fr)_minmax(130px,.8fr)_minmax(210px,1.3fr)] lg:items-start lg:gap-4">
                    <div className="min-w-0">
                      <Link to={`/assets/${c.assetId}`} className="font-bold text-ink transition-colors hover:text-link">{c.Asset?.name || 'Unnamed asset'}</Link>
                      <p className="mt-1 font-mono text-[10px] text-ink/45">{c.Asset?.assetTag || 'Asset tag unavailable'}</p>
                      {c.engineRecommendation && (
                        <p className="mt-2 inline-flex items-center gap-1.5 rounded-lg bg-primary-50 px-2 py-1 text-[10px] text-ink/65">
                          <Sparkles size={11} className="text-link" /> {c.engineRecommendation} · {c.engineScore}{t('disposal.readinessSuffix')}
                        </p>
                      )}
                    </div>
                    <div className="text-xs text-ink/60">
                      <p className="font-semibold text-ink">{c.initiatedBy ? `${c.initiatedBy.firstName} ${c.initiatedBy.lastName}` : t('disposal.system')}</p>
                      <p className="mt-1 text-[10px] text-ink/40">{t('disposal.openedBy')} · {new Date(c.createdAt).toLocaleDateString()}</p>
                    </div>
                    <div><Badge tone={STAGE_TONE[c.status]}>{stageLabel(c.status)}</Badge></div>
                    <div className="min-w-0">
                      {!isFinal ? (
                        <div className="flex flex-wrap items-center gap-2">
                          {c.status === 'approved' && nextSteps.length > 0 && <p className="w-full text-[10px] font-semibold text-ink/50">{t('disposal.chooseDisposalMethod')}</p>}
                          {nextSteps.map((step) => (
                            <Button key={step.to} variant="outline" onClick={() => transition(c.id, step.to)} className="!px-2.5 !py-1.5 !text-[10px]">
                              {t(`disposal.${step.labelKey}`)} <ArrowRight size={12} />
                            </Button>
                          ))}
                          {['auctioning', 'selling', 'donating', 'scrapping', 'recycling'].includes(c.status) && (
                            <div className="flex w-full max-w-[260px] items-center gap-2">
                              <Wallet size={14} className="shrink-0 text-ink/35" />
                              <input type="number" min="0" placeholder={t('disposal.finalSaleAmountPlaceholder')} value={saleAmount[c.id] || ''} onChange={(e) => setSaleAmount({ ...saleAmount, [c.id]: e.target.value })} className="h-9 min-w-0 flex-1 rounded-lg border border-primary-100 bg-transparent px-2.5 text-xs text-ink outline-none focus:border-link" />
                            </div>
                          )}
                          {['flagged', 'manager_review', 'finance_review'].includes(c.status) && (
                            <button onClick={() => reject(c.id)} className="inline-flex items-center gap-1 px-2 py-1.5 text-[10px] font-semibold text-red-600 transition hover:text-red-700"><XCircle size={12} /> {t('disposal.reject')}</button>
                          )}
                        </div>
                      ) : c.status === 'disposed' ? (
                        <p className="flex items-center gap-1.5 text-[11px] font-medium text-emerald-600"><CheckCircle2 size={13} /> {t('disposal.disposedOn')} {new Date(c.disposedAt).toLocaleDateString()}{c.finalSaleAmount != null && ` — ${c.finalSaleCurrency || ''} ${formatMoney(c.finalSaleAmount)}`}</p>
                      ) : (
                        <p className="text-[11px] text-red-600">{t('disposal.rejectedLabel')} {c.rejectionReason || '—'}</p>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
        {!loading && cases.length > 0 && (
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-primary-100 bg-primary-50/30 px-5 py-3 text-[10px] text-ink/45 sm:px-6">
            <span>Showing {visibleCases.length} of {cases.length} recorded {cases.length === 1 ? 'case' : 'cases'}</span>
            <span className="inline-flex items-center gap-1"><CircleDot size={10} className="text-emerald-500" /> Live register</span>
          </div>
        )}
      </Card>
    </div>
  );
}
