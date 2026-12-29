import { useEffect, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../app/providers/AuthProvider';
import { supabase } from '../lib/supabase';

type Props = { mode: 'request' | 'update' };

export function PasswordRecoveryPage({ mode }: Props) {
  const { i18n } = useTranslation();
  const { user } = useAuth();
  const english = i18n.language.startsWith('en');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [sent, setSent] = useState(false);
  const [completed, setCompleted] = useState(false);
  const [cooldown, setCooldown] = useState(0);
  const [error, setError] = useState('');

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = window.setInterval(() => setCooldown((value) => Math.max(0, value - 1)), 1000);
    return () => window.clearInterval(timer);
  }, [cooldown > 0]);

  async function requestReset(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!supabase || cooldown > 0) return;
    setSubmitting(true); setError(''); setSent(false);
    const { error: requestError } = await supabase.auth.resetPasswordForEmail(email.trim(), {
      redirectTo: `${window.location.origin}/reset-password`,
    });
    setSubmitting(false);
    setCooldown(60);
    if (requestError) {
      // A generic delivery error does not disclose whether the account exists.
      setError(english ? 'The request could not be processed right now. Check the email delivery configuration or wait before trying again.' : 'No se pudo procesar la solicitud en este momento. Revisa la configuración de envío de correo o espera antes de intentarlo de nuevo.');
    } else {
      setSent(true);
    }
  }

  async function updatePassword(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!supabase || !user) {
      setError(english ? 'Open the password-reset link from your email again.' : 'Abre nuevamente el enlace de recuperación que recibiste por correo.');
      return;
    }
    if (password.length < 12) {
      setError(english ? 'Use at least 12 characters.' : 'Utiliza al menos 12 caracteres.');
      return;
    }
    if (password !== confirmPassword) {
      setError(english ? 'The passwords do not match.' : 'Las contraseñas no coinciden.');
      return;
    }
    setSubmitting(true); setError('');
    const { error: updateError } = await supabase.auth.updateUser({ password });
    setSubmitting(false);
    if (updateError) {
      setError(english ? 'The password could not be updated. Request a new recovery link and try again.' : 'No se pudo actualizar la contraseña. Solicita un nuevo enlace e inténtalo otra vez.');
      return;
    }
    await supabase.auth.signOut();
    setCompleted(true);
  }

  const title = mode === 'request'
    ? (english ? 'Recover your password.' : 'Recupera tu contraseña.')
    : (english ? 'Choose a new password.' : 'Establece una nueva contraseña.');

  return (
    <section className="auth-page page-shell">
      <div className="auth-card">
        <p className="section-index">OCELWAVE / {english ? 'ACCOUNT SECURITY' : 'SEGURIDAD DE CUENTA'}</p>
        <p className="eyebrow">{english ? 'PASSWORD RECOVERY' : 'RECUPERACIÓN DE CONTRASEÑA'}</p>
        <h1>{completed ? (english ? 'Password updated.' : 'Contraseña actualizada.') : title}</h1>
        <p className="auth-intro">{mode === 'request'
          ? (english ? 'Enter your account email. We will send a secure link if it matches an account.' : 'Escribe el correo de tu cuenta. Enviaremos un enlace seguro si corresponde a una cuenta.')
          : (english ? 'Use a new password with at least 12 characters.' : 'Utiliza una contraseña nueva de al menos 12 caracteres.')}</p>

        {error && <p className="auth-error" role="alert">{error}</p>}
        {sent && mode === 'request' && <p className="auth-success" role="status">{english ? 'If an account uses that address, a recovery email has been sent. Check your inbox and spam folder.' : 'Si existe una cuenta con ese correo, se envió un mensaje de recuperación. Revisa tu bandeja y la carpeta de spam.'}</p>}
        {completed && <p className="auth-success" role="status">{english ? 'Your password was changed. Sign in with the new password.' : 'Tu contraseña se cambió correctamente. Inicia sesión con la nueva contraseña.'}</p>}

        {!completed && mode === 'request' && <form className="auth-form" onSubmit={(event) => void requestReset(event)}>
          <label className="form-field"><span>{english ? 'Account email' : 'Correo de la cuenta'}</span><input autoComplete="email" required type="email" value={email} onChange={(event) => setEmail(event.target.value)} /></label>
          <button className="button button-primary auth-submit" disabled={!supabase || submitting || cooldown > 0} type="submit">{submitting ? (english ? 'Sending…' : 'Enviando…') : cooldown > 0 ? `${english ? 'Try again in' : 'Intenta de nuevo en'} ${cooldown}s` : (english ? 'Send recovery link' : 'Enviar enlace de recuperación')} ↗</button>
        </form>}

        {!completed && mode === 'update' && <form className="auth-form" onSubmit={(event) => void updatePassword(event)}>
          {!user && <p className="auth-notice" role="status">{english ? <>A valid recovery session is required. Open the latest email link or <Link to="/forgot-password">request a new one</Link>.</> : <>Se requiere una sesión de recuperación válida. Abre el enlace más reciente o <Link to="/forgot-password">solicita uno nuevo</Link>.</>}</p>}
          <label className="form-field"><span>{english ? 'New password' : 'Nueva contraseña'}</span><div className="password-input-wrap"><input autoComplete="new-password" minLength={12} maxLength={128} required type={showPassword ? 'text' : 'password'} value={password} onChange={(event) => setPassword(event.target.value)} /><button className="password-visibility" type="button" aria-label={english ? 'Hold to reveal password' : 'Mantén presionado para ver la contraseña'} aria-pressed={showPassword} onPointerDown={(event) => { event.preventDefault(); setShowPassword(true); }} onPointerUp={() => setShowPassword(false)} onPointerCancel={() => setShowPassword(false)} onPointerLeave={() => setShowPassword(false)} onBlur={() => setShowPassword(false)} onKeyDown={(event) => { if (event.key === ' ' || event.key === 'Enter') setShowPassword(true); }} onKeyUp={(event) => { if (event.key === ' ' || event.key === 'Enter') setShowPassword(false); }}>{showPassword ? '◉' : '◎'}</button></div><small>{english ? 'At least 12 characters.' : 'Mínimo 12 caracteres.'}</small></label>
          <label className="form-field"><span>{english ? 'Confirm new password' : 'Confirma la nueva contraseña'}</span><div className="password-input-wrap"><input autoComplete="new-password" minLength={12} maxLength={128} required type={showConfirmPassword ? 'text' : 'password'} value={confirmPassword} onChange={(event) => setConfirmPassword(event.target.value)} /><button className="password-visibility" type="button" aria-label={english ? 'Hold to reveal password' : 'Mantén presionado para ver la contraseña'} aria-pressed={showConfirmPassword} onPointerDown={(event) => { event.preventDefault(); setShowConfirmPassword(true); }} onPointerUp={() => setShowConfirmPassword(false)} onPointerCancel={() => setShowConfirmPassword(false)} onPointerLeave={() => setShowConfirmPassword(false)} onBlur={() => setShowConfirmPassword(false)} onKeyDown={(event) => { if (event.key === ' ' || event.key === 'Enter') setShowConfirmPassword(true); }} onKeyUp={(event) => { if (event.key === ' ' || event.key === 'Enter') setShowConfirmPassword(false); }}>{showConfirmPassword ? '◉' : '◎'}</button></div></label>
          <button className="button button-primary auth-submit" disabled={!supabase || !user || submitting} type="submit">{submitting ? (english ? 'Updating…' : 'Actualizando…') : (english ? 'Update password' : 'Actualizar contraseña')} ↗</button>
        </form>}
        <p className="auth-switch"><Link to="/login">{english ? 'Back to sign in' : 'Volver al inicio de sesión'}</Link></p>
      </div>
    </section>
  );
}
