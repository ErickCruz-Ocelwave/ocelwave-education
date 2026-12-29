import { Link } from 'react-router-dom';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../app/providers/AuthProvider';

const privacyEmail = import.meta.env.VITE_PRIVACY_CONTACT_EMAIL?.trim() || 'erickcruz.05dev@gmail.com';
const updatedDate = '29 de diciembre de 2026';

function LegalPageShell({
  index,
  title,
  intro,
  children,
}: {
  index: string;
  title: string;
  intro: string;
  children: ReactNode;
}) {
  const { i18n } = useTranslation();
  const { user } = useAuth();
  const updated = i18n.language.startsWith('en') ? 'Last updated: December 29, 2026' : `Última actualización: ${updatedDate}`;
  return (
    <article className="legal-page page-shell">
      <header className="legal-heading">
        <p className="eyebrow"><span className="status-dot" />OCELWAVE / EDUCATION</p>
        <p className="section-index">{index}</p>
        <h1>{title}</h1>
        <p className="legal-intro">{intro}</p>
        <p className="legal-updated">{updated}</p>
      </header>
      <div className="legal-body">{children}</div>
      <footer className="legal-footer">
        {user && <Link className="text-link" to="/legal-acceptance">{i18n.language.startsWith('en') ? 'Return to acknowledgement' : 'Volver a la aceptación legal'} ↗</Link>}
        <Link className="text-link" to="/about">{i18n.language.startsWith('en') ? 'About the project' : 'Conoce el proyecto'} ↗</Link>
        <Link className="text-link" to="/">{i18n.language.startsWith('en') ? 'Back to home' : 'Volver al inicio'} ↗</Link>
      </footer>
    </article>
  );
}

