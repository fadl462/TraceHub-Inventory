import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import client from '../../api/client';
import { Card, Badge, statusTone, Spinner, Select } from '../../components/ui';

export default function AdminCompanies() {
  const [companies, setCompanies] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');

  const load = async () => {
    setLoading(true);
    try {
      const { data } = await client.get('/super-admin/companies');
      setCompanies(Array.isArray(data.companies) ? data.companies : []);
      setLoadError('');
    } catch (err) {
      setLoadError(err.response?.data?.error || err.message || 'Unable to load companies.');
    } finally { setLoading(false); }
  };

  useEffect(() => { load(); }, []);

  const changeStatus = async (id, status) => {
    try {
      await client.patch(`/super-admin/companies/${id}/status`, { status });
      toast.success('Company status updated');
      load();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Failed to update status');
    }
  };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-bold text-ink">Companies</h1>
        <p className="text-sm text-ink/60 mt-0.5">All tenant workspaces on TraceHub Inventory.</p>
      </div>

      <Card className="overflow-hidden">
        {loading ? (
          <div className="flex justify-center py-16"><Spinner size={28} /></div>
        ) : loadError ? (
          <div className="px-5 py-12 text-center">
            <p className="font-semibold text-ink">Companies could not be loaded</p>
            <p className="text-sm text-ink/60 mt-1">{loadError}</p>
            <button type="button" onClick={load} className="mt-4 rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-white">Try again</button>
          </div>
        ) : companies.length === 0 ? (
          <div className="px-5 py-12 text-center">
            <p className="font-semibold text-ink">No companies found</p>
            <p className="text-sm text-ink/60 mt-1">Registered tenant workspaces will appear here.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-primary-50 text-left text-xs uppercase tracking-wide text-ink/50">
                  <th className="px-5 py-3 font-medium">Company</th>
                  <th className="px-5 py-3 font-medium">Plan</th>
                  <th className="px-5 py-3 font-medium">Assets</th>
                  <th className="px-5 py-3 font-medium">Users</th>
                  <th className="px-5 py-3 font-medium">Status</th>
                  <th className="px-5 py-3 font-medium">Change status</th>
                </tr>
              </thead>
              <tbody>
                {companies.map((c) => (
                  <tr key={c.id} className="border-b border-primary-50 last:border-0">
                    <td className="px-5 py-3">
                      <Link to={`/admin/companies/${c.id}`} className="font-medium text-ink hover:text-link transition-colors">{c.name}</Link>
                      <p className="text-xs text-ink/50">{c.slug}</p>
                    </td>
                    <td className="px-5 py-3 text-ink/70">{c.Subscriptions?.[0]?.SubscriptionPlan?.name || '—'}</td>
                    <td className="px-5 py-3 text-ink/70">{c.assetCount}</td>
                    <td className="px-5 py-3 text-ink/70">{c.userCount}</td>
                    <td className="px-5 py-3"><Badge tone={statusTone(c.status)}>{c.status}</Badge></td>
                    <td className="px-5 py-3">
                      <Select value={c.status} onChange={(e) => changeStatus(c.id, e.target.value)} className="!py-1.5 text-xs">
                        <option value="trial">Trial</option>
                        <option value="active">Active</option>
                        <option value="suspended">Suspended</option>
                        <option value="cancelled">Cancelled</option>
                      </Select>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}
