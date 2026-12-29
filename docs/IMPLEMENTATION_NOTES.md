# Ocelwave Education — notas de implementación y aceptación

## Alcance de esta entrega

- Recuperación de contraseña mediante enlace Supabase Auth y actualización segura de contraseña desde `/reset-password`.
- Botón de contraseña visible únicamente mientras se mantiene presionado, en registro, inicio de sesión y cambio de contraseña.
- Confirmación de correo en registro conservada.
- Reenvíos con enfriamiento visual de 60 segundos; los límites de servidor de Supabase siguen siendo la autoridad.
- Recorte de avatar local con canvas, salida PNG 512×512, zoom y desplazamiento antes de guardar en el bucket privado.
- Búsqueda de perfiles públicos/de miembros en Comunidad, solo para personas autenticadas.
- Listas propias de seguidores y seguidos en Mi cuenta; no se exponen listas de terceros.
- Enlaces a perfiles en la gestión administrativa de miembros.
- Mensaje de verificación por WhatsApp pospuesta a una actualización futura.
- Aportaciones voluntarias preparadas con Payment Links de Stripe; el botón requiere `VITE_DONATION_URL` con URL HTTPS `stripe.com` y permanece apagado mientras la variable esté vacía o sea inválida.
- Páginas legales actualizadas con los datos conocidos y aviso visible de borrador por falta de domicilio para efectos del aviso y revisión jurídica.

## Correo: bloqueo de entrega pública

La aplicación llama a Supabase Auth para confirmar correo y recuperar contraseña. El envío real depende de SMTP. El proveedor predeterminado de Supabase no debe usarse para un lanzamiento público: tiene un límite bajo y puede restringir los destinatarios a miembros autorizados del proyecto. Configurar SMTP externo y probar con una cuenta ajena al equipo es requisito previo para admitir registros públicos.

No se implementa segundo factor de correo en esta versión. No se debe describir la contraseña + confirmación de registro como si fuera MFA en cada inicio de sesión.

## Stripe

Se utiliza un Payment Link externo. No añadir claves API privadas al frontend. No activar `VITE_DONATION_URL` hasta validar el enlace desde el Dashboard: pago único, MXN, importe elegido por el usuario, mínimo MXN $10 y descripción transparente. Las aportaciones no deben presentarse como deducibles ni como donaciones a una asociación sin fines de lucro.

## Datos legales

El responsable se identifica como Erick Eduardo Cruz Hernández, persona física. Ocelwave es una marca/proyecto que no está constituida como persona moral independiente. Contacto público: `erickcruz.05dev@gmail.com`. No se agrega domicilio particular ni se inventa uno. El domicilio aplicable y la revisión jurídica final siguen pendientes; no afirmar cumplimiento legal definitivo.

## Analítica e indexación

GA4 se pospone hasta definir aviso y consentimiento para analítica. Search Console y sitemap se configuran después de conocer el dominio `vercel.app` final; revisar el README para los pasos. El envío del sitemap no garantiza indexación.

## Base de datos y migraciones

Esta entrega no introduce migraciones SQL. No vuelvas a ejecutar las migraciones ya aplicadas. Se apoyan las tablas, RLS, funciones y Storage que ya deben existir tras las fases anteriores.

## Aceptación incremental

Aplica los archivos en el orden del ZIP. Tras cada archivo, ejecuta `npm run typecheck`. Prueba la pantalla asociada antes de avanzar. Si hay un error, detén el proceso y comparte el mensaje completo. Al final ejecuta `npm run verify` y completa las pruebas manuales del README.