export function PrivacyPage() {
  const { i18n } = useTranslation();
  const english = i18n.language.startsWith('en');

  if (english) {
    return (
      <LegalPageShell index="01 / PRIVACY" title="Privacy notice." intro="This notice explains what information Ocelwave Education processes when you browse the library or use an account and community features.">
        <div className="legal-review-notice" role="note">
          <strong>Privacy and Data Protection</strong>
          <p>This notice describes the personal information processed when using Ocelwave Education, the purposes of such processing, and the available channels for privacy-related inquiries.</p>
        </div>
        <section><h2>1. Controller and contact</h2><p>Ocelwave Education is a free educational project operated by Erick Eduardo Cruz Hernández, an individual (persona física). Ocelwave is the project/brand behind the platform and is not currently a separately incorporated legal entity. The responsible party's address for privacy-notice purposes has not been supplied and remains pending.</p><p>{privacyEmail ? <>Privacy requests: <a href={`mailto:${privacyEmail}`}>{privacyEmail}</a>.</> : 'The privacy contact email is shown above. The required address for privacy-notice purposes and final legal review remain pending.'}</p></section>
        <section><h2>2. Information processed</h2><ul><li>Account information: email address, authentication identifiers, username and display name.</li><li>Profile information you choose to provide: biography, interests, occupation, avatar path, social links and optional public contact email.</li><li>Platform activity: favorites, reading history, download records, community memberships, posts, comments, reactions, follows, ratings, reports, notification status and the versions of the legal documents accepted during registration.</li><li>Technical information needed to operate and protect the service, which may be processed by the hosting and infrastructure providers.</li></ul><p>Do not submit sensitive personal information in your profile, posts, comments or reports.</p></section>
        <section><h2>3. Purposes</h2><ul><li>Create and secure accounts, authenticate users and maintain sessions.</li><li>Display profiles according to the visibility settings selected by each member.</li><li>Provide the library, document previews, full access for signed-in users where permitted, favorites and reading history.</li><li>Operate communities, posts, comments, reactions, follows, ratings, reports and moderation.</li><li>Send internal notifications about relevant community activity and newly published resources.</li><li>Prevent abuse, enforce platform rules, maintain security, troubleshoot errors and retain evidence of the legal versions accepted at registration.</li><li>Produce limited aggregate service statistics. Personal information is not sold.</li></ul></section>
        <section><h2>4. Public profile choices</h2><p>Your public contact email is optional and hidden unless you enable it. Your profile visibility and public activity can be adjusted in account settings. A post or comment marked anonymous does not display your public profile as its author; moderation systems may still process information needed to keep the service safe.</p></section>
        <section><h2>5. Service providers and transfers</h2><p>Ocelwave Education uses Supabase for authentication, database and file storage, and a hosting provider to serve the website. These providers process information to supply the service under their own terms and safeguards. Their processing locations and applicable international transfer terms must be reviewed and documented before final publication.</p><p>Community images and educational documents are stored separately from database records. Private files are delivered through time-limited signed links where configured.</p></section>
        <section><h2>6. Retention and security</h2><p>Information is retained only while it is needed for the purposes described above, to operate the account, resolve reports, preserve security records or comply with legal obligations. Ocelwave Education applies access controls, database policies and private storage rules, but no internet service can guarantee absolute security.</p></section>
        <section><h2>7. Your rights and account requests</h2><p>You may request access, correction, cancellation or objection regarding personal information, and may ask questions about its processing. Account deletion requests must be sent through the configured privacy contact so identity and outstanding legal or security obligations can be reviewed. The exact request channel and response workflow must be completed by the controller before launch.</p></section>
        <section><h2>8. Cookies and analytics</h2><p>The site uses the browser storage needed to keep your authentication session and language preference. This project does not intentionally sell personal data or use personal profiles for targeted advertising. Any additional analytics or tracking technology must be disclosed before it is enabled.</p></section>
        <section><h2>9. Changes</h2><p>This notice may be updated when the service or its processing changes. The date at the top identifies the current version. Material changes should be communicated through the site or another appropriate channel.</p></section>
      </LegalPageShell>
    );
  }

  return (
    <LegalPageShell index="01 / PRIVACIDAD" title="Aviso de privacidad." intro="Este aviso explica qué información procesa Ocelwave Education cuando consultas la biblioteca o utilizas una cuenta y las funciones de comunidad.">
      <div className="legal-review-notice" role="note">
        <strong>Privacidad y protección de datos</strong>
        <p>Este aviso describe la información personal que se procesa al utilizar Ocelwave Education, las finalidades de su tratamiento y los medios disponibles para realizar consultas relacionadas con la privacidad.</p>
      </div>
      <section><h2>1. Responsable y contacto</h2><p>Ocelwave Education es un proyecto educativo gratuito operado por Erick Eduardo Cruz Hernández, persona física. Ocelwave es la marca/proyecto detrás de la plataforma y actualmente no está constituida como una persona moral independiente. El domicilio del responsable para efectos del aviso de privacidad permanece pendiente.</p><p>{privacyEmail ? <>Contacto de privacidad: <a href={`mailto:${privacyEmail}`}>{privacyEmail}</a>.</> : 'El correo público para solicitudes de privacidad se muestra arriba. El domicilio requerido para el aviso y la revisión jurídica final continúan pendientes.'}</p></section>
      <section><h2>2. Datos personales que se procesan</h2><ul><li>Datos de cuenta: correo electrónico, identificadores de autenticación, nombre de usuario y nombre visible.</li><li>Datos del perfil que decides proporcionar: biografía, intereses, ocupación, ruta del avatar, enlaces sociales y correo de contacto público opcional.</li><li>Actividad dentro de la plataforma: favoritos, historial de lectura, registros de descarga, membresías, publicaciones, comentarios, reacciones, seguimientos, valoraciones, reportes, estado de notificaciones y versiones de los documentos legales aceptados durante el registro.</li><li>Información técnica necesaria para operar y proteger el servicio, que puede ser procesada por proveedores de alojamiento e infraestructura.</li></ul><p>No incluyas datos personales sensibles en tu perfil, publicaciones, comentarios o reportes.</p></section>
      <section><h2>3. Finalidades del tratamiento</h2><ul><li>Crear y proteger cuentas, autenticar personas usuarias y mantener sus sesiones.</li><li>Mostrar perfiles conforme a las opciones de visibilidad que cada persona elija.</li><li>Proporcionar la biblioteca, vistas previas de documentos, acceso completo para usuarios autenticados cuando esté permitido, favoritos e historial de lectura.</li><li>Operar comunidades, publicaciones, comentarios, reacciones, seguimientos, valoraciones, reportes y moderación.</li><li>Enviar notificaciones internas sobre actividad comunitaria relevante y nuevos recursos publicados.</li><li>Prevenir abusos, aplicar las reglas de la plataforma, mantener la seguridad, diagnosticar errores y conservar constancia de las versiones legales aceptadas durante el registro.</li><li>Generar estadísticas limitadas y agregadas del servicio. No se venden datos personales.</li></ul></section>
      <section><h2>4. Opciones de privacidad del perfil</h2><p>El correo de contacto público es opcional y permanece oculto salvo que decidas mostrarlo. Puedes ajustar la visibilidad del perfil y de la actividad pública desde la configuración de cuenta. Una publicación o comentario marcado como anónimo no mostrará tu perfil público como autor; los sistemas de moderación pueden procesar la información necesaria para proteger el servicio.</p></section>
      <section><h2>5. Proveedores y transferencias</h2><p>Ocelwave Education utiliza Supabase para autenticación, base de datos y almacenamiento de archivos, además de un proveedor de alojamiento para servir el sitio. Estos proveedores procesan información para prestar el servicio conforme a sus propios términos y medidas de protección. Antes de publicar la versión definitiva deben revisarse y documentarse sus ubicaciones de procesamiento y las condiciones aplicables a transferencias internacionales.</p><p>Las imágenes de comunidad y los documentos educativos se almacenan separados de los registros de base de datos. Los archivos privados se entregan mediante enlaces firmados y temporales cuando está configurado.</p></section>
      <section><h2>6. Conservación y seguridad</h2><p>La información se conserva mientras sea necesaria para las finalidades descritas, operar la cuenta, resolver reportes, conservar registros de seguridad o cumplir obligaciones legales. Ocelwave Education utiliza controles de acceso, políticas de base de datos y reglas de almacenamiento privado; sin embargo, ningún servicio conectado a internet puede garantizar seguridad absoluta.</p></section>
      <section><h2>7. Derechos y solicitudes sobre la cuenta</h2><p>Puedes solicitar acceso, rectificación, cancelación u oposición respecto de tus datos personales, así como preguntar sobre su tratamiento. Las solicitudes de eliminación de cuenta deberán tramitarse mediante el contacto de privacidad configurado para poder verificar la identidad y revisar obligaciones legales o de seguridad pendientes. El canal exacto y el procedimiento de respuesta deben ser completados por el responsable antes del lanzamiento.</p></section>
      <section><h2>8. Almacenamiento local y analítica</h2><p>El sitio utiliza el almacenamiento del navegador necesario para mantener la sesión de autenticación y la preferencia de idioma. El proyecto no pretende vender datos personales ni utilizar perfiles personales para publicidad dirigida. Cualquier herramienta adicional de analítica o seguimiento deberá informarse antes de activarse.</p></section>
      <section><h2>9. Cambios al aviso</h2><p>Este aviso puede actualizarse cuando cambien el servicio o sus tratamientos de información. La fecha que aparece al inicio identifica la versión vigente. Los cambios relevantes deberán comunicarse mediante el sitio u otro medio apropiado.</p></section>
    </LegalPageShell>
  );
}

