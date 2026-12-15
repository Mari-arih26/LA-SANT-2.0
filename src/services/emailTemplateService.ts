/**
 * Servicio de Plantillas Corporativas de Correo Electrónico — Laboratorios La Santé C.A.
 * Genera correos HTML estructurados con:
 *  - Logotipo oficial de Laboratorios La Santé
 *  - Tipografía Serif de tamaño mediano (Georgia / Cambria / Times New Roman, 15.5px)
 *  - Botón y enlace directo de acceso a la aplicación (https://mvp-la-sante.web.app)
 *
 * Compatible con:
 *  1) Envío automático opcional vía EmailJS (plan gratuito, sin Cloud Functions / Spark)
 *  2) Copiado en formato enriquecido (text/html) para pegar directo en Gmail / Outlook
 *  3) Apertura directa en el cliente de correo (mailto:) o descarga .html
 */

export type CorporateEmailKind = 'new_user' | 'password_reset';

export interface CorporateEmailInput {
  kind: CorporateEmailKind;
  recipientName: string;
  recipientEmail: string;
  roleLabel?: string;
  title?: string;
  gerenciaName?: string;
  temporaryPassword?: string;
  accessExpiresAt?: string | null;
  appUrl?: string;
  previewLogoUrl?: string;
}

export interface BuiltCorporateEmail {
  kind: CorporateEmailKind;
  recipientEmail: string;
  subject: string;
  html: string;
  plainText: string;
  mailtoUrl: string;
  appUrl: string;
}

export const PRODUCTION_APP_URL = 'https://mvp-la-sante.web.app';
export const PUBLIC_LOGO_URL = `${PRODUCTION_APP_URL}/logo-la-sante.png`;

export function getPublicAppUrl(): string {
  if (typeof window !== 'undefined' && window.location?.origin) {
    const origin = window.location.origin;
    if (origin.startsWith('https://')) {
      return origin;
    }
  }
  return PRODUCTION_APP_URL;
}

