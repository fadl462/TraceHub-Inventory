import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import toast from 'react-hot-toast';
import AuthLayout from '../../layouts/AuthLayout';
import { Button, Input, PasswordInput } from '../../components/ui';
import { useAuth } from '../../context/AuthContext';

export default function Login() {
  const { login, verifyTwoFactor } = useAuth();
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [form, setForm] = useState({ email: '', password: '' });
  const [twoFactorToken, setTwoFactorToken] = useState('');
  const [verificationCode, setVerificationCode] = useState('');
  const [requiresTwoFactor, setRequiresTwoFactor] = useState(false);
  const [loading, setLoading] = useState(false);

  const finishLogin = (user) => {
    toast.success(`Welcome back, ${user.firstName}`);
    const returnTo = searchParams.get('returnTo');
    if (returnTo && returnTo.startsWith('/') && !returnTo.startsWith('//')) {
      navigate(returnTo);
    } else {
      navigate(user.role === 'super_admin' ? '/admin' : '/dashboard');
    }
  };

  const onSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      const result = await login(form.email, form.password);
      if (result?.requiresTwoFactor) {
        setTwoFactorToken(result.twoFactorToken);
        setRequiresTwoFactor(true);
        toast.success('Enter the verification code from your authenticator app.');
      } else {
        finishLogin(result);
      }
    } catch (err) {
      toast.error(err.response?.data?.error || 'Login failed');
    } finally {
      setLoading(false);
    }
  };

  const onVerifyTwoFactor = async (e) => {
    e.preventDefault();
    if (!/^\d{6}$/.test(verificationCode)) {
      toast.error('Enter the 6-digit authenticator code.');
      return;
    }
    setLoading(true);
    try {
      const user = await verifyTwoFactor(twoFactorToken, verificationCode);
      finishLogin(user);
    } catch (err) {
      toast.error(err.response?.data?.error || 'Verification failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthLayout title={requiresTwoFactor ? 'Two-factor verification' : t('auth.loginTitle')} subtitle={requiresTwoFactor ? 'Enter the 6-digit code from your authenticator app to finish signing in.' : t('auth.loginSubtitle')}>
      {!requiresTwoFactor ? (
        <form onSubmit={onSubmit} className="space-y-4">
          <Input
            label={t('auth.emailLabel')} type="email" required autoFocus
            value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })}
          />
          <PasswordInput
            label={t('auth.passwordLabel')} required
            value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })}
          />
          <div className="flex justify-end">
            <Link to="/forgot-password" className="text-sm text-secondary hover:underline">{t('auth.forgotPassword')}</Link>
          </div>
          <Button type="submit" className="w-full" disabled={loading}>{loading ? t('common.loading') : t('auth.loginButton')}</Button>
        </form>
      ) : (
        <form onSubmit={onVerifyTwoFactor} className="space-y-4">
          <Input
            label="Authenticator code" type="text" inputMode="numeric" autoComplete="one-time-code"
            pattern="[0-9]{6}" maxLength={6} minLength={6} required autoFocus
            value={verificationCode}
            onChange={(e) => setVerificationCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
          />
          <Button type="submit" className="w-full" disabled={loading || verificationCode.length !== 6}>
            {loading ? t('common.loading') : 'Verify and sign in'}
          </Button>
          <button type="button" className="w-full text-sm text-secondary hover:underline" onClick={() => { setRequiresTwoFactor(false); setTwoFactorToken(''); setVerificationCode(''); }}>
            Back to login
          </button>
        </form>
      )}
      {!requiresTwoFactor && (
        <p className="mt-6 text-center text-sm text-ink/60">
          {t('auth.newToTraceHub')} <Link to="/register" className="font-semibold text-primary hover:underline">{t('auth.createWorkspace')}</Link>
        </p>
      )}
    </AuthLayout>
  );
}