export function TermsPage() {
  const { i18n } = useTranslation();
  const english = i18n.language.startsWith('en');
  if (english) {
    return (
      <LegalPageShell index="02 / TERMS" title="Terms of use." intro="These terms describe the basic rules for using the Ocelwave Education library, accounts and learning communities.">
        <div className="legal-review-notice" role="note"><strong>Platform Terms of Use</strong><p>These terms establish the rules governing access to and use of the educational resources, user accounts, and community spaces available on Ocelwave Education.</p></div>
        <section><h2>1. About the service</h2><p>Ocelwave Education is a free educational website for discovering technology guides, manuals, documentation and resources, with community spaces for learning-related conversations. It is not a video-course marketplace and does not provide private messaging.</p></section>
        <section><h2>2. Accounts</h2><p>You must provide accurate account information, protect your credentials and keep your email account secure. You are responsible for activity performed through your account. Do not create accounts to impersonate another person or bypass a restriction.</p></section>
        <section><h2>3. Library and access</h2><p>Visitors may browse public resources and view the limited previews made available for a document. Full files and download features require a signed-in account and are available only where the resource's source and permissions allow it. Access is personal; do not redistribute files unless the stated license or the rights holder permits it.</p><p>Only the founder and accounts specifically authorized by the platform may add, edit or publish library resources. Regular members cannot upload educational PDFs, guides or manuals.</p></section>
        <section><h2>4. Community rules</h2><p>Use communities for questions, learning discussions, guide requests, suggestions, complaints and technology projects. Do not post illegal content, threats, harassment, hate, spam, malware, deceptive links, private information about others or material that infringes intellectual-property rights. Do not attempt to bypass moderation, exploit the service or interfere with other members.</p><p>Posts and comments must be lawful and relevant to the conversation. Anonymous posting hides the public profile attribution; it does not grant immunity from moderation or applicable law.</p></section>
        <section><h2>5. User content and intellectual property</h2><p>You retain the rights you hold in content you submit. By publishing it, you grant Ocelwave Education a non-exclusive, worldwide, royalty-free permission to host, store, reproduce, display and technically distribute that content only as needed to operate, secure and present the community features. You confirm that you have the rights and permissions required to submit it.</p><p>Ocelwave brand assets, site design, original guides and other platform materials remain with their respective rights holders. Third-party materials remain subject to their own licenses and attribution requirements.</p></section>
        <section><h2>6. Reports and moderation</h2><p>Members may report posts, comments, profiles or resources. The moderation team may hide or remove content, limit access to a community or suspend accounts when reasonably necessary to enforce these terms, protect members or comply with legal obligations. Moderation decisions may be recorded for accountability and security.</p></section>
        <section><h2>7. Availability and external resources</h2><p>The service and its resources are provided as available. We may update, suspend or discontinue a feature for maintenance, security or operational reasons. External websites and linked materials are controlled by their respective operators; review their terms and licenses independently.</p></section>
        <section><h2>8. Voluntary contributions and sponsorships</h2><p>Ocelwave Education is free to use. A person may choose to make a voluntary, one-time contribution of at least MXN $10 through an external payment link when one is enabled. Contributions may help maintain Ocelwave Education and support the broader development of Ocelwave technology projects. They are not a purchase, do not unlock essential features and are not represented as tax-deductible charitable donations. Ocelwave is not currently represented as a nonprofit organization. Sponsored placements and affiliate links must be identified. A sponsor does not control independent editorial conclusions. No payment function is active unless a payment link is explicitly displayed by the platform.</p></section>
        <section><h2>9. Changes and contact</h2><p>These terms may be updated as the service evolves. The public contact email is <a href="mailto:erickcruz.05dev@gmail.com">erickcruz.05dev@gmail.com</a>. The address required for the privacy notice and the final legal review remain pending; these terms are not represented as a final legal document.</p></section>
      </LegalPageShell>
    );
  }
  return (
    <LegalPageShell index="02 / TÉRMINOS" title="Términos de uso." intro="Estas condiciones describen las reglas básicas para utilizar la biblioteca, las cuentas y las comunidades de aprendizaje de Ocelwave Education.">
      <div className="legal-review-notice" role="note"><strong>Condiciones de uso de la plataforma</strong><p>Estas condiciones establecen las reglas aplicables al acceso y utilización de los recursos educativos, las cuentas de usuario y los espacios comunitarios disponibles en Ocelwave Education.</p></div>
      <section><h2>1. Sobre el servicio</h2><p>Ocelwave Education es un sitio educativo gratuito para descubrir guías tecnológicas, manuales, documentación y recursos, con espacios comunitarios para conversaciones relacionadas con el aprendizaje. No es un marketplace de cursos en video ni ofrece mensajería privada.</p></section>
      <section><h2>2. Cuentas</h2><p>Debes proporcionar información de cuenta correcta, proteger tus credenciales y mantener seguro el acceso a tu correo electrónico. Eres responsable de la actividad realizada desde tu cuenta. No crees cuentas para suplantar a otra persona o evadir una restricción.</p></section>
      <section><h2>3. Biblioteca y acceso</h2><p>Las visitas pueden explorar los recursos públicos y consultar las vistas previas limitadas que se habiliten para cada documento. Los archivos completos y las descargas requieren una cuenta con sesión iniciada y solo estarán disponibles cuando la fuente y los permisos del recurso lo permitan. El acceso es personal; no redistribuyas archivos salvo que la licencia indicada o el titular de derechos lo autorice.</p><p>Únicamente el fundador y las cuentas autorizadas expresamente por la plataforma pueden añadir, editar o publicar recursos de biblioteca. Los miembros comunes no pueden subir PDFs educativos, guías ni manuales.</p></section>
      <section><h2>4. Reglas de comunidad</h2><p>Utiliza las comunidades para preguntas, conversaciones de aprendizaje, solicitudes de guías, sugerencias, quejas y proyectos tecnológicos. No publiques contenido ilegal, amenazas, acoso, discursos de odio, spam, malware, enlaces engañosos, información privada de terceros ni material que infrinja derechos de propiedad intelectual. No intentes evadir la moderación, explotar el servicio o interferir con otras personas.</p><p>Las publicaciones y comentarios deben ser legales y pertinentes a la conversación. Publicar anónimamente oculta la atribución al perfil público, pero no impide la moderación ni la aplicación de la ley correspondiente.</p></section>
      <section><h2>5. Contenido de usuarios y propiedad intelectual</h2><p>Conservas los derechos que tengas sobre el contenido que envíes. Al publicarlo, otorgas a Ocelwave Education un permiso no exclusivo, mundial y sin regalías para alojar, almacenar, reproducir, mostrar y distribuir técnicamente ese contenido únicamente en la medida necesaria para operar, proteger y presentar las funciones comunitarias. Confirmas que tienes los derechos y permisos necesarios para compartirlo.</p><p>Los activos de marca Ocelwave, el diseño del sitio, las guías originales y otros materiales propios de la plataforma pertenecen a sus respectivos titulares. Los materiales de terceros continúan sujetos a sus licencias y requisitos de atribución.</p></section>
      <section><h2>6. Reportes y moderación</h2><p>Los miembros pueden reportar publicaciones, comentarios, perfiles o recursos. El equipo de moderación puede ocultar o retirar contenido, limitar el acceso a una comunidad o suspender cuentas cuando sea razonablemente necesario para aplicar estas condiciones, proteger a los miembros o cumplir obligaciones legales. Las decisiones de moderación pueden registrarse para mantener trazabilidad y seguridad.</p></section>
      <section><h2>7. Disponibilidad y recursos externos</h2><p>El servicio y sus recursos se ofrecen según disponibilidad. Podemos actualizar, suspender o discontinuar funciones por mantenimiento, seguridad o razones operativas. Los sitios externos y sus materiales enlazados están controlados por sus respectivos operadores; revisa sus términos y licencias de manera independiente.</p></section>
      <section><h2>8. Aportaciones voluntarias y patrocinios</h2><p>Ocelwave Education es de uso gratuito. Cada persona puede decidir realizar una aportación voluntaria de una sola ocasión, desde $10 MXN, mediante un enlace externo de pago cuando esté habilitado. Las aportaciones pueden ayudar a mantener Ocelwave Education y apoyar el desarrollo general de los proyectos tecnológicos de Ocelwave. No constituyen una compra, no desbloquean funciones esenciales y no se presentan como donaciones deducibles de impuestos. Ocelwave no se presenta actualmente como una organización sin fines de lucro. Los espacios patrocinados y enlaces de afiliados deberán identificarse. Un patrocinador no controla las conclusiones editoriales independientes. No hay una función de pago activa salvo que la plataforma muestre explícitamente un enlace de pago.</p></section>
      <section><h2>9. Cambios y contacto</h2><p>Estos términos pueden actualizarse conforme evolucione el servicio. El contacto público para consultas es <a href="mailto:erickcruz.05dev@gmail.com">erickcruz.05dev@gmail.com</a>. El domicilio requerido para el aviso de privacidad y la revisión jurídica siguen pendientes; estos términos no se presentan como documento legal definitivo.</p></section>
    </LegalPageShell>
  );
}
