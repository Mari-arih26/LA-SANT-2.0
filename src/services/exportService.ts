/**
 * Servicio Tipado de Exportación Oficial — Laboratorios La Santé C.A.
 * - Descripciones de Cargo en formato oficial E-G-GH-015#1 v.1: Word (.docx) y PDF (.pdf) con logo oficial PNG
 * - Organigramas bajo P-G-GH-013 v.3 SIEMPRE como diagrama/esquema visual (PNG alta resolución, SVG vectorial y PDF horizontal — NUNCA tabla)
 * - Reportes de Auditoría SGC en PDF y CSV (estrictamente bloqueados para Auditores SGC)
 */

import {
  Document,
  Packer,
  Paragraph,
  TextRun,
  Table,
  TableRow,
  TableCell,
  WidthType,
  BorderStyle,
  AlignmentType,
  ShadingType,
  ImageRun,
} from 'docx';
import { saveAs } from 'file-saver';
import { jsPDF } from 'jspdf';
import { isManagerialLevel } from '../utils/rbac';
import type {
  AuditLogEntry,
  AuditReport,
  Employee,
  Gerencia,
  JobDescription,
  KpiSummary,
  OrgChartHistoryItem,
  OrgPalette,
  OrgViewMode,
  Position,
  RolePermissions,
} from '../types/hr';

function assertDownloadAllowed(permissions: RolePermissions): void {
  if (!permissions.canDownloadFiles) {
    throw new Error('Acceso restringido: su rol no posee permisos para descargar archivos del sistema.');
  }
}

let cachedLogoBytes: Uint8Array | null = null;
let cachedLogoDataUrl: string | null = null;
let cachedLogoImg: HTMLImageElement | null = null;

async function loadOfficialLogo(): Promise<{
  bytes: Uint8Array | null;
  dataUrl: string | null;
  img: HTMLImageElement | null;
}> {
  if (cachedLogoBytes && cachedLogoDataUrl && cachedLogoImg) {
    return { bytes: cachedLogoBytes, dataUrl: cachedLogoDataUrl, img: cachedLogoImg };
  }
  try {
    const res = await fetch('/logo-la-sante.png');
    const buf = await res.arrayBuffer();
    cachedLogoBytes = new Uint8Array(buf);
    const blob = new Blob([buf], { type: 'image/png' });
    cachedLogoDataUrl = await new Promise<string>((resolve) => {
      const reader = new FileReader();
      reader.onloadend = () => resolve(String(reader.result ?? ''));
      reader.readAsDataURL(blob);
    });
    cachedLogoImg = await new Promise<HTMLImageElement | null>((resolve) => {
      const im = new Image();
      im.onload = () => resolve(im);
      im.onerror = () => resolve(null);
      im.src = cachedLogoDataUrl ?? '';
    });
    return { bytes: cachedLogoBytes, dataUrl: cachedLogoDataUrl, img: cachedLogoImg };
  } catch {
    return { bytes: null, dataUrl: null, img: null };
  }
}

/**
 * Convierte cualquier firma dataUrl (PNG, JPG o SVG) a PNG DataURL y Uint8Array
 * preservando transparencia para incrustación segura en Word (.docx) y PDF.
 */
async function normalizeSignatureToPng(
  dataUrl: string | null | undefined
): Promise<{ dataUrl: string; bytes: Uint8Array } | null> {
  if (!dataUrl || !dataUrl.startsWith('data:image/')) return null;
  try {
    const img = await new Promise<HTMLImageElement | null>((resolve) => {
      const im = new Image();
      im.onload = () => resolve(im);
      im.onerror = () => resolve(null);
      im.src = dataUrl;
    });
    if (!img || !img.naturalWidth || !img.naturalHeight) return null;
    const maxW = 360;
    const maxH = 120;
    const scale = Math.min(maxW / img.naturalWidth, maxH / img.naturalHeight, 1);
    const w = Math.max(1, Math.round(img.naturalWidth * scale));
    const h = Math.max(1, Math.round(img.naturalHeight * scale));
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;
    ctx.clearRect(0, 0, w, h);
    ctx.drawImage(img, 0, 0, w, h);
    const pngUrl = canvas.toDataURL('image/png');
    const base64 = pngUrl.split(',')[1] ?? '';
    const bin = atob(base64);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return { dataUrl: pngUrl, bytes };
  } catch {
    return null;
  }
}

