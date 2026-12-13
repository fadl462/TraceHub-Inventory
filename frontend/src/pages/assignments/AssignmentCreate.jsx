import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import {
  ArrowLeft, ArrowRight, BellRing, CalendarClock, Check, CheckCircle2,
  CircleDollarSign, ClipboardCheck, Clock3, Info, Mail,
  Package, ShieldCheck, Sparkles, UserRound, Users, UserRoundPlus,
} from 'lucide-react';
import client from '../../api/client';
import { Card, Button, Input, Select, Spinner } from '../../components/ui';
import { formatMoney } from '../../utils/formatMoney';

function SectionHeading({ icon: Icon, eyebrow, title, description }) {
  return (
    <div className="flex items-start gap-3">
      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-link" style={{ background: 'rgb(var(--th-surface-alt))' }}>
        <Icon size={19} />
      </div>
      <div className="min-w-0">
        {eyebrow && <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-ink/45">{eyebrow}</p>}
        <h2 className="font-display text-base font-semibold tracking-tight text-ink">{title}</h2>
        {description && <p className="mt-0.5 text-xs leading-5 text-ink/55">{description}</p>}
      </div>
    </div>
  );
}

function localDateString() {
  const now = new Date();
  const local = new Date(now.getTime() - now.getTimezoneOffset() * 60000);
  return local.toISOString().slice(0, 10);
}

function billableDays(startDate, returnDate) {
  if (!startDate || !returnDate) return 0;
  const start = new Date(`${startDate}T00:00:00Z`);
  const end = new Date(`${returnDate}T00:00:00Z`);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime()) || end < start) return 0;
  return Math.max(1, Math.round((end - start) / 86400000) + 1);
}

function Detail({ label, value, mono = false }) {
  return (
    <div className="min-w-0">
      <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-ink/45">{label}</p>
      <p className={`mt-1 truncate text-sm font-medium text-ink ${mono ? 'font-mono' : ''}`} title={value || 'Not provided'}>{value || '—'}</p>
    </div>
  );
}

