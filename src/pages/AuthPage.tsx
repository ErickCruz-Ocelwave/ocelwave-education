import { useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../app/providers/AuthProvider';
import { isSupabaseConfigured, supabase } from '../lib/supabase';
import { legalPolicyVersion, recordLegalAcceptance } from '../lib/legalAcceptance';

type AuthMode = 'login' | 'register';

export function AuthPage({ mode }: { mode: AuthMode }) {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const { signIn } = useAuth();
  const english = i18n.language.startsWith('en');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [displayName, setDisplayName] = useState('');
  const [username, setUsername] = useState('');
  const [legalAccepted, setLegalAccepted] = useState(false);
  const [confirmation, setConfirmation] = useState(false);
  const [canResendConfirmation, setCanResendConfirmation] = useState(false);
  const [resendCooldown, setResendCooldown] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const isRegister = mode === 'register';

  useEffect(() => {
    if (resendCooldown <= 0) return;
    const timer = window.setInterval(() => setResendCooldown((value) => Math.max(0, value - 1)), 1000);
    return () => window.clearInterval(timer);
  }, [resendCooldown > 0]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(''); setConfirmation(false); setCanResendConfirmation(false); setSubmitting(true);
    try {
      if (!supabase) { setError(t('auth.notConfigured')); return; }
      if (isRegister) {
        const { data, error: signUpError } = await supabase.auth.signUp({
          email: email.trim(), password,
          options: {
            emailRedirectTo: `${window.location.origin}/auth/callback`,
            data: {
              display_name: displayName.trim(),
              username: username.trim().toLowerCase(),
              ocelwave_legal_acceptance: { privacy_version: legalPolicyVersion, terms_version: legalPolicyVersion },
            },
          },
        });
        if (signUpError) throw signUpError;
        if (data.session && !data.user?.email_confirmed_at) {
          // If Supabase has email confirmation disabled, discard the implicit
          // session and keep the user on the confirmation step.
          await supabase.auth.signOut();
          setConfirmation(true);
          return;
        }
        if (data.session) {
          const acceptanceError = await recordLegalAcceptance(data.session.user);
          if (acceptanceError) {
            setError(english ? 'Your account was created, but the legal acceptance receipt could not be saved. Contact the administrator before continuing.' : 'La cuenta se creó, pero no se pudo guardar el registro de aceptación. Contacta al administrador antes de continuar.');
            return;
          }
          navigate('/account', { replace: true });
        } else {
          setConfirmation(true);
        }
      } else {
        const { error: signInError } = await signIn(email.trim(), password);
        if (signInError) throw signInError;
        navigate('/account', { replace: true });
      }
    } catch (caught) {
      const providerMessage = caught instanceof Error ? caught.message : '';
      const isUnconfirmed = !isRegister && /email not confirmed|confirm your email/i.test(providerMessage);
      setCanResendConfirmation(isUnconfirmed);
      setError(isUnconfirmed
        ? (english ? 'Confirm your email address before signing in. You can request a new confirmation email below.' : 'Confirma tu correo electrónico antes de iniciar sesión. Puedes solicitar otro mensaje de confirmación abajo.')
        : t('auth.genericError'));
    } finally {
      setSubmitting(false);
    }
  }

  async function resendConfirmation() {
    if (!supabase || !email.trim() || submitting || resendCooldown > 0) return;
    setSubmitting(true); setError('');
    const { error: resendError } = await supabase.auth.resend({ type: 'signup', email: email.trim(), options: { emailRedirectTo: `${window.location.origin}/auth/callback` } });
    setSubmitting(false); setResendCooldown(60);
    if (resendError) setError(english ? 'The email could not be sent. Wait before trying again or check the Supabase email limit.' : 'No se pudo enviar el correo. Espera antes de volver a intentarlo o revisa el límite de correo de Supabase.');
    else { setConfirmation(true); setCanResendConfirmation(false); }
  }

  return (
    <section className="auth-page page-shell">
      <div className="auth-card">
        <p className="section-index">{isRegister ? t('auth.registerIndex') : t('auth.loginIndex')}</p>
        <p className="eyebrow">{isRegister ? t('auth.registerEyebrow') : t('auth.loginEyebrow')}</p>
        <h1>{isRegister ? t('auth.registerTitle') : t('auth.loginTitle')}</h1>
        <p className="auth-intro">{isRegister ? t('auth.registerDescription') : t('auth.loginDescription')}</p>
        {!isSupabaseConfigured && <p className="auth-notice" role="status">{t('auth.notConfigured')}</p>}
        {confirmation && <p className="auth-success" role="status">{t('auth.confirmEmail')}</p>}
        {error && <p className="auth-error" role="alert">{error}</p>}
        {canResendConfirmation && <button className="button button-outline resend-confirmation" disabled={submitting || resendCooldown > 0} onClick={() => void resendConfirmation()} type="button">{resendCooldown > 0 ? `${english ? 'Try again in' : 'Intenta de nuevo en'} ${resendCooldown}s` : (english ? 'Resend confirmation email' : 'Reenviar correo de confirmación')}</button>}

        <form className="auth-form" onSubmit={handleSubmit}>
          {isRegister && <>
            <label className="form-field"><span>{t('auth.displayName')}</span><input autoComplete="name" maxLength={80} onChange={(event) => setDisplayName(event.target.value)} required value={displayName} /></label>
            <label className="form-field"><span>{t('auth.username')}</span><input autoComplete="username" maxLength={24} minLength={3} onChange={(event) => setUsername(event.target.value.replace(/\s/g, '').toLowerCase())} pattern="[a-z0-9_]{3,24}" required value={username} /><small>{t('auth.usernameHint')}</small></label>
          </>}
          <label className="form-field"><span>{t('auth.email')}</span><input autoComplete="email" onChange={(event) => setEmail(event.target.value)} required type="email" value={email} /></label>
          {isRegister && <div className="legal-consent-block"><label className="profile-checkbox legal-consent-checkbox"><input checked={legalAccepted} onChange={(event) => setLegalAccepted(event.target.checked)} required type="checkbox" /><span>{english ? 'I have read the Privacy Notice and agree to the Terms of Use.' : 'He leído el Aviso de Privacidad y acepto los Términos de Uso.'}</span></label><p><Link to="/privacy">{english ? 'Privacy Notice' : 'Aviso de Privacidad'}</Link> · <Link to="/terms">{english ? 'Terms of Use' : 'Términos de Uso'}</Link></p></div>}
          <label className="form-field"><span>{t('auth.password')}</span><div className="password-input-wrap"><input autoComplete={isRegister ? 'new-password' : 'current-password'} minLength={12} maxLength={128} onChange={(event) => setPassword(event.target.value)} required type={showPassword ? 'text' : 'password'} value={password} /><button className="password-visibility" type="button" aria-label={english ? 'Hold to reveal password' : 'Mantén presionado para ver la contraseña'} aria-pressed={showPassword} onPointerDown={(event) => { event.preventDefault(); setShowPassword(true); }} onPointerUp={() => setShowPassword(false)} onPointerCancel={() => setShowPassword(false)} onPointerLeave={() => setShowPassword(false)} onBlur={() => setShowPassword(false)} onKeyDown={(event) => { if (event.key === ' ' || event.key === 'Enter') setShowPassword(true); }} onKeyUp={(event) => { if (event.key === ' ' || event.key === 'Enter') setShowPassword(false); }}>{showPassword ? '◉' : '◎'}</button></div>{isRegister && <small>{t('auth.passwordHint')}</small>}</label>
          {!isRegister && <p className="forgot-password-link"><Link to="/forgot-password">{english ? 'Forgot your password?' : '¿Olvidaste tu contraseña?'}</Link></p>}
          <button className="button button-primary auth-submit" disabled={!isSupabaseConfigured || submitting || (isRegister && !legalAccepted)} type="submit">{submitting ? t('auth.submitting') : isRegister ? t('auth.registerButton') : t('auth.loginButton')}<span aria-hidden="true">↗</span></button>
        </form>
        <p className="auth-switch">{isRegister ? t('auth.haveAccount') : t('auth.noAccount')}{' '}<Link to={isRegister ? '/login' : '/register'}>{isRegister ? t('auth.loginLink') : t('auth.registerLink')}</Link></p>
      </div>
    </section>
  );
}