export async function exportDCToDocx(dc: JobDescription, permissions: RolePermissions): Promise<void> {
  assertDownloadAllowed(permissions);
  const { bytes: logoBytes } = await loadOfficialLogo();
  const mgrSig = await normalizeSignatureToPng(dc.managerValidation.signatureDataUrl);
  const latestEmpSig = dc.collaboratorSignatures[dc.collaboratorSignatures.length - 1];
  const empSig = await normalizeSignatureToPng(latestEmpSig?.signatureDataUrl);

  const FONT = 'Arial';
  const BODY_SIZE = 18; // 9pt uniforme en todo el documento
  const TITLE_SIZE = 20; // 10pt títulos de sección centrados
  const META_SIZE = 16; // 8pt metadatos de membrete

  const cellBorder = {
    top: { style: BorderStyle.SINGLE, size: 6, color: '94A3B8' },
    bottom: { style: BorderStyle.SINGLE, size: 6, color: '94A3B8' },
    left: { style: BorderStyle.SINGLE, size: 6, color: '94A3B8' },
    right: { style: BorderStyle.SINGLE, size: 6, color: '94A3B8' },
  };

  const cellMargins = { top: 80, bottom: 80, left: 120, right: 120 };

  const makeHeaderBar = (title: string, colSpan = 4): TableRow =>
    new TableRow({
      children: [
        new TableCell({
          columnSpan: colSpan,
          borders: cellBorder,
          margins: { top: 70, bottom: 70, left: 100, right: 100 },
          shading: { type: ShadingType.CLEAR, fill: '1E3A8A' },
          children: [
            new Paragraph({
              alignment: AlignmentType.CENTER,
              spacing: { before: 20, after: 20 },
              children: [new TextRun({ text: title.toUpperCase(), bold: true, color: 'FFFFFF', size: TITLE_SIZE, font: FONT })],
            }),
          ],
        }),
      ],
    });

  const makeBoxSection = (title: string, paragraphs: Paragraph[]): Table =>
    new Table({
      width: { size: 100, type: WidthType.PERCENTAGE },
      rows: [
        makeHeaderBar(title, 1),
        new TableRow({
          children: [
            new TableCell({
              borders: cellBorder,
              margins: cellMargins,
              children: paragraphs,
            }),
          ],
        }),
      ],
    });

  const logoParagraph = logoBytes
    ? new Paragraph({
        alignment: AlignmentType.CENTER,
        children: [
          new ImageRun({
            data: logoBytes,
            transformation: { width: 118, height: 28 },
            type: 'png',
          }),
        ],
      })
    : new Paragraph({
        alignment: AlignmentType.CENTER,
        children: [new TextRun({ text: 'La Santé', bold: true, color: '1E3A8A', size: 24, font: FONT })],
      });

  const headerTable = new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    rows: [
      new TableRow({
        children: [
          new TableCell({ borders: cellBorder, margins: cellMargins, width: { size: 26, type: WidthType.PERCENTAGE }, children: [logoParagraph] }),
          new TableCell({
            borders: cellBorder,
            margins: cellMargins,
            width: { size: 46, type: WidthType.PERCENTAGE },
            children: [
              new Paragraph({ alignment: AlignmentType.CENTER, children: [new TextRun({ text: 'DESCRIPCIÓN DE CARGOS', bold: true, color: '1E3A8A', size: 22, font: FONT })] }),
              new Paragraph({ alignment: AlignmentType.CENTER, spacing: { before: 40 }, children: [new TextRun({ text: dc.title, bold: true, color: '0F172A', size: BODY_SIZE, font: FONT })] }),
              new Paragraph({ alignment: AlignmentType.CENTER, spacing: { before: 30 }, children: [new TextRun({ text: `Procedimiento ${dc.procedureCode ?? 'P-G-GH-015 v.4'} · Laboratorios La Santé C.A.`, color: '475569', size: 15, font: FONT })] }),
            ],
          }),
          new TableCell({
            borders: cellBorder,
            margins: cellMargins,
            width: { size: 28, type: WidthType.PERCENTAGE },
            shading: { type: ShadingType.CLEAR, fill: 'EFF6FF' },
            children: [
              new Paragraph({ children: [new TextRun({ text: `Formato: ${dc.formatCode ?? 'E – G – GH – 015#1 v.1'}`, bold: true, size: META_SIZE, font: FONT })] }),
              new Paragraph({ children: [new TextRun({ text: `Código DC: ${dc.sgiCode}`, bold: true, size: META_SIZE, font: FONT, color: '1E3A8A' })] }),
              new Paragraph({ children: [new TextRun({ text: `Versión: ${dc.version} · Creación: ${dc.createdAt}`, size: META_SIZE, font: FONT })] }),
              new Paragraph({ children: [new TextRun({ text: `Validación: ${dc.validatedAt ?? 'Pendiente'}`, size: META_SIZE, font: FONT })] }),
            ],
          }),
        ],
      }),
      new TableRow({
        children: [
          new TableCell({
            columnSpan: 3,
            borders: cellBorder,
            margins: { top: 50, bottom: 50, left: 100, right: 100 },
            shading: { type: ShadingType.CLEAR, fill: 'F1F5F9' },
            children: [
              new Paragraph({
                alignment: AlignmentType.CENTER,
                children: [
                  new TextRun({ text: 'Realizado por: ', bold: true, size: 15, font: FONT }),
                  new TextRun({ text: 'Gerente de Compensación, Beneficios y Nómina   |   ', size: 15, font: FONT }),
                  new TextRun({ text: 'Revisado por: ', bold: true, size: 15, font: FONT }),
                  new TextRun({ text: 'Aseguramiento de la Calidad   |   ', size: 15, font: FONT }),
                  new TextRun({ text: 'Aprobado por: ', bold: true, size: 15, font: FONT }),
                  new TextRun({ text: 'COMITÉ DE APROBACIÓN', size: 15, font: FONT }),
                ],
              }),
            ],
          }),
        ],
      }),
    ],
  });

  // CUADRO 1: IDENTIFICACIÓN DEL CARGO
  const idTable = new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    rows: [
      makeHeaderBar('1. Identificación del Cargo', 4),
      new TableRow({
        children: [
          new TableCell({ borders: cellBorder, margins: cellMargins, width: { size: 18, type: WidthType.PERCENTAGE }, shading: { type: ShadingType.CLEAR, fill: 'F8FAFC' }, children: [new Paragraph({ children: [new TextRun({ text: 'Unidad:', bold: true, size: BODY_SIZE, font: FONT })] })] }),
          new TableCell({ borders: cellBorder, margins: cellMargins, width: { size: 34, type: WidthType.PERCENTAGE }, children: [new Paragraph({ children: [new TextRun({ text: dc.gerenciaName, size: BODY_SIZE, font: FONT })] })] }),
          new TableCell({ borders: cellBorder, margins: cellMargins, width: { size: 18, type: WidthType.PERCENTAGE }, shading: { type: ShadingType.CLEAR, fill: 'F8FAFC' }, children: [new Paragraph({ children: [new TextRun({ text: 'Código:', bold: true, size: BODY_SIZE, font: FONT })] })] }),
          new TableCell({ borders: cellBorder, margins: cellMargins, width: { size: 30, type: WidthType.PERCENTAGE }, children: [new Paragraph({ children: [new TextRun({ text: dc.sgiCode, bold: true, color: '1E3A8A', size: BODY_SIZE, font: FONT })] })] }),
        ],
      }),
      new TableRow({
        children: [
          new TableCell({ borders: cellBorder, margins: cellMargins, shading: { type: ShadingType.CLEAR, fill: 'F8FAFC' }, children: [new Paragraph({ children: [new TextRun({ text: 'Cargo:', bold: true, size: BODY_SIZE, font: FONT })] })] }),
          new TableCell({ borders: cellBorder, margins: cellMargins, children: [new Paragraph({ children: [new TextRun({ text: dc.title, bold: true, size: BODY_SIZE, font: FONT })] })] }),
          new TableCell({ borders: cellBorder, margins: cellMargins, shading: { type: ShadingType.CLEAR, fill: 'F8FAFC' }, children: [new Paragraph({ children: [new TextRun({ text: 'Suplente:', bold: true, size: BODY_SIZE, font: FONT })] })] }),
          new TableCell({ borders: cellBorder, margins: cellMargins, children: [new Paragraph({ children: [new TextRun({ text: dc.suplente ?? 'No Aplica', size: BODY_SIZE, font: FONT })] })] }),
        ],
      }),
      new TableRow({
        children: [
          new TableCell({ borders: cellBorder, margins: cellMargins, shading: { type: ShadingType.CLEAR, fill: 'F8FAFC' }, children: [new Paragraph({ children: [new TextRun({ text: 'Localización:', bold: true, size: BODY_SIZE, font: FONT })] })] }),
          new TableCell({ borders: cellBorder, margins: cellMargins, children: [new Paragraph({ children: [new TextRun({ text: dc.sede, size: BODY_SIZE, font: FONT })] })] }),
          new TableCell({ borders: cellBorder, margins: cellMargins, shading: { type: ShadingType.CLEAR, fill: 'F8FAFC' }, children: [new Paragraph({ children: [new TextRun({ text: 'Reporta a:', bold: true, size: BODY_SIZE, font: FONT })] })] }),
          new TableCell({ borders: cellBorder, margins: cellMargins, children: [new Paragraph({ children: [new TextRun({ text: dc.reportsTo, size: BODY_SIZE, font: FONT })] })] }),
        ],
      }),
    ],
  });

  // CUADRO 3: FINALIDADES
  const finalidadesRows: TableRow[] = [
    makeHeaderBar('3. Finalidades', 2),
    new TableRow({
      children: [
        new TableCell({
          borders: cellBorder,
          margins: cellMargins,
          width: { size: 55, type: WidthType.PERCENTAGE },
          shading: { type: ShadingType.CLEAR, fill: 'EFF6FF' },
          children: [new Paragraph({ alignment: AlignmentType.CENTER, children: [new TextRun({ text: 'ACCIÓN Y FUNCIÓN (¿Qué Hace?)', bold: true, color: '1E3A8A', size: BODY_SIZE, font: FONT })] })],
        }),
        new TableCell({
          borders: cellBorder,
          margins: cellMargins,
          width: { size: 45, type: WidthType.PERCENTAGE },
          shading: { type: ShadingType.CLEAR, fill: 'EFF6FF' },
          children: [new Paragraph({ alignment: AlignmentType.CENTER, children: [new TextRun({ text: 'RESULTADO (¿Para Qué Lo Hace?)', bold: true, color: '1E3A8A', size: BODY_SIZE, font: FONT })] })],
        }),
      ],
    }),
    ...dc.finalidades.map(
      (f) =>
        new TableRow({
          children: [
            new TableCell({ borders: cellBorder, margins: cellMargins, children: [new Paragraph({ spacing: { before: 30, after: 30 }, children: [new TextRun({ text: f.accionFuncion || '—', size: BODY_SIZE, font: FONT })] })] }),
            new TableCell({ borders: cellBorder, margins: cellMargins, children: [new Paragraph({ spacing: { before: 30, after: 30 }, children: [new TextRun({ text: f.resultado || '—', size: BODY_SIZE, font: FONT })] })] }),
          ],
        })
    ),
  ];

  const subP = (label: string, text?: string): Paragraph =>
    new Paragraph({
      spacing: { before: 60, after: 60 },
      children: [
        new TextRun({ text: `${label}: `, bold: true, color: '1E3A8A', size: BODY_SIZE, font: FONT }),
        new TextRun({ text: text || 'No Aplica.', size: BODY_SIZE, font: FONT }),
      ],
    });

  // CUADRO 5: RELACIONES (2 columnas delimitadas)
  const relacionesTable = new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    rows: [
      makeHeaderBar('5. Relaciones', 2),
      new TableRow({
        children: [
          new TableCell({
            borders: cellBorder,
            margins: cellMargins,
            width: { size: 50, type: WidthType.PERCENTAGE },
            shading: { type: ShadingType.CLEAR, fill: 'EFF6FF' },
            children: [new Paragraph({ alignment: AlignmentType.CENTER, children: [new TextRun({ text: '5.1 INTERNAS', bold: true, color: '1E3A8A', size: BODY_SIZE, font: FONT })] })],
          }),
          new TableCell({
            borders: cellBorder,
            margins: cellMargins,
            width: { size: 50, type: WidthType.PERCENTAGE },
            shading: { type: ShadingType.CLEAR, fill: 'EFF6FF' },
            children: [new Paragraph({ alignment: AlignmentType.CENTER, children: [new TextRun({ text: '5.2 EXTERNAS', bold: true, color: '1E3A8A', size: BODY_SIZE, font: FONT })] })],
          }),
        ],
      }),
      new TableRow({
        children: [
          new TableCell({ borders: cellBorder, margins: cellMargins, children: [new Paragraph({ children: [new TextRun({ text: dc.relaciones.internas || '—', size: BODY_SIZE, font: FONT })] })] }),
          new TableCell({ borders: cellBorder, margins: cellMargins, children: [new Paragraph({ children: [new TextRun({ text: dc.relaciones.externas || 'No Aplica.', size: BODY_SIZE, font: FONT })] })] }),
        ],
      }),
    ],
  });

  // CUADRO 6: PERFIL DEL CARGO (2x2 delimitado)
  const perfilTable = new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    rows: [
      makeHeaderBar('6. Perfil del Cargo', 2),
      new TableRow({
        children: [
          new TableCell({ borders: cellBorder, margins: cellMargins, width: { size: 50, type: WidthType.PERCENTAGE }, children: [subP('6.1 NIVEL EDUCATIVO', dc.perfil.nivelEducativo)] }),
          new TableCell({ borders: cellBorder, margins: cellMargins, width: { size: 50, type: WidthType.PERCENTAGE }, children: [subP('6.2 EXPERIENCIA (EN AÑOS)', dc.perfil.experiencia)] }),
        ],
      }),
      new TableRow({
        children: [
          new TableCell({ borders: cellBorder, margins: cellMargins, children: [subP('6.3 CONOCIMIENTOS', dc.perfil.conocimientos)] }),
          new TableCell({ borders: cellBorder, margins: cellMargins, children: [subP('6.4 HABILIDADES', dc.perfil.habilidades)] }),
        ],
      }),
    ],
  });

  // BLOQUE DE APROBACIÓN Y FIRMAS DIGITALES
  const mgrSigChildren: Paragraph[] = [];
  if (mgrSig) {
    mgrSigChildren.push(
      new Paragraph({
        alignment: AlignmentType.CENTER,
        spacing: { before: 40, after: 40 },
        children: [new ImageRun({ data: mgrSig.bytes, transformation: { width: 110, height: 34 }, type: 'png' })],
      })
    );
  }
  mgrSigChildren.push(
    new Paragraph({ spacing: { before: mgrSig ? 20 : 120 }, children: [new TextRun({ text: `Nombre: ${dc.managerValidation.validatedBy ?? 'Pendiente'}`, size: META_SIZE, font: FONT })] }),
    new Paragraph({ children: [new TextRun({ text: `Fecha: ${dc.managerValidation.validatedAt ? new Date(dc.managerValidation.validatedAt).toLocaleDateString('es-VE') : '___/___/_____'}`, size: META_SIZE, font: FONT })] })
  );

  const empSigChildren: Paragraph[] = [];
  if (empSig) {
    empSigChildren.push(
      new Paragraph({
        alignment: AlignmentType.CENTER,
        spacing: { before: 40, after: 40 },
        children: [new ImageRun({ data: empSig.bytes, transformation: { width: 110, height: 34 }, type: 'png' })],
      })
    );
  }
  empSigChildren.push(
    new Paragraph({ spacing: { before: empSig ? 20 : 120 }, children: [new TextRun({ text: `Nombre: ${latestEmpSig ? latestEmpSig.employeeName : 'Pendiente firma'}`, size: META_SIZE, font: FONT })] }),
    new Paragraph({ children: [new TextRun({ text: `Fecha: ${latestEmpSig ? new Date(latestEmpSig.signedAt).toLocaleDateString('es-VE') : '___/___/_____'}`, size: META_SIZE, font: FONT })] })
  );

  const approvalTable = new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    rows: [
      makeHeaderBar('Aprobación y Firmas Digitales Oficiales (E-G-GH-015#1)', 3),
      new TableRow({
        children: ['Elaborado por:', 'Revisado y Aprobado por:', 'Ocupante:'].map(
          (lbl) =>
            new TableCell({
              borders: cellBorder,
              margins: { top: 60, bottom: 60, left: 80, right: 80 },
              width: { size: 33.3, type: WidthType.PERCENTAGE },
              shading: { type: ShadingType.CLEAR, fill: 'EFF6FF' },
              children: [new Paragraph({ alignment: AlignmentType.CENTER, children: [new TextRun({ text: lbl, bold: true, color: '1E3A8A', size: BODY_SIZE, font: FONT })] })],
            })
        ),
      }),
      new TableRow({
        children: [
          new TableCell({
            borders: cellBorder,
            margins: cellMargins,
            children: [
              new Paragraph({ spacing: { before: 120 }, children: [new TextRun({ text: `Nombre: ${dc.elaboratedBy}`, size: META_SIZE, font: FONT })] }),
              new Paragraph({ children: [new TextRun({ text: `Fecha: ${dc.createdAt}`, size: META_SIZE, font: FONT })] }),
            ],
          }),
          new TableCell({ borders: cellBorder, margins: cellMargins, children: mgrSigChildren }),
          new TableCell({ borders: cellBorder, margins: cellMargins, children: empSigChildren }),
        ],
      }),
    ],
  });

  const spacer = () => new Paragraph({ spacing: { before: 120, after: 0 } });

  const doc = new Document({
    styles: {
      default: {
        document: {
          run: { font: FONT, size: BODY_SIZE, color: '0F172A' },
        },
      },
    },
    sections: [
      {
        properties: {
          page: {
            margin: { top: 720, bottom: 720, left: 720, right: 720 },
          },
        },
        children: [
          headerTable,
          spacer(),
          idTable,
          spacer(),
          makeBoxSection('2. Propósito General', [new Paragraph({ spacing: { before: 40, after: 40 }, children: [new TextRun({ text: dc.purpose || '—', size: BODY_SIZE, font: FONT })] })]),
          spacer(),
          new Table({ width: { size: 100, type: WidthType.PERCENTAGE }, rows: finalidadesRows }),
          spacer(),
          makeBoxSection('4. Naturaleza y Alcance', [
            subP('4.1 ENTORNO', dc.naturalezaAlcance.entorno),
            subP('4.2 ACTIVIDADES', dc.naturalezaAlcance.actividades),
            subP('4.3 AUTORIDAD Y AUTONOMÍA', dc.naturalezaAlcance.autoridadAutonomia),
            subP('4.4 DIMENSIÓN', dc.naturalezaAlcance.dimension),
            subP('4.5 ORGANIZACIÓN', dc.naturalezaAlcance.organizacion),
            subP('4.6 OTROS ROLES', dc.naturalezaAlcance.otrosRoles),
          ]),
          spacer(),
          relacionesTable,
          spacer(),
          perfilTable,
          spacer(),
          approvalTable,
        ],
      },
    ],
  });

  const blob = await Packer.toBlob(doc);
  saveAs(blob, `${dc.sgiCode}_${dc.version}.docx`);
}

