import { useTranslation } from 'react-i18next';
import './SupportProject.css';

const rawDonationUrl = import.meta.env.VITE_DONATION_URL?.trim();

function getStripePaymentLink(value?: string) {
  if (!value) return null;
  try {
    const url = new URL(value);
    if (url.protocol !== 'https:' || url.hostname !== 'buy.stripe.com') return null;
    return url;
  } catch {
    return null;
  }
}

export function SupportProject() {
  const { i18n } = useTranslation();
  const english = i18n.language.startsWith('en');
  const paymentUrl = getStripePaymentLink(rawDonationUrl);
  const isTestMode = paymentUrl?.pathname.includes('/test_') ?? false;

  return (
    <section className="support-project page-shell" aria-labelledby="support-project-title">
      <div className="support-project-copy">
        <p className="section-index">05 / {english ? 'SUPPORT' : 'APOYO'}</p>
        <h2 id="support-project-title">
          {english ? 'Help keep knowledge accessible.' : 'Ayuda a mantener el conocimiento accesible.'}
        </h2>
        <p>
          {english
            ? 'Ocelwave Education is free to use. If its guides or resources have been useful to you, you can make a voluntary contribution to support the platform and the creation of more educational material. You can contribute whenever you wish; every payment is separate and no recurring charge is created.'
            : 'Ocelwave Education es gratuito. Si sus guías o recursos te han sido útiles, puedes realizar una aportación voluntaria para apoyar el mantenimiento de la plataforma y la creación de más material educativo. Puedes aportar cada vez que lo desees; cada pago es independiente y no genera cargos periódicos automáticos.'}
        </p>
      </div>

      <div className="support-project-panel">
        <div className="support-project-amount" aria-label={english ? 'Minimum contribution: 10 Mexican pesos' : 'Aportación mínima: 10 pesos mexicanos'}>
          <span>{english ? 'From' : 'Desde'}</span>
          <strong>$10 <small>MXN</small></strong>
        </div>
        <div className="support-project-details">
          <span className="support-project-label">{english ? 'VOLUNTARY CONTRIBUTION' : 'APORTACIÓN VOLUNTARIA'}</span>
          <p>
            {english
              ? 'Choose the amount securely on Stripe. Local currency and available payment methods depend on your location and Stripe account settings.'
              : 'Elige el importe de forma segura en Stripe. La moneda local y los métodos de pago disponibles dependen de tu ubicación y de la configuración de Stripe.'}
          </p>
          {paymentUrl ? (
            <a className="button button-primary support-project-button" href={paymentUrl.toString()} target="_blank" rel="noopener noreferrer">
              {english ? 'Continue to Stripe' : 'Continuar a Stripe'} <span aria-hidden="true">↗</span>
            </a>
          ) : (
            <p className="support-project-state" role="status">
              {english
                ? 'The secure contribution page will be available here once the Stripe payment link has been connected.'
                : 'La página segura de aportaciones aparecerá aquí cuando se conecte el enlace de pago de Stripe.'}
            </p>
          )}
          {isTestMode && (
            <p className="support-project-test-note" role="status">
              {english ? 'Stripe test mode: no real payment will be collected.' : 'Modo de prueba de Stripe: no se realizará un cobro real.'}
            </p>
          )}
          <small className="support-project-footnote">
            {english
              ? 'Each contribution is a separate payment. No membership or subscription is created.'
              : 'Cada aportación es un pago independiente. No se crea una membresía ni una suscripción.'}
          </small>
        </div>
      </div>
    </section>
  );
}
