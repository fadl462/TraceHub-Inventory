import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Activity, AlertTriangle, ArrowUpRight, BarChart3, CalendarClock,
  CheckCircle2, Clock3, Download, FileText, Layers3, MapPin, Package, RefreshCw,
  ShieldCheck, Sparkles, TrendingDown, Wallet, Presentation, CircleDollarSign,
} from 'lucide-react';
import {
  Area, AreaChart, Bar, BarChart, CartesianGrid, Cell, Legend, Pie, PieChart,
  ResponsiveContainer, Tooltip, XAxis, YAxis,
} from 'recharts';
import client from '../../api/client';
import { Card, Spinner, Button, Select, Badge } from '../../components/ui';
import { useAuth } from '../../context/AuthContext';
import { exportToCsv } from '../../utils/exportCsv';
import { exportToPdf } from '../../utils/exportPdf';
import { exportToPptx } from '../../utils/exportPptx';
import { formatMoney } from '../../utils/formatMoney';

const BLUE = '#4D8FE8';
const GREEN = '#20B486';
const AMBER = '#E6A23C';
const RED = '#E46B73';
const VIOLET = '#9475DB';
const SLATE = '#8493A8';
const PALETTE = [BLUE, GREEN, AMBER, VIOLET, RED, SLATE];
const number = value => new Intl.NumberFormat('en-US').format(Number(value || 0));
const dateLabel = value => value ? new Date(`${String(value).slice(0, 10)}T00:00:00`).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' }) : '—';
const monthLabel = value => {
  if (!value) return '';
  const [year, month] = value.split('-').map(Number);
  return new Date(year, month - 1, 1).toLocaleDateString(undefined, { month: 'short', year: '2-digit' });
};
const titleCase = value => String(value || 'Unknown').replace(/[_-]/g, ' ').replace(/\b\w/g, c => c.toUpperCase());

function MetricCard({ label, value, detail, icon: Icon, accent = BLUE, trend }) {
  return (
    <Card className="p-5 relative overflow-hidden">
      <div className="absolute -right-5 -top-7 h-24 w-24 rounded-full opacity-[0.07]" style={{ background: accent }} />
      <div className="relative flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-semibold uppercase tracking-[0.12em] text-ink/55">{label}</p>
          <p className="mt-3 text-2xl font-bold tracking-tight text-ink break-words">{value}</p>
          {detail && <p className="mt-1.5 text-xs text-ink/55">{detail}</p>}
        </div>
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl" style={{ background: `${accent}1A`, color: accent }}>
          <Icon size={20} />
        </span>
      </div>
      {trend && <div className="relative mt-3 flex items-center gap-1 text-xs" style={{ color: accent }}><ArrowUpRight size={13} />{trend}</div>}
    </Card>
  );
}

function SectionHeading({ eyebrow, title, description, action }) {
  return (
    <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
      <div>
        {eyebrow && <p className="mb-1 text-[10px] font-bold uppercase tracking-[0.16em] text-link">{eyebrow}</p>}
        <h2 className="text-base font-bold text-ink">{title}</h2>
        {description && <p className="mt-1 text-xs text-ink/55">{description}</p>}
      </div>
      {action}
    </div>
  );
}

function EmptyPanel({ text }) {
  return <div className="flex min-h-44 flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-primary-200 px-5 text-center"><BarChart3 size={24} className="text-ink/25" /><p className="text-sm text-ink/55">{text}</p></div>;
}