export async function exportDCToPdf(dc: JobDescription, permissions: RolePermissions): Promise<void> {
  assertDownloadAllowed(permissions);
  const { dataUrl: logoDataUrl } = await loadOfficialLogo();
  const mgrSig = await normalizeSignatureToPng(dc.managerValidation.signatureDataUrl);
  const latestEmp = dc.collaboratorSignatures[dc.collaboratorSignatures.length - 1];
  const empSig = await normalizeSignatureToPng(latestEmp?.signatureDataUrl);

  const pdf = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'letter' });
  const pageW = pdf.internal.pageSize.getWidth();
  const margin = 13;
  const contentW = pageW - margin * 2;
  let y = 12;

  const ensureSpace = (needed = 22) => {
    if (y + needed > 260) {
      pdf.addPage();
      y = 14;
    }
  };

  // Membrete oficial
  pdf.setDrawColor(148, 163, 184);
  pdf.setLineWidth(0.35);
  pdf.rect(margin, y, contentW, 24);
  pdf.line(margin + 48, y, margin + 48, y + 18);
  pdf.line(margin + contentW - 56, y, margin + contentW - 56, y + 18);
  pdf.line(margin, y + 18, margin + contentW, y + 18);

  if (logoDataUrl) {
    pdf.addImage(logoDataUrl, 'PNG', margin + 4, y + 4.5, 40, 9.5);
  }

  pdf.setTextColor(30, 58, 138);
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(10.5);
  pdf.text('DESCRIPCIÓN DE CARGOS', margin + 48 + (contentW - 104) / 2, y + 7.5, { align: 'center' });
  pdf.setTextColor(15, 23, 42);
  pdf.setFontSize(9);
  const titleSplit = pdf.splitTextToSize(dc.title, contentW - 110) as string[];
  pdf.text(titleSplit[0] ?? '', margin + 48 + (contentW - 104) / 2, y + 13.5, { align: 'center' });

  pdf.setFont('helvetica', 'normal');
  pdf.setFontSize(7.5);
  pdf.text(`Formato: ${dc.formatCode ?? 'E-G-GH-015#1 v.1'}`, margin + contentW - 54, y + 5.5);
  pdf.setFont('helvetica', 'bold');
  pdf.setTextColor(30, 58, 138);
  pdf.text(`Código: ${dc.sgiCode}`, margin + contentW - 54, y + 10.5);
  pdf.setFont('helvetica', 'normal');
  pdf.setTextColor(15, 23, 42);
  pdf.text(`Ver: ${dc.version} | Valid.: ${dc.validatedAt ?? 'Pend.'}`, margin + contentW - 54, y + 15.2);

  pdf.setFillColor(241, 245, 249);
  pdf.rect(margin + 0.2, y + 18.2, contentW - 0.4, 5.6, 'F');
  pdf.setFontSize(6.8);
  pdf.setTextColor(51, 65, 85);
  pdf.text(
    'Realizado por: Gerente de Compensación, Beneficios y Nómina   |   Revisado por: Aseguramiento de la Calidad   |   Aprobado por: COMITÉ DE APROBACIÓN',
    pageW / 2,
    y + 22,
    { align: 'center' }
  );
  y += 28;

  // Banda de título CENTRADA para todos los 6 cuadros oficiales
  const drawCenteredBand = (heading: string) => {
    ensureSpace(16);
    pdf.setFillColor(30, 58, 138);
    pdf.setDrawColor(30, 58, 138);
    pdf.rect(margin, y, contentW, 6.8, 'FD');
    pdf.setTextColor(255, 255, 255);
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(8.8);
    pdf.text(heading.toUpperCase(), pageW / 2, y + 4.6, { align: 'center' });
    y += 6.8;
  };

  // CUADRO 1: IDENTIFICACIÓN
  drawCenteredBand('1. Identificación del Cargo');
  pdf.setFillColor(248, 250, 252);
  pdf.setDrawColor(148, 163, 184);
  pdf.rect(margin, y, contentW, 20, 'FD');
  pdf.line(margin + contentW / 2, y, margin + contentW / 2, y + 20);
  pdf.line(margin, y + 6.7, margin + contentW, y + 6.7);
  pdf.line(margin, y + 13.4, margin + contentW, y + 13.4);
  pdf.setTextColor(15, 23, 42);
  pdf.setFont('helvetica', 'normal');
  pdf.setFontSize(8.4);
  pdf.text(`Unidad: ${dc.gerenciaName}`.slice(0, 56), margin + 2.5, y + 4.5);
  pdf.text(`Código: ${dc.sgiCode}`, margin + contentW / 2 + 2.5, y + 4.5);
  pdf.text(`Cargo: ${dc.title}`.slice(0, 56), margin + 2.5, y + 11.2);
  pdf.text(`Suplente: ${dc.suplente ?? 'No Aplica'}`.slice(0, 50), margin + contentW / 2 + 2.5, y + 11.2);
  pdf.text(`Localización: ${dc.sede}`.slice(0, 56), margin + 2.5, y + 17.8);
  pdf.text(`Reporta a: ${dc.reportsTo}`.slice(0, 50), margin + contentW / 2 + 2.5, y + 17.8);
  y += 24;

  // CUADRO 2: PROPÓSITO GENERAL (encerrado en cuadro delimitado)
  pdf.setFont('helvetica', 'normal');
  pdf.setFontSize(8.5);
  const pLines = pdf.splitTextToSize(dc.purpose || '—', contentW - 6) as string[];
  const pBoxH = Math.max(12, pLines.length * 4.2 + 5);
  ensureSpace(pBoxH + 10);
  drawCenteredBand('2. Propósito General');
  pdf.setFillColor(255, 255, 255);
  pdf.setDrawColor(148, 163, 184);
  pdf.rect(margin, y, contentW, pBoxH, 'FD');
  pdf.setTextColor(15, 23, 42);
  pdf.text(pLines, margin + 3, y + 4.6);
  y += pBoxH + 4;

  // CUADRO 3: FINALIDADES
  drawCenteredBand('3. Finalidades');
  const col1W = contentW * 0.55;
  const col2W = contentW - col1W;
  pdf.setFillColor(239, 246, 255);
  pdf.setDrawColor(148, 163, 184);
  pdf.rect(margin, y, col1W, 6.5, 'FD');
  pdf.rect(margin + col1W, y, col2W, 6.5, 'FD');
  pdf.setTextColor(30, 58, 138);
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(8.2);
  pdf.text('ACCIÓN Y FUNCIÓN (¿Qué Hace?)', margin + col1W / 2, y + 4.4, { align: 'center' });
  pdf.text('RESULTADO (¿Para Qué Lo Hace?)', margin + col1W + col2W / 2, y + 4.4, { align: 'center' });
  y += 6.5;

  pdf.setFont('helvetica', 'normal');
  pdf.setTextColor(15, 23, 42);
  pdf.setFontSize(8.4);
  for (const f of dc.finalidades) {
    const l1 = pdf.splitTextToSize(f.accionFuncion || '—', col1W - 5) as string[];
    const l2 = pdf.splitTextToSize(f.resultado || '—', col2W - 5) as string[];
    const rowH = Math.max(l1.length, l2.length) * 4.1 + 4;
    ensureSpace(rowH + 4);
    pdf.setDrawColor(148, 163, 184);
    pdf.rect(margin, y, col1W, rowH);
    pdf.rect(margin + col1W, y, col2W, rowH);
    pdf.text(l1, margin + 2.5, y + 4.4);
    pdf.text(l2, margin + col1W + 2.5, y + 4.4);
    y += rowH;
  }
  y += 4;

  // Helper para Cuadros 4, 5 y 6 encerrados limpiamente
  const drawBoxedSubList = (heading: string, items: Array<[string, string | undefined]>) => {
    drawCenteredBand(heading);
    pdf.setFontSize(8.4);
    for (const [label, val] of items) {
      const wrapped = pdf.splitTextToSize(`${label}: ${val || 'No Aplica.'}`, contentW - 6) as string[];
      const rowH = wrapped.length * 4.1 + 4;
      ensureSpace(rowH + 3);
      pdf.setFillColor(255, 255, 255);
      pdf.setDrawColor(148, 163, 184);
      pdf.rect(margin, y, contentW, rowH, 'FD');
      pdf.setTextColor(15, 23, 42);
      pdf.setFont('helvetica', 'normal');
      pdf.text(wrapped, margin + 3, y + 4.4);
      y += rowH;
    }
    y += 4;
  };

  drawBoxedSubList('4. Naturaleza y Alcance', [
    ['4.1 ENTORNO', dc.naturalezaAlcance.entorno],
    ['4.2 ACTIVIDADES', dc.naturalezaAlcance.actividades],
    ['4.3 AUTORIDAD Y AUTONOMÍA', dc.naturalezaAlcance.autoridadAutonomia],
    ['4.4 DIMENSIÓN', dc.naturalezaAlcance.dimension],
    ['4.5 ORGANIZACIÓN', dc.naturalezaAlcance.organizacion],
    ['4.6 OTROS ROLES', dc.naturalezaAlcance.otrosRoles],
  ]);

  drawBoxedSubList('5. Relaciones', [
    ['5.1 INTERNAS', dc.relaciones.internas],
    ['5.2 EXTERNAS', dc.relaciones.externas],
  ]);

  drawBoxedSubList('6. Perfil del Cargo', [
    ['6.1 NIVEL EDUCATIVO', dc.perfil.nivelEducativo],
    ['6.2 EXPERIENCIA (EN AÑOS)', dc.perfil.experiencia],
    ['6.3 CONOCIMIENTOS', dc.perfil.conocimientos],
    ['6.4 HABILIDADES', dc.perfil.habilidades],
  ]);

  // BLOQUE DE APROBACIÓN Y FIRMAS DIGITALES CON IMÁGENES
  ensureSpace(38);
  drawCenteredBand('Aprobación y Firmas Digitales Oficiales (E-G-GH-015#1)');
  const boxW = contentW / 3;
  const sigBoxH = 26;
  const cols: Array<[string, string, string, string | null]> = [
    ['Elaborado por:', dc.elaboratedBy, dc.createdAt, null],
    [
      'Revisado y Aprobado por:',
      dc.managerValidation.validatedBy ?? 'Pendiente',
      dc.managerValidation.validatedAt ? new Date(dc.managerValidation.validatedAt).toLocaleDateString('es-VE') : 'Pendiente',
      mgrSig?.dataUrl ?? null,
    ],
    [
      'Ocupante:',
      latestEmp ? latestEmp.employeeName : 'Pendiente firma',
      latestEmp ? `${new Date(latestEmp.signedAt).toLocaleDateString('es-VE')} (${latestEmp.hash})` : 'Pendiente',
      empSig?.dataUrl ?? null,
    ],
  ];
  cols.forEach(([hdr, nm, dt, sigImg], idx) => {
    const bx = margin + idx * boxW;
    pdf.setDrawColor(148, 163, 184);
    pdf.setFillColor(239, 246, 255);
    pdf.rect(bx, y, boxW, 6.2, 'FD');
    pdf.setFillColor(255, 255, 255);
    pdf.rect(bx, y + 6.2, boxW, sigBoxH, 'FD');
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(8);
    pdf.setTextColor(30, 58, 138);
    pdf.text(hdr, bx + boxW / 2, y + 4.3, { align: 'center' });
    if (sigImg) {
      try {
        pdf.addImage(sigImg, 'PNG', bx + (boxW - 28) / 2, y + 7.5, 28, 9.5);
      } catch {
        // ignore
      }
    }
    pdf.setFont('helvetica', 'normal');
    pdf.setTextColor(15, 23, 42);
    pdf.setFontSize(7.5);
    const nSplit = pdf.splitTextToSize(`Nombre: ${nm}`, boxW - 4) as string[];
    pdf.text(nSplit.slice(0, 2), bx + 2, y + (sigImg ? 20.5 : 13.5));
    pdf.text(`Fecha: ${dt}`, bx + 2, y + 29.5);
  });

  const totalPages = pdf.internal.getNumberOfPages();
  for (let p = 1; p <= totalPages; p++) {
    pdf.setPage(p);
    pdf.setFontSize(7.2);
    pdf.setTextColor(100, 116, 139);
    pdf.text(
      `Laboratorios La Santé C.A. · ${dc.formatCode ?? 'E-G-GH-015#1 v.1'} · ${dc.sgiCode} (${dc.version}) · Página ${p} de ${totalPages}`,
      pageW / 2,
      272,
      { align: 'center' }
    );
  }

  pdf.save(`${dc.sgiCode}_${dc.version}.pdf`);
}

export interface OrgChartExportParams {
  gerencia: Gerencia | null;
  positions: Position[];
  employees: Employee[];
  viewMode: OrgViewMode;
  palette: OrgPalette;
  allGerencias?: Gerencia[];
  hideVacancies?: boolean;
}

/**
 * Filtra cargos vacantes cuando se activa el modo "Estructura pura / Sin vacantes",
 * preservando cualquier nodo padre que conecte descendientes ocupados para no romper el árbol.
 */
export function filterPositionsForVacancyMode(
  positions: Position[],
  employees: Employee[],
  hideVacancies = false
): Position[] {
  if (!hideVacancies) return positions;
  const posIds = new Set(positions.map((p) => p.id));
  const childrenMap = new Map<string, Position[]>();
  for (const p of positions) {
    if (p.parentId && posIds.has(p.parentId)) {
      const list = childrenMap.get(p.parentId) ?? [];
      list.push(p);
      childrenMap.set(p.parentId, list);
    }
  }
  const occSet = new Set(employees.map((e) => e.positionId));
  const keepSet = new Set<string>();

  const hasOccupiedInSubtree = (id: string): boolean => {
    const kids = childrenMap.get(id) ?? [];
    const childHas = kids.some((k) => hasOccupiedInSubtree(k.id));
    const keep = occSet.has(id) || childHas;
    if (keep) keepSet.add(id);
    return keep;
  };

  for (const p of positions) {
    if (!p.parentId || !posIds.has(p.parentId)) {
      hasOccupiedInSubtree(p.id);
    }
  }
  return positions.filter((p) => keepSet.has(p.id));
}

const PALETTE_THEMES: Record<
  OrgPalette,
  { header: string; accent: string; nodeBorder: string; topFill: string; topText: string; bg: string }
> = {
  institucional: { header: '#1E3A8A', accent: '#059669', nodeBorder: '#CBD5E1', topFill: '#1E3A8A', topText: '#FFFFFF', bg: '#F8FAFC' },
  clinico: { header: '#047857', accent: '#1D4ED8', nodeBorder: '#A7F3D0', topFill: '#047857', topText: '#FFFFFF', bg: '#ECFDF5' },
  ejecutivo: { header: '#6D28D9', accent: '#1D4ED8', nodeBorder: '#DDD6FE', topFill: '#6D28D9', topText: '#FFFFFF', bg: '#F5F3FF' },
  auditoria: { header: '#334155', accent: '#475569', nodeBorder: '#94A3B8', topFill: '#334155', topText: '#FFFFFF', bg: '#FFFFFF' },
};

function computeOrgLayout({ positions }: { positions: Position[] }) {
  const posIds = new Set(positions.map((p) => p.id));
  const childrenMap = new Map<string, Position[]>();
  const roots: Position[] = [];
  for (const p of positions) {
    if (!p.parentId || !posIds.has(p.parentId)) {
      roots.push(p);
    } else {
      const list = childrenMap.get(p.parentId) ?? [];
      list.push(p);
      childrenMap.set(p.parentId, list);
    }
  }

  const nodeW = 258;
  const nodeH = 98;
  const hGap = 32;
  const vGap = 62;

  const widths = new Map<string, number>();
  const calcWidth = (node: Position): number => {
    const kids = childrenMap.get(node.id) ?? [];
    if (kids.length === 0) {
      widths.set(node.id, nodeW);
      return nodeW;
    }
    const totalKids = kids.reduce((acc, k) => acc + calcWidth(k), 0) + (kids.length - 1) * hGap;
    const w = Math.max(nodeW, totalKids);
    widths.set(node.id, w);
    return w;
  };
  const totalTreeW = roots.reduce((acc, r) => acc + calcWidth(r), 0) + Math.max(0, roots.length - 1) * hGap;

  const getDepth = (node: Position, d = 1): number => {
    const kids = childrenMap.get(node.id) ?? [];
    if (!kids.length) return d;
    return Math.max(...kids.map((k) => getDepth(k, d + 1)));
  };
  const maxDepth = roots.length ? Math.max(...roots.map((r) => getDepth(r))) : 1;

  const headerH = 98;
  const footerH = 84;
  const padX = 56;
  const canvasW = Math.max(1220, totalTreeW + padX * 2);
  const canvasH = Math.max(680, headerH + footerH + maxDepth * (nodeH + vGap) + 46);

  const coords = new Map<string, { x: number; y: number; levelIdx: number }>();
  const layoutNode = (node: Position, startX: number, levelIdx: number) => {
    const subW = widths.get(node.id) ?? nodeW;
    const x = startX + subW / 2 - nodeW / 2;
    const y = headerH + 34 + levelIdx * (nodeH + vGap);
    coords.set(node.id, { x, y, levelIdx });

    const kids = childrenMap.get(node.id) ?? [];
    let curX = startX;
    const kidsTotal = kids.reduce((a, k) => a + (widths.get(k.id) ?? nodeW), 0) + Math.max(0, kids.length - 1) * hGap;
    if (kidsTotal < subW) curX += (subW - kidsTotal) / 2;
    for (const k of kids) {
      layoutNode(k, curX, levelIdx + 1);
      curX += (widths.get(k.id) ?? nodeW) + hGap;
    }
  };

  let curRootX = (canvasW - totalTreeW) / 2;
  for (const r of roots) {
    layoutNode(r, curRootX, 0);
    curRootX += (widths.get(r.id) ?? nodeW) + hGap;
  }

  return { childrenMap, coords, nodeW, nodeH, vGap, headerH, footerH, canvasW, canvasH };
}

