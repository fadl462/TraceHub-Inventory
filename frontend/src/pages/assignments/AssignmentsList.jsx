import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import toast from 'react-hot-toast';
import {
  Plus, ClipboardList, RotateCcw, CheckCircle2, Circle, Mail,
  Search, AlertTriangle,
  Package, SlidersHorizontal, UserRound, Wallet, Pencil,
} from 'lucide-react';
import client from '../../api/client';
import { Card, Button, Badge, statusTone, EmptyState, Spinner, Select } from '../../components/ui';

function asLocalDate(value) {
  if (!value) return null;
  // Date-only API values should be interpreted as local calendar dates, not UTC.
  const parsed = /^\d{4}-\d{2}-\d{2}$/.test(String(value))
    ? new Date(`${value}T00:00:00`)
    : new Date(value);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

function calendarDaysBetween(from, to = new Date()) {
  const start = asLocalDate(from);
  const end = asLocalDate(to);
  if (!start || !end) return null;
  const a = new Date(start.getFullYear(), start.getMonth(), start.getDate()).getTime();
  const b = new Date(end.getFullYear(), end.getMonth(), end.getDate()).getTime();
  return Math.round((b - a) / 86400000);
}

function formatDate(value) {
  const date = asLocalDate(value);
  return date ? date.toLocaleDateString(undefined, { day: '2-digit', month: 'short', year: 'numeric' }) : '—';
}

function initials(name = '') {
  return name.trim().split(/\s+/).filter(Boolean).slice(0, 2).map((part) => part[0]).join('').toUpperCase() || '—';
}

export default function AssignmentsList() {
  const { t } = useTranslation();
  const [assignments, setAssignments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [status, setStatus] = useState('');
  const [search, setSearch] = useState('');

  const load = async () => {
    setLoading(true);
    try {
      const { data } = await client.get('/assignments', { params: status ? { status } : {} });
      setAssignments(Array.isArray(data.assignments) ? data.assignments : []);
    } catch (err) {
      toast.error(err.response?.data?.error || 'Unable to load assignments');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, [status]);

  const filteredAssignments = useMemo(() => assignments.filter((a) => {
    if (!search.trim()) return true;
    const q = search.toLowerCase();
    const assigneeName = a.assignee
      ? `${a.assignee.firstName} ${a.assignee.lastName}`
      : (a.externalAssigneeName || '');
    return a.Asset?.name?.toLowerCase().includes(q)
      || a.Asset?.assetTag?.toLowerCase().includes(q)
      || assigneeName.toLowerCase().includes(q)
      || (a.assignee?.email || a.externalAssigneeEmail || '').toLowerCase().includes(q);
  }), [assignments, search]);

  const metrics = useMemo(() => {
    const today = new Date();
    const active = assignments.filter((a) => a.status === 'active' || a.status === 'overdue');
    const overdue = active.filter((a) => a.expectedReturnDate && calendarDaysBetween(a.expectedReturnDate, today) >= 0);
    const unpaid = assignments.filter((a) => Number(a.hireFeeAmount) > 0 && !a.hireFeePaid);
    return { total: assignments.length, active: active.length, overdue: overdue.length, unpaid: unpaid.length };
  }, [assignments]);

  const markReturned = async (id) => {
    try {
      await client.post(`/assignments/${id}/return`);
      toast.success('Marked as returned');
      load();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Failed to update');
    }
  };

  const togglePaid = async (a) => {
    try {
      await client.patch(`/assignments/${a.id}/hire-payment`, { paid: !a.hireFeePaid });
      toast.success(a.hireFeePaid ? t('assignments.markedAsUnpaid') : t('assignments.markedAsPaid'));
      load();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Failed to update payment status');
    }
  };

  const statCards = [
    { label: 'Total assignments', value: metrics.total, detail: 'All recorded asset handovers', icon: ClipboardList, tone: 'blue' },
    { label: 'Currently active', value: metrics.active, detail: 'Assets still assigned out', icon: Package, tone: 'green' },
    { label: 'Overdue returns', value: metrics.overdue, detail: 'Past the expected return date', icon: AlertTriangle, tone: 'amber' },
    { label: 'Unpaid hire fees', value: metrics.unpaid, detail: 'Hire payments awaiting settlement', icon: Wallet, tone: 'violet' },
  ];

  const toneStyles = {
    blue: 'bg-blue-50 text-blue-700 ring-blue-100',
    green: 'bg-emerald-50 text-emerald-700 ring-emerald-100',
    amber: 'bg-amber-50 text-amber-700 ring-amber-100',
    violet: 'bg-violet-50 text-violet-700 ring-violet-100',
  };

  return (
    <div className="space-y-6 pb-8">
      <section className="relative overflow-hidden rounded-2xl border border-primary-100 px-5 py-6 shadow-card sm:px-7 sm:py-7" style={{ background: 'linear-gradient(110deg, rgb(var(--th-surface)), rgb(var(--th-surface-alt)))' }}>
        <div className="pointer-events-none absolute -right-12 -top-24 h-64 w-64 rounded-full bg-primary-100/60 blur-3xl" />
        <div className="relative flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="max-w-2xl">
            <div className="mb-2 inline-flex items-center gap-2 rounded-full border border-primary-100 px-3 py-1 text-[10px] font-bold uppercase tracking-[0.16em] text-link shadow-sm" style={{ background: 'rgb(var(--th-surface))' }}>
              <span className="h-1.5 w-1.5 rounded-full bg-accent" /> Asset custody management
            </div>
            <h1 className="font-display text-2xl font-bold tracking-tight text-ink sm:text-3xl">{t('assignments.title')}</h1>
            <p className="mt-2 max-w-xl text-sm leading-6 text-ink/60">{t('assignments.subtitle')}</p>
          </div>
          <Link to="/assignments/new" className="shrink-0">
            <Button className="inline-flex h-11 min-w-[196px] items-center justify-center gap-2 rounded-xl px-5 shadow-md shadow-primary/20">
              <Plus size={17} />
              <span>{t('assignments.newAssignment')}</span>
            </Button>
          </Link>
        </div>
      </section>

      <section className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {statCards.map(({ label, value, detail, icon: Icon, tone }) => (
          <Card key={label} className="relative overflow-hidden p-4 transition duration-200 hover:-translate-y-0.5 hover:shadow-lg sm:p-5">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-xs font-semibold tracking-wide text-ink/55">{label}</p>
                <p className="mt-2 font-display text-3xl font-bold tracking-tight text-ink">{value}</p>
              </div>
              <span className={`inline-flex h-10 w-10 items-center justify-center rounded-xl ring-1 ${toneStyles[tone]}`}>
                <Icon size={19} strokeWidth={1.9} />
              </span>
            </div>
            <p className="mt-3 text-[11px] text-ink/45">{detail}</p>
          </Card>
        ))}
      </section>

      <Card className="overflow-hidden">
        <div className="flex flex-col gap-4 border-b border-primary-100 px-4 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-5">
          <div>
            <div className="flex items-center gap-2">
              <h2 className="font-display text-base font-bold text-ink">Assignment register</h2>
              <span className="rounded-full bg-primary-50 px-2 py-0.5 text-[11px] font-semibold text-link">{filteredAssignments.length}</span>
            </div>
            <p className="mt-1 text-xs text-ink/50">Search, review payment status and manage asset returns.</p>
          </div>
          <div className="flex w-full flex-col gap-2 sm:w-auto sm:min-w-[420px] sm:flex-row">
            <label className="relative min-w-0 flex-1">
              <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-ink/40" />
              <input
                aria-label={t('assignments.searchPlaceholder')}
                className="h-10 w-full rounded-xl border border-primary-100 pl-9 pr-3 text-sm text-ink shadow-sm transition placeholder:text-ink/35 focus-ring focus:border-secondary" style={{ background: 'rgb(var(--th-surface))' }}
                placeholder={t('assignments.searchPlaceholder')}
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </label>
            <div className="relative sm:w-44">
              <SlidersHorizontal size={14} className="pointer-events-none absolute left-3 top-1/2 z-10 -translate-y-1/2 text-ink/40" />
              <Select value={status} onChange={(e) => setStatus(e.target.value)} className="h-10 w-full rounded-xl pl-9 py-2 text-sm">
                <option value="">{t('assignments.allStatuses')}</option>
                <option value="active">{t('assignments.active')}</option>
                <option value="overdue">{t('assignments.overdue')}</option>
                <option value="returned">{t('assignments.returned')}</option>
                <option value="cancelled">{t('assignments.cancelled')}</option>
              </Select>
            </div>
          </div>
        </div>

        {loading ? (
          <div className="flex justify-center py-20"><Spinner size={30} /></div>
        ) : filteredAssignments.length === 0 ? (
          <div className="px-5 py-12">
            <EmptyState icon={ClipboardList} title={t('assignments.noAssignmentsYet')} description={search ? 'Try another search term or change the status filter.' : t('assignments.noAssignmentsDesc')} />
          </div>
        ) : (
          <>
            {/* Compact desktop register: fixed columns keep every key field visible without a horizontal scrollbar. */}
            <div className="hidden lg:block w-full">
              <table className="w-full table-fixed text-sm">
                <colgroup>
                  <col style={{ width: '20%' }} /><col style={{ width: '19%' }} /><col style={{ width: '20%' }} />
                  <col style={{ width: '8%' }} /><col style={{ width: '8%' }} /><col style={{ width: '11%' }} /><col style={{ width: '14%' }} />
                </colgroup>
                <thead>
                  <tr className="bg-primary-50/90 text-left text-[10px] font-bold uppercase tracking-[0.1em] text-ink/50">
                    <th className="px-3 py-3">Asset</th><th className="px-3 py-3">Assigned to</th><th className="px-3 py-3">Hire period</th>
                    <th className="px-2 py-3">Days</th><th className="px-2 py-3">Status</th><th className="px-2 py-3">Hire payment</th><th className="px-2 py-3 text-left">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-primary-50">
                  {filteredAssignments.map((a) => {
                    const email = a.assignee?.email || a.externalAssigneeEmail;
                    const assigneeName = a.assignee ? `${a.assignee.firstName} ${a.assignee.lastName}` : (a.externalAssigneeName || 'External assignee');
                    const isActive = a.status === 'active' || a.status === 'overdue';
                    const daysHeld = calendarDaysBetween(a.assignedAt);
                    const daysOverdue = a.expectedReturnDate ? calendarDaysBetween(a.expectedReturnDate) : -1;
                    const isOverdue = isActive && daysOverdue != null && daysOverdue >= 0;
                    const startsIn = a.startDate ? calendarDaysBetween(new Date(), a.startDate) : null;
                    const hasHireFee = Number(a.hireFeeAmount) > 0;
                    return (
                      <tr key={a.id} className="transition-colors hover:bg-primary-50/45">
                        <td className="px-3 py-4 align-middle">
                          <div className="flex min-w-0 items-center gap-2">
                            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-primary-100 bg-primary-50 text-link"><Package size={16} /></span>
                            <div className="min-w-0"><Link to={`/assets/${a.assetId}`} className="block truncate font-semibold text-ink hover:text-link" title={a.Asset?.name}>{a.Asset?.name || 'Unnamed asset'}</Link><p className="mt-1 truncate font-mono text-[9px] text-ink/45" title={a.Asset?.assetTag}>{a.Asset?.assetTag || 'No asset tag'}</p></div>
                          </div>
                        </td>
                        <td className="px-3 py-4 align-middle"><p className="truncate font-semibold text-ink" title={assigneeName}>{assigneeName}</p>{email && <p className="mt-1 truncate text-[10px] text-ink/45" title={email}>{email}</p>}</td>
                        <td className="px-3 py-4 align-middle"><p className="whitespace-nowrap text-xs text-ink/75">{formatDate(a.startDate || a.assignedAt)}</p><p className="mt-1 whitespace-nowrap text-[10px] text-ink/45">to {formatDate(a.expectedReturnDate)}</p></td>
                        <td className="px-2 py-4 align-middle">{startsIn != null && startsIn > 0 && isActive ? <span className="text-[10px] font-semibold text-sky-700">In {startsIn}d</span> : isOverdue ? <span className="text-[10px] font-semibold text-red-600">{daysOverdue}d late</span> : <span className="text-xs text-ink/70">{a.hireFeeDays || Math.max(0, daysHeld ?? 0)}d</span>}</td>
                        <td className="px-2 py-4 align-middle"><Badge tone={statusTone(a.status)}>{a.status}</Badge></td>
                        <td className="px-2 py-4 align-middle">{hasHireFee ? <button type="button" onClick={() => togglePaid(a)} title={a.hireFeePaid ? 'Mark hire fee as unpaid' : 'Mark hire fee as paid'} className={`max-w-full rounded-lg px-2 py-1.5 text-left text-[10px] font-bold ring-1 transition ${a.hireFeePaid ? 'bg-emerald-50 text-emerald-700 ring-emerald-100 hover:bg-emerald-100' : 'bg-amber-50 text-amber-800 ring-amber-100 hover:bg-amber-100'}`}><span className="block truncate">{a.hireFeeCurrency || 'USD'} {Number(a.hireFeeAmount).toFixed(2)}</span><span className="block">{a.hireFeePaid ? 'Paid' : 'Unpaid'}</span></button> : <span className="text-[10px] text-ink/35">No hire fee</span>}</td>
                        <td className="px-2 py-4 align-middle"><div className="flex flex-col items-start gap-1.5"><Link to={`/assignments/new?editId=${encodeURIComponent(a.id)}`} className="inline-flex items-center gap-1 rounded-md border px-2 py-1.5 text-[10px] font-semibold text-link hover:bg-primary-50" style={{ borderColor: 'rgb(var(--th-border))' }}><Pencil size={11} /> Edit</Link>{isActive && <button onClick={() => markReturned(a.id)} className="inline-flex items-center gap-1 rounded-md border border-primary-100 px-2 py-1.5 text-[10px] font-semibold text-link hover:bg-primary-50"><RotateCcw size={11} /> Return</button>}</div></td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Stacked records on narrow screens avoid forcing the page into horizontal scrolling. */}
            <div className="grid gap-3 p-3 lg:hidden">
              {filteredAssignments.map((a) => {
                const assigneeName = a.assignee ? `${a.assignee.firstName} ${a.assignee.lastName}` : (a.externalAssigneeName || 'External assignee');
                const email = a.assignee?.email || a.externalAssigneeEmail;
                const isActive = a.status === 'active' || a.status === 'overdue';
                const hasHireFee = Number(a.hireFeeAmount) > 0;
                return (
                  <article key={a.id} className="rounded-xl border border-primary-100 p-3 shadow-sm" style={{ background: 'rgb(var(--th-surface))' }}>
                    <div className="flex items-start justify-between gap-3"><div className="min-w-0"><Link to={`/assets/${a.assetId}`} className="block truncate text-sm font-bold text-ink">{a.Asset?.name || 'Unnamed asset'}</Link><p className="mt-1 truncate font-mono text-[10px] text-ink/45">{a.Asset?.assetTag || 'No asset tag'}</p></div><Badge tone={statusTone(a.status)}>{a.status}</Badge></div>
                    <div className="mt-3 grid grid-cols-2 gap-x-3 gap-y-3 text-xs"><div><p className="text-[10px] text-ink/45">Assigned to</p><p className="mt-0.5 truncate font-semibold text-ink">{assigneeName}</p>{email && <p className="truncate text-[10px] text-ink/45">{email}</p>}</div><div><p className="text-[10px] text-ink/45">Hire period</p><p className="mt-0.5 font-medium text-ink">{formatDate(a.startDate || a.assignedAt)}</p><p className="text-[10px] text-ink/45">to {formatDate(a.expectedReturnDate)}</p></div><div><p className="text-[10px] text-ink/45">Duration</p><p className="mt-0.5 font-medium text-ink">{a.hireFeeDays ? `${a.hireFeeDays} billable days` : '—'}</p></div><div><p className="text-[10px] text-ink/45">Hire payment</p>{hasHireFee ? <button type="button" onClick={() => togglePaid(a)} className={`mt-0.5 rounded-md px-2 py-1 text-[10px] font-bold ${a.hireFeePaid ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-800'}`}>{a.hireFeeCurrency || 'USD'} {Number(a.hireFeeAmount).toFixed(2)} · {a.hireFeePaid ? 'Paid' : 'Unpaid'}</button> : <p className="mt-0.5 text-ink/35">No hire fee</p>}</div></div>
                    <div className="mt-3 flex items-center justify-end gap-2 border-t border-primary-100 pt-3"><Link to={`/assignments/new?editId=${encodeURIComponent(a.id)}`} className="inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-semibold text-link" style={{ borderColor: 'rgb(var(--th-border))' }}><Pencil size={13} /> Edit</Link>{isActive && <button onClick={() => markReturned(a.id)} className="inline-flex items-center gap-1.5 rounded-lg border border-primary-100 bg-primary-50 px-3 py-2 text-xs font-semibold text-link"><RotateCcw size={13} /> {t('assignments.markReturned')}</button>}</div>
                  </article>
                );
              })}
            </div>
          </>
        )}
        {!loading && filteredAssignments.length > 0 && (
          <div className="flex flex-col gap-1 border-t border-primary-100 bg-primary-50/40 px-5 py-3 text-[11px] text-ink/45 sm:flex-row sm:items-center sm:justify-between">
            <span>Showing {filteredAssignments.length} of {assignments.length} assignments</span>
            <span className="inline-flex items-center gap-1"><UserRound size={12} /> Payment status can be updated directly from this register.</span>
          </div>
        )}
      </Card>
    </div>
  );
}