function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function buildCorporateEmailTemplate(input: CorporateEmailInput): BuiltCorporateEmail {
  const appUrl = input.appUrl || getPublicAppUrl();
  const logoUrl = input.previewLogoUrl || PUBLIC_LOGO_URL;
  const safeName = escapeHtml(input.recipientName || 'Colaborador/a');
  const safeEmail = escapeHtml(input.recipientEmail.trim().toLowerCase());
  const safeRole = escapeHtml(input.roleLabel || 'Usuario Corporativo');
  const safeTitle = input.title ? escapeHtml(input.title) : '';
  const safeGerencia = input.gerenciaName ? escapeHtml(input.gerenciaName) : '';
  const safePassword = input.temporaryPassword ? escapeHtml(input.temporaryPassword) : '';
  const expiryFormatted = input.accessExpiresAt
    ? new Date(input.accessExpiresAt).toLocaleDateString('es-VE', {
        day: '2-digit',
        month: 'long',
        year: 'numeric',
      })
    : '';

  const isNewUser = input.kind === 'new_user';

  const subject = isNewUser
    ? 'Laboratorios La Santé · Bienvenida y credenciales de acceso al Portal de Gestión Humana SGI'
    : 'Laboratorios La Santé · Verificación y restablecimiento de contraseña (Gestión Humana SGI)';

  const heading = isNewUser
    ? 'Bienvenido/a al Portal de Gestión Humana SGI'
    : 'Verificación y restablecimiento de contraseña';

  const introParagraph = isNewUser
    ? `Le informamos que el equipo de <strong>Planificación, Compensación y Nómina</strong> de <strong>Laboratorios La Santé C.A.</strong> ha creado su cuenta institucional en la plataforma <strong>LA-SANT-2.0</strong> para la gestión de Organigramas, Descripciones de Cargo, Objetivos SMART y Control Documental SGI.`
    : `Hemos registrado una solicitud de verificación y restablecimiento de contraseña asociada a su cuenta institucional en la plataforma <strong>LA-SANT-2.0</strong> de <strong>Laboratorios La Santé C.A.</strong>`;

  const secondaryParagraph = isNewUser
    ? `Adicionalmente, recibirá un correo automático de verificación para que pueda establecer su contraseña personal de forma segura. Una vez verificada su clave, podrá ingresar directamente mediante el enlace de acceso a continuación:`
    : `Utilice el enlace seguro enviado por nuestro servicio de autenticación para definir su nueva contraseña. Una vez completado el proceso, ingrese directamente a su portal desde el botón o enlace de acceso que encontrará a continuación:`;

  const detailsRows = isNewUser
    ? `
      <tr>
        <td style="padding:8px 0; border-bottom:1px solid #E2E8F0; color:#475569; font-size:14.5px; width:42%;"><strong>Correo de acceso:</strong></td>
        <td style="padding:8px 0; border-bottom:1px solid #E2E8F0; color:#0F172A; font-size:14.5px;">${safeEmail}</td>
      </tr>
      <tr>
        <td style="padding:8px 0; border-bottom:1px solid #E2E8F0; color:#475569; font-size:14.5px;"><strong>Rol asignado:</strong></td>
        <td style="padding:8px 0; border-bottom:1px solid #E2E8F0; color:#1E3A8A; font-size:14.5px;"><strong>${safeRole}</strong></td>
      </tr>
      ${
        safeTitle
          ? `<tr>
              <td style="padding:8px 0; border-bottom:1px solid #E2E8F0; color:#475569; font-size:14.5px;"><strong>Cargo / Perfil:</strong></td>
              <td style="padding:8px 0; border-bottom:1px solid #E2E8F0; color:#0F172A; font-size:14.5px;">${safeTitle}</td>
            </tr>`
          : ''
      }
      ${
        safeGerencia
          ? `<tr>
              <td style="padding:8px 0; border-bottom:1px solid #E2E8F0; color:#475569; font-size:14.5px;"><strong>Gerencia:</strong></td>
              <td style="padding:8px 0; border-bottom:1px solid #E2E8F0; color:#0F172A; font-size:14.5px;">${safeGerencia}</td>
            </tr>`
          : ''
      }
      ${
        safePassword
          ? `<tr>
              <td style="padding:8px 0; border-bottom:1px solid #E2E8F0; color:#475569; font-size:14.5px;"><strong>Contraseña inicial:</strong></td>
              <td style="padding:8px 0; border-bottom:1px solid #E2E8F0; color:#047857; font-size:15px;"><strong>${safePassword}</strong></td>
            </tr>`
          : ''
      }
      ${
        expiryFormatted
          ? `<tr>
              <td style="padding:8px 0; color:#475569; font-size:14.5px;"><strong>Vigencia del acceso:</strong></td>
              <td style="padding:8px 0; color:#6D28D9; font-size:14.5px;"><strong>Hasta el ${escapeHtml(expiryFormatted)}</strong></td>
            </tr>`
          : ''
      }
    `
    : `
      <tr>
        <td style="padding:8px 0; border-bottom:1px solid #E2E8F0; color:#475569; font-size:14.5px; width:42%;"><strong>Cuenta verificada:</strong></td>
        <td style="padding:8px 0; border-bottom:1px solid #E2E8F0; color:#0F172A; font-size:14.5px;">${safeEmail}</td>
      </tr>
      <tr>
        <td style="padding:8px 0; color:#475569; font-size:14.5px;"><strong>Enlace del portal:</strong></td>
        <td style="padding:8px 0; color:#1E3A8A; font-size:14.5px;"><a href="${escapeHtml(appUrl)}" style="color:#1E3A8A; text-decoration:underline;">${escapeHtml(appUrl)}</a></td>
      </tr>
    `;

  const html = `<!doctype html>
<html lang="es">
  <body style="margin:0; padding:0; background-color:#F6F8FC; font-family:Georgia, 'Times New Roman', Cambria, serif; color:#1E293B;">
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color:#F6F8FC; padding:28px 16px;">
      <tr>
        <td align="center">
          <table role="presentation" width="600" cellspacing="0" cellpadding="0" style="max-width:600px; width:100%; background-color:#FFFFFF; border:1px solid #E2E8F0; border-radius:12px; overflow:hidden;">
            <!-- Barra superior institucional -->
            <tr>
              <td style="height:4px; background:linear-gradient(90deg, #1E3A8A 0%, #6D28D9 60%, #76B82A 100%); font-size:0; line-height:0;">&nbsp;</td>
            </tr>
            <!-- Encabezado con Logo Oficial de Laboratorios La Santé -->
            <tr>
              <td style="padding:26px 32px 20px 32px; border-bottom:1px solid #E2E8F0; background-color:#FFFFFF;">
                <table role="presentation" width="100%" cellspacing="0" cellpadding="0">
                  <tr>
                    <td align="left" valign="middle">
                      <img src="${logoUrl}" alt="Laboratorios La Santé" height="34" style="display:block; height:34px; width:auto; border:0;" />
                    </td>
                    <td align="right" valign="middle" style="font-family:Georgia, 'Times New Roman', Cambria, serif; font-size:13px; color:#64748B;">
                      Gestión Humana · SGI
                    </td>
                  </tr>
                </table>
              </td>
            </tr>

            <!-- Cuerpo principal en tipografía Serif tamaño mediano -->
            <tr>
              <td style="padding:30px 32px; font-family:Georgia, 'Times New Roman', Cambria, serif; font-size:15.5px; line-height:1.68; color:#1E293B;">
                <h1 style="margin:0 0 16px 0; font-family:Georgia, 'Times New Roman', Cambria, serif; font-size:21px; font-weight:700; line-height:1.3; color:#0F2347;">
                  ${heading}
                </h1>

                <p style="margin:0 0 14px 0; font-family:Georgia, 'Times New Roman', Cambria, serif; font-size:15.5px; line-height:1.68; color:#1E293B;">
                  Estimado/a <strong>${safeName}</strong>,
                </p>

                <p style="margin:0 0 18px 0; font-family:Georgia, 'Times New Roman', Cambria, serif; font-size:15.5px; line-height:1.68; color:#334155;">
                  ${introParagraph}
                </p>

                <!-- Bloque estructurado de datos -->
                <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin:18px 0 22px 0; background-color:#F8FAFD; border:1px solid #E2E8F0; border-radius:10px;">
                  <tr>
                    <td style="padding:16px 20px; font-family:Georgia, 'Times New Roman', Cambria, serif;">
                      <table role="presentation" width="100%" cellspacing="0" cellpadding="0">
                        ${detailsRows}
                      </table>
                    </td>
                  </tr>
                </table>

                <p style="margin:0 0 22px 0; font-family:Georgia, 'Times New Roman', Cambria, serif; font-size:15px; line-height:1.65; color:#334155;">
                  ${secondaryParagraph}
                </p>

                <!-- Botón principal de acceso a la aplicación -->
                <table role="presentation" cellspacing="0" cellpadding="0" style="margin:0 0 18px 0;">
                  <tr>
                    <td align="center" style="border-radius:8px; background-color:#1E3A8A;">
                      <a href="${escapeHtml(appUrl)}" target="_blank" rel="noopener noreferrer" style="display:inline-block; padding:12px 26px; font-family:Georgia, 'Times New Roman', Cambria, serif; font-size:15px; font-weight:700; color:#FFFFFF; text-decoration:none; border-radius:8px;">
                        Ingresar a la aplicación
                      </a>
                    </td>
                  </tr>
                </table>

                <p style="margin:0; font-family:Georgia, 'Times New Roman', Cambria, serif; font-size:13.5px; line-height:1.6; color:#64748B;">
                  Si el botón no abre automáticamente, copie y pegue este enlace en su navegador:<br />
                  <a href="${escapeHtml(appUrl)}" style="color:#1E3A8A; text-decoration:underline; word-break:break-all;">${escapeHtml(appUrl)}</a>
                </p>
              </td>
            </tr>

            <!-- Pie institucional -->
            <tr>
              <td style="padding:18px 32px; background-color:#F8FAFD; border-top:1px solid #E2E8F0; font-family:Georgia, 'Times New Roman', Cambria, serif; font-size:12.5px; line-height:1.55; color:#64748B;">
                <strong>Laboratorios La Santé C.A.</strong> · Gerencia de Gestión Humana (Planificación, Compensación y Nómina)<br />
                Sistema de Gestión de la Información (P-G-GH-013 · P-G-GH-015 · ISO 9001) · Caracas, Venezuela.
              </td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
  </body>
</html>`;

  const plainLines = isNewUser
    ? [
        'LABORATORIOS LA SANTÉ C.A. — GESTIÓN HUMANA · SGI',
        '==================================================',
        '',
        `Estimado/a ${input.recipientName || 'Colaborador/a'},`,
        '',
        'Se ha creado su cuenta institucional en la plataforma LA-SANT-2.0 de Laboratorios La Santé C.A.',
        '',
        `• Correo de acceso: ${input.recipientEmail.trim().toLowerCase()}`,
        `• Rol asignado: ${input.roleLabel || 'Usuario Corporativo'}`,
        ...(input.title ? [`• Cargo / Perfil: ${input.title}`] : []),
        ...(input.gerenciaName ? [`• Gerencia: ${input.gerenciaName}`] : []),
        ...(input.temporaryPassword ? [`• Contraseña inicial: ${input.temporaryPassword}`] : []),
        ...(expiryFormatted ? [`• Vigencia del acceso: Hasta el ${expiryFormatted}`] : []),
        '',
        `Enlace directo para ingresar a la aplicación: ${appUrl}`,
        '',
        'Atentamente,',
        'Planificación, Compensación y Nómina · Laboratorios La Santé C.A.',
      ]
    : [
        'LABORATORIOS LA SANTÉ C.A. — GESTIÓN HUMANA · SGI',
        '==================================================',
        '',
        `Estimado/a ${input.recipientName || 'Colaborador/a'},`,
        '',
        'Hemos registrado su solicitud de verificación y restablecimiento de contraseña en la plataforma LA-SANT-2.0.',
        `Cuenta verificada: ${input.recipientEmail.trim().toLowerCase()}`,
        '',
        `Una vez establecida su clave personal, ingrese directamente aquí: ${appUrl}`,
        '',
        'Atentamente,',
        'Planificación, Compensación y Nómina · Laboratorios La Santé C.A.',
      ];

  const plainText = plainLines.join('\n');
  const mailtoUrl = `mailto:${encodeURIComponent(input.recipientEmail.trim().toLowerCase())}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(plainText)}`;

  return {
    kind: input.kind,
    recipientEmail: input.recipientEmail.trim().toLowerCase(),
    subject,
    html,
    plainText,
    mailtoUrl,
    appUrl,
  };
}

