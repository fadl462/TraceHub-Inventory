import { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { useTranslation } from 'react-i18next';
import { Plus, Trash2, ShieldCheck, ShieldOff, Pencil, FolderTree, Building2, Layers3, SlidersHorizontal, LockKeyhole, Sparkles, ChevronRight, CheckCircle2 } from 'lucide-react';
import client from '../../api/client';
import { Card, Button, Input, Select } from '../../components/ui';
import { useAuth } from '../../context/AuthContext';

export default function SettingsPage() {
  const { company, refresh, user } = useAuth();
  const { t } = useTranslation();
  const [companyForm, setCompanyForm] = useState({ name: '', industry: '' });
  const [passwordForm, setPasswordForm] = useState({ currentPassword: '', newPassword: '' });
  const [fields, setFields] = useState([]);
  const [categories, setCategories] = useState([]);
  const [categoryForm, setCategoryForm] = useState({ name: '', description: '', parentId: '' });
  const [editingCategoryId, setEditingCategoryId] = useState(null);
  const [newField, setNewField] = useState({ label: '', fieldType: 'text' });
  const [qrDataUrl, setQrDataUrl] = useState(null);
  const [twoFaCode, setTwoFaCode] = useState('');
  const [disablePassword, setDisablePassword] = useState('');

  const start2fa = async () => {
    try {
      const { data } = await client.post('/users/me/2fa/setup');
      setQrDataUrl(data.qrDataUrl);
    } catch (err) {
      toast.error(err.response?.data?.error || 'Failed to start 2FA setup');
    }
  };
  const verify2fa = async (e) => {
    e.preventDefault();
    try {
      await client.post('/users/me/2fa/verify', { token: twoFaCode });
      toast.success(t('settingsPage.twoFaEnabledToast'));
      setQrDataUrl(null);
      setTwoFaCode('');
      refresh();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Invalid code');
    }
  };
  const disable2fa = async (e) => {
    e.preventDefault();
    try {
      await client.post('/users/me/2fa/disable', { password: disablePassword });
      toast.success(t('settingsPage.twoFaDisabledToast'));
      setDisablePassword('');
      refresh();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Failed to disable 2FA');
    }
  };

  useEffect(() => {
    if (company) setCompanyForm({ name: company.name || '', industry: company.industry || '' });
    client.get('/custom-fields').then(({ data }) => setFields(data.fields)).catch(() => {});
    client.get('/categories').then(({ data }) => setCategories(data.categories || [])).catch(() => {});
  }, [company]);

  const saveCompany = async (e) => {
    e.preventDefault();
    try {
      await client.patch('/company/me', companyForm);
      toast.success(t('settingsPage.companyUpdatedToast'));
      refresh();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Failed to update');
    }
  };

  const changePassword = async (e) => {
    e.preventDefault();
    try {
      await client.post('/users/me/change-password', passwordForm);
      toast.success(t('settingsPage.passwordChangedToast'));
      setPasswordForm({ currentPassword: '', newPassword: '' });
    } catch (err) {
      toast.error(err.response?.data?.error || 'Failed to change password');
    }
  };

  const addField = async (e) => {
    e.preventDefault();
    try {
      const { data } = await client.post('/custom-fields', newField);
      setFields((f) => [...f, data.field]);
      setNewField({ label: '', fieldType: 'text' });
      toast.success(t('settingsPage.fieldAddedToast'));
    } catch (err) {
      toast.error(err.response?.data?.error || 'Failed to add field');
    }
  };

  const removeField = async (id) => {
    try {
      await client.delete(`/custom-fields/${id}`);
      setFields((f) => f.filter((x) => x.id !== id));
    } catch { toast.error('Failed to remove field'); }
  };


  const saveCategory = async (e) => {
    e.preventDefault();
    const payload = { ...categoryForm, parentId: categoryForm.parentId || null };
    try {
      if (editingCategoryId) {
        await client.patch(`/categories/${editingCategoryId}`, payload);
        toast.success('Category updated');
      } else {
        await client.post('/categories', payload);
        toast.success('Category created');
      }
      const { data } = await client.get('/categories');
      setCategories(data.categories || []);
      setCategoryForm({ name: '', description: '', parentId: '' });
      setEditingCategoryId(null);
    } catch (err) { toast.error(err.response?.data?.error || 'Unable to save category'); }
  };

  const loadRecommendedCategories = async () => {
    try {
      const { data } = await client.post('/categories/seed-defaults');
      const refreshed = await client.get('/categories');
      setCategories(refreshed.data.categories || []);
      toast.success(data.message || 'Recommended categories loaded');
    } catch (err) { toast.error(err.response?.data?.error || 'Unable to load recommended categories'); }
  };

  const editCategory = (category) => {
    setEditingCategoryId(category.id);
    setCategoryForm({ name: category.name, description: category.description || '', parentId: category.parentId || '' });
  };

  const removeCategory = async (category) => {
    if (!window.confirm(`Remove or deactivate "${category.name}"? Categories used by assets will be deactivated to preserve records.`)) return;
    try {
      await client.delete(`/categories/${category.id}`);
      const { data } = await client.get('/categories');
      setCategories(data.categories || []);
      toast.success('Category updated');
    } catch (err) { toast.error(err.response?.data?.error || 'Unable to remove category'); }
  };

  const isAdmin = user?.role === 'company_admin';

  return (
    <div className="mx-auto w-full max-w-6xl space-y-6 pb-8">
      <section className="relative overflow-hidden rounded-2xl border p-5 sm:p-7" style={{ background: 'linear-gradient(120deg, rgb(var(--th-sidebar-bg)) 0%, rgb(var(--th-link)) 100%)', borderColor: 'rgb(var(--th-border))' }}>
        <div className="pointer-events-none absolute -right-12 -top-16 h-56 w-56 rounded-full border-[28px] border-white/5" />
        <div className="pointer-events-none absolute right-24 -bottom-24 h-48 w-48 rounded-full bg-white/5 blur-2xl" />
        <div className="relative flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
          <div className="max-w-xl">
            <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.14em] text-white/80"><Sparkles size={13}/> Workspace control centre</div>
            <h1 className="text-2xl font-bold tracking-tight text-white sm:text-[28px]">{t('settingsPage.title')}</h1>
            <p className="mt-1.5 text-sm text-white/75">Configure your organisation, asset data and account security in one place.</p>
          </div>
          <div className="flex flex-wrap gap-2 text-xs text-white/90">
            <span className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-white/10 px-3 py-2"><Building2 size={14}/>{company?.name || 'Your workspace'}</span>
            <span className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-white/10 px-3 py-2"><CheckCircle2 size={14}/>{user?.twoFactorEnabled ? '2FA enabled' : 'Account settings'}</span>
          </div>
        </div>
      </section>

      <nav
        aria-label="Settings sections"
        className="sticky top-[72px] z-30 -mx-1 flex gap-2 overflow-x-auto rounded-xl border p-2 backdrop-blur-xl sm:mx-0"
        style={{
          background: 'linear-gradient(110deg, rgb(var(--th-sidebar-bg) / 0.16), rgb(var(--th-link) / 0.12)), rgb(var(--th-surface) / 0.97)',
          borderColor: 'rgb(var(--th-link) / 0.28)',
          boxShadow: '0 8px 24px rgb(15 23 42 / 0.12), inset 0 1px 0 rgb(255 255 255 / 0.08)',
          WebkitBackdropFilter: 'blur(16px)',
        }}
      >
        {[
          ...(isAdmin ? [{ id: 'company-settings', label: 'Company', icon: Building2 }, { id: 'category-settings', label: 'Categories', icon: FolderTree }, { id: 'field-settings', label: 'Custom fields', icon: SlidersHorizontal }] : []),
          { id: 'password-settings', label: 'Password', icon: LockKeyhole },
          { id: 'security-settings', label: 'Security', icon: ShieldCheck },
        ].map(({ id, label, icon: Icon }) => <a key={id} href={`#${id}`} className="inline-flex shrink-0 items-center gap-2 rounded-lg border border-transparent px-3 py-2 text-xs font-semibold transition hover:border-[rgb(var(--th-link)/0.18)] hover:bg-[rgb(var(--th-link)/0.12)]" style={{ color: 'rgb(var(--th-text))' }}><Icon size={14} style={{ color: 'rgb(var(--th-link))' }}/>{label}<ChevronRight size={12} className="opacity-40"/></a>)}
      </nav>

      {isAdmin && (
        <section id="company-settings" className="scroll-mt-36">
          <Card className="overflow-hidden">
            <div className="flex items-center gap-3 border-b px-5 py-4 sm:px-6" style={{ borderColor: 'rgb(var(--th-border))' }}>
              <span className="grid h-10 w-10 place-items-center rounded-xl" style={{ background: 'rgb(var(--th-link) / 0.12)', color: 'rgb(var(--th-link))' }}><Building2 size={19}/></span>
              <div><h2 className="text-base font-semibold text-ink">{t('settingsPage.companyProfile')}</h2><p className="mt-0.5 text-xs text-ink/55">Your organisation's identity and reporting preferences.</p></div>
            </div>
            <form onSubmit={saveCompany} className="grid gap-5 p-5 sm:grid-cols-2 sm:p-6">
              <Input label={t('settingsPage.companyNameLabel')} value={companyForm.name} onChange={(e) => setCompanyForm({ ...companyForm, name: e.target.value })} />
              <Input label={t('settingsPage.industry')} value={companyForm.industry} onChange={(e) => setCompanyForm({ ...companyForm, industry: e.target.value })} placeholder="e.g. Retail, Education, Healthcare" />
              <div className="sm:col-span-2 flex flex-col gap-3 rounded-xl border p-4 sm:flex-row sm:items-center sm:justify-between" style={{ borderColor: 'rgb(var(--th-border))', background: 'rgb(var(--th-surface-muted, var(--th-surface)))' }}>
                <div><p className="text-sm font-semibold text-ink">Reporting currency</p><p className="mt-1 text-xs text-ink/60">USD ($) · Workspace asset values, transactions and reports use US dollars.</p></div>
                <span className="inline-flex w-fit items-center rounded-full border px-3 py-1.5 text-xs font-semibold text-ink/70" style={{ borderColor: 'rgb(var(--th-border))' }}>USD <span className="ml-2 text-ink/40">Default</span></span>
              </div>
              <div className="sm:col-span-2 flex justify-end"><Button type="submit">{t('settingsPage.saveChanges')}</Button></div>
            </form>
          </Card>
        </section>
      )}

      {isAdmin && (
        <section id="category-settings" className="scroll-mt-36">
          <Card className="overflow-hidden">
            <div className="flex flex-col gap-3 border-b px-5 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6" style={{ borderColor: 'rgb(var(--th-border))' }}>
              <div className="flex items-center gap-3"><span className="grid h-10 w-10 place-items-center rounded-xl" style={{ background: 'rgb(var(--th-link) / 0.12)', color: 'rgb(var(--th-link))' }}><FolderTree size={19}/></span><div><h2 className="text-base font-semibold text-ink">Asset categories</h2><p className="mt-0.5 text-xs text-ink/55">Organise assets into categories and subcategories.</p></div></div>
              <div className="flex items-center gap-2 pl-[52px] sm:pl-0"><span className="rounded-full px-3 py-1.5 text-xs font-semibold" style={{ background: 'rgb(var(--th-link) / 0.10)', color: 'rgb(var(--th-text-muted))' }}>{categories.length} active</span><Button type="button" variant="outline" className="!bg-transparent" onClick={loadRecommendedCategories}>Load recommended set</Button></div>
            </div>
            <div className="p-5 sm:p-6">
              <div className="mb-5 overflow-hidden rounded-xl border" style={{ borderColor: 'rgb(var(--th-border))' }}>
                <div className="max-h-72 divide-y overflow-y-auto" style={{ borderColor: 'rgb(var(--th-border))' }}>
                  {categories.map((category) => {
                    const parent = categories.find((item) => item.id === category.parentId);
                    return <div key={category.id} className="flex items-center justify-between gap-3 px-4 py-3 transition hover:bg-primary-50/40">
                      <div className="min-w-0"><p className="truncate text-sm font-medium text-ink">{parent ? <><span className="text-ink/45">{parent.name} / </span></> : null}{category.name}</p>{category.description && <p className="mt-0.5 truncate text-xs text-ink/50">{category.description}</p>}{category.isGlobal && <span className="mt-1 inline-block text-[10px] font-medium uppercase tracking-wide text-ink/40">System category</span>}</div>
                      <div className="flex shrink-0 gap-1">{!category.isGlobal && <><button type="button" onClick={() => editCategory(category)} className="rounded-lg p-2 text-ink/50 transition hover:bg-primary-50 hover:text-link" aria-label={`Edit ${category.name}`}><Pencil size={14}/></button><button type="button" onClick={() => removeCategory(category)} className="rounded-lg p-2 text-ink/50 transition hover:bg-red-50 hover:text-red-600" aria-label={`Remove ${category.name}`}><Trash2 size={14}/></button></>}</div>
                    </div>;
                  })}
                  {!categories.length && <p className="px-4 py-8 text-center text-sm text-ink/45">No categories configured yet. Add your first category below.</p>}
                </div>
              </div>
              <div className="mb-3 flex items-center justify-between"><h3 className="text-sm font-semibold text-ink">{editingCategoryId ? 'Edit category' : 'Add a category'}</h3>{editingCategoryId && <span className="text-xs text-link">Editing existing category</span>}</div>
              <form onSubmit={saveCategory} className="grid gap-3 sm:grid-cols-2">
                <Input label="Category name" required value={categoryForm.name} onChange={(e) => setCategoryForm({ ...categoryForm, name: e.target.value })} placeholder="e.g. IT & Technology Equipment" />
                <Select label="Parent category (optional)" value={categoryForm.parentId} onChange={(e) => setCategoryForm({ ...categoryForm, parentId: e.target.value })}><option value="">Top-level category</option>{categories.filter((c) => c.id !== editingCategoryId && !c.parentId).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</Select>
                <div className="sm:col-span-2"><Input label="Description (optional)" value={categoryForm.description} onChange={(e) => setCategoryForm({ ...categoryForm, description: e.target.value })} placeholder="Briefly describe what belongs in this category" /></div>
                <div className="sm:col-span-2 flex flex-col-reverse justify-end gap-2 sm:flex-row"><Button type="button" variant="outline" className="!bg-transparent" onClick={() => { setEditingCategoryId(null); setCategoryForm({ name: '', description: '', parentId: '' }); }}>Clear</Button><Button type="submit">{editingCategoryId ? 'Save category' : 'Add category'}</Button></div>
              </form>
            </div>
          </Card>
        </section>
      )}

      {isAdmin && (
        <section id="field-settings" className="scroll-mt-36">
          <Card className="overflow-hidden">
            <div className="flex items-center gap-3 border-b px-5 py-4 sm:px-6" style={{ borderColor: 'rgb(var(--th-border))' }}><span className="grid h-10 w-10 place-items-center rounded-xl" style={{ background: 'rgb(var(--th-link) / 0.12)', color: 'rgb(var(--th-link))' }}><SlidersHorizontal size={19}/></span><div><h2 className="text-base font-semibold text-ink">{t('settingsPage.customAssetFields')}</h2><p className="mt-0.5 text-xs text-ink/55">Capture extra information that matters to your organisation.</p></div></div>
            <div className="p-5 sm:p-6">
              <div className="mb-4 grid gap-2 sm:grid-cols-2">{fields.map((f) => <div key={f.id} className="flex items-center justify-between gap-3 rounded-xl border px-4 py-3" style={{ borderColor: 'rgb(var(--th-border))' }}><div className="min-w-0"><p className="truncate text-sm font-medium text-ink">{f.label}</p><p className="mt-0.5 text-[11px] uppercase tracking-wide text-ink/45">{f.fieldType} field</p></div><button type="button" onClick={() => removeField(f.id)} aria-label={`Remove ${f.label}`} className="rounded-lg p-2 text-ink/45 hover:bg-red-50 hover:text-red-600"><Trash2 size={14}/></button></div>)}{fields.length === 0 && <p className="rounded-xl border border-dashed px-4 py-5 text-sm text-ink/45 sm:col-span-2" style={{ borderColor: 'rgb(var(--th-border))' }}>{t('settingsPage.noCustomFieldsYet')}</p>}</div>
              <form onSubmit={addField} className="grid gap-3 sm:grid-cols-[1fr_180px_auto] sm:items-end"><Input label="Field label" placeholder={t('settingsPage.fieldLabelPlaceholder')} value={newField.label} onChange={(e) => setNewField({ ...newField, label: e.target.value })}/><Select label="Field type" value={newField.fieldType} onChange={(e) => setNewField({ ...newField, fieldType: e.target.value })}><option value="text">{t('settingsPage.fieldTypeText')}</option><option value="number">{t('settingsPage.fieldTypeNumber')}</option><option value="date">{t('settingsPage.fieldTypeDate')}</option><option value="boolean">{t('settingsPage.fieldTypeBoolean')}</option></Select><Button type="submit" className="w-full sm:w-auto"><Plus size={15}/> Add field</Button></form>
            </div>
          </Card>
        </section>
      )}

      <section id="password-settings" className="scroll-mt-36">
        <Card className="overflow-hidden">
          <div className="flex items-center gap-3 border-b px-5 py-4 sm:px-6" style={{ borderColor: 'rgb(var(--th-border))' }}><span className="grid h-10 w-10 place-items-center rounded-xl" style={{ background: 'rgb(var(--th-link) / 0.12)', color: 'rgb(var(--th-link))' }}><LockKeyhole size={19}/></span><div><h2 className="text-base font-semibold text-ink">{t('settingsPage.changePassword')}</h2><p className="mt-0.5 text-xs text-ink/55">Keep your account protected with a strong password.</p></div></div>
          <form onSubmit={changePassword} className="grid gap-4 p-5 sm:max-w-2xl sm:grid-cols-2 sm:p-6"><Input label={t('settingsPage.currentPassword')} type="password" required value={passwordForm.currentPassword} onChange={(e) => setPasswordForm({ ...passwordForm, currentPassword: e.target.value })}/><Input label={t('settingsPage.newPassword')} type="password" required minLength={8} value={passwordForm.newPassword} onChange={(e) => setPasswordForm({ ...passwordForm, newPassword: e.target.value })}/><div className="sm:col-span-2"><Button type="submit">{t('settingsPage.updatePassword')}</Button></div></form>
        </Card>
      </section>

      <section id="security-settings" className="scroll-mt-36">
        <Card className="overflow-hidden">
          <div className="flex items-center gap-3 border-b px-5 py-4 sm:px-6" style={{ borderColor: 'rgb(var(--th-border))' }}><span className="grid h-10 w-10 place-items-center rounded-xl" style={{ background: 'rgb(var(--th-link) / 0.12)', color: 'rgb(var(--th-link))' }}>{user?.twoFactorEnabled ? <ShieldCheck size={19}/> : <ShieldOff size={19}/>}</span><div><h2 className="text-base font-semibold text-ink">{t('settingsPage.twoFactorAuth')}</h2><p className="mt-0.5 text-xs text-ink/55">An extra layer of protection for your TraceHub account.</p></div><span className="ml-auto rounded-full px-2.5 py-1 text-[11px] font-semibold" style={{ background: user?.twoFactorEnabled ? 'rgb(34 197 94 / 0.12)' : 'rgb(var(--th-link) / 0.10)', color: user?.twoFactorEnabled ? '#16a34a' : 'rgb(var(--th-text-muted))' }}>{user?.twoFactorEnabled ? 'Enabled' : 'Not enabled'}</span></div>
          <div className="p-5 sm:p-6">
            <p className="mb-4 text-sm text-ink/65">{user?.twoFactorEnabled ? t('settingsPage.twoFaEnabledDesc') : t('settingsPage.twoFaDisabledDesc')}</p>
            {user?.twoFactorEnabled ? <form onSubmit={disable2fa} className="grid gap-3 sm:max-w-md"><Input label={t('settingsPage.confirmPasswordToDisable')} type="password" required value={disablePassword} onChange={(e) => setDisablePassword(e.target.value)}/><div><Button type="submit" variant="danger">{t('settingsPage.disable2fa')}</Button></div></form> : !qrDataUrl ? <Button onClick={start2fa}><ShieldCheck size={16}/> Enable two-factor authentication</Button> : <form onSubmit={verify2fa} className="grid gap-4 sm:max-w-md"><img src={qrDataUrl} alt="2FA QR code" className="rounded-xl border p-2" style={{ borderColor: 'rgb(var(--th-border))' }} width={168} height={168}/><p className="text-xs text-ink/55">Scan this code with your authenticator app, then enter the 6-digit verification code.</p><Input label={t('settingsPage.sixDigitCode')} required maxLength={6} value={twoFaCode} onChange={(e) => setTwoFaCode(e.target.value)}/><Button type="submit">{t('settingsPage.verifyAndEnable')}</Button></form>}
          </div>
        </Card>
      </section>
    </div>
  );
}
