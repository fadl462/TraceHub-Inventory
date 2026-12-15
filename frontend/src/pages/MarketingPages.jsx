import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import client from '../api/client';
import SiteHeader from '../components/landing/SiteHeader';
import SiteFooter from '../components/landing/SiteFooter';
import { HowItWorks, DepreciationProof, Features, TrackedOperations, Pricing, formatPlan, defaultPlans } from './Landing';

function PageFrame({ children }) {
  return <div className="min-h-screen bg-surface"><SiteHeader />{children}<SiteFooter /></div>;
}

export function HowItWorksPage() {
  return <PageFrame><main><HowItWorks /><DepreciationProof /></main></PageFrame>;
}

export function FeaturesPage() {
  return <PageFrame><main><Features /><TrackedOperations /></main></PageFrame>;
}

export function PricingPage() {
  const { t } = useTranslation();
  const [rawPlans, setRawPlans] = useState(null);
  const [billingCycle, setBillingCycle] = useState('monthly');
  useEffect(() => {
    let active = true;
    client.get('/plans').then(({ data }) => { if (active && data.plans?.length) setRawPlans(data.plans); }).catch(() => {});
    return () => { active = false; };
  }, []);
  const plans = rawPlans
    ? rawPlans.map((p) => formatPlan(p, t, billingCycle))
    : defaultPlans(t).map((p) => {
      const amount = Number(String(p.price).replace(/[^0-9.]/g, ''));
      return { ...p, price: billingCycle === 'annual' && amount > 0 ? `$${amount * 10}` : p.price, period: p.period === t('landing.for30Days') ? p.period : (billingCycle === 'annual' ? t('landing.perYear') : t('landing.perMonth')) };
    });
  return <PageFrame><main><Pricing plans={plans} billingCycle={billingCycle} onBillingCycleChange={setBillingCycle} /></main></PageFrame>;
}
