import { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { useTranslation } from 'react-i18next';
import { Plus, Lightbulb, ChevronUp, Trash2, Filter, Sparkles, CheckCircle2, Clock3, TrendingUp } from 'lucide-react';
import client from '../api/client';
import { useAuth } from '../context/AuthContext';
import {
  Card, Button, Badge, statusTone, EmptyState, Spinner, Select,
} from '../components/ui';

const DEMO_REQUESTS = [
  { id: 'demo-1', title: 'Bulk import assets from Excel or CSV', description: 'Register large asset inventories in one guided upload with field mapping and validation.', status: 'planned', voteCount: 28, createdByName: 'Example user', createdAt: '2026-12-08' },
  { id: 'demo-2', title: 'Scheduled asset inspection reminders', description: 'Notify assigned teams when inspections and maintenance checks are due.', status: 'in_progress', voteCount: 19, createdByName: 'Example user', createdAt: '2026-12-05' },
  { id: 'demo-3', title: 'QR label printing centre', description: 'Generate print-ready QR labels for selected assets and locations.', status: 'open', voteCount: 14, createdByName: 'Example user', createdAt: '2026-12-02' },
];

const STATUS_KEYS = {
  open: 'statusOpen', planned: 'statusPlanned', in_progress: 'statusInProgress', completed: 'statusCompleted', declined: 'statusDeclined',
};

function timeAgo(d) {
  const days = Math.floor((Date.now() - new Date(d).getTime()) / 86400000);
  if (days === 0) return 'Today';
  if (days === 1) return 'Yesterday';
  if (days < 30) return `${days} days ago`;
  return new Date(d).toLocaleDateString();
}

export default function FeatureRequestsPage() {
  const { user } = useAuth();
  const { t } = useTranslation();
  const statusLabel = (status) => t(`featureRequests.${STATUS_KEYS[status]}`);
  const [requests, setRequests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({ title: '', description: '' });
  const [submitting, setSubmitting] = useState(false);
  const [votingIds, setVotingIds] = useState(new Set());

  const load = async () => {
    setLoading(true);
    try {
      const { data } = await client.get('/feature-requests');
      setRequests(data.requests);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);

  const onSubmit = async (e) => {
    e.preventDefault();
    if (!form.title.trim()) { toast.error(t('featureRequests.giveIdeaTitle')); return; }
    setSubmitting(true);
    try {
      await client.post('/feature-requests', form);
      toast.success(t('featureRequests.ideaSubmittedSuccess'));
      setForm({ title: '', description: '' });
      setShowForm(false);
      load();
    } catch (err) {
      toast.error(err.response?.data?.error || t('featureRequests.failedToSubmit'));
    } finally {
      setSubmitting(false);
    }
  };

  const toggleVote = async (id) => {
    if (votingIds.has(id)) return; // guard against double-click while a vote is in flight
    setVotingIds((s) => new Set(s).add(id));
    // Optimistic update so the count/highlight feels instant, corrected by the real response.
    setRequests((rs) => rs.map((r) => (r.id === id
      ? { ...r, hasVoted: !r.hasVoted, voteCount: r.voteCount + (r.hasVoted ? -1 : 1) }
      : r)));
    try {
      const { data } = await client.post(`/feature-requests/${id}/vote`);
      setRequests((rs) => rs.map((r) => (r.id === id ? { ...r, hasVoted: data.voted, voteCount: data.voteCount } : r)));
    } catch (err) {
      toast.error(t('featureRequests.failedToVote'));
      load();
    } finally {
      setVotingIds((s) => { const next = new Set(s); next.delete(id); return next; });
    }
  };

  const removeRequest = async (id) => {
    if (!confirm(t('featureRequests.removeConfirm'))) return;
    try {
      await client.delete(`/feature-requests/${id}`);
      load();
    } catch (err) {
      toast.error(err.response?.data?.error || t('featureRequests.failedToRemove'));
    }
  };

  const filtered = statusFilter ? requests.filter((r) => r.status === statusFilter) : requests;


  const previewMode = !loading && requests.length === 0 && !statusFilter;
  const displayedRequests = previewMode ? DEMO_REQUESTS : filtered;
  const openCount = requests.filter((r) => r.status === 'open').length;
  const plannedCount = requests.filter((r) => r.status === 'planned' || r.status === 'in_progress').length;
  const completedCount = requests.filter((r) => r.status === 'completed').length;

  return (
    <div className="space-y-5">
      <section className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-[#102b50] via-[#174477] to-[#10233f] p-5 sm:p-7 text-white shadow-lg">
        <div className="pointer-events-none absolute -right-10 -top-20 h-64 w-64 rounded-full border border-white/10" />
        <div className="pointer-events-none absolute right-8 -top-10 h-48 w-48 rounded-full border border-emerald-300/20" />
        <div className="absolute right-16 top-12 h-2 w-2 rounded-full bg-emerald-300 shadow-[0_0_18px_5px_rgba(110,231,183,.4)] animate-pulse" />
        <div className="relative flex flex-wrap items-end justify-between gap-4">
          <div className="max-w-2xl">
            <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3 py-1 text-[11px] font-semibold uppercase tracking-[.16em] text-blue-100"><Lightbulb size={13} /> Product evolution · community ideas</div>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">{t('featureRequests.title')}</h1>
            <p className="mt-2 max-w-xl text-sm leading-6 text-blue-100/85">Help shape what comes next. Share improvements, support useful ideas and follow their progress.</p>
          </div>
          <Button onClick={() => setShowForm((s) => !s)}><Plus size={16} /> {t('featureRequests.suggestIdea')}</Button>
        </div>
      </section>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[
          { label: 'Community ideas', value: requests.length, icon: Lightbulb, note: 'Suggestions submitted' },
          { label: 'Open for votes', value: openCount, icon: TrendingUp, note: 'Ideas being considered' },
          { label: 'In the roadmap', value: plannedCount, icon: Clock3, note: 'Planned or underway' },
          { label: 'Delivered', value: completedCount, icon: CheckCircle2, note: 'Completed improvements' },
        ].map((item) => {
          const Icon = item.icon;
          return <Card key={item.label} className="p-4 sm:p-5"><div className="flex items-center justify-between"><span className="text-xs font-medium text-ink/55">{item.label}</span><span className="rounded-xl bg-primary-50 p-2 text-link"><Icon size={17} /></span></div><p className="mt-3 text-2xl font-bold tracking-tight text-ink">{item.value}</p><p className="mt-1 text-[11px] text-ink/45">{item.note}</p></Card>;
        })}
      </div>

      {showForm && <Card className="p-5">
        <div className="mb-4"><h3 className="font-semibold text-ink">Share an idea</h3><p className="mt-1 text-xs text-ink/50">Keep it clear and focused so others can understand the value.</p></div>
        <form onSubmit={onSubmit} className="space-y-4">
          <label className="block"><span className="mb-1.5 block text-sm font-medium text-ink/80">{t('featureRequests.titleLabel')}</span><input required maxLength={200} value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="e.g. Bulk-import assets from a CSV file" className="w-full rounded-lg border border-primary-100 px-3.5 py-2.5 text-sm focus-ring" /></label>
          <label className="block"><span className="mb-1.5 block text-sm font-medium text-ink/80">{t('featureRequests.descriptionLabel')}</span><textarea rows={3} maxLength={2000} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} placeholder={t('featureRequests.descriptionPlaceholder')} className="w-full resize-none rounded-lg border border-primary-100 px-3.5 py-2.5 text-sm focus-ring" /></label>
          <div className="flex justify-end gap-2"><Button type="button" variant="outline" onClick={() => setShowForm(false)}>{t('common.cancel')}</Button><Button type="submit" disabled={submitting}>{submitting ? t('featureRequests.submitting') : t('featureRequests.submitIdea')}</Button></div>
        </form>
      </Card>}

      <Card className="overflow-hidden p-0">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-primary-100 px-5 py-4">
          <div><h2 className="font-semibold text-ink">Idea board</h2><p className="mt-0.5 text-xs text-ink/50">The most supported ideas rise to the top.</p></div>
          <div className="flex items-center gap-2"><Filter size={14} className="text-ink/40" /><Select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="w-48"><option value="">{t('featureRequests.allStatuses')}</option>{Object.keys(STATUS_KEYS).map((k) => <option key={k} value={k}>{statusLabel(k)}</option>)}</Select></div>
        </div>
        {loading ? <div className="flex justify-center py-16"><Spinner size={28} /></div> : displayedRequests.length === 0 ? (
          <div className="p-6"><EmptyState icon={Lightbulb} title={t('featureRequests.noIdeasYet')} description={t('featureRequests.noIdeasDesc')} /></div>
        ) : <div className="divide-y divide-primary-50">
          {displayedRequests.map((r) => {
            const isDemo = String(r.id).startsWith('demo-');
            return <div key={r.id} className="flex items-start gap-4 p-4 sm:p-5 transition-colors hover:bg-primary-50/20">
              <div className={`flex h-14 w-12 shrink-0 flex-col items-center justify-center rounded-xl border ${isDemo ? 'border-primary-100 bg-primary-50/60 text-ink/45' : r.hasVoted ? 'border-primary bg-primary text-white' : 'border-primary-100 bg-primary-50/50 text-ink/70'}`}>
                {isDemo ? <ChevronUp size={16} /> : <button onClick={() => toggleVote(r.id)} title={r.hasVoted ? 'Remove your vote' : 'Vote for this'}><ChevronUp size={17} /></button>}
                <span className="text-sm font-bold">{r.voteCount}</span>
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-start justify-between gap-2"><h3 className="font-semibold text-ink">{r.title}</h3><Badge tone={statusTone(r.status)}>{statusLabel(r.status)}</Badge></div>
                {r.description && <p className="mt-1 text-sm leading-5 text-ink/60">{r.description}</p>}
                <p className="mt-2 text-[11px] text-ink/40">{isDemo ? 'Illustrative example · not submitted' : `${t('featureRequests.suggestedBy', { name: r.createdByName })} · ${timeAgo(r.createdAt)}`}</p>
                {r.statusNote && <p className="mt-2 inline-block rounded-md bg-primary-50/50 px-2.5 py-1.5 text-xs text-ink/50">{r.statusNote}</p>}
              </div>
              {!isDemo && (user?.role === 'super_admin' || (r.createdByUserId === user?.id && r.status === 'open')) && <button onClick={() => removeRequest(r.id)} className="shrink-0 text-ink/30 hover:text-red-600"><Trash2 size={15} /></button>}
            </div>;
          })}
        </div>}
        {previewMode && <div className="flex items-center gap-2 border-t border-primary-100 bg-primary-50/40 px-5 py-3 text-[11px] text-ink/50"><Sparkles size={13} className="text-link" /> Preview ideas help demonstrate the board. They are not stored and cannot be voted on.</div>}
      </Card>
    </div>
  );
}
