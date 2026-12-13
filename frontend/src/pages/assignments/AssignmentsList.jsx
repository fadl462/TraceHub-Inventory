import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import toast from 'react-hot-toast';
import {
  Plus, ClipboardList, RotateCcw, CheckCircle2, Circle, Mail, Phone,
  Search, CalendarDays, Clock3, AlertTriangle,
  Package, ArrowUpRight, SlidersHorizontal, UserRound, Wallet, Pencil,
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
            <Button className="h-11 rounded-xl px-5 shadow-md shadow-primary/20">
              <Plus size={17} /> {t('assignments.newAssignment')} <ArrowUpRight size={15} className="ml-0.5 opacity-80" />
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
          <div className="overflow-x-auto">
            <table className="w-full min-w-[980px] text-sm">
              <thead>
                <tr className="bg-primary-50/70 text-left text-[10px] font-bold uppercase tracking-[0.12em] text-ink/50">
                  <th className="px-5 py-3.5">Asset</th>
                  <th className="px-5 py-3.5">Assigned to</th>
                  <th className="px-4 py-3.5">Issued</th>
                  <th className="px-4 py-3.5">Due back</th>
                  <th className="px-4 py-3.5">Duration</th>
                  <th className="px-4 py-3.5">Status</th>
                  <th className="px-4 py-3.5">Hire payment</th>
                  <th className="px-5 py-3.5 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-primary-50">
                {filteredAssignments.map((a) => {
                  const email = a.assignee?.email || a.externalAssigneeEmail;
                  const phone = a.assignee?.phone || a.externalAssigneePhone;
                  const assigneeName = a.assignee
                    ? `${a.assignee.firstName} ${a.assignee.lastName}`
                    : (a.externalAssigneeName || 'External assignee');
                  const isActive = a.status === 'active' || a.status === 'overdue';
                  const daysHeld = calendarDaysBetween(a.assignedAt);
                  const daysOverdue = a.expectedReturnDate ? calendarDaysBetween(a.expectedReturnDate) : -1;
                  const isOverdue = isActive && daysOverdue != null && daysOverdue >= 0;
                  const startsIn = a.startDate ? calendarDaysBetween(new Date(), a.startDate) : null;
                  const hasHireFee = Number(a.hireFeeAmount) > 0;
                  return (
                    <tr key={a.id} className="group transition-colors hover:bg-primary-50/45">
                      <td className="px-5 py-4">
                        <div className="flex min-w-[170px] items-center gap-3">
                          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-primary-100 bg-primary-50 text-link shadow-sm">
                            <Package size={18} />
                          </span>
                          <div className="min-w-0">
                            <Link to={`/assets/${a.assetId}`} className="block max-w-[190px] truncate font-semibold text-ink transition-colors hover:text-link">{a.Asset?.name || 'Unnamed asset'}</Link>
                            <p className="mt-1 font-mono text-[10px] tracking-wide text-ink/45">{a.Asset?.assetTag || 'No asset tag'}</p>
                          </div>
                        </div>
                      </td>
                      <td className="px-5 py-4">
                        <div className="flex min-w-[180px] items-center gap-2.5">
                          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary-50 text-[10px] font-bold text-link ring-1 ring-primary-100">{initials(assigneeName)}</span>
                          <div className="min-w-0">
                            <p className="max-w-[190px] truncate font-semibold text-ink">{assigneeName}</p>
                            {email && <span className="mt-1 flex max-w-[190px] items-center gap-1 truncate text-[10px] text-ink/45"><Mail size={10} /> {email}</span>}
                            {!email && phone && <span className="mt-1 flex items-center gap-1 text-[10px] text-ink/45"><Phone size={10} /> {phone}</span>}
                          </div>
                        </div>
                      </td>
                      <td className="whitespace-nowrap px-4 py-4">
                        <div className="flex items-center gap-2 text-ink/75"><CalendarDays size={14} className="text-ink/35" />{formatDate(a.startDate || a.assignedAt)}</div>
                      </td>
                      <td className="whitespace-nowrap px-4 py-4">
                        <div className="flex items-center gap-2 text-ink/75"><Clock3 size={14} className="text-ink/35" />{formatDate(a.expectedReturnDate)}</div>
                      </td>
                      <td className="px-4 py-4">
                        {startsIn != null && startsIn > 0 && isActive ? (
                          <span className="inline-flex whitespace-nowrap rounded-lg bg-sky-50 px-2.5 py-1.5 text-xs font-semibold text-sky-700">Starts in {startsIn}d</span>
                        ) : isOverdue ? (
                          <span className="inline-flex whitespace-nowrap rounded-lg bg-red-50 px-2.5 py-1.5 text-xs font-semibold text-red-700">{Math.max(0, daysHeld ?? 0)}d held · {daysOverdue}d late</span>
                        ) : (
                          <span className="inline-flex whitespace-nowrap rounded-lg bg-primary-50 px-2.5 py-1.5 text-xs font-semibold text-ink/70">
                            {a.hireFeeDays ? `${a.hireFeeDays} billable ${a.hireFeeDays === 1 ? 'day' : 'days'}` : daysHeld == null ? '—' : `${Math.max(0, daysHeld)}d held`}
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-4"><Badge tone={statusTone(a.status)}>{a.status}</Badge></td>
                      <td className="px-4 py-4">
                        {hasHireFee ? (
                          <div className="min-w-[150px]">
                            <button
                              type="button"
                              onClick={() => togglePaid(a)}
                              title={a.hireFeePaid ? 'Mark hire fee as unpaid' : 'Mark hire fee as paid'}
                              className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-bold ring-1 transition hover:shadow-sm ${a.hireFeePaid ? 'bg-emerald-50 text-emerald-700 ring-emerald-100 hover:bg-emerald-100' : 'bg-amber-50 text-amber-800 ring-amber-100 hover:bg-amber-100'}`}
                            >
                              {a.hireFeePaid ? <CheckCircle2 size={13} /> : <Circle size={13} />}
                              {a.hireFeeCurrency || 'USD'} {Number(a.hireFeeAmount).toFixed(2)} · {a.hireFeePaid ? t('assignments.paid') : t('assignments.unpaid')}
                            </button>
                            <p className="mt-1.5 text-[10px] text-ink/45">
                              {a.hireFeeUnitPrice ? `${a.hireFeeCurrency || 'USD'} ${Number(a.hireFeeUnitPrice).toFixed(2)}/day` : 'Daily rate not recorded'}
                              {a.hireFeeDays ? ` × ${a.hireFeeDays} ${a.hireFeeDays === 1 ? 'day' : 'days'}` : ''}
                            </p>
                          </div>
                        ) : <span className="text-xs text-ink/30">No hire fee</span>}
                      </td>
                      <td className="px-5 py-4 text-right">
                        <div className="flex items-center justify-end gap-2">
                          <Link to={`/assignments/new?editId=${encodeURIComponent(a.id)}`} className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border px-3 py-2 text-xs font-semibold text-link transition hover:bg-primary-50" style={{ borderColor: 'rgb(var(--th-border))' }}>
                            <Pencil size={13} /> Edit
                          </Link>
                          {isActive ? (
                            <button onClick={() => markReturned(a.id)} className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-primary-100 bg-primary-50 px-3 py-2 text-xs font-semibold text-link shadow-sm transition hover:border-primary-300 hover:bg-primary-100">
                              <RotateCcw size={13} /> {t('assignments.markReturned')}
                            </button>
                          ) : null}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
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
