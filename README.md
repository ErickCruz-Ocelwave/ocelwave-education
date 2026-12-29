# Ocelwave Education — operación y lanzamiento

Ocelwave Education es una plataforma gratuita de guías tecnológicas y comunidades de aprendizaje. La biblioteca se administra desde el panel editorial; las personas usuarias comunes no pueden publicar PDFs educativos.

## Desarrollo local

1. Usa Node.js 20.19+ o 22.12+.
2. Ejecuta `npm install`.
3. Conserva el `.env.local` que ya tienes. No lo sustituyas por `.env.example` ni compartas su contenido.
4. Comprueba que `VITE_SUPABASE_URL` sea la URL base del proyecto (sin `/rest/v1/`) y que `VITE_SUPABASE_PUBLISHABLE_KEY` contenga únicamente la clave pública.
5. Ejecuta `npm run dev`.

Nunca coloques `service_role`, `sb_secret_` ni claves privadas de Stripe en variables `VITE_`. El enlace de Stripe que usa esta web es público y no necesita una clave secreta dentro del frontend.

## Funciones de esta entrega

- Registro con confirmación de correo mediante Supabase Auth (se conserva el flujo ya existente).
- Inicio de sesión con la contraseña existente y botón para mostrarla únicamente mientras se mantiene presionado.
- Recuperación de contraseña por enlace seguro enviado por correo y pantalla para establecer una nueva contraseña de mínimo 12 caracteres.
- Enfriamiento visual de 60 segundos para reenvío de confirmación y solicitud de recuperación.
- Recorte de foto de perfil antes de guardar: zoom y posición horizontal/vertical; exporta a PNG 512×512 y mantiene el almacenamiento privado.
- Directorio de miembros dentro de Comunidad para usuarios autenticados; busca por nombre o usuario y abre perfiles visibles.
- Las visitas sin sesión pueden explorar comunidades, pero no buscar miembros ni interactuar; al elegir la búsqueda de usuarios se les pide iniciar sesión.
- Accesos desde Mi cuenta para abrir listas propias de seguidores y personas que sigues. Se muestran solamente perfiles que la política de visibilidad permite consultar.
- Acceso al perfil desde el panel de administración de miembros.
- Mensaje de verificación por WhatsApp indicando que llegará en una futura actualización. No se implementa OTP por correo ni verificación telefónica en esta versión.
- Textos de aportaciones voluntarias y enlace Stripe preparado; permanece desactivado hasta configurar una URL real de Payment Link.
- Aviso de privacidad y términos en español e inglés con identidad y correo de contacto conocidos, pero marcados como borradores mientras falte el domicilio requerido para el aviso y la revisión jurídica.

## IMPORTANTE: entrega de correo antes de abrir registros públicos

El código de confirmación y recuperación está implementado, pero el remitente predeterminado de Supabase **no es una solución de producción**: por defecto limita el envío y puede restringir destinatarios a miembros autorizados del equipo del proyecto. Por tanto, que el flujo compile no significa que cualquier visitante vaya a recibir el correo.

Antes de abrir el registro al público, configura un SMTP personalizado en Supabase:

1. En Supabase, abre **Project Settings → Authentication → SMTP Settings** (el nombre puede variar ligeramente en el dashboard).
2. Activa el proveedor SMTP y completa host, puerto, usuario, contraseña SMTP, correo remitente y nombre remitente.
3. Guarda y prueba el registro y la recuperación con una dirección que no pertenezca al equipo del proyecto.
4. En **Authentication → URL Configuration**, configura la URL pública de Vercel como Site URL y agrega Redirect URLs exactas para:
   - `https://TU-PROYECTO.vercel.app/auth/callback`
   - `https://TU-PROYECTO.vercel.app/reset-password`
   - Durante desarrollo: `http://localhost:5173/auth/callback` y `http://localhost:5173/reset-password`.
5. Mantén habilitada la confirmación de correo para nuevos registros.

### ¿Todavía no tienes dominio propio?

