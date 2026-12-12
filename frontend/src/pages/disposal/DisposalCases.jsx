import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import toast from 'react-hot-toast';
import { Trash2, ArrowRight, CheckCircle2, XCircle } from 'lucide-react';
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
      setCases(data.cases);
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
    } catch (err) {
      toast.error(err.response?.data?.error || 'Failed to update');
    }
  };

  const reject = async (id) => {
    const reason = prompt('Reason for rejecting this disposal case?');
    if (reason === null) return;
    try {
      await client.post(`/disposal-cases/${id}/transition`, { toStatus: 'rejected', rejectionReason: reason });
      toast.success('Case rejected');
      load();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Failed to reject');
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-xl font-bold text-ink flex items-center gap-2"><Trash2 size={20} className="text-link" /> {t('disposal.title')}</h1>
          <p className="text-sm text-ink/60 mt-0.5">{t('disposal.subtitle')}</p>
        </div>
        <Select value={filter} onChange={(e) => setFilter(e.target.value)} className="w-52">
          <option value="">{t('disposal.allStages')}</option>
          {Object.keys(STAGE_KEYS).map((k) => <option key={k} value={k}>{stageLabel(k)}</option>)}
        </Select>
      </div>

      <Card className="overflow-hidden">
        {loading ? (
          <div className="flex justify-center py-16"><Spinner size={28} /></div>
        ) : cases.length === 0 ? (
          <EmptyState
            icon={Trash2}
            title={t('disposal.noCases')}
            description={t('disposal.noCasesDesc')}
          />
        ) : (
          <div className="divide-y divide-primary-50">
            {cases.map((c) => {
              const nextSteps = NEXT_STEP_KEYS[c.status] || [];
              const isFinal = c.status === 'disposed' || c.status === 'rejected';
              return (
                <div key={c.id} className="p-5">
                  <div className="flex items-start justify-between gap-4 flex-wrap">
                    <div>
                      <Link to={`/assets/${c.assetId}`} className="font-medium text-ink hover:text-link">{c.Asset?.name}</Link>
                      <p className="text-xs text-ink/50 font-mono">{c.Asset?.assetTag}</p>
                      {c.engineRecommendation && (
                        <p className="text-xs text-ink/50 mt-1">{t('disposal.engineSaid')} <span className="font-medium">{c.engineRecommendation}</span> ({c.engineScore}{t('disposal.readinessSuffix')})</p>
                      )}
                      <p className="text-xs text-ink/40 mt-1">{t('disposal.openedBy')} {c.initiatedBy ? `${c.initiatedBy.firstName} ${c.initiatedBy.lastName}` : t('disposal.system')} \u00b7 {new Date(c.createdAt).toLocaleDateString()}</p>
                    </div>
                    <Badge tone={STAGE_TONE[c.status]}>{stageLabel(c.status)}</Badge>
                  </div>

                  {!isFinal && (
                    <div className="mt-3 flex flex-wrap items-center gap-2">
                      {c.status === 'approved' && nextSteps.length > 0 && (
                        <p className="text-xs text-ink/50 w-full mb-1">{t('disposal.chooseDisposalMethod')}</p>
                      )}
                      {nextSteps.map((step) => (
                        <Button key={step.to} variant="outline" onClick={() => transition(c.id, step.to)}>
                          {t(`disposal.${step.labelKey}`)} <ArrowRight size={14} />
                        </Button>
                      ))}
                      {['auctioning', 'selling', 'donating', 'scrapping', 'recycling'].includes(c.status) && (
                        <input
                          type="number"
                          placeholder={t('disposal.finalSaleAmountPlaceholder')}
                          value={saleAmount[c.id] || ''}
                          onChange={(e) => setSaleAmount({ ...saleAmount, [c.id]: e.target.value })}
                          className="text-sm px-3 py-2 rounded-lg border border-primary-100 w-56"
                        />
                      )}
                      {['flagged', 'manager_review', 'finance_review'].includes(c.status) && (
                        <button onClick={() => reject(c.id)} className="text-xs text-red-600 hover:underline inline-flex items-center gap-1 ml-1">
                          <XCircle size={13} /> {t('disposal.reject')}
                        </button>
                      )}
                    </div>
                  )}

                  {c.status === 'disposed' && (
                    <p className="mt-2 text-xs text-accent-dark flex items-center gap-1">
                      <CheckCircle2 size={13} /> {t('disposal.disposedOn')} {new Date(c.disposedAt).toLocaleDateString()}
                      {c.finalSaleAmount != null && ` \u2014 ${c.finalSaleCurrency || ''} ${formatMoney(c.finalSaleAmount)}`}
                    </p>
                  )}
                  {c.status === 'rejected' && c.rejectionReason && (
                    <p className="mt-2 text-xs text-red-600">{t('disposal.rejectedLabel')} {c.rejectionReason}</p>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </Card>
    </div>
  );
}