export default function ReportsPage({ embedded = false } = {}) {
  const { company } = useAuth();
  const [period, setPeriod] = useState('12m');
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');
  const money = value => `${company?.currency || data?.currency || 'USD'} ${formatMoney(value)}`;

  const loadReports = useCallback(async (quiet = false) => {
    if (quiet) setRefreshing(true); else setLoading(true);
    setError('');
    try {
      const response = await client.get('/reports/dashboard', { params: { period } });
      setData(response.data);
    } catch (err) {
      setError(err?.response?.data?.error || 'We could not load your company reports. Please try again.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [period]);

  useEffect(() => { loadReports(); }, [loadReports]);

  const categoryTotal = useMemo(() => (data?.categories || []).reduce((sum, item) => sum + Number(item.count || 0), 0), [data]);
  const generatedLabel = data?.generatedAt ? new Date(data.generatedAt).toLocaleString() : '—';

  const sections = useMemo(() => {
    if (!data) return [];
    return [
      { heading: 'Executive summary', columns: ['Metric', 'Value'], rows: [
        ['Total assets', number(data.assets.total)], ['Available assets', number(data.assets.available)],
        ['Currently assigned assets', number(data.assets.assigned)], ['Assets in maintenance', number(data.assets.maintenance)],
        ['Disposed assets', number(data.assets.disposed)], ['Assets with purchase values', number(data.assets.priced)],
        ['Assets with current-value estimates', number(data.assets.valued)],
        ['Portfolio purchase value', money(data.assets.purchaseValue)],
        ['Portfolio current value', money(data.assets.currentValue)], ['Estimated depreciation', money(data.assets.estimatedDepreciation)],
        ['Total assignments', number(data.assignments.total)], ['Active assignments', number(data.assignments.active)],
        ['Returned assignments', number(data.assignments.returned)], ['Overdue assignments', number(data.assignments.overdue)],
        ['Hire assignments', number(data.hireFinance.hireCount)],
        ['Contracted hire charges', money(data.hireFinance.contracted)], ['Hire fees marked paid', money(data.hireFinance.collected)],
        ['Hire fees marked unpaid', money(data.hireFinance.outstanding)],
      ] },
      { heading: 'Assets by category', columns: ['Category', 'Assets', 'Purchase value'], rows: data.categories.map(x => [x.name, number(x.count), money(x.purchaseValue)]) },
      { heading: 'Asset status', columns: ['Status', 'Assets'], rows: data.assetStatuses.map(x => [titleCase(x.status), number(x.count)]) },
      { heading: 'Asset health', columns: ['Health tier', 'Assets'], rows: [
        ['Healthy', number(data.health.healthy)], ['Needs attention', number(data.health.attention)],
        ['Critical', number(data.health.critical)], ['Not assessed', number(data.health.unassessed)],
      ] },
      { heading: 'Monthly hire performance', columns: ['Month', 'Hires', 'Contracted', 'Marked paid', 'Marked unpaid', 'Assets registered'], rows: data.monthly.map(x => [monthLabel(x.month), number(x.hires), money(x.contracted), money(x.collected), money(x.outstanding), number(x.assetsRegistered)]) },
      { heading: 'Recent hire register', columns: ['Asset', 'Borrower', 'Hire period', 'Hire charge', 'Payment'], rows: data.recentHires.map(x => [x.assetName || '—', x.assigneeName, `${dateLabel(x.startDate || x.assignedAt)} to ${dateLabel(x.expectedReturnDate)}`, money(x.hireFeeAmount), Number(x.hireFeePaid) ? 'Paid' : 'Unpaid']) },
      { heading: 'Depreciation watchlist', columns: ['Asset', 'Asset tag', 'Purchase value', 'Estimated current value', 'Suggested disposal'], rows: data.depreciationWatchlist.map(x => [x.name, x.assetTag, money(x.purchaseValue), x.currentValue == null ? 'Not estimated' : money(x.currentValue), dateLabel(x.aiSuggestedDisposalDate)]) },
      { heading: 'Upcoming returns', columns: ['Asset', 'Borrower', 'Expected return'], rows: data.upcomingReturns.map(x => [x.assetName || '—', x.assigneeName || '—', dateLabel(x.expectedReturnDate)]) },
      { heading: 'Assets by location', columns: ['Location', 'Assets'], rows: data.locations.map(x => [x.name, number(x.assetCount)]) },
      { heading: 'Location scan activity', columns: ['Event type', 'Location', 'Events'], rows: data.locationActivity.map(x => [titleCase(x.eventType), x.locationName, number(x.count)]) },
      { heading: 'Disposal pipeline', columns: ['Status', 'Cases'], rows: data.disposalPipeline.map(x => [titleCase(x.status), number(x.count)]) },
    ];
  }, [data, company?.currency]);

  const exportRows = useMemo(() => sections.flatMap(section => [
    { report_section: section.heading, metric_or_record: '', value: '' },
    ...section.rows.map(row => ({ report_section: section.heading, metric_or_record: row[0], value: row.slice(1).join(' | ') })),
  ]), [sections]);

  const exportCsv = () => exportToCsv('tracehub-company-analytics', exportRows);
  const exportPdf = () => exportToPdf('tracehub-company-analytics', 'Reports & Analytics', `${company?.name || 'Company workspace'} · ${period} · ${company?.currency || data?.currency || 'USD'} · Generated ${generatedLabel}`, sections);
  const exportPptx = () => exportToPptx('tracehub-company-analytics', 'Reports & Analytics', `${company?.name || 'Company workspace'} · ${period} · ${company?.currency || data?.currency || 'USD'} · Generated ${generatedLabel}`, sections);

  if (loading && !data) return <div className="flex min-h-[55vh] items-center justify-center"><div className="flex items-center gap-3 text-sm text-ink/60"><Spinner size={26} /> Building your reports from company records…</div></div>;

  if (error && !data) return (
    <div className="space-y-5">
      <div><h1 className="text-2xl font-bold text-ink">Reports & analytics</h1><p className="mt-1 text-sm text-ink/55">A decision-ready view of your asset portfolio and operations.</p></div>
      <Card className="p-8 text-center"><AlertTriangle className="mx-auto mb-3 text-amber-500" size={30} /><h2 className="font-semibold text-ink">{embedded ? 'Dashboard analytics could not be loaded' : 'Reports could not be loaded'}</h2><p className="mx-auto mt-2 max-w-lg text-sm text-ink/60">{error}</p><Button className="mt-5" onClick={() => loadReports()}><RefreshCw size={15} /> Try again</Button></Card>
    </div>
  );

  return (
    <div className={`th-reporting ${embedded ? 'th-reporting-embedded pb-0' : 'pb-8'} space-y-5`}>
      <section className="relative overflow-hidden rounded-2xl border border-primary-100 p-6 sm:p-7" style={{ background: 'linear-gradient(115deg, rgba(32,180,134,.13), rgba(77,143,232,.13) 58%, rgba(148,117,219,.12))' }}>
        <div className="pointer-events-none absolute -right-12 -top-20 h-64 w-64 rounded-full border-[34px] border-white/5" />
        <div className="relative flex flex-col gap-5 xl:flex-row xl:items-end xl:justify-between">
          <div className="max-w-2xl">
            <div className="th-report-eyebrow mb-2 inline-flex items-center gap-2 rounded-full border px-3 py-1 text-[10px] font-bold uppercase tracking-[0.15em]"><Sparkles size={13} /> {embedded ? 'Live portfolio' : 'Asset intelligence centre'}</div>
            <h1 className="text-2xl font-bold tracking-tight text-ink sm:text-3xl">{embedded ? 'Portfolio analytics' : 'Reports & analytics'}</h1>
            {!embedded && <><p className="mt-2 max-w-xl text-sm leading-6 text-ink/65">See asset value, utilisation, hire performance and operational priorities.</p><div className="mt-3 flex flex-wrap items-center gap-2 text-xs text-ink/55"><span className="inline-flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-emerald-500" /> Live company data</span><span>·</span><span>{company?.name || 'Company workspace'}</span><span>·</span><span>Updated {generatedLabel}</span></div></>}
          </div>
          <div className="flex flex-wrap items-end gap-2">
            <div className="min-w-[145px]"><Select value={period} onChange={e => setPeriod(e.target.value)} aria-label="Reporting period"><option value="30d">Last 30 days</option><option value="90d">Last 90 days</option><option value="12m">Last 12 months</option><option value="all">All time</option></Select></div>
            <Button variant="outline" onClick={() => loadReports(true)} disabled={refreshing} className="th-report-control"><RefreshCw size={15} className={refreshing ? 'animate-spin' : ''} /> Refresh</Button>
            <div className="flex gap-2">
              <Button variant="outline" onClick={exportCsv} disabled={!data} className="th-report-control"><Download size={15} /> CSV</Button>
              <Button variant="outline" onClick={exportPdf} disabled={!data} className="th-report-control"><FileText size={15} /> PDF</Button>
              <Button variant="outline" onClick={exportPptx} disabled={!data} className="th-report-control"><Presentation size={15} /> Slides</Button>
            </div>
          </div>
        </div>
      </section>

      {error && <div className="flex items-center justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800"><span>{error} Showing the last successfully loaded report.</span><button onClick={() => loadReports(true)} className="font-semibold underline">Retry</button></div>}

      <section>
        <SectionHeading eyebrow="Executive snapshot" title="Portfolio at a glance" description={embedded ? "Key numbers for the selected period." : "Current asset position alongside hire performance for the selected reporting period."} />
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <MetricCard label="Total assets" value={number(data?.assets.total)} detail={`${number(data?.assets.priced)} assets with purchase values`} icon={Package} accent={BLUE} />
          <MetricCard label="Portfolio current value" value={money(data?.assets.currentValue)} detail={`${number(data?.assets.valued)} assets with a current-value estimate`} icon={Layers3} accent={GREEN} />
          <MetricCard label="Contracted hire charges" value={money(data?.hireFinance.contracted)} detail={`${number(data?.hireFinance.hireCount)} hire assignments recorded`} icon={Wallet} accent={VIOLET} />
          <MetricCard label="Outstanding hire fees" value={money(data?.hireFinance.outstanding)} detail={`${money(data?.hireFinance.collected)} marked paid`} icon={CircleDollarSign} accent={AMBER} />
        </div>
      </section>

      {!embedded && <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <MetricCard label="Available assets" value={number(data?.assets.available)} detail="Ready for assignment" icon={CheckCircle2} accent={GREEN} />
        <MetricCard label="Currently assigned" value={number(data?.assets.assigned)} detail={`${number(data?.assignments.active)} active assignment records`} icon={Activity} accent={BLUE} />
        <MetricCard label="Overdue returns" value={number(data?.assignments.overdue)} detail="Require follow-up" icon={AlertTriangle} accent={RED} />
        <MetricCard label="Estimated depreciation" value={money(data?.assets.estimatedDepreciation)} detail="Calculated where both purchase and current values exist" icon={TrendingDown} accent={AMBER} />
      </section>}

      <section className="grid gap-5 xl:grid-cols-[1.55fr_1fr]">
        <Card className="p-5 sm:p-6">
          <SectionHeading eyebrow="Commercial performance" title="Monthly hire activity" description={embedded ? "Contracted, paid and outstanding charges by month." : "Contracted hire charges grouped by hire start month, split by the paid/unpaid status recorded on each hire."} />
          {data?.monthly?.length ? <div className="h-[290px] w-full"><ResponsiveContainer width="100%" height="100%"><AreaChart data={data.monthly} margin={{ top: 12, right: 8, left: 4, bottom: 4 }}>
            <defs><linearGradient id="hireFill" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor={BLUE} stopOpacity={0.32} /><stop offset="95%" stopColor={BLUE} stopOpacity={0.02} /></linearGradient></defs>
            <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="rgba(130,145,165,.18)" />
            <XAxis dataKey="month" tickFormatter={monthLabel} tick={{ fontSize: 11, fill: 'rgb(var(--th-text-muted))' }} axisLine={false} tickLine={false} />
            <YAxis tickFormatter={v => `${company?.currency || data?.currency || 'USD'} ${number(v)}`} tick={{ fontSize: 10, fill: 'rgb(var(--th-text-muted))' }} axisLine={false} tickLine={false} width={80} />
            <Tooltip formatter={(value, name) => [money(value), titleCase(name)]} labelFormatter={monthLabel} contentStyle={{ borderRadius: 12, border: '1px solid rgb(var(--th-border))', background: 'rgb(var(--th-surface))', color: 'rgb(var(--th-text))' }} labelStyle={{ color: 'rgb(var(--th-text))' }} itemStyle={{ color: 'rgb(var(--th-text))' }} />
            <Legend wrapperStyle={{ color: 'rgb(var(--th-text-muted))', fontSize: 12 }} />
            <Area type="monotone" dataKey="contracted" name="Contracted" stroke={BLUE} strokeWidth={2.5} fill="url(#hireFill)" />
            <Area type="monotone" dataKey="collected" name="Marked paid" stroke={GREEN} strokeWidth={2} fill="transparent" />
            <Area type="monotone" dataKey="outstanding" name="Marked unpaid" stroke={AMBER} strokeWidth={2} fill="transparent" />
          </AreaChart></ResponsiveContainer></div> : <EmptyPanel text="Hire activity will appear here when paid-hire assignments are recorded." />}
        </Card>
        <Card className="p-5 sm:p-6">
          <SectionHeading eyebrow="Asset composition" title="Asset status mix" description={embedded ? "Where your assets stand today." : "How the current portfolio is distributed by operational status."} />
          {data?.assetStatuses?.length ? <>
            <div className="h-[220px]"><ResponsiveContainer width="100%" height="100%"><PieChart><Pie data={data.assetStatuses} dataKey="count" nameKey="status" innerRadius={62} outerRadius={88} paddingAngle={3} stroke="none">{data.assetStatuses.map((item,i)=><Cell key={item.status} fill={PALETTE[i%PALETTE.length]} />)}</Pie><Tooltip formatter={(value,name)=>[number(value),titleCase(name)]} contentStyle={{ borderRadius: 12, border: '1px solid rgb(var(--th-border))', background: 'rgb(var(--th-surface))', color: 'rgb(var(--th-text))' }} labelStyle={{ color: 'rgb(var(--th-text))' }} itemStyle={{ color: 'rgb(var(--th-text))' }} /></PieChart></ResponsiveContainer></div>
            <div className="mt-1 grid grid-cols-2 gap-x-3 gap-y-2">{data.assetStatuses.map((item,i)=><div key={item.status} className="flex items-center justify-between gap-2 text-xs"><span className="flex min-w-0 items-center gap-2 text-ink/65"><span className="h-2.5 w-2.5 shrink-0 rounded-sm" style={{background:PALETTE[i%PALETTE.length]}} /> <span className="truncate">{titleCase(item.status)}</span></span><strong className="text-ink">{number(item.count)}</strong></div>)}</div>
          </> : <EmptyPanel text="Asset status distribution will appear once assets are registered." />}
        </Card>
      </section>

      <section className="grid gap-5 xl:grid-cols-2">
        <Card className="p-5 sm:p-6">
          <SectionHeading eyebrow="Asset register" title="Assets by category" description={embedded ? "Your portfolio by asset type." : "Category distribution and acquisition value across active records."} />
          {data?.categories?.length ? <div className="space-y-4">{data.categories.map((item,i)=><div key={item.name}>
            <div className="mb-1.5 flex items-center justify-between gap-3 text-sm"><span className="font-medium text-ink">{item.name}</span><span className="text-ink/55">{number(item.count)} <span className="text-ink/35">·</span> {categoryTotal ? Math.round(item.count/categoryTotal*100) : 0}%</span></div>
            <div className="h-2.5 overflow-hidden rounded-full bg-primary-50"><div className="h-full rounded-full" style={{width:`${categoryTotal ? item.count/categoryTotal*100 : 0}%`,background:PALETTE[i%PALETTE.length]}} /></div>
            <p className="mt-1 text-[11px] text-ink/45">Purchase value: {money(item.purchaseValue)}</p>
          </div>)}</div> : <EmptyPanel text="No category records are available yet." />}
        </Card>
        <Card className="p-5 sm:p-6">
          <SectionHeading eyebrow="Asset intelligence" title="Condition & health overview" description={embedded ? "Condition signals across the fleet." : "Health tiers calculated from the current asset intelligence records."} />
          <div className="grid grid-cols-2 gap-3">
            {[['Healthy',data?.health?.healthy,GREEN],['Needs attention',data?.health?.attention,AMBER],['Critical',data?.health?.critical,RED],['Not assessed',data?.health?.unassessed,SLATE]].map(([label,value,color])=><div key={label} className="rounded-xl border border-primary-100 p-4"><div className="mb-3 h-1.5 w-10 rounded-full" style={{background:color}} /><p className="text-2xl font-bold text-ink">{number(value)}</p><p className="mt-1 text-xs text-ink/55">{label}</p></div>)}
          </div>
          <div className="mt-4 rounded-xl bg-primary-50/70 p-4"><div className="flex items-center gap-2 text-sm font-semibold text-ink"><ShieldCheck size={16} className="text-link" /> Intelligence coverage</div><p className="mt-1 text-xs leading-5 text-ink/60">{data?.assets.total ? `${Math.round(((data.health.healthy+data.health.attention+data.health.critical)/data.assets.total)*100)}% of registered assets have a health score.` : 'Register assets and record inspections to build health intelligence.'}</p></div>
        </Card>
      </section>

      <section className="grid gap-5 xl:grid-cols-[1.15fr_1fr]">
        <Card className="p-5 sm:p-6">
          <SectionHeading eyebrow="Finance & assignments" title="Recent hire register" description={embedded ? "Latest hires and payment status." : "Paid-hire assignments and their recorded payment position."} />
          {data?.recentHires?.length ? <div className="overflow-x-auto"><table className="w-full min-w-[590px] text-left text-xs"><thead className="text-[10px] uppercase tracking-wider text-ink/45"><tr><th className="pb-3">Asset / borrower</th><th className="pb-3">Hire period</th><th className="pb-3">Charge</th><th className="pb-3">Payment</th></tr></thead><tbody>{data.recentHires.map(item=><tr key={item.id} className="border-t border-primary-100"><td className="py-3"><p className="font-semibold text-ink">{item.assetName || 'Asset record'}</p><p className="mt-0.5 text-ink/50">{item.assigneeName} · {item.assetTag || '—'}</p></td><td className="py-3 text-ink/60">{dateLabel(item.startDate || item.assignedAt)}<br/>to {dateLabel(item.expectedReturnDate)}</td><td className="py-3 font-semibold text-ink">{money(item.hireFeeAmount)}</td><td className="py-3">{Number(item.hireFeePaid) ? <Badge tone="success">Paid</Badge> : <Badge tone="warning">Unpaid</Badge>}</td></tr>)}</tbody></table></div> : <EmptyPanel text="No paid-hire assignments have been recorded in this period." />}
        </Card>
        <Card className="p-5 sm:p-6">
          <SectionHeading eyebrow="Operational planning" title="Upcoming asset returns" description={embedded ? "Returns expected in the next seven days." : "Active assignments due back within the next seven days."} />
          {data?.upcomingReturns?.length ? <div className="space-y-3">{data.upcomingReturns.map(item=><div key={item.id} className="flex items-center justify-between gap-3 rounded-xl border border-primary-100 p-3"><div className="min-w-0"><p className="truncate text-sm font-semibold text-ink">{item.assetName || 'Asset'}</p><p className="mt-0.5 truncate text-xs text-ink/55">{item.assigneeName || 'Unspecified borrower'} · {item.assetTag || '—'}</p></div><div className="shrink-0 text-right"><p className="text-xs font-semibold text-ink">{dateLabel(item.expectedReturnDate)}</p><p className="mt-0.5 inline-flex items-center gap-1 text-[10px] text-amber-600"><CalendarClock size={11}/> Due soon</p></div></div>)}</div> : <div className="flex min-h-44 flex-col items-center justify-center gap-2 text-center"><CheckCircle2 size={25} className="text-emerald-500"/><p className="text-sm font-medium text-ink">No returns due in the next seven days</p><p className="text-xs text-ink/50">Upcoming return commitments will appear here.</p></div>}
        </Card>
      </section>

      <section className="grid gap-5 xl:grid-cols-2">
        <Card className="p-5 sm:p-6">
          <SectionHeading eyebrow="Asset lifecycle" title="Depreciation watchlist" description={embedded ? "Assets approaching their suggested end of life." : "Assets with recorded purchase prices, estimated current values and disposal dates."} />
          {data?.depreciationWatchlist?.length ? <div className="overflow-x-auto"><table className="w-full min-w-[540px] text-left text-xs"><thead className="text-[10px] uppercase tracking-wider text-ink/45"><tr><th className="pb-3">Asset</th><th className="pb-3">Purchase value</th><th className="pb-3">Current estimate</th><th className="pb-3">Disposal date</th></tr></thead><tbody>{data.depreciationWatchlist.map(item=><tr key={item.id} className="border-t border-primary-100"><td className="py-3"><p className="font-semibold text-ink">{item.name}</p><p className="text-ink/50">{item.assetTag}</p></td><td className="py-3 text-ink/60">{money(item.purchaseValue)}</td><td className="py-3 font-semibold text-ink">{item.currentValue == null ? 'Not estimated' : money(item.currentValue)}</td><td className="py-3 text-ink/60">{dateLabel(item.aiSuggestedDisposalDate)}</td></tr>)}</tbody></table></div> : <EmptyPanel text="Depreciation data will appear for assets with purchase values." />}
        </Card>
        <Card className="p-5 sm:p-6">
          <SectionHeading eyebrow="Locations & disposal" title="Operational footprint" description={embedded ? "Asset locations and disposal cases." : "Where assets are held and what is moving through the disposal workflow."} />
          <div className="grid gap-5 sm:grid-cols-2">
            <div><p className="mb-3 flex items-center gap-2 text-xs font-semibold text-ink"><MapPin size={14} className="text-link"/> Assets by location</p>{data?.locations?.length ? <div className="space-y-3">{data.locations.map(loc=><div key={loc.id}><div className="mb-1 flex justify-between gap-2 text-xs"><span className="truncate text-ink/70">{loc.name}</span><strong className="text-ink">{number(loc.assetCount)}</strong></div><div className="h-2 overflow-hidden rounded-full bg-primary-50"><div className="h-full rounded-full bg-link" style={{width:`${Math.max(0,Math.min(100,data.assets.total?loc.assetCount/data.assets.total*100:0))}%`}} /></div></div>)}</div> : <p className="text-xs text-ink/50">No location records yet.</p>}</div>
            <div><p className="mb-3 flex items-center gap-2 text-xs font-semibold text-ink"><Clock3 size={14} className="text-link"/> Disposal pipeline</p>{data?.disposalPipeline?.length ? <div className="space-y-2">{data.disposalPipeline.map(item=><div key={item.status} className="flex items-center justify-between gap-2 rounded-lg bg-primary-50/70 px-3 py-2 text-xs"><span className="text-ink/65">{titleCase(item.status)}</span><strong className="text-ink">{number(item.count)}</strong></div>)}</div> : <p className="text-xs text-ink/50">No disposal cases recorded.</p>}</div>
          </div>
          <div className="mt-5 border-t border-primary-100 pt-4"><p className="mb-2 text-xs font-semibold text-ink">Location scan activity</p>{data?.locationActivity?.length ? <div className="flex flex-wrap gap-2">{data.locationActivity.slice(0,6).map((item,i)=><span key={`${item.eventType}-${item.locationName}-${i}`} className="rounded-full border border-primary-100 px-3 py-1.5 text-[11px] text-ink/65">{titleCase(item.eventType)} · {item.locationName} <strong className="ml-1 text-ink">{number(item.count)}</strong></span>)}</div> : <p className="text-xs text-ink/50">No scan activity recorded for this period.</p>}</div>
        </Card>
      </section>

      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-primary-100 pt-4 text-[11px] text-ink/45"><span>{embedded ? `Company figures · ${company?.currency || data?.currency || 'USD'}` : `Company-scoped figures in ${company?.currency || data?.currency || 'USD'}. Current value includes recorded estimates; depreciation requires purchase and current values. Hire totals use paid/unpaid flags.`}</span><span>Updated {generatedLabel}</span></div>
    </div>
  );
}