function getNodeSubline(p: Position, occ: Employee[], viewMode: OrgViewMode, hideVacancies = false): string {
  const isTop = isManagerialLevel(p.level);
  if (viewMode === 'title_only') return '';
  if (occ.length === 0) {
    return hideVacancies ? '' : '0 ocupantes';
  }
  if (viewMode === 'title_count') {
    return `${occ.length} ocupante${occ.length === 1 ? '' : 's'}`;
  }
  if (viewMode === 'hybrid_gerencial') {
    return isTop
      ? occ[0].fullName
      : `${occ.length} ocupante${occ.length === 1 ? '' : 's'}`;
  }
  return '';
}

async function renderOrgChartToCanvas(params: OrgChartExportParams): Promise<HTMLCanvasElement> {
  const { gerencia, employees, viewMode, palette, hideVacancies = false } = params;
  const positions = filterPositionsForVacancyMode(params.positions, employees, hideVacancies);
  const { img: logoImg } = await loadOfficialLogo();
  const colors = PALETTE_THEMES[palette];
  const { childrenMap, coords, nodeW, nodeH, vGap, headerH, footerH, canvasW, canvasH } = computeOrgLayout({ positions });

  const scale = 2;
  const canvas = document.createElement('canvas');
  canvas.width = canvasW * scale;
  canvas.height = canvasH * scale;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('No se pudo inicializar el lienzo gráfico.');
  ctx.scale(scale, scale);

  ctx.fillStyle = colors.bg;
  ctx.fillRect(0, 0, canvasW, canvasH);

  // Encabezado oficial P-G-GH-013 §4.1
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, canvasW, headerH);
  ctx.strokeStyle = colors.header;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(0, headerH);
  ctx.lineTo(canvasW, headerH);
  ctx.stroke();

  if (logoImg) {
    ctx.drawImage(logoImg, 32, 24, 178, 42);
  }

  ctx.textAlign = 'center';
  ctx.fillStyle = colors.header;
  ctx.font = 'bold 19px Arial, sans-serif';
  ctx.fillText(`ORGANIGRAMA: ${(gerencia?.name ?? 'ESTRUCTURA CORPORATIVA GENERAL').toUpperCase()}`, canvasW / 2 + 20, 44);
  ctx.fillStyle = '#475569';
  ctx.font = '13px Arial, sans-serif';
  ctx.fillText(
    `Laboratorios La Santé C.A. · ${gerencia?.sede ?? 'Caracas, Venezuela'} · Procedimiento P-G-GH-013 v.3${hideVacancies ? ' · Estructura pura' : ''}`,
    canvasW / 2 + 20,
    68
  );

  ctx.textAlign = 'right';
  ctx.fillStyle = colors.header;
  ctx.font = 'bold 16px Arial, sans-serif';
  ctx.fillText(`Código: ${gerencia?.fullCode ?? 'O-GG-CORPORATIVO'}`, canvasW - 32, 44);
  ctx.fillStyle = '#475569';
  ctx.font = '12.5px Arial, sans-serif';
  ctx.fillText(`Vigencia: ${gerencia?.effectiveDate ?? new Date().toISOString().slice(0, 10)} · ${gerencia?.status ?? 'Vigente'}`, canvasW - 32, 68);
  ctx.textAlign = 'left';

  // Conectores ortogonales (continuo subordinación / discontinuo asesoría)
  ctx.strokeStyle = '#64748B';
  ctx.lineWidth = 1.8;
  for (const [parentId, kids] of childrenMap.entries()) {
    const pPos = coords.get(parentId);
    if (!pPos || !kids.length) continue;
    const pBottomX = pPos.x + nodeW / 2;
    const pBottomY = pPos.y + nodeH;
    const midY = pBottomY + vGap / 2;

    ctx.setLineDash([]);
    ctx.beginPath();
    ctx.moveTo(pBottomX, pBottomY);
    ctx.lineTo(pBottomX, midY);
    ctx.stroke();

    const firstK = coords.get(kids[0].id);
    const lastK = coords.get(kids[kids.length - 1].id);
    if (firstK && lastK) {
      ctx.beginPath();
      ctx.moveTo(firstK.x + nodeW / 2, midY);
      ctx.lineTo(lastK.x + nodeW / 2, midY);
      ctx.stroke();
    }

    for (const k of kids) {
      const kPos = coords.get(k.id);
      if (!kPos) continue;
      ctx.strokeStyle = k.isAdvisory ? '#7C3AED' : '#64748B';
      ctx.setLineDash(k.isAdvisory ? [6, 4] : []);
      ctx.beginPath();
      ctx.moveTo(kPos.x + nodeW / 2, midY);
      ctx.lineTo(kPos.x + nodeW / 2, kPos.y);
      ctx.stroke();
    }
    ctx.strokeStyle = '#64748B';
  }
  ctx.setLineDash([]);

  const drawWrapped = (text: string, x: number, y: number, maxW: number, lineH: number, maxLines = 3) => {
    const words = text.split(' ');
    let line = '';
    let lineCount = 0;
    for (let i = 0; i < words.length; i++) {
      const test = line ? `${line} ${words[i]}` : words[i];
      if (ctx.measureText(test).width > maxW && line) {
        ctx.fillText(line, x, y + lineCount * lineH);
        lineCount++;
        line = words[i];
        if (lineCount >= maxLines - 1) {
          const rest = [line, ...words.slice(i + 1)].join(' ');
          ctx.fillText(rest.length > 36 ? `${rest.slice(0, 34)}…` : rest, x, y + lineCount * lineH);
          return;
        }
      } else {
        line = test;
      }
    }
    if (line) ctx.fillText(line, x, y + lineCount * lineH);
  };

  for (const p of positions) {
    const pos = coords.get(p.id);
    if (!pos) continue;
    const occ = employees.filter((e) => e.positionId === p.id);
    const isTop = isManagerialLevel(p.level);
    const extraW = pos.levelIdx === 0 ? 12 : 0;

    ctx.fillStyle = isTop ? colors.topFill : '#FFFFFF';
    ctx.strokeStyle = p.isAdvisory ? '#7C3AED' : isTop ? colors.topFill : colors.nodeBorder;
    ctx.lineWidth = p.isAdvisory ? 2 : 1.5;
    ctx.setLineDash(p.isAdvisory ? [5, 3] : []);
    ctx.beginPath();
    ctx.roundRect(pos.x - extraW / 2, pos.y, nodeW + extraW, nodeH, 8);
    ctx.fill();
    ctx.stroke();
    ctx.setLineDash([]);

    if (!isTop) {
      ctx.fillStyle = colors.accent;
      ctx.fillRect(pos.x, pos.y, nodeW, 4);
    }

    ctx.fillStyle = isTop ? '#CBD5E1' : '#64748B';
    ctx.font = 'bold 9.5px Arial, sans-serif';
    ctx.fillText(`${p.code}${p.isAdvisory ? ' · ASESORÍA' : ''}`, pos.x + 12, pos.y + 19);

    ctx.fillStyle = isTop ? colors.topText : '#0F172A';
    ctx.font = isTop ? 'bold 12.5px Arial, sans-serif' : 'bold 12px Arial, sans-serif';
    drawWrapped(p.title, pos.x + 12, pos.y + 36, nodeW - 24, 14.5, 3);

    const subline = getNodeSubline(p, occ, viewMode, hideVacancies);
    if (subline) {
      ctx.fillStyle = occ.length === 0 ? (isTop ? '#DBEAFE' : '#64748B') : isTop ? '#D1FAE5' : '#1E3A8A';
      ctx.font = 'bold 11px Arial, sans-serif';
      ctx.fillText(subline.slice(0, 36), pos.x + 12, pos.y + nodeH - 12);
    }
  }

  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, canvasH - footerH, canvasW, footerH);
  ctx.strokeStyle = '#CBD5E1';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(0, canvasH - footerH);
  ctx.lineTo(canvasW, canvasH - footerH);
  ctx.stroke();

  ctx.fillStyle = '#0F172A';
  ctx.font = 'bold 11.5px Arial, sans-serif';
  const revText = gerencia?.managerValidation.validated
    ? `Revisado por: ${gerencia.managerValidation.validatedBy} · Fecha: ${new Date(gerencia.managerValidation.validatedAt ?? '').toLocaleDateString('es-VE')} · Sello: ${gerencia.managerValidation.verificationHash ?? ''}`
    : `Revisado por: ${gerencia?.managerName ?? 'Gerente del Área'} (Pendiente firma digital)`;
  ctx.fillText(revText, 32, canvasH - 52);

  const appText = gerencia?.ghApproval?.approved
    ? `Aprobado por: ${gerencia.ghApproval.approvedBy} · Fecha: ${new Date(gerencia.ghApproval.approvedAt ?? '').toLocaleDateString('es-VE')}`
    : 'Aprobado por: Gerente de Gestión Humana (Pendiente publicación vigente)';
  ctx.fillStyle = '#334155';
  ctx.font = '11.5px Arial, sans-serif';
  ctx.fillText(appText, 32, canvasH - 30);

  ctx.textAlign = 'right';
  ctx.fillStyle = '#475569';
  ctx.font = 'bold 10.5px Arial, sans-serif';
  ctx.fillText(gerencia?.footerCode ?? 'E-O-GH-v.1-p1v.0', canvasW - 32, canvasH - 22);
  ctx.textAlign = 'left';

  return canvas;
}

/**
 * Exporta el Organigrama como Esquema Vectorial SVG editable (P-G-GH-013 v.3)
 */