export default function AssignmentCreate() {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const initialAssetId = params.get('assetId') || '';
  const editId = params.get('editId') || '';
  const isEditing = Boolean(editId);
  const [assets, setAssets] = useState([]);
  const [staff, setStaff] = useState([]);
  const [assigneeType, setAssigneeType] = useState('staff');
  const [isHire, setIsHire] = useState(false);
  const [loading, setLoading] = useState(false);
  const [loadingOptions, setLoadingOptions] = useState(true);
  const [optionsError, setOptionsError] = useState('');
  const [loadingAssignment, setLoadingAssignment] = useState(Boolean(editId));
  const [form, setForm] = useState({
    assetId: initialAssetId, assignedToUserId: '', externalAssigneeName: '',
    externalAssigneeEmail: '', externalAssigneePhone: '', startDate: localDateString(), expectedReturnDate: '', purpose: '', notes: '',
    hireFeeUnitPrice: '', hireFeeAmount: '', hireFeeCurrency: 'USD',
  });

  useEffect(() => {
    let active = true;
    const loadOptions = async () => {
      setLoadingOptions(true);
      setOptionsError('');
      const [assetResult, staffResult] = await Promise.allSettled([
        client.get('/assets', { params: { status: 'available', pageSize: 100 } }),
        client.get('/users'),
      ]);
      if (!active) return;
      if (assetResult.status === 'fulfilled') {
        const availableAssets = assetResult.value.data?.assets || [];
        setAssets((current) => {
          const merged = [...availableAssets];
          current.forEach((asset) => {
            if (!merged.some((item) => String(item.id) === String(asset.id))) merged.push(asset);
          });
          return merged;
        });
        if (initialAssetId && !availableAssets.some((asset) => String(asset.id) === String(initialAssetId))) {
          // Preserve a deep-linked asset selection even if it is not in the first list response.
          try {
            const selected = await client.get(`/assets/${initialAssetId}`);
            const record = selected.data?.asset;
            if (active && record) setAssets((current) => [record, ...current]);
          } catch {
            // The form remains usable; the server will validate the selected asset on submit.
          }
        }
      } else {
        setOptionsError(assetResult.reason?.response?.data?.error || 'Available assets could not be loaded. Please retry.');
      }
      if (staffResult.status === 'fulfilled') setStaff(staffResult.value.data?.users || []);
      else if (active) setOptionsError((current) => current || 'Staff members could not be loaded. You can still assign to an outside party.');
      if (active) setLoadingOptions(false);
    };
    loadOptions();
    return () => { active = false; };
  }, [initialAssetId]);

  useEffect(() => {
    if (!editId) return undefined;
    let active = true;
    (async () => {
      setLoadingAssignment(true);
      try {
        const { data } = await client.get('/assignments');
        const record = (data.assignments || []).find((item) => String(item.id) === String(editId));
        if (!record) throw new Error('Assignment not found. Refresh the register and try again.');
        if (!active) return;
        const isStaff = Boolean(record.assignedToUserId);
        setAssigneeType(isStaff ? 'staff' : 'external');
        const hireRate = record.hireFeeUnitPrice ?? (Number(record.hireFeeDays) > 0 ? Number(record.hireFeeAmount) / Number(record.hireFeeDays) : '');
        setIsHire(Number(record.hireFeeAmount) > 0 || Number(hireRate) > 0);
        setForm({
          assetId: record.assetId || '',
          assignedToUserId: record.assignedToUserId || '',
          externalAssigneeName: record.externalAssigneeName || '',
          externalAssigneeEmail: record.externalAssigneeEmail || '',
          externalAssigneePhone: record.externalAssigneePhone || '',
          startDate: String(record.startDate || record.assignedAt || '').slice(0, 10),
          expectedReturnDate: String(record.expectedReturnDate || '').slice(0, 10),
          purpose: record.purpose || '', notes: record.notes || '',
          hireFeeUnitPrice: hireRate === '' ? '' : String(hireRate),
          hireFeeAmount: record.hireFeeAmount || '', hireFeeCurrency: record.hireFeeCurrency || 'USD',
        });
        setAssets((current) => current.some((asset) => String(asset.id) === String(record.assetId))
          ? current
          : [{ id: record.assetId, name: record.Asset?.name || 'Assigned asset', assetTag: record.Asset?.assetTag || '' }, ...current]);
      } catch (error) {
        toast.error(error.response?.data?.error || error.message || 'Unable to load this assignment');
        if (active) navigate('/assignments');
      } finally {
        if (active) setLoadingAssignment(false);
      }
    })();
    return () => { active = false; };
  }, [editId, navigate]);

  const selectedAsset = useMemo(
    () => assets.find((asset) => String(asset.id) === String(form.assetId)),
    [assets, form.assetId],
  );

  const selectedStaff = useMemo(
    () => staff.find((member) => String(member.id) === String(form.assignedToUserId)),
    [staff, form.assignedToUserId],
  );

  const update = (key, value) => setForm((current) => ({ ...current, [key]: value }));

  const onSubmit = async (e) => {
    e.preventDefault();
    if (!form.assetId) {
      toast.error('Select an available asset before continuing');
      return;
    }
    if (assigneeType === 'staff' && !form.assignedToUserId) {
      toast.error('Select the staff member receiving this asset');
      return;
    }
    if (assigneeType === 'external' && !form.externalAssigneeName.trim()) {
      toast.error('Enter the full name of the outside borrower');
      return;
    }
    if (isHire && (!form.hireFeeUnitPrice || Number(form.hireFeeUnitPrice) <= 0)) {
      toast.error('Enter a valid daily hire rate greater than zero');
      return;
    }
    if (isHire && (!form.startDate || !form.expectedReturnDate)) {
      toast.error('Select both the hire start date and expected return date');
      return;
    }
    if (isHire && form.expectedReturnDate < form.startDate) {
      toast.error('The return date cannot be earlier than the start date');
      return;
    }

    setLoading(true);
    try {
      const payload = { ...form };
      if (assigneeType === 'staff') {
        delete payload.externalAssigneeName;
        delete payload.externalAssigneeEmail;
        delete payload.externalAssigneePhone;
      } else {
        delete payload.assignedToUserId;
      }
      if (!isHire) {
        delete payload.hireFeeUnitPrice;
        delete payload.hireFeeAmount;
        delete payload.hireFeeCurrency;
      }
      if (isEditing) {
        const { data } = await client.put(`/assignments/${editId}`, payload);
        toast.success(data.paymentReset
          ? 'Assignment updated. Hire terms changed, so payment status was reset to unpaid.'
          : 'Assignment updated successfully');
      } else {
        await client.post('/assignments', payload);
        toast.success('Asset assigned successfully');
      }
      navigate('/assignments');
    } catch (err) {
      toast.error(err.response?.data?.error || 'Failed to create assignment');
    } finally {
      setLoading(false);
    }
  };

  const assetName = selectedAsset?.name || 'Select an asset';
  const assetTag = selectedAsset?.assetTag || 'Asset tag will appear here';
  const assetCategory = selectedAsset?.AssetCategory?.name || selectedAsset?.category || 'Category not specified';
  const assetModel = [selectedAsset?.brand, selectedAsset?.model].filter(Boolean).join(' / ') || 'Model not specified';
  const hireDays = billableDays(form.startDate, form.expectedReturnDate);
  const dailyHireRate = Number(form.hireFeeUnitPrice) || 0;
  const calculatedHireTotal = isHire && hireDays > 0 && dailyHireRate > 0 ? Math.round((dailyHireRate * hireDays + Number.EPSILON) * 100) / 100 : 0;
  const assigneeSummary = assigneeType === 'staff'
    ? (selectedStaff ? `${selectedStaff.firstName || ''} ${selectedStaff.lastName || ''}`.trim() : 'No staff member selected')
    : (form.externalAssigneeName.trim() || 'Outside borrower not yet named');

  return (
    <div className="mx-auto min-h-full max-w-6xl space-y-6 bg-transparent pb-10" style={{ backgroundColor: 'rgb(var(--th-page-bg))' }}>
      {/* Page introduction */}
      <div className="relative overflow-hidden rounded-2xl border p-5 sm:p-7" style={{ borderColor: 'rgb(var(--th-border))', background: 'linear-gradient(115deg, rgb(var(--th-surface)) 0%, rgb(var(--th-surface-alt)) 100%)' }}>
        <div className="pointer-events-none absolute -right-12 -top-20 h-64 w-64 rounded-full border opacity-30" style={{ borderColor: 'rgb(var(--th-link))' }} />
        <div className="pointer-events-none absolute -right-2 -bottom-28 h-64 w-64 rounded-full border opacity-20" style={{ borderColor: 'rgb(var(--th-link))' }} />
        <div className="relative flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <button type="button" onClick={() => navigate(-1)} className="mb-4 inline-flex items-center gap-2 text-xs font-semibold text-ink/55 transition hover:text-link">
              <ArrowLeft size={14} /> Back
            </button>
            <div className="mb-2 inline-flex items-center gap-2 rounded-full border px-3 py-1 text-[10px] font-bold uppercase tracking-[0.15em] text-link" style={{ borderColor: 'rgb(var(--th-border))', background: 'rgb(var(--th-surface) / 0.72)' }}>
              <Sparkles size={12} /> Asset management
            </div>
            <h1 className="font-display text-2xl font-bold tracking-tight text-ink sm:text-3xl">{isEditing ? 'Edit assignment' : 'Create an assignment'}</h1>
            <p className="mt-2 max-w-xl text-sm leading-6 text-ink/60">{isEditing ? 'Update the assignment details while preserving its history and payment record.' : 'Issue an asset to a team member or an external borrower, with clear return expectations and a complete assignment record.'}</p>
          </div>
          <div className="flex items-center gap-3 rounded-xl border px-4 py-3" style={{ borderColor: 'rgb(var(--th-border))', background: 'rgb(var(--th-surface) / 0.78)' }}>
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-accent/15 text-accent-dark"><ShieldCheck size={19} /></div>
            <div>
              <p className="text-xs font-semibold text-ink">Controlled asset handover</p>
              <p className="mt-0.5 text-[11px] text-ink/50">Recorded, traceable and accountable</p>
            </div>
          </div>
        </div>
      </div>

      <form onSubmit={onSubmit}>
        <div className="grid content-start items-start gap-5 lg:grid-cols-[minmax(0,1fr)_340px]">
          <div className="space-y-5">
            {/* Asset selection */}
            <Card className="overflow-hidden">
              <div className="border-b px-5 py-5 sm:px-6" style={{ borderColor: 'rgb(var(--th-border))' }}>
                <SectionHeading icon={Package} eyebrow="01 · Asset" title="Choose the asset" description="Select the available item being handed over." />
              </div>
              <div className="space-y-4 p-5 sm:p-6">
                <Select label="Asset *" required disabled={isEditing} value={form.assetId} onChange={(e) => update('assetId', e.target.value)}>
                  <option value="">Select an available asset</option>
                  {assets.map((asset) => <option key={asset.id} value={asset.id}>{asset.name} ({asset.assetTag || 'No tag'})</option>)}
                </Select>
                {loadingAssignment && <div className="flex items-center gap-2 text-xs text-ink/45"><Spinner size={14} /> Loading assignment details…</div>}
                {loadingOptions && <div className="flex items-center gap-2 text-xs text-ink/45"><Spinner size={14} /> Loading available assets and staff…</div>}
                {!loadingOptions && optionsError && <div className="flex items-start gap-2 rounded-lg border border-amber-500/30 bg-amber-500/10 p-3 text-xs text-amber-600"><Info size={15} className="mt-0.5 shrink-0" />{optionsError}</div>}
                {selectedAsset && (
                  <div className="flex flex-col gap-4 rounded-xl border p-4 sm:flex-row sm:items-center" style={{ borderColor: 'rgb(var(--th-border))', background: 'rgb(var(--th-surface-alt) / 0.55)' }}>
                    <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-xl border" style={{ borderColor: 'rgb(var(--th-border))', background: 'rgb(var(--th-surface))' }}>
                      <Package size={25} className="text-link" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="font-semibold text-ink">{assetName}</p>
                        <span className="inline-flex items-center gap-1 rounded-full bg-green-500/10 px-2 py-0.5 text-[10px] font-semibold text-green-600"><CheckCircle2 size={11} /> Available</span>
                      </div>
                      <p className="mt-1 font-mono text-[11px] text-link">{assetTag}</p>
                      <p className="mt-1 text-xs text-ink/55">{assetCategory} <span className="mx-1.5 opacity-40">·</span> {assetModel}</p>
                    </div>
                    {selectedAsset.purchasePrice != null && (
                      <div className="border-t pt-3 sm:border-l sm:border-t-0 sm:pl-4 sm:pt-0" style={{ borderColor: 'rgb(var(--th-border))' }}>
                        <p className="text-[10px] font-semibold uppercase tracking-wider text-ink/45">Recorded value</p>
                        <p className="mt-1 text-sm font-bold text-ink">{selectedAsset.currency || 'USD'} {formatMoney(selectedAsset.purchasePrice)}</p>
                      </div>
                    )}
                  </div>
                )}
              </div>
            </Card>

            {/* Borrower */}
            <Card className="overflow-hidden">
              <div className="border-b px-5 py-5 sm:px-6" style={{ borderColor: 'rgb(var(--th-border))' }}>
                <SectionHeading icon={Users} eyebrow="02 · Recipient" title="Who is receiving this asset?" description="Choose the borrower type, then enter their details." />
              </div>
              <div className="space-y-5 p-5 sm:p-6">
                <div className="grid grid-cols-2 gap-3">
                  <button type="button" onClick={() => setAssigneeType('staff')} aria-pressed={assigneeType === 'staff'} className={`group flex items-center gap-3 rounded-xl border p-3.5 text-left transition-all ${assigneeType === 'staff' ? 'border-link shadow-sm' : 'hover:border-link/50'}`} style={{ background: assigneeType === 'staff' ? 'rgb(var(--th-surface-alt))' : 'rgb(var(--th-surface))', borderColor: assigneeType === 'staff' ? 'rgb(var(--th-link))' : 'rgb(var(--th-border))' }}>
                    <span className={`flex h-10 w-10 items-center justify-center rounded-lg ${assigneeType === 'staff' ? 'bg-primary text-white' : 'text-ink/55'}`} style={assigneeType !== 'staff' ? { background: 'rgb(var(--th-surface-alt))' } : undefined}><UserRound size={19} /></span>
                    <span className="min-w-0"><span className="block text-sm font-semibold text-ink">Staff member</span><span className="mt-0.5 block text-[11px] text-ink/50">Internal team</span></span>
                    {assigneeType === 'staff' && <Check size={16} className="ml-auto shrink-0 text-link" />}
                  </button>
                  <button type="button" onClick={() => setAssigneeType('external')} aria-pressed={assigneeType === 'external'} className={`group flex items-center gap-3 rounded-xl border p-3.5 text-left transition-all ${assigneeType === 'external' ? 'border-link shadow-sm' : 'hover:border-link/50'}`} style={{ background: assigneeType === 'external' ? 'rgb(var(--th-surface-alt))' : 'rgb(var(--th-surface))', borderColor: assigneeType === 'external' ? 'rgb(var(--th-link))' : 'rgb(var(--th-border))' }}>
                    <span className={`flex h-10 w-10 items-center justify-center rounded-lg ${assigneeType === 'external' ? 'bg-primary text-white' : 'text-ink/55'}`} style={assigneeType !== 'external' ? { background: 'rgb(var(--th-surface-alt))' } : undefined}><UserRoundPlus size={19} /></span>
                    <span className="min-w-0"><span className="block text-sm font-semibold text-ink">Outside party</span><span className="mt-0.5 block text-[11px] text-ink/50">External borrower</span></span>
                    {assigneeType === 'external' && <Check size={16} className="ml-auto shrink-0 text-link" />}
                  </button>
                </div>

                {assigneeType === 'staff' ? (
                  <div className="space-y-2">
                    <Select label="Staff member *" required value={form.assignedToUserId} onChange={(e) => update('assignedToUserId', e.target.value)}>
                      <option value="">Select a staff member</option>
                      {staff.map((member) => <option key={member.id} value={member.id}>{member.firstName} {member.lastName} ({member.role})</option>)}
                    </Select>
                    {selectedStaff && <div className="flex items-center gap-2 text-xs text-ink/50"><CheckCircle2 size={14} className="text-accent-dark" /> Recipient selected · {selectedStaff.role || 'Team member'}</div>}
                  </div>
                ) : (
                  <div className="space-y-4">
                    <Input label="Full name *" required value={form.externalAssigneeName} onChange={(e) => update('externalAssigneeName', e.target.value)} placeholder="Enter borrower's full name" />
                    <div className="grid gap-4 sm:grid-cols-2">
                      <Input label="Email address" type="email" value={form.externalAssigneeEmail} onChange={(e) => update('externalAssigneeEmail', e.target.value)} placeholder="name@example.com" />
                      <Input label="Phone number" type="tel" value={form.externalAssigneePhone} onChange={(e) => update('externalAssigneePhone', e.target.value)} placeholder="Phone number" />
                    </div>
                    <p className="flex items-center gap-2 text-[11px] text-ink/50"><Mail size={13} /> Add an email address to support borrower email reminders.</p>
                  </div>
                )}
              </div>
            </Card>

            {/* Schedule and purpose */}
            <Card className="overflow-hidden">
              <div className="border-b px-5 py-5 sm:px-6" style={{ borderColor: 'rgb(var(--th-border))' }}>
                <SectionHeading icon={CalendarClock} eyebrow="03 · Handover" title="Set the assignment dates" description="Record when the asset leaves your custody and when it is due back." />
              </div>
              <div className="grid gap-5 p-5 sm:grid-cols-2 sm:p-6">
                <div className="sm:col-span-1">
                  <Input label={isHire ? 'Hire start date *' : 'Assignment start date'} type="date" required={isHire} value={form.startDate} onChange={(e) => update('startDate', e.target.value)} />
                  <p className="mt-1.5 text-[11px] text-ink/45">The date the asset is handed over or the hire begins.</p>
                </div>
                <div className="sm:col-span-1">
                  <Input label={isHire ? 'Expected return date *' : 'Expected return date'} type="date" min={form.startDate || undefined} required={isHire} value={form.expectedReturnDate} onChange={(e) => update('expectedReturnDate', e.target.value)} />
                  <p className="mt-1.5 text-[11px] text-ink/45">For paid hire, this date determines the billable period.</p>
                </div>
                <div className="sm:col-span-2">
                  <Input label="Purpose of assignment" placeholder="e.g. Field survey, equipment hire" value={form.purpose} onChange={(e) => update('purpose', e.target.value)} />
                  <p className="mt-1.5 text-[11px] text-ink/45">A short reason helps maintain a clear audit trail.</p>
                </div>
              </div>
            </Card>

            {/* Paid hire */}
            <Card className="overflow-hidden self-start">
              <div className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6">
                <div className="flex items-start gap-3">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-accent/15 text-accent-dark"><CircleDollarSign size={20} /></div>
                  <div>
                    <h2 className="text-sm font-semibold text-ink">Paid hire arrangement</h2>
                    <p className="mt-1 max-w-md text-xs leading-5 text-ink/55">Set a daily rate. TraceHub calculates the billable days and total hire charge from the start and return dates.</p>
                  </div>
                </div>
                <label className="inline-flex cursor-pointer items-center gap-3 self-start sm:self-center">
                  <span className="text-xs font-semibold text-ink">Enable paid hire</span>
                  <input type="checkbox" checked={isHire} onChange={(e) => setIsHire(e.target.checked)} className="peer sr-only" />
                  <span className={`relative h-6 w-11 rounded-full transition-colors ${isHire ? 'bg-primary' : 'bg-slate-300'}`}><span className={`absolute top-1 h-4 w-4 rounded-full bg-white shadow transition-transform ${isHire ? 'translate-x-6' : 'translate-x-1'}`} /></span>
                </label>
              </div>
              {isHire && (
                <div className="relative grid h-auto min-h-0 content-start gap-4 border-t p-5 sm:grid-cols-2 sm:px-6" style={{ borderColor: 'rgb(var(--th-border))', background: 'rgb(var(--th-surface-alt) / 0.45)' }}>
                  <Input label="Daily hire rate (USD) *" type="number" min="0.01" step="0.01" required value={form.hireFeeUnitPrice} onChange={(e) => update('hireFeeUnitPrice', e.target.value)} placeholder="e.g. 50.00" />
                  <div className="flex items-end pb-1">
                    <div className="flex w-full items-start gap-2 rounded-lg border p-3 text-xs leading-5 text-ink/55" style={{ borderColor: 'rgb(var(--th-border))', background: 'rgb(var(--th-surface))' }}><Info size={15} className="mt-0.5 shrink-0 text-link" />Enter the charge per day. The total is calculated automatically and saved with the assignment.</div>
                  </div>
                  <div className="sm:col-span-2 rounded-xl border p-4" style={{ borderColor: 'rgb(var(--th-border))', background: 'rgb(var(--th-surface))' }}>
                    <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
                      <Detail label="Billable days" value={hireDays ? `${hireDays} ${hireDays === 1 ? 'day' : 'days'}` : 'Select dates'} />
                      <Detail label="Daily rate" value={dailyHireRate > 0 ? `USD ${formatMoney(dailyHireRate)}` : 'Not set'} />
                      <div className="col-span-2 border-t pt-3 sm:col-span-1 sm:border-l sm:border-t-0 sm:pl-4 sm:pt-0" style={{ borderColor: 'rgb(var(--th-border))' }}>
                        <p className="text-[10px] font-semibold uppercase tracking-wider text-ink/45">Total hire charge</p>
                        <p className="mt-1 text-xl font-bold text-ink">USD {formatMoney(calculatedHireTotal)}</p>
                      </div>
                    </div>
                    <p className="mt-3 text-[11px] leading-5 text-ink/50">Calculation: daily rate × billable days. The return date is the end date; same-day hire is charged as one day.</p>
                  </div>
                </div>
              )}
            </Card>

            {/* Form actions */}
            <div className="flex flex-col-reverse gap-3 rounded-xl border p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5" style={{ borderColor: 'rgb(var(--th-border))', background: 'rgb(var(--th-surface))' }}>
              <p className="text-[11px] leading-5 text-ink/45">You can review this assignment later from the Assignments register.</p>
              <div className="flex flex-col-reverse gap-2 sm:flex-row">
                <Button type="button" variant="outline" onClick={() => navigate(-1)}>Cancel</Button>
                <Button type="submit" disabled={loading || loadingOptions || loadingAssignment} className="min-w-40">
                  {loading ? <><Spinner size={15} /> {isEditing ? 'Saving changes…' : 'Creating assignment…'}</> : <>{isEditing ? 'Save changes' : 'Assign asset'} <ArrowRight size={16} /></>}
                </Button>
              </div>
            </div>
          </div>

          {/* Live summary and reassurance */}
          <aside className="min-w-0 self-start space-y-5">
            <Card className="overflow-hidden">
              <div className="p-5" style={{ background: 'linear-gradient(135deg, rgb(var(--th-sidebar-bg)) 0%, rgb(var(--th-link)) 100%)' }}>
                <div className="flex items-center justify-between gap-3 text-white">
                  <div>
                    <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-white/65">Assignment preview</p>
                    <h2 className="mt-1 font-display text-lg font-semibold">Handover summary</h2>
                  </div>
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-white/20 bg-white/10"><ClipboardCheck size={20} /></div>
                </div>
              </div>
              <div className="space-y-5 p-5">
                <div>
                  <p className="text-[10px] font-semibold uppercase tracking-[0.13em] text-ink/45">Asset</p>
                  <p className="mt-1.5 text-sm font-semibold text-ink">{assetName}</p>
                  <p className="mt-1 font-mono text-[11px] text-link">{selectedAsset ? assetTag : 'Choose an asset to preview its tag'}</p>
                </div>
                <div className="grid grid-cols-2 gap-4 border-y py-4" style={{ borderColor: 'rgb(var(--th-border))' }}>
                  <Detail label="Category" value={selectedAsset ? assetCategory : '—'} />
                  <Detail label="Condition" value={selectedAsset?.condition || '—'} />
                  <Detail label="Borrower type" value={assigneeType === 'staff' ? 'Staff member' : 'Outside party'} />
                  <Detail label="Start date" value={form.startDate ? new Date(`${form.startDate}T00:00:00`).toLocaleDateString() : 'Not set'} />
                  <Detail label="Return date" value={form.expectedReturnDate ? new Date(`${form.expectedReturnDate}T00:00:00`).toLocaleDateString() : 'Not set'} />
                </div>
                <div>
                  <p className="text-[10px] font-semibold uppercase tracking-[0.13em] text-ink/45">Assigned to</p>
                  <p className="mt-1.5 text-sm font-semibold text-ink">{assigneeSummary}</p>
                  {assigneeType === 'external' && form.externalAssigneeEmail && <p className="mt-1 truncate text-xs text-ink/50">{form.externalAssigneeEmail}</p>}
                </div>
                {isHire && (
                  <div className="rounded-xl border p-3" style={{ borderColor: 'rgb(var(--th-border))', background: 'rgb(var(--th-surface-alt))' }}>
                    <p className="text-[10px] font-semibold uppercase tracking-wider text-ink/45">Hire cost estimate</p>
                    <p className="mt-1 text-lg font-bold text-ink">USD {formatMoney(calculatedHireTotal)}</p>
                    <p className="mt-0.5 text-[11px] text-ink/50">{hireDays || 0} billable days · Payment status will be tracked</p>
                  </div>
                )}
              </div>
            </Card>

            <Card className="p-5">
              <div className="flex items-center gap-2"><BellRing size={17} className="text-link" /><h3 className="text-sm font-semibold text-ink">Automatic return reminders</h3></div>
              <p className="mt-2 text-xs leading-5 text-ink/55">When a return date is set, TraceHub sends reminders 3 days before the expected return date and again on the due date.</p>
              <div className="mt-4 space-y-3">
                <div className="flex items-center gap-3"><span className="flex h-8 w-8 items-center justify-center rounded-lg" style={{ background: 'rgb(var(--th-surface-alt))' }}><Clock3 size={15} className="text-link" /></span><div><p className="text-xs font-semibold text-ink">3 days before</p><p className="text-[11px] text-ink/45">Upcoming return reminder</p></div></div>
                <div className="flex items-center gap-3"><span className="flex h-8 w-8 items-center justify-center rounded-lg" style={{ background: 'rgb(var(--th-surface-alt))' }}><CalendarClock size={15} className="text-link" /></span><div><p className="text-xs font-semibold text-ink">On the due date</p><p className="text-[11px] text-ink/45">Return date reminder</p></div></div>
              </div>
              <div className="mt-4 flex items-start gap-2 rounded-lg p-3 text-[11px] leading-5 text-ink/55" style={{ background: 'rgb(var(--th-surface-alt))' }}><Info size={14} className="mt-0.5 shrink-0 text-link" />Reminders go to the borrower and company administrators. External email reminders require an email address.</div>
            </Card>

            <div className="flex items-start gap-3 px-1 text-[11px] leading-5 text-ink/45"><ShieldCheck size={15} className="mt-0.5 shrink-0 text-accent-dark" /><p>Every assignment is recorded against the asset to support accountability and audit history.</p></div>
          </aside>
        </div>
      </form>
    </div>
  );
}