Puedes evaluar temporalmente Gmail SMTP como puente de una beta pequeña, usando una contraseña de aplicación de Google (no la contraseña normal). Requiere verificación en dos pasos y puede no estar disponible en todas las cuentas. No es la opción recomendada para campañas o producción; tiene límites de envío y riesgo de bloqueo. No pegues una contraseña de aplicación en el chat, código, GitHub ni este ZIP. La solución estable es un dominio propio con SPF/DKIM/DMARC y un proveedor de correo transaccional como Resend u otro SMTP verificado.

### Lo que queda pospuesto

El segundo código temporal adicional después de la contraseña (MFA/OTP por correo) queda fuera de esta versión. No se simula ni se muestra como habilitado. Se puede añadir más adelante, después de elegir un remitente transaccional verificado y definir el flujo técnico. La verificación por WhatsApp también queda pospuesta.

## Stripe: configurar el enlace sin exponer claves

La plataforma utiliza un enlace externo de Stripe Payment Links. No integra Stripe.js ni procesa tarjetas directamente en Ocelwave Education. No se necesita una clave secreta de Stripe en el frontend.

1. Entra a tu Stripe Dashboard y abre **Payment Links → Create payment link**.
2. Selecciona la opción en la que **cada cliente elige cuánto pagar** (customers choose what to pay).
3. Configura el enlace para pago único, moneda MXN y un mínimo de **$10 MXN**. Deja el máximo sin límite si el Dashboard permite dejarlo vacío.
4. Usa una descripción transparente, por ejemplo: “Aportación voluntaria para apoyar el mantenimiento de Ocelwave Education y el desarrollo de proyectos tecnológicos de Ocelwave. La plataforma sigue siendo gratuita”. No configures producto recurrente ni suscripción.
5. Crea el enlace y comprueba desde una ventana privada que Stripe muestra el importe y el mínimo correctos. No completes un pago real durante la prueba.
6. En Vercel → Project → Settings → Environment Variables, crea `VITE_DONATION_URL` con el enlace HTTPS real de Stripe (normalmente `https://buy.stripe.com/...`) para Production y Preview según corresponda.
7. Vuelve a desplegar. El botón solo se habilita si la URL es HTTPS y pertenece a `stripe.com` o un subdominio suyo.

No compartas claves secretas ni datos bancarios en el código. Las aportaciones son voluntarias y no compran funciones; Ocelwave no se presenta como entidad sin fines de lucro ni como organización que emite recibos deducibles.

## Aviso de privacidad y términos: pendiente importante

Se incorpora el nombre **Erick Eduardo Cruz Hernández**, como persona física que opera el proyecto, y el contacto `erickcruz.05dev@gmail.com`. Ocelwave/Ocelwave Education se describe como marca y proyecto no constituido actualmente como persona moral independiente.

No se añadió domicilio particular ni se inventó uno comercial. El domicilio requerido para el aviso de privacidad permanece pendiente, igual que la revisión jurídica final. Las páginas legales continúan rotuladas como borradores. **No anuncies el aviso como definitivo ni asumas que la plataforma ya cuenta con revisión legal completa.** Antes de operar abiertamente, resuelve ese dato con asesoría adecuada y actualiza el documento. Este README no sustituye asesoría jurídica.

El cambio de textos incrementa la versión de aceptación legal; los usuarios existentes pueden tener que confirmar nuevamente que revisaron los documentos.

## Analítica e indexación en Google

### Google Analytics 4

No se integra GA4 en esta entrega. El panel interno ya registra actividad de usuarios autenticados, pero no sustituye analítica de adquisición: no te dice de forma completa de qué campañas llegaron las visitas ni mide conversiones de visitantes anónimos. GA4 puede añadirse después para medir tráfico, fuentes y eventos de conversión. Conviene hacerlo cuando el aviso de privacidad y el mecanismo de consentimiento para cookies/analítica estén definidos; no lo actives por ahora sin resolver esa parte.