export async function exportOrgChartAsSvg(params: OrgChartExportParams, permissions: RolePermissions): Promise<void> {
  assertDownloadAllowed(permissions);
  const { gerencia, employees, viewMode, palette, hideVacancies = false } = params;
  const positions = filterPositionsForVacancyMode(params.positions, employees, hideVacancies);
  const { dataUrl: logoDataUrl } = await loadOfficialLogo();
  const colors = PALETTE_THEMES[palette];
  const { childrenMap, coords, nodeW, nodeH, vGap, headerH, footerH, canvasW, canvasH } = computeOrgLayout({ positions });

  const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const linesSvg: string[] = [];

  for (const [parentId, kids] of childrenMap.entries()) {
    const pPos = coords.get(parentId);
    if (!pPos || !kids.length) continue;
    const pBottomX = pPos.x + nodeW / 2;
    const pBottomY = pPos.y + nodeH;
    const midY = pBottomY + vGap / 2;
    linesSvg.push(`<line x1="${pBottomX}" y1="${pBottomY}" x2="${pBottomX}" y2="${midY}" stroke="#64748B" stroke-width="1.8" />`);
    const firstK = coords.get(kids[0].id);
    const lastK = coords.get(kids[kids.length - 1].id);
    if (firstK && lastK) {
      linesSvg.push(`<line x1="${firstK.x + nodeW / 2}" y1="${midY}" x2="${lastK.x + nodeW / 2}" y2="${midY}" stroke="#64748B" stroke-width="1.8" />`);
    }
    for (const k of kids) {
      const kPos = coords.get(k.id);
      if (!kPos) continue;
      const dash = k.isAdvisory ? ' stroke-dasharray="6,4"' : '';
      const lineColor = k.isAdvisory ? '#7C3AED' : '#64748B';
      linesSvg.push(`<line x1="${kPos.x + nodeW / 2}" y1="${midY}" x2="${kPos.x + nodeW / 2}" y2="${kPos.y}" stroke="${lineColor}" stroke-width="1.8"${dash} />`);
    }
  }

  const nodesSvg = positions
    .map((p) => {
      const pos = coords.get(p.id);
      if (!pos) return '';
      const occ = employees.filter((e) => e.positionId === p.id);
      const isTop = isManagerialLevel(p.level);
      const subline = getNodeSubline(p, occ, viewMode, hideVacancies);
      const fill = isTop ? colors.topFill : '#FFFFFF';
      const stroke = p.isAdvisory ? '#7C3AED' : isTop ? colors.topFill : colors.nodeBorder;
      const dash = p.isAdvisory ? ' stroke-dasharray="5,3"' : '';
      const titleText = p.title.length > 36 ? `${p.title.slice(0, 34)}…` : p.title;
      return `<g>
        <rect x="${pos.x}" y="${pos.y}" width="${nodeW}" height="${nodeH}" rx="8" fill="${fill}" stroke="${stroke}" stroke-width="${p.isAdvisory ? 2 : 1.5}"${dash} />
        ${!isTop ? `<rect x="${pos.x}" y="${pos.y}" width="${nodeW}" height="4" fill="${colors.accent}" />` : ''}
        <text x="${pos.x + 12}" y="${pos.y + 20}" font-family="Arial, sans-serif" font-size="9.5" font-weight="700" fill="${isTop ? '#CBD5E1' : '#64748B'}">${esc(p.code)}${p.isAdvisory ? ' · ASESORÍA' : ''}</text>
        <text x="${pos.x + 12}" y="${pos.y + 46}" font-family="Arial, sans-serif" font-size="12" font-weight="700" fill="${isTop ? '#FFFFFF' : '#0F172A'}">${esc(titleText)}</text>
        ${subline ? `<text x="${pos.x + 12}" y="${pos.y + nodeH - 14}" font-family="Arial, sans-serif" font-size="11" font-weight="700" fill="${occ.length === 0 ? (isTop ? '#DBEAFE' : '#64748B') : isTop ? '#D1FAE5' : '#1E3A8A'}">${esc(subline.slice(0, 36))}</text>` : ''}
      </g>`;
    })
    .join('\n');

  const svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${canvasW}" height="${canvasH}" viewBox="0 0 ${canvasW} ${canvasH}">
  <rect width="${canvasW}" height="${canvasH}" fill="${colors.bg}" />
  <rect width="${canvasW}" height="${headerH}" fill="#FFFFFF" />
  <line x1="0" y1="${headerH}" x2="${canvasW}" y2="${headerH}" stroke="${colors.header}" stroke-width="3" />
  ${logoDataUrl ? `<image href="${logoDataUrl}" x="32" y="24" width="178" height="42" />` : ''}
  <text x="${canvasW / 2 + 20}" y="44" text-anchor="middle" font-family="Arial, sans-serif" font-size="19" font-weight="700" fill="${colors.header}">ORGANIGRAMA: ${esc((gerencia?.name ?? 'ESTRUCTURA CORPORATIVA').toUpperCase())}</text>
  <text x="${canvasW / 2 + 20}" y="68" text-anchor="middle" font-family="Arial, sans-serif" font-size="13" fill="#475569">Laboratorios La Santé C.A. · ${esc(gerencia?.sede ?? 'Caracas, Venezuela')} · P-G-GH-013 v.3</text>
  <text x="${canvasW - 32}" y="44" text-anchor="end" font-family="Arial, sans-serif" font-size="16" font-weight="700" fill="${colors.header}">Código: ${esc(gerencia?.fullCode ?? 'O-GG')}</text>
  ${linesSvg.join('\n')}
  ${nodesSvg}
  <rect x="0" y="${canvasH - footerH}" width="${canvasW}" height="${footerH}" fill="#FFFFFF" />
  <line x1="0" y1="${canvasH - footerH}" x2="${canvasW}" y2="${canvasH - footerH}" stroke="#CBD5E1" stroke-width="1" />
  <text x="32" y="${canvasH - 44}" font-family="Arial, sans-serif" font-size="11.5" font-weight="700" fill="#0F172A">Revisado por: ${esc(gerencia?.managerValidation.validatedBy ?? gerencia?.managerName ?? 'Gerente del Área')}</text>
  <text x="32" y="${canvasH - 24}" font-family="Arial, sans-serif" font-size="11.5" fill="#334155">Aprobado por: ${esc(gerencia?.ghApproval?.approvedBy ?? 'Gerente de Gestión Humana')}</text>
  <text x="${canvasW - 32}" y="${canvasH - 24}" text-anchor="end" font-family="Arial, sans-serif" font-size="10.5" font-weight="700" fill="#475569">${esc(gerencia?.footerCode ?? 'E-O-GH-v.1-p1v.0')}</text>
</svg>`;

  const blob = new Blob([svg], { type: 'image/svg+xml;charset=utf-8' });
  saveAs(blob, `Organigrama_Vectorial_${gerencia?.fullCode ?? 'O-GG'}.svg`);
}

export async function exportOrgChartAsPng(params: OrgChartExportParams, permissions: RolePermissions): Promise<void> {
  assertDownloadAllowed(permissions);
  const canvas = await renderOrgChartToCanvas(params);
  canvas.toBlob((blob) => {
    if (blob) {
      saveAs(blob, `Organigrama_${params.gerencia?.fullCode ?? 'O-GG-CORPORATIVO'}.png`);
    }
  }, 'image/png');
}

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  return [
    parseInt(clean.slice(0, 2), 16),
    parseInt(clean.slice(2, 4), 16),
    parseInt(clean.slice(4, 6), 16),
  ];
}

interface PdfTreeGeometry {
  roots: Position[];
  childrenMap: Map<string, Position[]>;
  widths: Map<string, number>;
  coords: Map<string, { x: number; y: number; levelIdx: number }>;
  nodeW: number;
  nodeH: number;
  hGap: number;
  vGap: number;
  treeW: number;
  treeH: number;
}

function computePdfTreeGeometry(positions: Position[]): PdfTreeGeometry {
  const posIds = new Set(positions.map((p) => p.id));
  const childrenMap = new Map<string, Position[]>();
  const roots: Position[] = [];
  for (const p of positions) {
    if (!p.parentId || !posIds.has(p.parentId)) {
      roots.push(p);
    } else {
      const list = childrenMap.get(p.parentId) ?? [];
      list.push(p);
      childrenMap.set(p.parentId, list);
    }
  }

  const nodeW = 58;
  const nodeH = 25;
  const hGap = 7;
  const vGap = 13;

  const widths = new Map<string, number>();
  const calcWidth = (node: Position): number => {
    const kids = childrenMap.get(node.id) ?? [];
    if (kids.length === 0) {
      widths.set(node.id, nodeW);
      return nodeW;
    }
    const totalKids = kids.reduce((acc, k) => acc + calcWidth(k), 0) + (kids.length - 1) * hGap;
    const w = Math.max(nodeW, totalKids);
    widths.set(node.id, w);
    return w;
  };

  const treeW = Math.max(
    nodeW,
    roots.reduce((acc, r) => acc + calcWidth(r), 0) + Math.max(0, roots.length - 1) * hGap
  );

  const getDepth = (node: Position, d = 1): number => {
    const kids = childrenMap.get(node.id) ?? [];
    if (!kids.length) return d;
    return Math.max(...kids.map((k) => getDepth(k, d + 1)));
  };
  const maxDepth = roots.length ? Math.max(...roots.map((r) => getDepth(r))) : 1;
  const treeH = maxDepth * nodeH + Math.max(0, maxDepth - 1) * vGap;

  const coords = new Map<string, { x: number; y: number; levelIdx: number }>();
  const layoutNode = (node: Position, startX: number, levelIdx: number) => {
    const subW = widths.get(node.id) ?? nodeW;
    const x = startX + subW / 2 - nodeW / 2;
    const y = levelIdx * (nodeH + vGap);
    coords.set(node.id, { x, y, levelIdx });

    const kids = childrenMap.get(node.id) ?? [];
    let curX = startX;
    const kidsTotal = kids.reduce((a, k) => a + (widths.get(k.id) ?? nodeW), 0) + Math.max(0, kids.length - 1) * hGap;
    if (kidsTotal < subW) curX += (subW - kidsTotal) / 2;
    for (const k of kids) {
      layoutNode(k, curX, levelIdx + 1);
      curX += (widths.get(k.id) ?? nodeW) + hGap;
    }
  };

  let curRootX = 0;
  for (const r of roots) {
    layoutNode(r, curRootX, 0);
    curRootX += (widths.get(r.id) ?? nodeW) + hGap;
  }

  return { roots, childrenMap, widths, coords, nodeW, nodeH, hGap, vGap, treeW, treeH };
}

function collectSubtreePositions(root: Position, childrenMap: Map<string, Position[]>): Position[] {
  const result: Position[] = [root];
  const kids = childrenMap.get(root.id) ?? [];
  for (const k of kids) {
    result.push(...collectSubtreePositions(k, childrenMap));
  }
  return result;
}

/**
 * Divide limpiamente organigramas muy anchos en páginas horizontales por ramas completas,
 * evitando deformar tarjetas, cortar cajas o reducir textos a tamaños ilegibles.
 */
function partitionPositionsForLandscapePages(positions: Position[], maxLogicalW: number): Position[][] {
  if (positions.length === 0) return [[]];
  const geom = computePdfTreeGeometry(positions);
  if (geom.treeW <= maxLogicalW) return [positions];

  const pages: Position[][] = [];

  if (geom.roots.length > 1) {
    let bucket: Position[] = [];
    let bucketW = 0;
    for (const r of geom.roots) {
      const rw = geom.widths.get(r.id) ?? geom.nodeW;
      const needed = bucket.length === 0 ? rw : bucketW + geom.hGap + rw;
      if (bucket.length > 0 && needed > maxLogicalW) {
        pages.push(bucket);
        bucket = collectSubtreePositions(r, geom.childrenMap);
        bucketW = rw;
      } else {
        bucket.push(...collectSubtreePositions(r, geom.childrenMap));
        bucketW = needed;
      }
    }
    if (bucket.length > 0) pages.push(bucket);
    return pages;
  }

  const singleRoot = geom.roots[0];
  const level1Kids = geom.childrenMap.get(singleRoot.id) ?? [];
  if (level1Kids.length <= 1) return [positions];

  let currentKids: Position[] = [];
  let currentW = 0;
  for (const kid of level1Kids) {
    const kw = geom.widths.get(kid.id) ?? geom.nodeW;
    const needed = currentKids.length === 0 ? kw : currentW + geom.hGap + kw;
    if (currentKids.length > 0 && needed > maxLogicalW) {
      const pageNodes: Position[] = [singleRoot];
      currentKids.forEach((ck) => pageNodes.push(...collectSubtreePositions(ck, geom.childrenMap)));
      pages.push(pageNodes);
      currentKids = [kid];
      currentW = kw;
    } else {
      currentKids.push(kid);
      currentW = needed;
    }
  }
  if (currentKids.length > 0) {
    const pageNodes: Position[] = [singleRoot];
    currentKids.forEach((ck) => pageNodes.push(...collectSubtreePositions(ck, geom.childrenMap)));
    pages.push(pageNodes);
  }
  return pages.length > 0 ? pages : [positions];
}

interface LandscapeOrgPageSpec {
  gerencia: Gerencia | null;
  positions: Position[];
  sectionIdx: number;
  sectionTotal: number;
}

/**
 * Exporta el Organigrama SIEMPRE en orientación HORIZONTAL (landscape) vectorial,
 * con membrete fijo arriba, bloque de aprobación abajo, diagrama centrado exclusivamente
 * en el área útil del medio (escala uniforme 1:1) y soporte para ocultar vacantes.
 */
export async function exportOrgChartAsVisualPdf(params: OrgChartExportParams, permissions: RolePermissions): Promise<void> {
  assertDownloadAllowed(permissions);
  const { gerencia, employees, viewMode, palette, allGerencias, hideVacancies = false } = params;
  const positions = filterPositionsForVacancyMode(params.positions, employees, hideVacancies);
  const { dataUrl: logoDataUrl, img: logoImg } = await loadOfficialLogo();
  const colors = PALETTE_THEMES[palette];

  // Carta horizontal (279.4 x 215.9 mm) con márgenes fijos equilibrados
  const pdf = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'letter' });
  const pageW = pdf.internal.pageSize.getWidth();
  const pageH = pdf.internal.pageSize.getHeight();
  const marginX = 11;
  const marginTop = 9.5;
  const marginBottom = 9.5;
  const contentW = pageW - marginX * 2; // ~257.4 mm

  const headerH = 22.5;
  const legendY = marginTop + headerH + 3.6;
  const diagramTop = legendY + 3.4;
  const footerH = 19.5;
  const footerY = pageH - marginBottom - footerH;
  const diagramBottom = footerY - 3.5;
  const availW = contentW - 8; // ~249.4 mm área útil centrada
  const availH = diagramBottom - diagramTop - 8; // ~134 mm área útil centrada

  // Ancho lógico máximo por página para mantener escala legible sin miniaturas (>= 0.68)
  const MIN_READABLE_SCALE = 0.68;
  const maxLogicalW = availW / MIN_READABLE_SCALE;

  // Si se exporta toda la estructura (8 gerencias), se genera 1+ páginas horizontales limpias por gerencia
  const pageSpecs: LandscapeOrgPageSpec[] = [];
  if (!gerencia && allGerencias && allGerencias.length > 0) {
    for (const g of allGerencias) {
      const gPositions = filterPositionsForVacancyMode(
        params.positions.filter((p) => p.gerenciaId === g.id),
        employees,
        hideVacancies
      );
      if (gPositions.length === 0) continue;
      const chunks = partitionPositionsForLandscapePages(gPositions, maxLogicalW);
      chunks.forEach((chunk, idx) => {
        pageSpecs.push({ gerencia: g, positions: chunk, sectionIdx: idx + 1, sectionTotal: chunks.length });
      });
    }
  } else {
    const chunks = partitionPositionsForLandscapePages(positions, maxLogicalW);
    chunks.forEach((chunk, idx) => {
      pageSpecs.push({ gerencia, positions: chunk, sectionIdx: idx + 1, sectionTotal: chunks.length });
    });
  }

  if (pageSpecs.length === 0) {
    pageSpecs.push({ gerencia, positions: [], sectionIdx: 1, sectionTotal: 1 });
  }

  // Pre-normalizar firmas gerenciales a PNG para incrustación segura
  const sigCache = new Map<string, string | null>();
  for (const spec of pageSpecs) {
    const sigUrl = spec.gerencia?.managerValidation.signatureDataUrl;
    if (sigUrl && !sigCache.has(sigUrl)) {
      const norm = await normalizeSignatureToPng(sigUrl);
      sigCache.set(sigUrl, norm?.dataUrl ?? null);
    }
  }

  const headerRgb = hexToRgb(colors.header);
  const accentRgb = hexToRgb(colors.accent);
  const topFillRgb = hexToRgb(colors.topFill);
  const borderRgb = hexToRgb(colors.nodeBorder);
  const bgRgb = hexToRgb(colors.bg);
  const totalPages = pageSpecs.length;
  const generatedLabel = new Date().toLocaleDateString('es-VE');

  const viewModeLabel = `${
    viewMode === 'title_only'
      ? 'Vista: Solo nombre del cargo'
      : viewMode === 'title_count'
        ? 'Vista: Cargo + cantidad de ocupantes'
        : 'Vista: Ocupante gerencial / cantidad subordinados'
  }${hideVacancies ? ' · Estructura pura (sin vacantes)' : ''}`;

  pageSpecs.forEach((spec, pageIndex) => {
    if (pageIndex > 0) pdf.addPage('letter', 'landscape');
    const g = spec.gerencia;
    const isObsolete = Boolean(g && (g.status.toLowerCase().includes('obsoleto') || g.name.includes('OBSOLETO')));

    // Fondo blanco limpio de hoja
    pdf.setFillColor(255, 255, 255);
    pdf.rect(0, 0, pageW, pageH, 'F');

    // === ENCABEZADO CORPORATIVO (ESCALA FIJA LEGIBLE) ===
    pdf.setFillColor(255, 255, 255);
    pdf.setDrawColor(219, 234, 254);
    pdf.setLineWidth(0.35);
    pdf.roundedRect(marginX, marginTop, contentW, headerH, 2, 2, 'FD');

    // Barra de acento inferior del membrete
    pdf.setFillColor(...headerRgb);
    pdf.rect(marginX, marginTop + headerH - 1.1, contentW, 1.1, 'F');

    // Logo oficial manteniendo proporción exacta (sin estirar)
    if (logoDataUrl) {
      const natW = logoImg?.naturalWidth || 420;
      const natH = logoImg?.naturalHeight || 100;
      const maxLogoW = 38;
      const maxLogoH = 11.5;
      const logoScale = Math.min(maxLogoW / natW, maxLogoH / natH);
      const lw = natW * logoScale;
      const lh = natH * logoScale;
      pdf.addImage(logoDataUrl, 'PNG', marginX + 4, marginTop + (headerH - lh) / 2 - 0.5, lw, lh);
    }

    // Título central del organigrama
    const centerX = marginX + contentW / 2 + 4;
    const rawTitle = `ORGANIGRAMA: ${(g?.name ?? 'ESTRUCTURA CORPORATIVA GENERAL').toUpperCase()}`;
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(rawTitle.length > 62 ? 9.5 : 10.8);
    pdf.setTextColor(...headerRgb);
    const titleLines = pdf.splitTextToSize(rawTitle, 134) as string[];
    pdf.text(titleLines.slice(0, 2), centerX, titleLines.length > 1 ? marginTop + 7.5 : marginTop + 9.5, { align: 'center' });

    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(7.6);
    pdf.setTextColor(71, 85, 105);
    const subtitle = `Laboratorios La Santé C.A. · ${g?.sede ?? 'Caracas, Venezuela'} · Procedimiento P-G-GH-013 v.3${
      spec.sectionTotal > 1 ? ` · Sección ${spec.sectionIdx} de ${spec.sectionTotal}` : ''
    }`;
    pdf.text(subtitle, centerX, marginTop + 17.5, { align: 'center' });

    // Metadatos derechos (código, vigencia, estatus y página)
    const rightX = marginX + contentW - 4;
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(8.8);
    pdf.setTextColor(...headerRgb);
    pdf.text(`Código: ${g?.fullCode ?? 'O-GG-CORPORATIVO'}`, rightX, marginTop + 7.5, { align: 'right' });

    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(7.4);
    pdf.setTextColor(71, 85, 105);
    pdf.text(`Vigencia: ${g?.effectiveDate ?? generatedLabel}`, rightX, marginTop + 12.2, { align: 'right' });

    const statusBadgeText = isObsolete ? 'SELLO OBSOLETO' : `${g?.status ?? 'Vigente'} · Pág. ${pageIndex + 1}/${totalPages}`;
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(7.1);
    if (isObsolete) {
      pdf.setTextColor(185, 28, 28);
    } else if ((g?.status ?? '').toLowerCase().includes('vigente')) {
      pdf.setTextColor(4, 120, 87);
    } else {
      pdf.setTextColor(180, 83, 9);
    }
    pdf.text(statusBadgeText, rightX, marginTop + 17.2, { align: 'right' });

    // === LEYENDA LIMPIA DE CONECTORES (SIN ETIQUETAS ROJAS DE VACANTE) ===
    pdf.setDrawColor(100, 116, 139);
    pdf.setLineWidth(0.45);
    pdf.setLineDashPattern([], 0);
    pdf.line(marginX + 2, legendY - 1, marginX + 9, legendY - 1);
    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(7);
    pdf.setTextColor(71, 85, 105);
    pdf.text('Subordinación directa', marginX + 11, legendY);

    pdf.setDrawColor(124, 58, 237);
    pdf.setLineDashPattern([1.6, 1.1], 0);
    pdf.line(marginX + 45, legendY - 1, marginX + 52, legendY - 1);
    pdf.setLineDashPattern([], 0);
    pdf.setTextColor(109, 40, 217);
    pdf.text('Asesoría / Staff', marginX + 54, legendY);

    pdf.setTextColor(71, 85, 105);
    pdf.text(viewModeLabel, rightX, legendY, { align: 'right' });

    // === LIENZO DEL DIAGRAMA (CENTRADO EN EL ÁREA ÚTIL DEL MEDIO) ===
    pdf.setFillColor(...bgRgb);
    pdf.setDrawColor(226, 232, 240);
    pdf.setLineWidth(0.35);
    pdf.roundedRect(marginX, diagramTop, contentW, diagramBottom - diagramTop, 2.5, 2.5, 'FD');

    if (spec.positions.length > 0) {
      const geom = computePdfTreeGeometry(spec.positions);
      // Escala estrictamente uniforme (1:1 X/Y) centrada en el área útil
      const scale = Math.min(1.0, availW / geom.treeW, availH / geom.treeH);
      const drawW = geom.treeW * scale;
      const drawH = geom.treeH * scale;
      const ox = marginX + (contentW - drawW) / 2;
      const oy = diagramTop + (diagramBottom - diagramTop - drawH) / 2;

      const sNodeW = geom.nodeW * scale;
      const sNodeH = geom.nodeH * scale;
      const sVGap = geom.vGap * scale;

      // 1) Líneas de conexión ortogonales vectoriales
      for (const [parentId, kids] of geom.childrenMap.entries()) {
        const pPos = geom.coords.get(parentId);
        if (!pPos || kids.length === 0) continue;
        const px = ox + pPos.x * scale + sNodeW / 2;
        const py = oy + pPos.y * scale + sNodeH;
        const midY = py + sVGap / 2;

        pdf.setDrawColor(100, 116, 139);
        pdf.setLineWidth(Math.max(0.32, 0.45 * scale));
        pdf.setLineDashPattern([], 0);
        pdf.line(px, py, px, midY);

        const firstK = geom.coords.get(kids[0].id);
        const lastK = geom.coords.get(kids[kids.length - 1].id);
        if (firstK && lastK && kids.length > 1) {
          pdf.line(ox + firstK.x * scale + sNodeW / 2, midY, ox + lastK.x * scale + sNodeW / 2, midY);
        }

        for (const k of kids) {
          const kPos = geom.coords.get(k.id);
          if (!kPos) continue;
          const kx = ox + kPos.x * scale + sNodeW / 2;
          const ky = oy + kPos.y * scale;
          if (k.isAdvisory) {
            pdf.setDrawColor(124, 58, 237);
            pdf.setLineDashPattern([1.8 * scale, 1.2 * scale], 0);
          } else {
            pdf.setDrawColor(100, 116, 139);
            pdf.setLineDashPattern([], 0);
          }
          pdf.line(kx, midY, kx, ky);
        }
      }
      pdf.setLineDashPattern([], 0);

      // 2) Tarjetas vectoriales proporcionales sin recortes ni textos movidos
      const codeFontPt = Math.max(5.2, Math.min(6.3, 6.1 * scale));
      const titleFontPt = Math.max(6.5, Math.min(8.2, 7.9 * scale));
      const subFontPt = Math.max(5.8, Math.min(7.2, 7.0 * scale));
      const padX = Math.max(2.2, 2.8 * scale);

      for (const p of spec.positions) {
        const pos = geom.coords.get(p.id);
        if (!pos) continue;
        const occ = employees.filter((e) => e.positionId === p.id);
        const isTop = isManagerialLevel(p.level);
        const x = ox + pos.x * scale;
        const y = oy + pos.y * scale;

        if (isTop) {
          pdf.setFillColor(...topFillRgb);
          pdf.setDrawColor(...topFillRgb);
        } else {
          pdf.setFillColor(255, 255, 255);
          if (p.isAdvisory) {
            pdf.setDrawColor(124, 58, 237);
          } else {
            pdf.setDrawColor(...borderRgb);
          }
        }

        pdf.setLineWidth(p.isAdvisory ? 0.55 : 0.35);
        pdf.setLineDashPattern(p.isAdvisory ? [1.8 * scale, 1.2 * scale] : [], 0);
        pdf.roundedRect(x, y, sNodeW, sNodeH, 1.8 * scale, 1.8 * scale, 'FD');
        pdf.setLineDashPattern([], 0);

        // Franja superior corporativa (sin rojo de vacante)
        if (!isTop) {
          pdf.setFillColor(...accentRgb);
          pdf.rect(x + 0.3, y + 0.25, sNodeW - 0.6, Math.max(0.9, 1.2 * scale), 'F');
        }

        // Línea superior: código y asesoría
        pdf.setFont('helvetica', 'bold');
        pdf.setFontSize(codeFontPt);
        if (isTop) {
          pdf.setTextColor(219, 234, 254);
        } else {
          pdf.setTextColor(100, 116, 139);
        }
        const metaText = `${p.code}${p.isAdvisory ? ' · ASESORÍA' : ''}`;
        const fittedMeta = (pdf.splitTextToSize(metaText, sNodeW - padX * 2) as string[])[0] ?? metaText;
        pdf.text(fittedMeta, x + padX, y + 4.8 * scale);

        // Denominación oficial del cargo (hasta 3 líneas limpias sin desbordar)
        pdf.setFont('helvetica', 'bold');
        pdf.setFontSize(titleFontPt);
        if (isTop) {
          pdf.setTextColor(255, 255, 255);
        } else {
          pdf.setTextColor(15, 23, 42);
        }
        const wrappedTitle = pdf.splitTextToSize(p.title, sNodeW - padX * 2) as string[];
        const displayTitle = wrappedTitle.slice(0, 3);
        if (wrappedTitle.length > 3 && displayTitle[2].length > 3) {
          displayTitle[2] = `${displayTitle[2].slice(0, -1)}…`;
        }
        pdf.text(displayTitle, x + padX, y + 9.2 * scale, { lineHeightFactor: 1.15 });

        // Sub-línea de ocupante / conteo (sin alertas rojas de vacante)
        const subline = getNodeSubline(p, occ, viewMode, hideVacancies);
        if (subline) {
          pdf.setFont('helvetica', 'bold');
          pdf.setFontSize(subFontPt);
          if (occ.length === 0) {
            pdf.setTextColor(isTop ? 219 : 100, isTop ? 234 : 116, isTop ? 254 : 139);
          } else if (isTop) {
            pdf.setTextColor(209, 250, 229);
          } else {
            pdf.setTextColor(30, 58, 138);
          }
          const fittedSub = (pdf.splitTextToSize(subline, sNodeW - padX * 2) as string[])[0] ?? subline;
          pdf.text(fittedSub, x + padX, y + sNodeH - 2.8 * scale);
        }
      }
    } else {
      pdf.setFont('helvetica', 'normal');
      pdf.setFontSize(10);
      pdf.setTextColor(100, 116, 139);
      pdf.text('Sin cargos visibles con el filtro seleccionado.', marginX + contentW / 2, diagramTop + 65, { align: 'center' });
    }

    // === PIE OFICIAL DE REVISIÓN Y APROBACIÓN (P-G-GH-013) ===
    pdf.setFillColor(248, 250, 252);
    pdf.setDrawColor(203, 213, 225);
    pdf.setLineWidth(0.35);
    pdf.roundedRect(marginX, footerY, contentW, footerH, 2, 2, 'FD');

    const col1W = contentW * 0.42;
    const col2W = contentW * 0.36;
    pdf.line(marginX + col1W, footerY, marginX + col1W, footerY + footerH);
    pdf.line(marginX + col1W + col2W, footerY, marginX + col1W + col2W, footerY + footerH);

    // Columna 1: Revisado por (Gerente del Área)
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(7.2);
    pdf.setTextColor(...headerRgb);
    pdf.text('REVISADO POR (GERENTE DEL ÁREA):', marginX + 3.5, footerY + 5);
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(7.8);
    pdf.setTextColor(15, 23, 42);
    const revBy = g?.managerValidation.validated
      ? g.managerValidation.validatedBy ?? g.managerName
      : `${g?.managerName ?? 'Gerente del Área'} (Pendiente firma)`;
    pdf.text(revBy, marginX + 3.5, footerY + 10.2);
    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(6.8);
    pdf.setTextColor(71, 85, 105);
    const revMeta = g?.managerValidation.validated
      ? `Fecha: ${new Date(g.managerValidation.validatedAt ?? '').toLocaleDateString('es-VE')} · Sello: ${g.managerValidation.verificationHash ?? 'SGI-OK'}`
      : 'Firma digital requerida conforme a P-G-GH-013 v.3';
    pdf.text(revMeta, marginX + 3.5, footerY + 15);

    const normalizedSig = g?.managerValidation.signatureDataUrl ? sigCache.get(g.managerValidation.signatureDataUrl) : null;
    if (g?.managerValidation.validated && normalizedSig) {
      try {
        pdf.addImage(normalizedSig, 'PNG', marginX + col1W - 28, footerY + 4, 24, 11);
      } catch {
        // Ignorar si no es una imagen embebible
      }
    }

    // Columna 2: Aprobado por (Gestión Humana)
    const c2X = marginX + col1W + 3.5;
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(7.2);
    pdf.setTextColor(...headerRgb);
    pdf.text('APROBADO POR (GESTIÓN HUMANA):', c2X, footerY + 5);
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(7.8);
    pdf.setTextColor(15, 23, 42);
    const appBy = g?.ghApproval?.approved
      ? g.ghApproval.approvedBy ?? 'Gerente de Gestión Humana'
      : 'Gerente de Gestión Humana (Pendiente publicación)';
    pdf.text(appBy, c2X, footerY + 10.2);
    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(6.8);
    pdf.setTextColor(71, 85, 105);
    const appMeta = g?.ghApproval?.approved && g.ghApproval.approvedAt
      ? `Aprobación oficial: ${new Date(g.ghApproval.approvedAt).toLocaleDateString('es-VE')}`
      : 'Emisión oficial controlada bajo SGI';
    pdf.text(appMeta, c2X, footerY + 15);

    // Columna 3: Control Documental SGI
    const c3X = marginX + col1W + col2W + 3.5;
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(7.2);
    pdf.setTextColor(...headerRgb);
    pdf.text('CONTROL DOCUMENTAL SGI', c3X, footerY + 5);
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(7.5);
    pdf.setTextColor(15, 23, 42);
    pdf.text(g?.footerCode ?? 'E-O-GH-v.1-p1v.0', c3X, footerY + 10.2);
    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(6.8);
    pdf.setTextColor(71, 85, 105);
    pdf.text(`Página ${pageIndex + 1} de ${totalPages} · ${generatedLabel}`, c3X, footerY + 15);
  });

  pdf.save(`Organigrama_Horizontal_${gerencia?.fullCode ?? 'O-GG-CORPORATIVO'}${hideVacancies ? '_EstructuraPura' : ''}.pdf`);
}

export async function exportHistoricalOrgPdf(
  histItem: OrgChartHistoryItem,
  permissions: RolePermissions
): Promise<void> {
  assertDownloadAllowed(permissions);
  const pseudoPositions: Position[] = histItem.nodesSnapshot.map((n, idx) => ({
    id: `hist-${idx}`,
    code: n.code,
    title: n.title,
    gerenciaId: histItem.gerenciaId,
    department: histItem.gerenciaName,
    sede: 'Archivo Histórico',
    level: n.level as Position['level'],
    parentId: idx === 0 ? null : 'hist-0',
    isAdvisory: false,
    headcountBudget: Math.max(1, n.occupants),
    dcId: null,
    salaryOffer: { currency: 'USD', min: 0, max: 0, packageNotes: '' },
  }));
  const pseudoEmployees: Employee[] = [];
  histItem.nodesSnapshot.forEach((n, idx) => {
    for (let i = 0; i < n.occupants; i++) {
      pseudoEmployees.push({
        id: `he-${idx}-${i}`,
        positionId: `hist-${idx}`,
        gerenciaId: histItem.gerenciaId,
        fullName: `Ocupante ${i + 1}`,
        ci: '',
        email: '',
        hireYear: 2024,
        dcSigned: true,
        dcSignedAt: null,
      });
    }
  });
  await exportOrgChartAsVisualPdf(
    {
      gerencia: {
        id: histItem.gerenciaId,
        sigla: histItem.gerenciaCode,
        code: histItem.gerenciaCode,
        fullCode: `${histItem.gerenciaCode}-${histItem.version}`,
        footerCode: `E-O-GH-${histItem.version}-OBSOLETO`,
        name: `${histItem.gerenciaName} [SELLO OBSOLETO]`,
        direccionLibro6: '',
        version: histItem.version,
        effectiveDate: histItem.createdAt,
        lastUpdated: histItem.archivedAt,
        status: `Obsoleto (Archivado ${histItem.archivedAt})`,
        sede: 'Archivo Histórico P-G-GH-013 §8',
        managerName: histItem.validatedBy,
        managerEmail: '',
        managerValidation: {
          validated: true,
          validatedBy: histItem.validatedBy,
          validatedAt: histItem.validatedAt,
          signatureDataUrl: null,
          verificationHash: `HIST-${histItem.gerenciaCode}-${histItem.version}`,
        },
        ghApproval: { approved: true, approvedBy: 'Gerencia de Gestión Humana', approvedAt: histItem.validatedAt },
      },
      positions: pseudoPositions,
      employees: pseudoEmployees,
      viewMode: 'title_count',
      palette: 'auditoria',
    },
    permissions
  );
}

export async function exportAuditReportPdf(
  {
    kpis,
    gerencias,
    jobDescriptions,
    auditLogs,
  }: { kpis: KpiSummary; gerencias: Gerencia[]; jobDescriptions: JobDescription[]; auditLogs: AuditLogEntry[] },
  permissions: RolePermissions
): Promise<void> {
  if (!permissions.canDownloadAuditReports) {
    throw new Error('Acceso restringido: su rol no está autorizado para descargar reportes de auditoría.');
  }
  const { dataUrl: logoDataUrl } = await loadOfficialLogo();
  const pdf = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'letter' });
  const pageW = pdf.internal.pageSize.getWidth();
  const margin = 15;
  let y = 14;

  pdf.setFillColor(0, 27, 113);
  pdf.rect(margin, y, pageW - margin * 2, 19, 'F');
  if (logoDataUrl) {
    pdf.setFillColor(255, 255, 255);
    pdf.roundedRect(margin + 3, y + 3.5, 38, 12, 2, 2, 'F');
    pdf.addImage(logoDataUrl, 'PNG', margin + 5, y + 5.2, 34, 8.2);
  }
  pdf.setTextColor(255, 255, 255);
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(11.5);
  pdf.text('REPORTE DE AUDITORÍA SGC / SGI — GESTIÓN HUMANA', margin + 45, y + 8);
  pdf.setFont('helvetica', 'normal');
  pdf.setFontSize(8.2);
  pdf.text(`Laboratorios La Santé C.A. (P-G-GH-013 / P-G-GH-015) · ${new Date().toLocaleString('es-VE')}`, margin + 45, y + 14);
  y += 26;

  pdf.setTextColor(15, 23, 42);
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(10);
  pdf.text('1. Indicadores Clave de Cumplimiento', margin, y);
  y += 6.5;

  pdf.setFont('helvetica', 'normal');
  pdf.setFontSize(8.8);
  [
    `Total de Cargos: ${kpis.totalPositions}  |  Colaboradores: ${kpis.totalEmployees}  |  Cargos Vacantes: ${kpis.vacantPositions}`,
    `DC Creadas: ${kpis.totalDCsCreated}  |  DC Faltantes por Crear: ${kpis.missingDCs}`,
    `DC Firmadas (Ocupantes): ${kpis.signedAssignments}  |  Pendientes por Firmar: ${kpis.pendingSignatures}`,
    `DC Pendientes Validación Gerencial: ${kpis.pendingValidationDCs}  |  Organigramas Vigentes: ${kpis.validOrgCharts}/${gerencias.length}`,
  ].forEach((line) => {
    pdf.text(line, margin + 2, y);
    y += 5.2;
  });

  y += 4;
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(10);
  pdf.text('2. Control de Vigencia de Organigramas (P-G-GH-013)', margin, y);
  y += 6.5;
  pdf.setFont('helvetica', 'normal');
  pdf.setFontSize(8.2);
  gerencias.forEach((g) => {
    pdf.text(`• ${g.fullCode} — ${g.name} | Estado: ${g.status} | Revisado por: ${g.managerValidation.validatedBy ?? 'Pendiente'}`, margin + 2, y);
    y += 5;
  });

  y += 4;
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(10);
  pdf.text('3. Inventario Controlado de Descripciones de Cargo (P-G-GH-015)', margin, y);
  y += 6.5;
  pdf.setFont('helvetica', 'normal');
  pdf.setFontSize(8);
  jobDescriptions.forEach((dc) => {
    if (y > 256) {
      pdf.addPage();
      y = 18;
    }
    pdf.text(
      `• ${dc.sgiCode} (${dc.version}) — ${dc.title} | ${dc.status} | Validado: ${dc.validatedAt ?? 'Pend.'} | Firmas: ${dc.collaboratorSignatures.length}`,
      margin + 2,
      y
    );
    y += 4.8;
  });

  y += 4;
  if (y > 235) {
    pdf.addPage();
    y = 18;
  }
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(10);
  pdf.text('4. Bitácora Reciente de Trazabilidad', margin, y);
  y += 6.5;
  pdf.setFont('helvetica', 'normal');
  pdf.setFontSize(7.8);
  auditLogs.slice(0, 15).forEach((log) => {
    if (y > 258) {
      pdf.addPage();
      y = 18;
    }
    const wrapped = pdf.splitTextToSize(
      `[${new Date(log.timestamp).toLocaleString('es-VE')}] ${log.actorName} — ${log.action} (${log.entityCode}): ${log.details}`,
      pageW - margin * 2 - 4
    );
    pdf.text(wrapped, margin + 2, y);
    y += wrapped.length * 4 + 1.5;
  });

  pdf.save(`Reporte_Auditoria_SGC_LaSante_${new Date().toISOString().slice(0, 10)}.pdf`);
}

export function exportAuditReportCsv(
  jobDescriptions: JobDescription[],
  permissions: RolePermissions
): void {
  if (!permissions.canDownloadAuditReports) {
    throw new Error('Acceso restringido: su rol no está autorizado para descargar archivos.');
  }
  const headers = [
    'Formato',
    'Codigo DC',
    'Titulo',
    'Unidad',
    'Localizacion',
    'Version',
    'Estatus',
    'Fecha Creacion',
    'Fecha Validacion',
    'Revisado y Aprobado Por',
    'Firmas Ocupantes',
  ];
  const rows = jobDescriptions.map((dc) => [
    dc.formatCode ?? 'E-G-GH-015#1 v.1',
    dc.sgiCode,
    `"${dc.title.replace(/"/g, '""')}"`,
    `"${dc.gerenciaName.replace(/"/g, '""')}"`,
    `"${dc.sede.replace(/"/g, '""')}"`,
    dc.version,
    dc.status,
    dc.createdAt,
    dc.validatedAt ?? 'Pendiente',
    `"${(dc.validatedBy ?? 'Pendiente').replace(/"/g, '""')}"`,
    dc.collaboratorSignatures.length,
  ]);
  const csv = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
  const blob = new Blob([`\uFEFF${csv}`], { type: 'text/csv;charset=utf-8;' });
  saveAs(blob, `Control_DC_LaSante_${new Date().toISOString().slice(0, 10)}.csv`);
}

