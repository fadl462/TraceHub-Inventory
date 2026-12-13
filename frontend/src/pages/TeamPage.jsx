import { useCallback, useEffect, useMemo, useState } from 'react';
import toast from 'react-hot-toast';
import {
  UsersRound, UserPlus, Search, ShieldCheck, UserCog, Clock3, Mail,
  Phone, CalendarDays, KeyRound, ShieldOff, UserCheck, UserX,
  Trash2, X, Copy, Check, RefreshCw
} from 'lucide-react';
import client from '../api/client';
import { useAuth } from '../context/AuthContext';

function timeAgo(dateStr) {
  if (!dateStr) return 'Never signed in';
  const date = new Date(dateStr);
  if (Number.isNaN(date.getTime())) return '—';
  const days = Math.floor((Date.now() - date.getTime()) / 86400000);
  if (days <= 0) return 'Today';
  if (days === 1) return 'Yesterday';
  if (days < 30) return `${days} days ago`;
  const months = Math.floor(days / 30);
  return `${months} month${months === 1 ? '' : 's'} ago`;
}

function initials(user) {
  return `${user.firstName?.[0] || ''}${user.lastName?.[0] || ''}`.toUpperCase() || 'TH';
}

function StatCard({ icon: Icon, label, value, note, tone = 'blue' }) {
  const tones = {
    blue: 'bg-blue-500/10 text-blue-500 ring-blue-500/15',
    green: 'bg-emerald-500/10 text-emerald-500 ring-emerald-500/15',
    amber: 'bg-amber-500/10 text-amber-500 ring-amber-500/15',
    violet: 'bg-violet-500/10 text-violet-500 ring-violet-500/15',
  };
  return (
    <div className="rounded-2xl border p-4 sm:p-5 transition-all duration-200 hover:-translate-y-0.5 hover:shadow-lg"
      style={{ background: 'rgb(var(--th-surface))', borderColor: 'rgb(var(--th-border))' }}>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-semibold uppercase tracking-[0.12em]" style={{ color: 'rgb(var(--th-text-muted))' }}>{label}</p>
          <p className="mt-3 text-3xl font-bold tracking-tight" style={{ color: 'rgb(var(--th-text))' }}>{value}</p>
          <p className="mt-1 text-xs" style={{ color: 'rgb(var(--th-text-muted))' }}>{note}</p>
        </div>
        <span className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ring-1 ${tones[tone]}`}>
          <Icon size={20} />
        </span>
      </div>
    </div>
  );
}

export default function TeamPage() {
  const { user: me } = useAuth();
  const [users, setUsers] = useState([]);
  const [seatInfo, setSeatInfo] = useState({ limit: null, used: 0 });
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [form, setForm] = useState({ firstName: '', lastName: '', email: '', phone: '', role: 'staff' });
  const [roleFilter, setRoleFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [search, setSearch] = useState('');
  const [temporaryPassword, setTemporaryPassword] = useState('');
  const [inviteEmailSent, setInviteEmailSent] = useState(false);
  const [copied, setCopied] = useState(false);

  const load = useCallback(async (showLoader = true) => {
    if (showLoader) setLoading(true);
    setLoadError('');
    try {
      const { data } = await client.get('/users');
      const memberRows = Array.isArray(data?.users) ? data.users : [];
      setUsers(memberRows);
      setSeatInfo({ limit: data?.userLimit ?? null, used: data?.currentUsers ?? memberRows.filter((u) => !!u.isActive).length });
    } catch (error) {
      const message = error.response?.data?.error || 'Unable to load team members. Please try again.';
      setLoadError(message);
      if (!showLoader) toast.error(message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const counts = useMemo(() => ({
    total: users.length,
    active: users.filter((u) => !!u.isActive).length,
    pending: users.filter((u) => !!u.mustChangePassword).length,
    managers: users.filter((u) => u.role === 'manager').length,
  }), [users]);

  const filteredUsers = useMemo(() => users.filter((u) => {
    if (roleFilter !== 'all' && u.role !== roleFilter) return false;
    if (statusFilter === 'active' && !u.isActive) return false;
    if (statusFilter === 'disabled' && u.isActive) return false;
    if (statusFilter === 'pending' && !u.mustChangePassword) return false;
    const q = search.trim().toLowerCase();
    if (q && !`${u.firstName || ''} ${u.lastName || ''} ${u.email || ''}`.toLowerCase().includes(q)) return false;
    return true;
  }), [users, roleFilter, statusFilter, search]);

  const resetForm = () => {
    setForm({ firstName: '', lastName: '', email: '', phone: '', role: 'staff' });
    setShowForm(false);
  };

  const onSubmit = async (event) => {
    event.preventDefault();
    if (submitting) return;
    setSubmitting(true);
    setTemporaryPassword('');
    setInviteEmailSent(false);
    try {
      const { data } = await client.post('/users', {
        firstName: form.firstName.trim(),
        lastName: form.lastName.trim(),
        email: form.email.trim().toLowerCase(),
        phone: form.phone.trim() || undefined,
        role: form.role,
      });
      toast.success(data?.inviteEmailSent ? 'Team member added and invitation sent.' : 'Team member added successfully.');
      setInviteEmailSent(!!data?.inviteEmailSent);
      setTemporaryPassword(data?.temporaryPassword || '');
      resetForm();
      await load(false);
    } catch (error) {
      toast.error(error.response?.data?.error || 'Unable to add this team member.');
    } finally {
      setSubmitting(false);
    }
  };

  const toggleActive = async (member) => {
    try {
      await client.patch(`/users/${member.id}`, { isActive: !member.isActive });
      toast.success(member.isActive ? 'Team member access disabled.' : 'Team member access restored.');
      await load(false);
    } catch (error) {
      toast.error(error.response?.data?.error || 'Unable to update this account.');
    }
  };

  const removeUser = async (member) => {
    if (!window.confirm(`Remove ${member.firstName} ${member.lastName} from this workspace? This cannot be undone.`)) return;
    try {
      await client.delete(`/users/${member.id}`);
      toast.success('Team member removed.');
      await load(false);
    } catch (error) {
      toast.error(error.response?.data?.error || 'Unable to remove this team member.');
    }
  };

  const copyPassword = async () => {
    try {
      await navigator.clipboard.writeText(temporaryPassword);
      setCopied(true);
      toast.success('Temporary password copied.');
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      toast.error('Copy failed. Please select and copy the password manually.');
    }
  };

  return (
    <div className="space-y-6 pb-8">
      {/* Page introduction */}
      <section className="relative overflow-hidden rounded-3xl border p-6 sm:p-8"
        style={{ background: 'linear-gradient(120deg, rgba(16,185,129,.13), rgba(59,130,246,.07) 58%, rgba(139,92,246,.08))', borderColor: 'rgb(var(--th-border))' }}>
        <div className="pointer-events-none absolute -right-12 -top-20 h-64 w-64 rounded-full bg-emerald-500/10 blur-3xl" />
        <div className="relative flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
          <div className="max-w-2xl">
            <div className="mb-3 inline-flex items-center gap-2 rounded-full border px-3 py-1 text-[11px] font-bold uppercase tracking-[0.16em]"
              style={{ color: 'rgb(var(--th-text-muted))', borderColor: 'rgb(var(--th-border))', background: 'rgb(var(--th-surface) / .55)' }}>
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
              Workspace access
            </div>
            <h1 className="text-2xl font-bold tracking-tight sm:text-3xl" style={{ color: 'rgb(var(--th-text))' }}>Team & permissions</h1>
            <p className="mt-2 max-w-xl text-sm leading-6" style={{ color: 'rgb(var(--th-text-muted))' }}>
              Bring the right people into your workspace. Manage roles, account access and onboarding from one place.
            </p>
            {seatInfo.limit !== null && seatInfo.limit >= 0 && (
              <div className="mt-4 inline-flex items-center gap-2 rounded-xl border px-3 py-2 text-xs" style={{ borderColor: 'rgb(var(--th-border))', background: 'rgb(var(--th-surface) / .55)', color: 'rgb(var(--th-text-muted))' }}>
                <UsersRound size={14} className="text-emerald-500" />
                <span><strong style={{ color: 'rgb(var(--th-text))' }}>{seatInfo.used} / {seatInfo.limit}</strong> plan seats in use</span>
              </div>
            )}
          </div>
          <button type="button" onClick={() => { setShowForm((v) => !v); setTemporaryPassword(''); }}
            className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-primary px-5 py-3 text-sm font-semibold text-white shadow-lg shadow-primary/20 transition hover:-translate-y-0.5 hover:shadow-xl focus-ring">
            {showForm ? <X size={17} /> : <UserPlus size={17} />}
            {showForm ? 'Close form' : 'Add team member'}
          </button>
        </div>
      </section>

      {/* Overview */}
      <section className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard icon={UsersRound} label="Team members" value={counts.total} note="People in this workspace" tone="blue" />
        <StatCard icon={UserCheck} label="Active accounts" value={counts.active} note="Can currently access TraceHub" tone="green" />
        <StatCard icon={KeyRound} label="Awaiting setup" value={counts.pending} note="Must set a personal password" tone="amber" />
        <StatCard icon={UserCog} label="Managers" value={counts.managers} note="Members with manager access" tone="violet" />
      </section>

      {/* Invitation form */}
      {showForm && (
        <section className="overflow-hidden rounded-2xl border shadow-sm" style={{ background: 'rgb(var(--th-surface))', borderColor: 'rgb(var(--th-border))' }}>
          <div className="flex items-start gap-3 border-b px-5 py-4 sm:px-6" style={{ borderColor: 'rgb(var(--th-border))' }}>
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-500/10 text-emerald-500"><UserPlus size={19} /></div>
            <div>
              <h2 className="font-semibold" style={{ color: 'rgb(var(--th-text))' }}>Invite a colleague</h2>
              <p className="mt-0.5 text-xs" style={{ color: 'rgb(var(--th-text-muted))' }}>Create their workspace account and send their sign-in details.</p>
            </div>
          </div>
          <form onSubmit={onSubmit} className="grid gap-4 p-5 sm:grid-cols-2 sm:p-6">
            <label className="block">
              <span className="mb-1.5 block text-xs font-semibold" style={{ color: 'rgb(var(--th-text-muted))' }}>First name *</span>
              <input required autoComplete="given-name" value={form.firstName} onChange={(e) => setForm({ ...form, firstName: e.target.value })}
                className="w-full rounded-xl border px-3.5 py-3 text-sm outline-none transition focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/15"
                style={{ background: 'rgb(var(--th-surface-alt))', color: 'rgb(var(--th-text))', borderColor: 'rgb(var(--th-border))' }} placeholder="e.g. Ama" />
            </label>
            <label className="block">
              <span className="mb-1.5 block text-xs font-semibold" style={{ color: 'rgb(var(--th-text-muted))' }}>Last name *</span>
              <input required autoComplete="family-name" value={form.lastName} onChange={(e) => setForm({ ...form, lastName: e.target.value })}
                className="w-full rounded-xl border px-3.5 py-3 text-sm outline-none transition focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/15"
                style={{ background: 'rgb(var(--th-surface-alt))', color: 'rgb(var(--th-text))', borderColor: 'rgb(var(--th-border))' }} placeholder="e.g. Mensah" />
            </label>
            <label className="block">
              <span className="mb-1.5 block text-xs font-semibold" style={{ color: 'rgb(var(--th-text-muted))' }}>Work email *</span>
              <input required type="email" autoComplete="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })}
                className="w-full rounded-xl border px-3.5 py-3 text-sm outline-none transition focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/15"
                style={{ background: 'rgb(var(--th-surface-alt))', color: 'rgb(var(--th-text))', borderColor: 'rgb(var(--th-border))' }} placeholder="name@company.com" />
            </label>
            <label className="block">
              <span className="mb-1.5 block text-xs font-semibold" style={{ color: 'rgb(var(--th-text-muted))' }}>Phone number <span className="font-normal">(optional)</span></span>
              <input type="tel" autoComplete="tel" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })}
                className="w-full rounded-xl border px-3.5 py-3 text-sm outline-none transition focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/15"
                style={{ background: 'rgb(var(--th-surface-alt))', color: 'rgb(var(--th-text))', borderColor: 'rgb(var(--th-border))' }} placeholder="+233 ..." />
            </label>
            <label className="block sm:col-span-2">
              <span className="mb-1.5 block text-xs font-semibold" style={{ color: 'rgb(var(--th-text-muted))' }}>Workspace role *</span>
              <select value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value })}
                className="w-full rounded-xl border px-3.5 py-3 text-sm outline-none transition focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/15"
                style={{ background: 'rgb(var(--th-surface-alt))', color: 'rgb(var(--th-text))', borderColor: 'rgb(var(--th-border))' }}>
                <option value="staff">Staff — standard workspace access</option>
                <option value="manager">Manager — team and operational oversight</option>
              </select>
            </label>
            <div className="sm:col-span-2 flex flex-col-reverse gap-2 border-t pt-4 sm:flex-row sm:items-center sm:justify-between" style={{ borderColor: 'rgb(var(--th-border))' }}>
              <p className="max-w-lg text-xs leading-5" style={{ color: 'rgb(var(--th-text-muted))' }}>
                A temporary password is generated. The new member must choose a personal password at first sign-in.
              </p>
              <div className="flex justify-end gap-2">
                <button type="button" onClick={resetForm} className="rounded-xl border px-4 py-2.5 text-sm font-semibold transition hover:bg-black/5" style={{ borderColor: 'rgb(var(--th-border))', color: 'rgb(var(--th-text-muted))' }}>Cancel</button>
                <button type="submit" disabled={submitting} className="inline-flex items-center gap-2 rounded-xl bg-primary px-5 py-2.5 text-sm font-semibold text-white shadow-md transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-60">
                  {submitting ? <RefreshCw size={15} className="animate-spin" /> : <Mail size={15} />}
                  {submitting ? 'Creating account…' : 'Create & invite'}
                </button>
              </div>
            </div>
          </form>
        </section>
      )}

      {/* One-time password notice when email delivery is not configured */}
      {!!temporaryPassword && !inviteEmailSent && (
        <section className="rounded-2xl border border-amber-500/30 bg-amber-500/10 p-4 sm:p-5">
          <div className="flex items-start gap-3">
            <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-amber-500/15 text-amber-500"><KeyRound size={18} /></div>
            <div className="min-w-0 flex-1">
              <p className="font-semibold" style={{ color: 'rgb(var(--th-text))' }}>Account created — share the temporary password securely</p>
              <p className="mt-1 text-xs leading-5" style={{ color: 'rgb(var(--th-text-muted))' }}>The invitation email could not be sent because email delivery is not configured or available. This password is shown only once. The member will be required to change it after signing in.</p>
              <div className="mt-3 flex flex-wrap items-center gap-2">
                <code className="rounded-lg border px-3 py-2 text-sm font-semibold tracking-wider" style={{ borderColor: 'rgb(var(--th-border))', color: 'rgb(var(--th-text))' }}>{temporaryPassword}</code>
                <button type="button" onClick={copyPassword} className="inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-semibold" style={{ borderColor: 'rgb(var(--th-border))', color: 'rgb(var(--th-text))' }}>
                  {copied ? <Check size={14} /> : <Copy size={14} />}{copied ? 'Copied' : 'Copy password'}
                </button>
                <button type="button" onClick={() => setTemporaryPassword('')} className="rounded-lg px-3 py-2 text-xs font-semibold" style={{ color: 'rgb(var(--th-text-muted))' }}>Dismiss</button>
              </div>
            </div>
          </div>
        </section>
      )}

      {inviteEmailSent && (
        <section className="flex items-start gap-3 rounded-2xl border border-emerald-500/25 bg-emerald-500/10 p-4">
          <span className="mt-0.5 flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-500"><Check size={18} /></span>
          <div><p className="font-semibold" style={{ color: 'rgb(var(--th-text))' }}>Invitation sent successfully</p><p className="mt-1 text-xs" style={{ color: 'rgb(var(--th-text-muted))' }}>The new member has been emailed their temporary sign-in details and will be prompted to set a new password.</p></div>
          <button type="button" onClick={() => setInviteEmailSent(false)} className="ml-auto rounded-lg p-1" style={{ color: 'rgb(var(--th-text-muted))' }}><X size={16} /></button>
        </section>
      )}

      {/* Register and filters */}
      <section className="overflow-hidden rounded-2xl border" style={{ background: 'rgb(var(--th-surface))', borderColor: 'rgb(var(--th-border))' }}>
        <div className="flex flex-col gap-4 border-b p-5 sm:flex-row sm:items-center sm:justify-between" style={{ borderColor: 'rgb(var(--th-border))' }}>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="font-semibold" style={{ color: 'rgb(var(--th-text))' }}>Team directory</h2>
              <span className="rounded-full bg-emerald-500/10 px-2 py-0.5 text-[11px] font-bold text-emerald-500">{filteredUsers.length}</span>
            </div>
            <p className="mt-1 text-xs" style={{ color: 'rgb(var(--th-text-muted))' }}>Manage workspace members, roles and account status.</p>
          </div>
          <button type="button" onClick={() => load()} className="inline-flex items-center justify-center gap-2 self-start rounded-lg border px-3 py-2 text-xs font-semibold transition hover:bg-black/5 sm:self-auto" style={{ borderColor: 'rgb(var(--th-border))', color: 'rgb(var(--th-text-muted))' }}>
            <RefreshCw size={13} /> Refresh list
          </button>
        </div>
        <div className="grid gap-3 border-b p-4 sm:grid-cols-[minmax(220px,1fr)_190px_190px]" style={{ borderColor: 'rgb(var(--th-border))' }}>
          <label className="relative block">
            <Search size={16} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2" style={{ color: 'rgb(var(--th-text-muted))' }} />
            <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search name or email…"
              className="w-full rounded-xl border py-2.5 pl-10 pr-3 text-sm outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/15"
              style={{ background: 'rgb(var(--th-surface-alt))', color: 'rgb(var(--th-text))', borderColor: 'rgb(var(--th-border))' }} />
          </label>
          <select value={roleFilter} onChange={(e) => setRoleFilter(e.target.value)} className="rounded-xl border px-3 py-2.5 text-sm outline-none focus:border-emerald-500" style={{ background: 'rgb(var(--th-surface-alt))', color: 'rgb(var(--th-text))', borderColor: 'rgb(var(--th-border))' }}>
            <option value="all">All roles</option><option value="company_admin">Company admin</option><option value="manager">Manager</option><option value="staff">Staff</option>
          </select>
          <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="rounded-xl border px-3 py-2.5 text-sm outline-none focus:border-emerald-500" style={{ background: 'rgb(var(--th-surface-alt))', color: 'rgb(var(--th-text))', borderColor: 'rgb(var(--th-border))' }}>
            <option value="all">All statuses</option><option value="active">Active</option><option value="disabled">Disabled</option><option value="pending">Awaiting setup</option>
          </select>
        </div>

        {loading ? (
          <div className="flex items-center justify-center gap-3 py-16 text-sm" style={{ color: 'rgb(var(--th-text-muted))' }}><RefreshCw size={17} className="animate-spin" /> Loading team directory…</div>
        ) : loadError ? (
          <div className="flex flex-col items-center px-6 py-14 text-center">
            <div className="mb-3 rounded-2xl bg-red-500/10 p-3 text-red-500"><UserX size={24} /></div>
            <p className="font-semibold" style={{ color: 'rgb(var(--th-text))' }}>Team directory could not be loaded</p>
            <p className="mt-1 max-w-md text-sm" style={{ color: 'rgb(var(--th-text-muted))' }}>{loadError}</p>
            <button onClick={() => load()} className="mt-4 rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-white">Try again</button>
          </div>
        ) : filteredUsers.length === 0 ? (
          <div className="flex flex-col items-center px-6 py-14 text-center">
            <div className="mb-3 rounded-2xl bg-emerald-500/10 p-3 text-emerald-500"><UsersRound size={25} /></div>
            <p className="font-semibold" style={{ color: 'rgb(var(--th-text))' }}>{users.length ? 'No team members match these filters' : 'Your team starts here'}</p>
            <p className="mt-1 max-w-sm text-sm" style={{ color: 'rgb(var(--th-text-muted))' }}>{users.length ? 'Try changing your search or filters.' : 'Invite a colleague to help manage assets and operations.'}</p>
            {!users.length && <button onClick={() => setShowForm(true)} className="mt-4 inline-flex items-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold text-white"><UserPlus size={15} /> Add your first member</button>}
          </div>
        ) : (
          <div className="divide-y" style={{ borderColor: 'rgb(var(--th-border))' }}>
            {filteredUsers.map((member) => (
              <article key={member.id} className="flex flex-col gap-4 px-4 py-4 transition-colors hover:bg-black/[0.025] sm:flex-row sm:items-center sm:justify-between sm:px-5">
                <div className="flex min-w-0 items-start gap-3">
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-emerald-500/20 to-blue-500/15 text-sm font-bold text-emerald-500 ring-1 ring-emerald-500/15">{initials(member)}</div>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="truncate text-sm font-semibold" style={{ color: 'rgb(var(--th-text))' }}>{member.firstName} {member.lastName}</h3>
                      {member.id === me?.id && <span className="rounded-full bg-blue-500/10 px-2 py-0.5 text-[10px] font-bold text-blue-500">YOU</span>}
                      {member.mustChangePassword && <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/10 px-2 py-0.5 text-[10px] font-semibold text-amber-500"><KeyRound size={10} /> Setup pending</span>}
                    </div>
                    <div className="mt-1.5 flex flex-wrap gap-x-4 gap-y-1 text-xs" style={{ color: 'rgb(var(--th-text-muted))' }}>
                      <span className="inline-flex items-center gap-1.5"><Mail size={12} />{member.email}</span>
                      {member.phone && <span className="inline-flex items-center gap-1.5"><Phone size={12} />{member.phone}</span>}
                      <span className="inline-flex items-center gap-1.5"><Clock3 size={12} />Last active: {timeAgo(member.lastLoginAt)}</span>
                      {member.createdAt && <span className="inline-flex items-center gap-1.5"><CalendarDays size={12} />Joined {new Date(member.createdAt).toLocaleDateString()}</span>}
                    </div>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2 sm:justify-end">
                  <span className={`rounded-full px-2.5 py-1 text-[11px] font-semibold ${member.role === 'company_admin' ? 'bg-blue-500/10 text-blue-500' : member.role === 'manager' ? 'bg-violet-500/10 text-violet-500' : 'bg-slate-500/10 text-slate-500'}`}>
                    {member.role === 'company_admin' ? 'Company admin' : member.role === 'manager' ? 'Manager' : 'Staff'}
                  </span>
                  <span className={`rounded-full px-2.5 py-1 text-[11px] font-semibold ${member.isActive ? 'bg-emerald-500/10 text-emerald-500' : 'bg-rose-500/10 text-rose-500'}`}>
                    {member.isActive ? 'Active' : 'Disabled'}
                  </span>
                  {member.id !== me?.id && (
                    <div className="flex items-center gap-1 border-l pl-2" style={{ borderColor: 'rgb(var(--th-border))' }}>
                      <button type="button" onClick={() => toggleActive(member)} title={member.isActive ? 'Disable access' : 'Enable access'}
                        className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-2 text-xs font-semibold transition hover:bg-black/5"
                        style={{ color: 'rgb(var(--th-text-muted))' }}>
                        {member.isActive ? <ShieldOff size={14} /> : <ShieldCheck size={14} />}{member.isActive ? 'Disable' : 'Enable'}
                      </button>
                      <button type="button" onClick={() => removeUser(member)} title="Remove team member" className="rounded-lg p-2 text-rose-500 transition hover:bg-rose-500/10"><Trash2 size={14} /></button>
                    </div>
                  )}
                </div>
              </article>
            ))}
          </div>
        )}
        <div className="flex flex-col gap-1 border-t px-5 py-3 text-[11px] sm:flex-row sm:items-center sm:justify-between" style={{ borderColor: 'rgb(var(--th-border))', color: 'rgb(var(--th-text-muted))' }}>
          <span>Showing {filteredUsers.length} of {users.length} team members</span>
          <span className="inline-flex items-center gap-1"><ShieldCheck size={12} /> Access changes are recorded for accountability</span>
        </div>
      </section>
    </div>
  );
}
