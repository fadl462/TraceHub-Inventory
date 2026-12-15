import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  ArrowLeft, Building2, Users, Boxes, DollarSign, Globe, Clock, Link2, Calendar, RefreshCw,
} from 'lucide-react';
import client from '../../api/client';
import { Card, Badge, statusTone, Spinner } from '../../components/ui';
import { formatMoney } from '../../utils/formatMoney';

function formatDate(value) {
  if (!value) return '—';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? '—' : date.toLocaleDateString(undefined, {
    year: 'numeric', month: 'long', day: 'numeric',
  });
}

function getError(error, fallback) {
  return error?.response?.data?.error || error?.message || fallback;
}

export default function CompanyDetail() {
  const { id } = useParams();
  const [companyData, setCompanyData] = useState(null);
  const [users, setUsers] = useState([]);
  const [assets, setAssets] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [usersError, setUsersError] = useState('');
  const [assetsError, setAssetsError] = useState('');
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let cancelled = false;
    async function loadCompany() {
      setLoading(true);
      setError('');
      setUsersError('');
      setAssetsError('');
      const results = await Promise.allSettled([
        client.get(`/super-admin/companies/${id}`),
        client.get('/users', { params: { companyId: id } }),
        client.get('/assets', { params: { companyId: id, pageSize: 10 } }),
      ]);
      if (cancelled) return;

      const [companyResult, usersResult, assetsResult] = results;
      if (companyResult.status === 'fulfilled' && companyResult.value?.data?.company) {
        setCompanyData(companyResult.value.data);
      } else {
        setCompanyData(null);
        setError(companyResult.status === 'rejected'
          ? getError(companyResult.reason, 'Unable to retrieve this company.')
          : 'The company API response did not contain company details.');
      }

      if (usersResult.status === 'fulfilled') {
        const list = usersResult.value?.data?.users;
        setUsers(Array.isArray(list) ? list : []);
        if (!Array.isArray(list)) setUsersError('The users API returned an unexpected response.');
      } else {
        setUsers([]);
        setUsersError(getError(usersResult.reason, 'Unable to retrieve company users.'));
      }

      if (assetsResult.status === 'fulfilled') {
        const list = assetsResult.value?.data?.assets;
        setAssets(Array.isArray(list) ? list : []);
        if (!Array.isArray(list)) setAssetsError('The assets API returned an unexpected response.');
      } else {
        setAssets([]);
        setAssetsError(getError(assetsResult.reason, 'Unable to retrieve company assets.'));
      }
      setLoading(false);
    }
    loadCompany().catch((err) => {
      if (!cancelled) {
        setError(getError(err, 'An unexpected error occurred while loading the company.'));
        setLoading(false);
      }
    });
    return () => { cancelled = true; };
  }, [id, reloadKey]);

  const jumpTo = (section) => document.getElementById(section)?.scrollIntoView({ behavior: 'smooth', block: 'start' });

  if (loading) return <div className="flex justify-center py-20"><Spinner size={28} /></div>;

  if (!companyData?.company) {
    return (
      <div className="space-y-4">
        <Link to="/admin/companies" className="inline-flex items-center gap-1.5 text-sm text-ink/60 hover:text-ink"><ArrowLeft size={15} /> All companies</Link>
        <Card className="p-6">
          <h1 className="font-semibold text-ink">Unable to display company details</h1>
          <p className="mt-2 text-sm text-red-700" role="alert">{error || 'The company was not found.'}</p>
          <button type="button" onClick={() => setReloadKey((v) => v + 1)} className="mt-4 inline-flex items-center gap-2 rounded-lg bg-primary-700 px-4 py-2 text-sm font-semibold text-white"><RefreshCw size={14} /> Try again</button>
        </Card>
      </div>
    );
  }

  const { company, assetCount = 0, userCount = 0, revenueTotal = 0, payments = [] } = companyData;
  const subscriptionList = Array.isArray(company.Subscriptions) ? company.Subscriptions : [];
  const subscription = subscriptionList[0] || null;
  const safePayments = Array.isArray(payments) ? payments : [];

  return (
    <div className="space-y-6">
      <Link to="/admin/companies" className="inline-flex items-center gap-1.5 text-sm text-ink/60 hover:text-ink font-medium"><ArrowLeft size={15} /> All companies</Link>

      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-xl font-bold text-ink flex items-center gap-2"><Building2 size={20} className="text-link" />{company.name || 'Unnamed company'}</h1>
          <p className="text-sm text-ink/60 mt-0.5">{company.slug || 'No slug'} · {company.industry || 'No industry set'}</p>
        </div>
        <Badge tone={statusTone(company.status)}>{company.status || 'Unknown status'}</Badge>
      </div>

      <Card className="p-5">
        <p className="text-sm font-semibold text-ink mb-4">Registration details</p>
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4 text-sm">
          <div className="flex items-start gap-2"><Building2 size={15} className="text-ink/40 mt-0.5 shrink-0" /><div><p className="text-ink/50 text-xs">Account type</p><p className="text-ink capitalize">{company.type || '—'}</p></div></div>
          <div className="flex items-start gap-2"><Globe size={15} className="text-ink/40 mt-0.5 shrink-0" /><div><p className="text-ink/50 text-xs">Currency</p><p className="text-ink">{company.currency || '—'}</p></div></div>
          <div className="flex items-start gap-2"><Clock size={15} className="text-ink/40 mt-0.5 shrink-0" /><div><p className="text-ink/50 text-xs">Timezone</p><p className="text-ink">{company.timezone || '—'}</p></div></div>
          <div className="flex items-start gap-2"><Link2 size={15} className="text-ink/40 mt-0.5 shrink-0" /><div><p className="text-ink/50 text-xs">Custom domain</p><p className="text-ink">{company.customDomain || 'Not set'}</p></div></div>
          <div className="flex items-start gap-2"><Calendar size={15} className="text-ink/40 mt-0.5 shrink-0" /><div><p className="text-ink/50 text-xs">Registered on</p><p className="text-ink">{formatDate(company.createdAt)}</p></div></div>
          {company.trialEndsAt && <div className="flex items-start gap-2"><Calendar size={15} className="text-ink/40 mt-0.5 shrink-0" /><div><p className="text-ink/50 text-xs">Trial ends</p><p className="text-ink">{formatDate(company.trialEndsAt)}</p></div></div>}
        </div>
      </Card>

      <div className="grid sm:grid-cols-3 gap-4">
        <button type="button" onClick={() => jumpTo('assets-section')} className="text-left"><Card className="p-5 hover:shadow-card hover:-translate-y-0.5 transition-all h-full"><div className="h-10 w-10 rounded-xl bg-primary-50 text-link flex items-center justify-center mb-3"><Boxes size={18} /></div><p className="text-2xl font-bold text-ink">{Number(assetCount) || 0}</p><p className="text-xs text-ink/60 mt-1">Assets tracked</p></Card></button>
        <button type="button" onClick={() => jumpTo('users-section')} className="text-left"><Card className="p-5 hover:shadow-card hover:-translate-y-0.5 transition-all h-full"><div className="h-10 w-10 rounded-xl bg-primary-50 text-link flex items-center justify-center mb-3"><Users size={18} /></div><p className="text-2xl font-bold text-ink">{Number(userCount) || 0}</p><p className="text-xs text-ink/60 mt-1">Users</p></Card></button>
        <button type="button" onClick={() => jumpTo('invoices-section')} className="text-left"><Card className="p-5 hover:shadow-card hover:-translate-y-0.5 transition-all h-full"><div className="h-10 w-10 rounded-xl bg-primary-50 text-link flex items-center justify-center mb-3"><DollarSign size={18} /></div><p className="text-2xl font-bold text-ink">{company.currency || 'USD'} {formatMoney(revenueTotal)}</p><p className="text-xs text-ink/60 mt-1">Total revenue</p></Card></button>
      </div>

      <Card className="p-5"><p className="text-sm font-semibold text-ink mb-3">Subscription</p>{subscription ? <div className="flex items-center justify-between text-sm"><span className="text-ink/70">{subscription.SubscriptionPlan?.name || 'Plan'} · {subscription.billingCycle || '—'}</span><Badge tone={subscription.status === 'active' ? 'success' : subscription.status === 'past_due' ? 'warning' : 'default'}>{subscription.status || 'Unknown'}</Badge></div> : <p className="text-sm text-ink/50">No subscription on record.</p>}</Card>

      <div id="assets-section" className="scroll-mt-4"><Card className="overflow-hidden"><div className="px-5 py-3 border-b border-primary-50"><p className="text-sm font-semibold text-ink">Recent assets</p></div>{assetsError ? <p className="text-sm text-amber-700 bg-amber-50 px-5 py-4">{assetsError}</p> : assets.length === 0 ? <p className="text-sm text-ink/50 py-8 text-center">No assets registered yet.</p> : <div className="divide-y divide-primary-50">{assets.map((asset) => <div key={asset.id} className="px-5 py-3 flex items-center justify-between text-sm"><div><p className="font-medium text-ink">{asset.name || 'Unnamed asset'}</p><p className="text-xs text-ink/50 font-mono">{asset.assetTag || '—'}</p></div><Badge tone={statusTone(asset.status)}>{String(asset.status || 'unknown').replaceAll('_', ' ')}</Badge></div>)}</div>}</Card></div>

      <div id="users-section" className="scroll-mt-4"><Card className="overflow-hidden"><div className="px-5 py-3 border-b border-primary-50"><p className="text-sm font-semibold text-ink">Users at this company</p></div>{usersError ? <p className="text-sm text-amber-700 bg-amber-50 px-5 py-4">{usersError}</p> : users.length === 0 ? <p className="text-sm text-ink/50 py-8 text-center">No users found.</p> : <div className="divide-y divide-primary-50">{users.map((user) => <div key={user.id} className="px-5 py-3 flex items-center justify-between text-sm"><div><p className="font-medium text-ink">{[user.firstName, user.lastName].filter(Boolean).join(' ') || 'Unnamed user'}</p><p className="text-xs text-ink/50">{user.email || '—'}</p></div><Badge tone="default">{String(user.role || 'user').replaceAll('_', ' ')}</Badge></div>)}</div>}</Card></div>

      <div id="invoices-section" className="scroll-mt-4"><Card className="overflow-hidden"><div className="px-5 py-3 border-b border-primary-50"><p className="text-sm font-semibold text-ink">Invoices &amp; payment history</p></div>{safePayments.length === 0 ? <p className="text-sm text-ink/50 py-8 text-center">No payments recorded yet.</p> : <div className="overflow-x-auto"><table className="w-full text-sm"><thead><tr className="border-b border-primary-50 text-left text-xs uppercase tracking-wide text-ink/50"><th className="px-5 py-3 font-medium">Date</th><th className="px-5 py-3 font-medium">Invoice</th><th className="px-5 py-3 font-medium">Amount</th><th className="px-5 py-3 font-medium">Method</th><th className="px-5 py-3 font-medium">Status</th></tr></thead><tbody>{safePayments.map((payment) => <tr key={payment.id} className="border-b border-primary-50 last:border-0"><td className="px-5 py-3 text-ink/70">{formatDate(payment.paidAt || payment.createdAt)}</td><td className="px-5 py-3 text-ink/70 font-mono text-xs">{payment.invoiceNumber || payment.txRef || '—'}</td><td className="px-5 py-3 text-ink font-medium">{payment.currency || company.currency || 'USD'} {Number(payment.amount || 0).toFixed(2)}</td><td className="px-5 py-3 text-ink/70 capitalize">{payment.paymentMethod || '—'}</td><td className="px-5 py-3"><Badge tone={payment.status === 'successful' ? 'success' : payment.status === 'failed' ? 'danger' : 'warning'}>{payment.status || 'unknown'}</Badge></td></tr>)}</tbody></table></div>}</Card></div>
    </div>
  );
}