export type FlyerThemeId = 'institucional' | 'clinico' | 'violeta';
export type FlyerFormatId = 'square' | 'portrait';

export interface FlyerExportConfig {
  headline: string;
  badgeText: string;
  positionTitle: string;
  positionCode: string;
  gerenciaName: string;
  modality: string;
  location: string;
  purpose: string;
  requirements: string[];
  competencies: string[];
  applyContact: string;
  applySubject: string;
  theme: FlyerThemeId;
  format: FlyerFormatId;
}

const FLYER_THEMES: Record<
  FlyerThemeId,
  { primary: string; secondary: string; accent: string; softBg: string; pillBg: string; pillText: string }
> = {
  institucional: {
    primary: '#1E3A8A',
    secondary: '#1D4ED8',
    accent: '#059669',
    softBg: '#EFF6FF',
    pillBg: '#DBEAFE',
    pillText: '#1E3A8A',
  },
  clinico: {
    primary: '#065F46',
    secondary: '#059669',
    accent: '#1D4ED8',
    softBg: '#ECFDF5',
    pillBg: '#D1FAE5',
    pillText: '#047857',
  },
  violeta: {
    primary: '#4C1D95',
    secondary: '#6D28D9',
    accent: '#10B981',
    softBg: '#F5F3FF',
    pillBg: '#EDE9FE',
    pillText: '#6D28D9',
  },
};

