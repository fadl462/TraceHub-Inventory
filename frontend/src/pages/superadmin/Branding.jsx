import { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import client from '../../api/client';
import { Card, Input, Button, Spinner } from '../../components/ui';

export default function Branding() {
  const [form, setForm] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [loadError, setLoadError] = useState('');

  const load = () => { setLoading(true); setLoadError(''); client.get('/platform-settings/branding').then(({ data }) => setForm(data)).catch((err) => setLoadError(err.response?.data?.error || 'Could not load branding settings.')).finally(() => setLoading(false)); };
  useEffect(() => { load(); }, []);

  const save = async () => {
    setSaving(true);
    try {
      const { data } = await client.patch('/platform-settings/branding', form);
      setForm(data);
      toast.success('Branding saved — reflected across the platform');
    } catch (err) {
      toast.error(err.response?.data?.error || 'Failed to save branding');
    } finally { setSaving(false); }
  };

  if (loading) return <div className="flex justify-center py-16"><Spinner size={28} /></div>;
  if (loadError || !form) return <Card className="p-6 space-y-3"><p className="text-sm text-red-600">{loadError || 'No settings were returned by the server.'}</p><Button variant="outline" onClick={load}>Retry loading</Button></Card>;

  return (
    <div className="space-y-6 max-w-2xl">
      <div>
        <h1 className="text-xl font-bold text-ink">Branding</h1>
        <p className="text-sm text-ink/60 mt-0.5">How TraceHub looks and feels across the platform.</p>
      </div>

      <Card className="p-6 space-y-4">
        <div className="rounded-xl border border-primary-100 bg-white p-5 flex items-center justify-center"><img src={form.logoLightUrl || '/branding/tracehub-logo-horizontal.png'} alt="TraceHub logo preview" className="max-h-20 max-w-full object-contain" /></div>
        <Input label="App name" value={form.appName || ''} onChange={(e) => setForm({ ...form, appName: e.target.value })} />
        <Input
          label="Light-background logo URL"
          placeholder="https://..."
          value={form.logoLightUrl || ''}
          onChange={(e) => setForm({ ...form, logoLightUrl: e.target.value })}
        />
        <Input
          label="Dark-background logo URL"
          placeholder="https://..."
          value={form.logoDarkUrl || ''}
          onChange={(e) => setForm({ ...form, logoDarkUrl: e.target.value })}
        />
        <Input
          label="Favicon URL"
          placeholder="https://..."
          value={form.faviconUrl || ''}
          onChange={(e) => setForm({ ...form, faviconUrl: e.target.value })}
        />
        <p className="text-xs text-ink/45">
          The official TraceHub logo files are installed in the site branding folder. Use the default paths unless you are intentionally changing the brand artwork.
        </p>
      </Card>

      <div className="flex justify-end">
        <Button onClick={save} disabled={saving}>{saving ? 'Saving...' : 'Save branding'}</Button>
      </div>
    </div>
  );
}
