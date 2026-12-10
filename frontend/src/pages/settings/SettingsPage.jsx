import { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { useTranslation } from 'react-i18next';
import { Plus, Trash2, ShieldCheck, ShieldOff, Pencil, FolderTree } from 'lucide-react';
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
    <div className="max-w-3xl space-y-6">
      <div>
        <h1 className="text-xl font-bold text-ink">{t('settingsPage.title')}</h1>
        <p className="text-sm text-ink/60 mt-0.5">Manage your workspace preferences.</p>
      </div>

      {isAdmin && (
        <Card className="p-6">
          <h3 className="font-semibold text-ink mb-4">{t('settingsPage.companyProfile')}</h3>
          <form onSubmit={saveCompany} className="space-y-4">
            <Input label={t('settingsPage.companyNameLabel')} value={companyForm.name} onChange={(e) => setCompanyForm({ ...companyForm, name: e.target.value })} />
            <Input label={t('settingsPage.industry')} value={companyForm.industry} onChange={(e) => setCompanyForm({ ...companyForm, industry: e.target.value })} />
            <div className="rounded-lg border border-primary-100 bg-primary-50/50 px-4 py-3"><p className="text-sm font-medium text-ink">Reporting currency</p><p className="text-sm text-ink/70 mt-1">USD ($) — all workspace asset values, transactions and reports use US dollars.</p></div>
            <div className="flex justify-end"><Button type="submit">{t('settingsPage.saveChanges')}</Button></div>
          </form>
        </Card>
      )}

      {isAdmin && (
        <Card className="p-6">
          <div className="flex items-start justify-between gap-3 mb-4">
            <div><h3 className="font-semibold text-ink flex items-center gap-2"><FolderTree size={17} /> Asset categories</h3><p className="text-sm text-ink/60 mt-1">Create and organise categories and subcategories used during asset registration.</p></div>
            <div className="flex items-center gap-2"><span className="text-xs rounded-full bg-primary-50 px-2.5 py-1 text-ink/60">{categories.length} active</span><Button type="button" variant="outline" onClick={loadRecommendedCategories}>Load recommended set</Button></div>
          </div>
          <div className="space-y-2 mb-5 max-h-72 overflow-y-auto">
            {categories.map((category) => {
              const parent = categories.find((item) => item.id === category.parentId);
              return <div key={category.id} className="flex items-center justify-between gap-3 border-b border-primary-50 pb-2 text-sm">
                <div className="min-w-0"><p className="font-medium text-ink truncate">{parent ? `${parent.name} / ` : ''}{category.name}</p>{category.description && <p className="text-xs text-ink/50 truncate">{category.description}</p>}{category.isGlobal && <span className="text-[10px] text-ink/40">System category</span>}</div>
                <div className="flex gap-1 shrink-0">{!category.isGlobal && <><button type="button" onClick={() => editCategory(category)} className="p-1.5 rounded text-ink/50 hover:text-link hover:bg-primary-50" aria-label={`Edit ${category.name}`}><Pencil size={14}/></button><button type="button" onClick={() => removeCategory(category)} className="p-1.5 rounded text-ink/50 hover:text-red-600 hover:bg-red-50" aria-label={`Remove ${category.name}`}><Trash2 size={14}/></button></>}</div>
              </div>;
            })}
            {!categories.length && <p className="text-sm text-ink/45">No categories configured yet. Add your first category below.</p>}
          </div>
          <form onSubmit={saveCategory} className="grid sm:grid-cols-2 gap-3">
            <Input label="Category name" required value={categoryForm.name} onChange={(e) => setCategoryForm({ ...categoryForm, name: e.target.value })} placeholder="e.g. IT & Technology Equipment" />
            <Select label="Parent category (optional)" value={categoryForm.parentId} onChange={(e) => setCategoryForm({ ...categoryForm, parentId: e.target.value })}>
              <option value="">Top-level category</option>{categories.filter((c) => c.id !== editingCategoryId && !c.parentId).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </Select>
            <div className="sm:col-span-2"><Input label="Description (optional)" value={categoryForm.description} onChange={(e) => setCategoryForm({ ...categoryForm, description: e.target.value })} placeholder="What belongs in this category?" /></div>
            <div className="sm:col-span-2 flex justify-end gap-2"><Button type="button" variant="outline" onClick={() => { setEditingCategoryId(null); setCategoryForm({ name: '', description: '', parentId: '' }); }}>Clear</Button><Button type="submit">{editingCategoryId ? 'Save category' : 'Add category'}</Button></div>
          </form>
        </Card>
      )}

      {isAdmin && (
        <Card className="p-6">
          <h3 className="font-semibold text-ink mb-1">{t('settingsPage.customAssetFields')}</h3>
          <p className="text-sm text-ink/60 mb-4">Add fields specific to your business (e.g. "Warranty expiry", "Fuel type").</p>
          <div className="space-y-2 mb-4">
            {fields.map((f) => (
              <div key={f.id} className="flex items-center justify-between text-sm border-b border-primary-50 pb-2">
                <span className="text-ink">{f.label} <span className="text-ink/40 text-xs">({f.fieldType})</span></span>
                <button onClick={() => removeField(f.id)} className="text-ink/40 hover:text-red-600"><Trash2 size={14} /></button>
              </div>
            ))}
            {fields.length === 0 && <p className="text-sm text-ink/40">{t('settingsPage.noCustomFieldsYet')}</p>}
          </div>
          <form onSubmit={addField} className="flex gap-2">
            <Input
              className="flex-1"
              placeholder={t('settingsPage.fieldLabelPlaceholder')}
              value={newField.label} onChange={(e) => setNewField({ ...newField, label: e.target.value })}
            />
            <Select
              value={newField.fieldType} onChange={(e) => setNewField({ ...newField, fieldType: e.target.value })}
            >
              <option value="text">{t('settingsPage.fieldTypeText')}</option>
              <option value="number">{t('settingsPage.fieldTypeNumber')}</option>
              <option value="date">{t('settingsPage.fieldTypeDate')}</option>
              <option value="boolean">{t('settingsPage.fieldTypeBoolean')}</option>
            </Select>
            <Button type="submit"><Plus size={15} /></Button>
          </form>
        </Card>
      )}

      <Card className="p-6">
        <h3 className="font-semibold text-ink mb-4">{t('settingsPage.changePassword')}</h3>
        <form onSubmit={changePassword} className="space-y-4 max-w-sm">
          <Input label={t('settingsPage.currentPassword')} type="password" required value={passwordForm.currentPassword} onChange={(e) => setPasswordForm({ ...passwordForm, currentPassword: e.target.value })} />
          <Input label={t('settingsPage.newPassword')} type="password" required minLength={8} value={passwordForm.newPassword} onChange={(e) => setPasswordForm({ ...passwordForm, newPassword: e.target.value })} />
          <Button type="submit">{t('settingsPage.updatePassword')}</Button>
        </form>
      </Card>

      <Card className="p-6">
        <h3 className="font-semibold text-ink mb-1 flex items-center gap-2">
          {user?.twoFactorEnabled ? <ShieldCheck size={17} className="text-accent-dark" /> : <ShieldOff size={17} className="text-ink/40" />}
          {t('settingsPage.twoFactorAuth')}
        </h3>
        <p className="text-sm text-ink/60 mb-4">
          {user?.twoFactorEnabled
            ? t('settingsPage.twoFaEnabledDesc')
            : t('settingsPage.twoFaDisabledDesc')}
        </p>
        {user?.twoFactorEnabled ? (
          <form onSubmit={disable2fa} className="max-w-sm space-y-3">
            <Input label={t('settingsPage.confirmPasswordToDisable')} type="password" required value={disablePassword} onChange={(e) => setDisablePassword(e.target.value)} />
            <Button type="submit" variant="danger">{t('settingsPage.disable2fa')}</Button>
          </form>
        ) : !qrDataUrl ? (
          <Button onClick={start2fa}><ShieldCheck size={16} /> Enable 2FA</Button>
        ) : (
          <form onSubmit={verify2fa} className="max-w-sm space-y-4">
            <img src={qrDataUrl} alt="2FA QR code" className="rounded-lg border border-primary-100" width={160} height={160} />
            <p className="text-xs text-ink/50">Scan with your authenticator app, then enter the 6-digit code.</p>
            <Input label={t('settingsPage.sixDigitCode')} required maxLength={6} value={twoFaCode} onChange={(e) => setTwoFaCode(e.target.value)} />
            <Button type="submit">{t('settingsPage.verifyAndEnable')}</Button>
          </form>
        )}
      </Card>
    </div>
  );
}