async function renderFlyerToCanvas(cfg: FlyerExportConfig): Promise<HTMLCanvasElement> {
  const { img: logoImg } = await loadOfficialLogo();
  const theme = FLYER_THEMES[cfg.theme];
  const W = 1080;
  const H = cfg.format === 'portrait' ? 1350 : 1080;

  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('No se pudo generar el lienzo del flyer.');

  const wrapLines = (text: string, maxW: number, maxLines: number): string[] => {
    const words = text.trim().split(/\s+/).filter(Boolean);
    const lines: string[] = [];
    let current = '';
    for (let i = 0; i < words.length; i++) {
      const test = current ? `${current} ${words[i]}` : words[i];
      if (ctx.measureText(test).width > maxW && current) {
        lines.push(current);
        current = words[i];
        if (lines.length >= maxLines - 1) {
          const rest = [current, ...words.slice(i + 1)].join(' ');
          let trimmed = rest;
          while (trimmed.length > 4 && ctx.measureText(`${trimmed}…`).width > maxW) {
            trimmed = trimmed.slice(0, -1);
          }
          lines.push(rest === trimmed ? trimmed : `${trimmed}…`);
          return lines;
        }
      } else {
        current = test;
      }
    }
    if (current) lines.push(current);
    return lines;
  };

  // Fondo limpio corporativo
  ctx.fillStyle = '#F8FAFC';
  ctx.fillRect(0, 0, W, H);

  // Encabezado corporativo superior
  const headerH = cfg.format === 'portrait' ? 320 : 275;
  ctx.fillStyle = theme.primary;
  ctx.fillRect(0, 0, W, headerH);

  // Acento geométrico sutil en la esquina superior derecha
  ctx.fillStyle = 'rgba(255, 255, 255, 0.06)';
  ctx.beginPath();
  ctx.arc(W - 90, 60, 210, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = theme.accent;
  ctx.fillRect(0, headerH - 8, W, 8);

  // Cápsula blanca con logo oficial La Santé
  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath();
  ctx.roundRect(64, 42, 236, 68, 14);
  ctx.fill();
  if (logoImg) {
    const ratio = Math.min(200 / (logoImg.naturalWidth || 400), 46 / (logoImg.naturalHeight || 100));
    const lw = (logoImg.naturalWidth || 400) * ratio;
    const lh = (logoImg.naturalHeight || 100) * ratio;
    ctx.drawImage(logoImg, 64 + (236 - lw) / 2, 42 + (68 - lh) / 2, lw, lh);
  }

  // Etiqueta superior derecha (Convocatoria)
  ctx.fillStyle = 'rgba(255, 255, 255, 0.16)';
  ctx.beginPath();
  ctx.roundRect(W - 350, 52, 286, 46, 23);
  ctx.fill();
  ctx.fillStyle = '#FFFFFF';
  ctx.font = 'bold 21px "Plus Jakarta Sans", Inter, Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(cfg.badgeText.toUpperCase().slice(0, 24), W - 207, 82);
  ctx.textAlign = 'left';

  // Headline + Nombre del Cargo + Gerencia
  ctx.fillStyle = '#A7F3D0';
  ctx.font = 'bold 22px "Plus Jakarta Sans", Inter, Arial, sans-serif';
  ctx.fillText(cfg.headline.toUpperCase(), 64, 152);

  ctx.fillStyle = '#FFFFFF';
  ctx.font = 'bold 42px "Plus Jakarta Sans", Inter, Arial, sans-serif';
  const titleLines = wrapLines(cfg.positionTitle, W - 128, 2);
  titleLines.forEach((ln, idx) => {
    ctx.fillText(ln, 64, 204 + idx * 48);
  });

  // Pill de Gerencia + Ubicación/Modalidad
  const metaY = headerH + 28;
  ctx.fillStyle = theme.pillBg;
  ctx.beginPath();
  ctx.roundRect(64, metaY, W - 128, 56, 12);
  ctx.fill();
  ctx.fillStyle = theme.pillText;
  ctx.font = 'bold 21px Inter, Arial, sans-serif';
  ctx.fillText(`Gerencia: ${cfg.gerenciaName}`.slice(0, 62), 86, metaY + 35);

  const locY = metaY + 72;
  ctx.fillStyle = '#334155';
  ctx.font = '600 20px Inter, Arial, sans-serif';
  ctx.fillText(`📍 ${cfg.location}   ·   💼 ${cfg.modality}`, 68, locY + 18);

  // Tarjeta Propósito del Cargo
  let curY = locY + 42;
  const cardW = W - 128;

  ctx.fillStyle = '#FFFFFF';
  ctx.strokeStyle = '#E2E8F0';
  ctx.lineWidth = 2;
  ctx.font = '20px Inter, Arial, sans-serif';
  const purposeLines = wrapLines(cfg.purpose, cardW - 56, cfg.format === 'portrait' ? 4 : 3);
  const purposeH = 66 + purposeLines.length * 29;
  ctx.beginPath();
  ctx.roundRect(64, curY, cardW, purposeH, 16);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = theme.primary;
  ctx.font = 'bold 21px "Plus Jakarta Sans", Inter, Arial, sans-serif';
  ctx.fillText('PROPÓSITO DEL CARGO', 92, curY + 38);

  ctx.fillStyle = '#334155';
  ctx.font = '19.5px Inter, Arial, sans-serif';
  purposeLines.forEach((ln, idx) => {
    ctx.fillText(ln, 92, curY + 74 + idx * 29);
  });

  curY += purposeH + 22;

  // Bloque inferior de 2 columnas: Requisitos + Competencias Clave
  const footerH = 148;
  const colGap = 24;
  const colW = (cardW - colGap) / 2;
  const bodyAvailH = H - footerH - curY - 26;

  // Columna 1: Perfil y Requisitos
  ctx.fillStyle = '#FFFFFF';
  ctx.strokeStyle = '#E2E8F0';
  ctx.beginPath();
  ctx.roundRect(64, curY, colW, bodyAvailH, 16);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = theme.secondary;
  ctx.fillRect(64, curY, colW, 8);
  ctx.fillStyle = theme.primary;
  ctx.font = 'bold 21px "Plus Jakarta Sans", Inter, Arial, sans-serif';
  ctx.fillText('PERFIL Y REQUISITOS', 90, curY + 44);

  let reqY = curY + 80;
  ctx.font = '18.5px Inter, Arial, sans-serif';
  for (const item of cfg.requirements.slice(0, cfg.format === 'portrait' ? 5 : 4)) {
    const lines = wrapLines(item, colW - 68, 3);
    if (reqY + lines.length * 26 > curY + bodyAvailH - 18) break;
    ctx.fillStyle = theme.accent;
    ctx.beginPath();
    ctx.arc(96, reqY - 6, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#1E293B';
    lines.forEach((ln, idx) => {
      ctx.fillText(ln, 112, reqY + idx * 26);
    });
    reqY += lines.length * 26 + 14;
  }

  // Columna 2: Competencias Clave
  const col2X = 64 + colW + colGap;
  ctx.fillStyle = '#FFFFFF';
  ctx.strokeStyle = '#E2E8F0';
  ctx.beginPath();
  ctx.roundRect(col2X, curY, colW, bodyAvailH, 16);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = theme.accent;
  ctx.fillRect(col2X, curY, colW, 8);
  ctx.fillStyle = theme.primary;
  ctx.font = 'bold 21px "Plus Jakarta Sans", Inter, Arial, sans-serif';
  ctx.fillText('COMPETENCIAS CLAVE', col2X + 26, curY + 44);

  let compY = curY + 80;
  ctx.font = '600 18.5px Inter, Arial, sans-serif';
  for (const comp of cfg.competencies.slice(0, 7)) {
    if (compY + 40 > curY + bodyAvailH - 16) break;
    ctx.fillStyle = theme.softBg;
    ctx.beginPath();
    ctx.roundRect(col2X + 24, compY - 24, colW - 48, 38, 10);
    ctx.fill();
    ctx.fillStyle = theme.primary;
    ctx.fillText(`✓  ${comp.slice(0, 34)}`, col2X + 40, compY + 1);
    compY += 48;
  }

  // Pie de postulación (CTA Corporativo)
  const footerY = H - footerH;
  ctx.fillStyle = theme.primary;
  ctx.fillRect(0, footerY, W, footerH);

  ctx.fillStyle = '#A7F3D0';
  ctx.font = 'bold 19px "Plus Jakarta Sans", Inter, Arial, sans-serif';
  ctx.fillText('POSTÚLATE ENVIANDO TU SÍNTESIS CURRICULAR:', 64, footerY + 46);

  ctx.fillStyle = '#FFFFFF';
  ctx.font = 'bold 31px "Plus Jakarta Sans", Inter, Arial, sans-serif';
  ctx.fillText(cfg.applyContact, 64, footerY + 90);

  ctx.fillStyle = '#DBEAFE';
  ctx.font = '18px Inter, Arial, sans-serif';
  ctx.fillText(`Asunto: ${cfg.applySubject}   ·   Laboratorios La Santé C.A. — Gestión Humana`, 64, footerY + 124);

  return canvas;
}

export async function exportRecruitmentFlyerPng(
  cfg: FlyerExportConfig,
  permissions: RolePermissions
): Promise<void> {
  assertDownloadAllowed(permissions);
  const canvas = await renderFlyerToCanvas(cfg);
  const slug = cfg.positionCode.replace(/[^A-Za-z0-9-_]/g, '');
  canvas.toBlob((blob) => {
    if (blob) saveAs(blob, `Flyer_Vacante_LaSante_${slug}.png`);
  }, 'image/png');
}

export async function exportRecruitmentFlyerPdf(
  cfg: FlyerExportConfig,
  permissions: RolePermissions
): Promise<void> {
  assertDownloadAllowed(permissions);
  const canvas = await renderFlyerToCanvas(cfg);
  const dataUrl = canvas.toDataURL('image/png');
  const pdf = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'letter',
  });
  const pageW = pdf.internal.pageSize.getWidth();
  const pageH = pdf.internal.pageSize.getHeight();
  const margin = 12;
  const maxW = pageW - margin * 2;
  const maxH = pageH - margin * 2;
  const scale = Math.min(maxW / canvas.width, maxH / canvas.height);
  const drawW = canvas.width * scale;
  const drawH = canvas.height * scale;
  const x = (pageW - drawW) / 2;
  const y = (pageH - drawH) / 2;
  pdf.addImage(dataUrl, 'PNG', x, y, drawW, drawH);
  const slug = cfg.positionCode.replace(/[^A-Za-z0-9-_]/g, '');
  pdf.save(`Flyer_Vacante_LaSante_${slug}.pdf`);
}

