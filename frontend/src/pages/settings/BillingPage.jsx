import { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { useTranslation } from 'react-i18next';
import { Check, CreditCard, ShieldCheck, ReceiptText, CalendarDays, Sparkles, WalletCards } from 'lucide-react';
import client from '../../api/client';
import { Card, Button, Badge, Spinner } from '../../components/ui';
import { formatMoney } from '../../utils/formatMoney';

export default function BillingPage() {
  const { t } = useTranslation();
  const [plans, setPlans] = useState([]);
  const [subscription, setSubscription] = useState(null);
  const [invoices, setInvoices] = useState([]);
  const [loading, setLoading] = useState(true);
  const [checkoutLoading, setCheckoutLoading] = useState(null);

  const load = async () => {
    setLoading(true);
    try {
      const [{ data: plansData }, { data: subData }, { data: invoicesData }] = await Promise.all([
        client.get('/plans'),
        client.get('/billing/subscription'),
        client.get('/billing/invoices'),
      ]);
      setPlans(plansData.plans || []);
      setSubscription(subData.subscription || null);
      setInvoices(invoicesData.invoices || []);
    } catch (err) {
      toast.error(err.response?.data?.error || 'Some billing information could not be loaded.');
    } finally { setLoading(false); }
  };

  useEffect(() => { load(); }, []);

  const subscribe = async (planId) => {
    setCheckoutLoading(planId);
    try {
      const { data } = await client.post('/billing/checkout', { planId, billingCycle: 'monthly' });
      if (data.checkoutUrl) window.location.href = data.checkoutUrl;
      else toast.error('Checkout is not available for this plan yet.');
    } catch (err) {
      toast.error(err.response?.data?.error || 'Could not start checkout. Payment gateway may not be configured yet.');
    } finally { setCheckoutLoading(null); }
  };

  const statusToneValue = subscription?.status === 'active' ? 'success' : subscription?.status === 'trialing' ? 'info' : 'warning';

  if (loading) return <div className="flex justify-center py-20"><Spinner size={28} /></div>;

  return (
    <div className="space-y-5">
      <section className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-[#102b50] via-[#174477] to-[#10233f] p-5 sm:p-7 text-white shadow-lg">
        <div className="pointer-events-none absolute -right-10 -top-20 h-64 w-64 rounded-full border border-white/10" />
        <div className="pointer-events-none absolute right-8 -top-10 h-48 w-48 rounded-full border border-emerald-300/20" />
        <div className="absolute right-16 top-12 h-2 w-2 rounded-full bg-emerald-300 shadow-[0_0_18px_5px_rgba(110,231,183,.4)] animate-pulse" />
        <div className="relative flex flex-wrap items-end justify-between gap-4">
          <div className="max-w-2xl">
            <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3 py-1 text-[11px] font-semibold uppercase tracking-[.16em] text-blue-100"><WalletCards size={13} /> Account · plans · payments</div>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">{t('billing.title')}</h1>
            <p className="mt-2 max-w-xl text-sm leading-6 text-blue-100/85">{t('billing.subtitle')}</p>
          </div>
          <div className="rounded-xl border border-white/15 bg-white/10 px-4 py-3 backdrop-blur-sm">
            <p className="text-[10px] uppercase tracking-[.16em] text-blue-100/70">Billing security</p>
            <p className="mt-1 flex items-center gap-2 text-sm font-semibold"><ShieldCheck size={16} className="text-emerald-300" /> Secure account billing</p>
          </div>
        </div>
      </section>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[
          { label: 'Current plan', value: subscription?.SubscriptionPlan?.name || 'No active plan', icon: CreditCard, note: 'Your subscription tier' },
          { label: 'Subscription', value: subscription?.status || 'Not subscribed', icon: ShieldCheck, note: 'Current account status' },
          { label: 'Invoices', value: invoices.length, icon: ReceiptText, note: 'Billing records available' },
          { label: 'Next billing date', value: subscription?.currentPeriodEnd ? new Date(subscription.currentPeriodEnd).toLocaleDateString() : '—', icon: CalendarDays, note: 'Based on your plan' },
        ].map((item) => {
          const Icon = item.icon;
          return <Card key={item.label} className="p-4 sm:p-5"><div className="flex items-center justify-between gap-2"><span className="text-xs font-medium text-ink/55">{item.label}</span><span className="rounded-xl bg-primary-50 p-2 text-link"><Icon size={17} /></span></div><p className="mt-3 truncate text-lg font-bold tracking-tight text-ink">{item.value}</p><p className="mt-1 text-[11px] text-ink/45">{item.note}</p></Card>;
        })}
      </div>

      {subscription && <Card className="overflow-hidden p-0">
        <div className="flex flex-wrap items-center justify-between gap-4 bg-gradient-to-r from-primary-50/80 to-transparent p-5">
          <div><p className="text-xs font-semibold uppercase tracking-[.14em] text-link">{t('billing.currentPlan')}</p><p className="mt-1 text-xl font-bold text-ink">{subscription.SubscriptionPlan?.name}</p><p className="mt-1 text-xs text-ink/55">{subscription.currentPeriodEnd ? t('billing.renewsEnds', { date: new Date(subscription.currentPeriodEnd).toLocaleDateString() }) : 'Your subscription details are up to date.'}</p></div>
          <div className="flex items-center gap-3"><Badge tone={statusToneValue}>{subscription.status}</Badge><div className="rounded-xl bg-white/80 p-3 text-link shadow-sm"><CreditCard size={22} /></div></div>
        </div>
      </Card>}

      <div>
        <div className="mb-4 flex flex-wrap items-end justify-between gap-2"><div><p className="text-xs font-semibold uppercase tracking-[.14em] text-link">Choose your workspace</p><h2 className="mt-1 text-lg font-bold text-ink">Plans built to scale with you</h2><p className="mt-1 text-xs text-ink/50">Compare the available plans and select the one that fits your operation.</p></div><span className="text-[11px] text-ink/40">Monthly billing</span></div>
        {plans.length === 0 ? <Card className="p-6 text-center"><div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-primary-50 text-link"><CreditCard size={22} /></div><h3 className="mt-3 font-semibold text-ink">Plans are currently unavailable</h3><p className="mt-1 text-xs text-ink/50">Available subscription options will appear here when the billing catalogue is ready.</p></Card> : (
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {plans.map((p, index) => <Card key={p.id} className={`relative flex flex-col p-5 transition-all hover:-translate-y-1 hover:shadow-lg ${subscription?.planId === p.id ? 'ring-2 ring-primary shadow-md' : ''}`}>
              {subscription?.planId === p.id && <div className="absolute right-4 top-4"><Badge tone="success">Your plan</Badge></div>}
              {index === 1 && !subscription?.planId && <div className="absolute right-4 top-4"><Badge tone="info">Popular</Badge></div>}
              <p className="font-semibold text-ink">{p.name}</p>
              <p className="mt-3 text-2xl font-bold tracking-tight text-link">{p.currency} {formatMoney(p.priceMonthly)}<span className="text-xs font-normal text-ink/50"> /mo</span></p>
              <p className="mt-1 text-xs text-ink/50">{p.assetLimit === -1 ? 'Unlimited assets' : `${p.assetLimit} assets`} · {p.userLimit === -1 ? 'Unlimited users' : `${p.userLimit} users`}</p>
              <div className="my-4 h-px bg-primary-100" />
              <ul className="flex-1 space-y-2">{(p.features || []).map((f) => <li key={f} className="flex items-start gap-2 text-xs leading-5 text-ink/65"><Check size={14} className="mt-0.5 shrink-0 text-emerald-600" />{f.replace(/_/g, ' ')}</li>)}</ul>
              <Button className="mt-5 w-full" variant={subscription?.planId === p.id ? 'outline' : 'primary'} disabled={subscription?.planId === p.id || checkoutLoading === p.id} onClick={() => subscribe(p.id)}>
                {subscription?.planId === p.id ? t('billing.currentPlan') : checkoutLoading === p.id ? t('billing.redirecting') : <><CreditCard size={15} /> {t('billing.subscribe')}</>}
              </Button>
            </Card>)}
          </div>
        )}
      </div>

      <Card className="overflow-hidden p-0">
        <div className="flex items-center justify-between gap-3 border-b border-primary-100 px-5 py-4"><div><h3 className="font-semibold text-ink">{t('billing.invoices')}</h3><p className="mt-0.5 text-xs text-ink/50">A record of your subscription payments.</p></div><ReceiptText size={19} className="text-link" /></div>
        {invoices.length === 0 ? <div className="p-6 text-center"><div className="mx-auto flex h-11 w-11 items-center justify-center rounded-xl bg-primary-50 text-link"><ReceiptText size={20} /></div><p className="mt-3 text-sm font-semibold text-ink">{t('billing.noInvoicesYet')}</p><p className="mt-1 text-xs text-ink/50">Invoices will appear here after a payment is initiated.</p></div> : <div className="divide-y divide-primary-50">
          {invoices.map((inv) => <div key={inv.id} className="flex flex-wrap items-center justify-between gap-3 px-5 py-3 text-sm"><div><p className="font-medium text-ink">{inv.invoiceNumber || inv.txRef}</p><p className="text-[11px] text-ink/45">{inv.createdAt ? new Date(inv.createdAt).toLocaleDateString() : 'Payment record'}</p></div><span className="font-semibold text-ink">{inv.currency} {formatMoney(inv.amount)}</span><Badge tone={inv.status === 'successful' ? 'success' : inv.status === 'pending' ? 'warning' : 'danger'}>{inv.status}</Badge></div>)}
        </div>}
      </Card>

      <div className="flex items-start gap-3 rounded-xl border border-primary-100 bg-primary-50/40 p-4"><Sparkles size={16} className="mt-0.5 shrink-0 text-link" /><p className="text-xs leading-5 text-ink/55">Plan prices and limits above come from the live billing catalogue. No sample charges or invoices are added to your account.</p></div>
    </div>
  );
}