### Google Search Console

La indexación sí se puede preparar sin GA4. Después de publicar en Vercel y conocer la URL final:

1. Abre Google Search Console y añade una propiedad de tipo **Prefijo de URL** con `https://TU-PROYECTO.vercel.app/`.
2. Verifica la propiedad con uno de los métodos que Search Console te indique. La etiqueta HTML puede añadirse a `index.html`; el registro DNS requiere un dominio propio y no aplica a la URL `vercel.app` si no controlas su DNS.
3. Crea `public/sitemap.xml` usando la URL pública definitiva. Incluye las rutas públicas principales (`/`, `/about`, `/library`, `/community`) y páginas de recursos públicos cuando existan. No incluyas `/account`, `/admin/*`, `/auth/*`, `/login`, `/register` ni rutas privadas.
4. Añade a `public/robots.txt` una línea `Sitemap: https://TU-PROYECTO.vercel.app/sitemap.xml` y vuelve a desplegar.
5. En Search Console → Sitemaps, envía `sitemap.xml`. Después utiliza Inspección de URL para solicitar indexación de la página principal y las páginas públicas más importantes.

Enviar el sitemap es una señal para Google, no una garantía de indexación ni de posición. El rastreo puede tardar días o semanas. Comprueba errores, páginas excluidas y canonicals desde Search Console.

## Pruebas obligatorias antes del anuncio público

En la raíz del proyecto ejecuta, en este orden:

```powershell
npm run typecheck
npm run preflight
npm run build
npm run verify
```

`npm run verify` ya agrupa typecheck, build y preflight. Si uno falla, no despliegues.

Prueba además en navegador:

1. Crea una cuenta de prueba con un correo externo y confirma el correo. Verifica SMTP antes de considerar este test satisfactorio.
2. Inicia sesión, cierra sesión y solicita recuperación de contraseña; usa el enlace recibido y guarda una nueva contraseña de 12 o más caracteres.
3. Mantén presionado el icono del ojo en registro e inicio para revelar la contraseña; al soltarlo debe ocultarse.
4. En Mi cuenta selecciona una imagen JPG/PNG/WebP, ajusta recorte y zoom, confirma y guarda; recarga la página y verifica el avatar.
5. Usa dos cuentas: desde la primera busca a la segunda en Comunidad, abre su perfil y síguela; revisa la lista de siguiendo y, en la segunda cuenta, la lista de seguidores. Haz la prueba también con privacidad de perfil diferente.
6. Cierra sesión: la búsqueda de miembros no debe estar disponible; las comunidades públicas sí deben poder explorarse y las acciones deben pedir inicio de sesión.
7. En Stripe, verifica la pantalla del Payment Link sin completar un pago. Mantén `VITE_DONATION_URL` vacío hasta confirmar que el mínimo de $10 MXN y el pago único están configurados.
8. Prueba escritorio y móvil, estados vacíos y permisos de administrador/moderador.

## Guías y panel editorial

Las cuatro guías existentes no se incluyen en el repositorio ni en este ZIP. Después de desplegar, súbelas desde **Administrar → Recursos**, verificando derechos de distribución, autoría, metadatos, portada y vista previa. No hace falta editar código para añadir guías nuevas.

## Qué no contiene esta versión

- OTP/código adicional por correo después de la contraseña.
- Verificación por SMS o WhatsApp.
- Procesamiento de pagos dentro de la aplicación; solo hay enlace externo Stripe desactivado hasta configurarlo.
- Google Analytics 4.
- Domicilio legal inventado o publicación de domicilio particular.
- Guías educativas cargadas dentro del repositorio.

## Advertencias de calidad conocidas

El build de Vite puede advertir que algunos chunks superan 500 kB. Es una advertencia de optimización, no un error de compilación. Puede abordarse más adelante con división adicional de código, sin bloquear por sí sola la publicación.

Consulta `docs/IMPLEMENTATION_NOTES.md` y `supabase/README.md` para notas de operación y base de datos.