export const exportAuditSummaryPdf = exportAuditReportPdf;

/**
 * Exporta un Informe de Resultados de Auditoría SGC/SGI individual a PDF corporativo (solo roles autorizados).
 */
export async function exportSingleAuditReportPdf(
  report: AuditReport,
  permissions: RolePermissions
): Promise<void> {
  if (!permissions.canDownloadAuditReports) {
    throw new Error('Su rol no tiene permiso para descargar informes de auditoría.');
  }
  const pdf = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'letter' });
  const pageW = pdf.internal.pageSize.getWidth();
  const pageH = pdf.internal.pageSize.getHeight();
  const margin = 16;
  const contentW = pageW - margin * 2;
  let y = 16;

  // Membrete institucional
  pdf.setFillColor(15, 35, 71);
  pdf.rect(0, 0, pageW, 28, 'F');
  pdf.setTextColor(255, 255, 255);
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(13);
  pdf.text('LABORATORIOS LA SANTÉ C.A.', margin, 12);
  pdf.setFont('helvetica', 'normal');
  pdf.setFontSize(9.5);
  pdf.text('Informe de Resultados de Auditoría · Sistema de Gestión de la Información (SGI)', margin, 18.5);
  pdf.setFont('helvetica', 'bold');
  pdf.text(`Código: ${report.code}`, pageW - margin, 12, { align: 'right' });
  pdf.setFont('helvetica', 'normal');
  pdf.text(`Fecha: ${report.auditDate}`, pageW - margin, 18.5, { align: 'right' });

  y = 36;
  pdf.setTextColor(15, 23, 42);
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(13.5);
  const titleLines = pdf.splitTextToSize(report.title, contentW);
  pdf.text(titleLines, margin, y);
  y += titleLines.length * 6 + 4;

  // Metadatos en recuadro sobrio
  pdf.setDrawColor(226, 232, 240);
  pdf.setFillColor(248, 250, 252);
  pdf.roundedRect(margin, y, contentW, 24, 2, 2, 'FD');
  pdf.setFontSize(9);
  pdf.setTextColor(71, 85, 105);
  pdf.setFont('helvetica', 'bold');
  pdf.text('Auditor:', margin + 4, y + 6.5);
  pdf.text('Tipo:', margin + 98, y + 6.5);
  pdf.text('Estatus:', margin + 4, y + 13.5);
  pdf.text('Alcance:', margin + 98, y + 13.5);
  pdf.text('Emitido:', margin + 4, y + 20);

  pdf.setFont('helvetica', 'normal');
  pdf.setTextColor(15, 23, 42);
  pdf.text(`${report.auditorName}${report.auditorOrg ? ` (${report.auditorOrg})` : ''}`, margin + 22, y + 6.5);
  pdf.text(`Auditoría ${report.auditType}`, margin + 112, y + 6.5);
  pdf.text(report.status, margin + 22, y + 13.5);
  pdf.text((report.scope || 'General SGI').slice(0, 42), margin + 116, y + 13.5);
  pdf.text(new Date(report.submittedAt).toLocaleString('es-VE'), margin + 22, y + 20);
  y += 32;

  const drawSection = (heading: string, text: string) => {
    const safeText = text?.trim() || 'Sin registros en este apartado.';
    const lines = pdf.splitTextToSize(safeText, contentW - 8);
    const boxH = Math.max(18, lines.length * 5 + 11);
    if (y + boxH > pageH - 18) {
      pdf.addPage();
      y = 18;
    }
    pdf.setFillColor(30, 58, 138);
    pdf.rect(margin, y, contentW, 7.5, 'F');
    pdf.setTextColor(255, 255, 255);
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(9.5);
    pdf.text(heading, margin + contentW / 2, y + 5.2, { align: 'center' });

    pdf.setDrawColor(203, 213, 225);
    pdf.rect(margin, y + 7.5, contentW, boxH - 7.5, 'S');
    pdf.setTextColor(15, 23, 42);
    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(9.2);
    pdf.text(lines, margin + 4, y + 13);
    y += boxH + 6;
  };

  drawSection('1. Hallazgos de Auditoría', report.findings);
  drawSection('2. Observaciones Técnicas SGC / SGI', report.observations);
  drawSection('3. Recomendaciones y Acciones Sugeridas', report.recommendations);

  // Pie de página
  pdf.setFontSize(8);
  pdf.setTextColor(100, 116, 139);
  pdf.text(
    `Documento generado por LA-SANT-2.0 · Auditor: ${report.auditorEmail}`,
    margin,
    pageH - 10
  );

  const safeCode = report.code.replace(/[^A-Za-z0-9-_]/g, '');
  pdf.save(`Informe_Auditoria_${safeCode}.pdf`);
}


