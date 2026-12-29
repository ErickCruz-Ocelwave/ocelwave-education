import { useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../app/providers/AuthProvider';
import { recordLegalAcceptance } from '../lib/legalAcceptance';

export function AuthCallbackPage() {
  const { i18n } = useTranslation();
  const { status, user } = useAuth();
  const navigate = useNavigate();
  const english = i18n.language.startsWith('en');
  useEffect(() => {
    if (status !== 'authenticated' || !user) return;
    let active = true;
    async function completeConfirmation() {
      const acceptanceError = await recordLegalAcceptance(user!);
      if (!active) return;
      if (acceptanceError) {
        // Keep the user on this page so the missing migration is visible rather than silently losing the receipt.
        return;
      }
      navigate('/account', { replace: true });
    }
    void completeConfirmation();
    return () => { active = false; };
  }, [navigate, status, user]);
  const params = new URLSearchParams(window.location.hash.replace(/^#/, ''));
  const error = params.get('error_description') || new URLSearchParams(window.location.search).get('error_description');
  return (
    <section className="auth-page page-shell"><div className="auth-card"><p className="section-index">{english ? 'EMAIL CONFIRMATION' : 'CONFIRMACIÓN DE CORREO'}</p><p className="eyebrow">OCELWAVE / EDUCATION</p><h1>{status === 'authenticated' ? (english ? 'Email confirmed.' : 'Correo confirmado.') : (english ? 'Checking your email link.' : 'Verificando el enlace del correo.')}</h1><p className="auth-intro">{error || (status === 'authenticated' ? (english ? 'Your account is confirmed. If you remain on this screen, ask the administrator to check the platform migration.' : 'Tu cuenta está confirmada. Si permaneces en esta pantalla, pide al administrador que revise la migración de la plataforma.') : (english ? 'If the confirmation worked, this page will open your account. Otherwise, sign in or request a new link.' : 'Si la confirmación funcionó, esta página abrirá tu cuenta. Si no, inicia sesión o solicita otro enlace.'))}</p>{status !== 'authenticated' && <Link className="button button-primary" to="/login">{english ? 'Go to sign in' : 'Ir a iniciar sesión'} ↗</Link>}</div></section>
  );
}
