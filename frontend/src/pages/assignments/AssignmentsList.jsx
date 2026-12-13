import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import toast from 'react-hot-toast';
import { Plus, ClipboardList, RotateCcw, CheckCircle2, Circle, Mail, Phone, Search } from 'lucide-react';
import client from '../../api/client';
import { Card, Button, Badge, statusTone, EmptyState, Spinner, Select } from '../../components/ui';

function daysBetween(from, to = new Date()) {
  return Math.floor((new Date(to) - new Date(from)) / 86400000);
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
      setAssignments(data.assignments);
    } finally { setLoading(false); }
  };

  useEffect(() => { load(); }, [status]);

  const filteredAssignments = assignments.filter((a) => {
    if (!search.trim()) return true;
    const q = search.toLowerCase();
    const assigneeName = a.assignee ? `${a.assignee.firstName} ${a.assignee.lastName}` : (a.externalAssigneeName || '');
    return (
      a.Asset?.name?.toLowerCase().includes(q)
      || a.Asset?.assetTag?.toLowerCase().includes(q)
      || assigneeName.toLowerCase().includes(q)
    );
  });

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

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold text-ink">{t('assignments.title')}</h1>
          <p className="text-sm text-ink/60 mt-0.5">{t('assignments.subtitle')}</p>
        </div>
        <Link to="/assignments/new"><Button><Plus size={16} /> {t('assignments.newAssignment')}</Button></Link>
      </div>

      <Card className="p-4">
        <div className="flex flex-col sm:flex-row flex-wrap gap-3">
          <div className="relative flex-1 min-w-[200px]">
            <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-ink/40" />
            <input
              className="w-full rounded-lg border border-primary-100 pl-9 pr-3 py-2.5 text-sm focus-ring focus:border-secondary"
              placeholder={t('assignments.searchPlaceholder')}
              value={search} onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <Select value={status} onChange={(e) => setStatus(e.target.value)} className="sm:w-48">
            <option value="">{t('assignments.allStatuses')}</option>
            <option value="active">{t('assignments.active')}</option>
            <option value="overdue">{t('assignments.overdue')}</option>
            <option value="returned">{t('assignments.returned')}</option>
            <option value="cancelled">{t('assignments.cancelled')}</option>
          </Select>
        </div>
      </Card>

      <Card className="overflow-hidden">
        {loading ? (
          <div className="flex justify-center py-16"><Spinner size={28} /></div>
        ) : filteredAssignments.length === 0 ? (
          <EmptyState icon={ClipboardList} title={t('assignments.noAssignmentsYet')} description={t('assignments.noAssignmentsDesc')} />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-primary-50 text-left text-xs uppercase tracking-wide text-ink/50">
                  <th className="px-5 py-3 font-medium">{t('assets.asset')}</th>
                  <th className="px-5 py-3 font-medium">{t('assignments.assignedTo')}</th>
                  <th className="px-5 py-3 font-medium">{t('assignments.issued')}</th>
                  <th className="px-5 py-3 font-medium">{t('assignments.returnDate')}</th>
                  <th className="px-5 py-3 font-medium">{t('assignments.daysHeld')}</th>
                  <th className="px-5 py-3 font-medium">{t('assets.status')}</th>
                  <th className="px-5 py-3 font-medium">{t('assignments.hireFee')}</th>
                  <th className="px-5 py-3" />
                </tr>
              </thead>
              <tbody>
                {filteredAssignments.map((a) => {
                  const email = a.assignee?.email || a.externalAssigneeEmail;
                  const phone = a.assignee?.phone || a.externalAssigneePhone;
                  const isActive = a.status === 'active' || a.status === 'overdue';
                  const daysHeld = isActive ? daysBetween(a.assignedAt) : null;
                  const daysOverdue = isActive && a.expectedReturnDate ? daysBetween(a.expectedReturnDate) : -1;
                  const isOverdue = isActive && daysOverdue >= 0;
                  return (
                    <tr key={a.id} className="border-b border-primary-50 last:border-0 hover:bg-primary-50/40">
                      <td className="px-5 py-3">
                        <Link to={`/assets/${a.assetId}`} className="font-medium text-ink hover:text-link">{a.Asset?.name}</Link>
                        <p className="text-xs text-ink/50 font-mono">{a.Asset?.assetTag}</p>
                      </td>
                      <td className="px-5 py-3 text-ink/80">
                        <p>{a.assignee ? `${a.assignee.firstName} ${a.assignee.lastName}` : a.externalAssigneeName}</p>
                        {(email || phone) && (
                          <div className="flex flex-col gap-0.5 mt-0.5">
                            {email && <span className="text-xs text-ink/50 flex items-center gap-1"><Mail size={11} /> {email}</span>}
                            {phone && <span className="text-xs text-ink/50 flex items-center gap-1"><Phone size={11} /> {phone}</span>}
                          </div>
                        )}
                      </td>
                      <td className="px-5 py-3 text-ink/70">{a.startDate || (a.assignedAt ? new Date(a.assignedAt).toLocaleDateString() : '—')}</td>
                      <td className="px-5 py-3 text-ink/70">{a.expectedReturnDate || '—'}</td>
                      <td className="px-5 py-3">
                        {daysHeld == null ? '—' : isOverdue ? (
                          <span className="font-semibold text-red-600">{daysHeld}d ({daysOverdue}d overdue)</span>
                        ) : (
                          <span className="text-ink/70">{daysHeld}d</span>
                        )}
                      </td>
                      <td className="px-5 py-3"><Badge tone={statusTone(a.status)}>{a.status}</Badge></td>
                      <td className="px-5 py-3">
                        {a.hireFeeAmount ? (
                          <div>
                          <button
                            onClick={() => togglePaid(a)}
                            className={`inline-flex items-center gap-1.5 text-xs font-medium rounded-full px-2.5 py-1 transition-colors ${
                              a.hireFeePaid ? 'bg-green-50 text-accent-dark hover:bg-green-100' : 'bg-amber-50 text-amber-700 hover:bg-amber-100'
                            }`}
                          >
                            {a.hireFeePaid ? <CheckCircle2 size={13} /> : <Circle size={13} />}
                            {a.hireFeeCurrency} {Number(a.hireFeeAmount).toFixed(2)} \u00b7 {a.hireFeePaid ? t('assignments.paid') : t('assignments.unpaid')}
                          </button>
                          {(a.hireFeeUnitPrice || a.hireFeeDays) && (
                            <p className="mt-1 text-[11px] text-ink/45">
                              {a.hireFeeUnitPrice ? `USD ${Number(a.hireFeeUnitPrice).toFixed(2)}/day` : 'Daily rate not recorded'}
                              {a.hireFeeDays ? ` × ${a.hireFeeDays} ${a.hireFeeDays === 1 ? 'day' : 'days'}` : ''}
                            </p>
                          )}
                          </div>
                        ) : (
                          <span className="text-ink/30 text-xs">—</span>
                        )}
                      </td>
                      <td className="px-5 py-3 text-right">
                        {isActive ? (
                          <button onClick={() => markReturned(a.id)} className="text-secondary hover:underline text-xs font-medium inline-flex items-center gap-1">
                            <RotateCcw size={13} /> {t('assignments.markReturned')}
                          </button>
                        ) : null}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}
