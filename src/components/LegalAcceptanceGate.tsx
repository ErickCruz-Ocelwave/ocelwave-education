import { useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../app/providers/AuthProvider';
import { legalPolicyVersion, recordCurrentLegalAcceptance } from '../lib/legalAcceptance';
import { supabase } from '../lib/supabase';

type GateState = 'checking' | 'accepted' | 'required' | 'retry' | 'migration-pending';

export function LegalAcceptanceGate({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const { i18n } = useTranslation();
  const location = useLocation();
  const navigate = useNavigate();
  const english = i18n.language.startsWith('en');
  const [state, setState] = useState<GateState>('checking');
  const [checked, setChecked] = useState(false);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');

  useEffect(() => {
    let active = true;
    async function verify() {
      if (!user || !supabase) { setState('accepted'); return; }
      setState('checking');
      const { data, error } = await supabase.from('legal_acceptances').select('id')
        .eq('user_id', user.id)
        .eq('privacy_version', legalPolicyVersion)
        .eq('terms_version', legalPolicyVersion)
        .maybeSingle();
      if (!active) return;
      if (error?.code === '42P01' || error?.code === 'PGRST205') { setState('migration-pending'); return; }
      if (error) { setMessage(english ? 'The current legal acceptance could not be checked. Try again.' : 'No se pudo comprobar la aceptación legal. Inténtalo de nuevo.'); setState('retry'); return; }
      setState(data ? 'accepted' : 'required');
    }
    void verify();
    return () => { active = false; };
  }, [english, user]);

  const accept = async () => {
    if (!user || !checked) return;
    setSaving(true); setMessage('');
    const error = await recordCurrentLegalAcceptance(user);
    setSaving(false);
    if (error) setMessage(english ? 'The acknowledgement could not be saved. Please try again.' : 'No se pudo guardar la aceptación. Inténtalo de nuevo.');
    else { setState('accepted'); if (location.pathname === '/legal-acceptance') navigate('/', { replace: true }); }
  };

  const publicFlowPaths = ['/privacy', '/terms', '/login', '/register', '/auth/callback', '/forgot-password', '/reset-password'];
  if (state === 'accepted' || state === 'migration-pending' || publicFlowPaths.includes(location.pathname)) return <>{children}</>;
  if (state === 'checking') return <div className="route-status" role="status">{english ? 'Checking legal acknowledgement…' : 'Comprobando aceptación legal…'}</div>;

  return (
    <section className="auth-page page-shell legal-acceptance-gate">
      <div className="auth-card">
        <p className="section-index">OCELWAVE / {english ? 'ACCOUNT NOTICE' : 'AVISO DE CUENTA'}</p>
        <p className="eyebrow">{english ? 'LEGAL DOCUMENT UPDATE' : 'ACTUALIZACIÓN DE DOCUMENTOS LEGALES'}</p>
        <h1>{english ? 'Please review the current terms.' : 'Revisa las condiciones vigentes.'}</h1>
        <p className="auth-intro">{english ? 'Before continuing with your account, confirm that you have read the current Privacy Notice and Terms of Use.' : 'Antes de continuar con tu cuenta, confirma que has leído el Aviso de Privacidad y los Términos de Uso vigentes.'}</p>
        <p className="legal-gate-links"><Link to="/privacy">{english ? 'Privacy Notice' : 'Aviso de Privacidad'}</Link> · <Link to="/terms">{english ? 'Terms of Use' : 'Términos de Uso'}</Link></p>
        <label className="profile-checkbox legal-consent-checkbox"><input type="checkbox" checked={checked} onChange={(event) => setChecked(event.target.checked)} /><span>{english ? 'I have read the Privacy Notice and agree to the Terms of Use.' : 'He leído el Aviso de Privacidad y acepto los Términos de Uso.'}</span></label>
        {message && <p className="auth-error" role="alert">{message}</p>}
        <button className="button button-primary auth-submit" disabled={!checked || saving} onClick={() => void accept()} type="button">{saving ? (english ? 'Saving…' : 'Guardando…') : (english ? 'Accept and continue' : 'Aceptar y continuar')} ↗</button>
      </div>
    </section>
  );
}