/**
 * Copia el correo corporativo en formato HTML enriquecido al portapapeles
 * para que al pegarlo en Gmail o Outlook conserve el logo de La Santé,
 * la tipografía serif mediana y el botón de acceso a la aplicación.
 */
export async function copyRichEmailToClipboard(template: BuiltCorporateEmail): Promise<'rich' | 'plain'> {
  try {
    if (typeof ClipboardItem !== 'undefined' && navigator.clipboard?.write) {
      const htmlBlob = new Blob([template.html], { type: 'text/html' });
      const textBlob = new Blob([template.plainText], { type: 'text/plain' });
      await navigator.clipboard.write([
        new ClipboardItem({
          'text/html': htmlBlob,
          'text/plain': textBlob,
        }),
      ]);
      return 'rich';
    }
  } catch {
    // Fallback a texto plano si el navegador restringe ClipboardItem
  }
  await navigator.clipboard.writeText(template.plainText);
  return 'plain';
}

export function downloadCorporateEmailHtml(template: BuiltCorporateEmail): void {
  const blob = new Blob([template.html], { type: 'text/html;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  const prefix = template.kind === 'new_user' ? 'bienvenida_la_sante' : 'verificacion_clave_la_sante';
  a.href = url;
  a.download = `${prefix}_${template.recipientEmail.replace(/[^a-z0-9]/gi, '_')}.html`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

const EMAILJS_SERVICE_ID = import.meta.env.VITE_EMAILJS_SERVICE_ID as string | undefined;
const EMAILJS_TEMPLATE_ID = import.meta.env.VITE_EMAILJS_TEMPLATE_ID as string | undefined;
const EMAILJS_PUBLIC_KEY = import.meta.env.VITE_EMAILJS_PUBLIC_KEY as string | undefined;

export const isBrandedAutoEmailConfigured = Boolean(
  EMAILJS_SERVICE_ID && EMAILJS_TEMPLATE_ID && EMAILJS_PUBLIC_KEY
);

/**
 * Envío automático opcional de correos HTML corporativos desde frontend vía EmailJS
 * (compatible con plan gratuito Spark sin requerir Cloud Functions).
 */
export async function sendBrandedEmailIfConfigured(
  template: BuiltCorporateEmail
): Promise<{ sent: boolean; reason?: string }> {
  if (!isBrandedAutoEmailConfigured) {
    return { sent: false, reason: 'not_configured' };
  }
  try {
    const res = await fetch('https://api.emailjs.com/api/v1.0/email/send', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        service_id: EMAILJS_SERVICE_ID,
        template_id: EMAILJS_TEMPLATE_ID,
        user_id: EMAILJS_PUBLIC_KEY,
        template_params: {
          to_email: template.recipientEmail,
          subject: template.subject,
          html_content: template.html,
          app_url: template.appUrl,
          logo_url: PUBLIC_LOGO_URL,
        },
      }),
    });
    if (!res.ok) {
      return { sent: false, reason: `HTTP ${res.status}` };
    }
    return { sent: true };
  } catch (err) {
    return { sent: false, reason: err instanceof Error ? err.message : 'network_error' };
  }
}
