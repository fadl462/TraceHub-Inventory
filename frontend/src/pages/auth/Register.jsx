import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import toast from 'react-hot-toast';
import AuthLayout from '../../layouts/AuthLayout';
import { Button, Input, PasswordInput, Select } from '../../components/ui';
import { useAuth } from '../../context/AuthContext';

export default function Register() {
  const { register } = useAuth();
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [form, setForm] = useState(() => {
    const emptyForm = {
      companyName: '', accountType: 'company', firstName: '', lastName: '', email: '', phone: '', password: '',
    };
    // Restore non-sensitive registration details for this browser tab only.
    // Passwords are deliberately never persisted.
    try {
      const saved = sessionStorage.getItem('tracehub-registration-draft');
      return saved ? { ...emptyForm, ...JSON.parse(saved), password: '' } : emptyForm;
    } catch {
      return emptyForm;
    }
  });
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const { password, ...safeDraft } = form;
    try {
      sessionStorage.setItem('tracehub-registration-draft', JSON.stringify(safeDraft));
    } catch {
      // Registration remains usable if browser storage is unavailable.
    }
  }, [form]);

  const onSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      await register(form);
      try { sessionStorage.removeItem('tracehub-registration-draft'); } catch { /* ignore storage errors */ }
      toast.success('Workspace created! Your 30-day free trial (10 assets) has started.');
      navigate('/dashboard');
    } catch (err) {
      toast.error(err.response?.data?.error || 'Registration failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthLayout title={t('auth.registerTitle')} subtitle={t('auth.registerSubtitle')}>
      <form onSubmit={onSubmit} className="space-y-4">
        <Select
          label={t('auth.accountTypeLabel')} value={form.accountType}
          onChange={(e) => setForm((current) => ({ ...current, accountType: e.target.value }))}
        >
          <option value="company">{t('auth.accountTypeCompany')}</option>
          <option value="individual">{t('auth.accountTypeIndividual')}</option>
        </Select>
        <Input
          label={form.accountType === 'individual' ? 'Your name / workspace label' : t('auth.companyNameLabel')}
          required value={form.companyName} onChange={(e) => setForm((current) => ({ ...current, companyName: e.target.value }))}
        />
        <div className="grid grid-cols-2 gap-3">
          <Input label={t('auth.firstNameLabel')} required value={form.firstName} onChange={(e) => setForm((current) => ({ ...current, firstName: e.target.value }))} />
          <Input label={t('auth.lastNameLabel')} required value={form.lastName} onChange={(e) => setForm((current) => ({ ...current, lastName: e.target.value }))} />
        </div>
        <Input label={t('auth.emailLabel')} type="email" required value={form.email} onChange={(e) => setForm((current) => ({ ...current, email: e.target.value }))} />
        <Input label={t('auth.phoneLabel')} value={form.phone} onChange={(e) => setForm((current) => ({ ...current, phone: e.target.value }))} />
        <PasswordInput
          label={t('auth.passwordLabel')} required minLength={8}
          value={form.password} onChange={(e) => setForm((current) => ({ ...current, password: e.target.value }))}
        />
        <Button type="submit" className="w-full" disabled={loading}>{loading ? t('auth.creatingWorkspace') : t('auth.startFreeTrial')}</Button>
      </form>
      <p className="mt-6 text-center text-sm text-ink/60">
        {t('auth.alreadyHaveAccount')} <Link to="/login" className="font-semibold text-primary hover:underline">{t('common.login')}</Link>
      </p>
    </AuthLayout>
  );
}
