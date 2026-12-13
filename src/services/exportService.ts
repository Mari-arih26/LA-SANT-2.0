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

export async function exportDCToDocx(dc: JobDescription, permissions: RolePermissions): Promise<void> {
  assertDownloadAllowed(permissions);
  const { bytes: logoBytes } = await loadOfficialLogo();

  const cellBorder = {
    top: { style: BorderStyle.SINGLE, size: 4, color: '94A3B8' },
    bottom: { style: BorderStyle.SINGLE, size: 4, color: '94A3B8' },
    left: { style: BorderStyle.SINGLE, size: 4, color: '94A3B8' },
    right: { style: BorderStyle.SINGLE, size: 4, color: '94A3B8' },
  };

  const makeHeaderBar = (title: string): TableRow =>
    new TableRow({
      children: [
        new TableCell({
          columnSpan: 4,
          borders: cellBorder,
          shading: { type: ShadingType.CLEAR, fill: '001B71' },
          children: [
            new Paragraph({
              alignment: AlignmentType.LEFT,
              spacing: { before: 60, after: 60 },
              children: [new TextRun({ text: `  ${title.toUpperCase()}`, bold: true, color: 'FFFFFF', size: 20, font: 'Arial' })],
            }),
          ],
        }),
      ],
    });

  const makeBoxSection = (title: string, paragraphs: Paragraph[]): Table =>
    new Table({
      width: { size: 100, type: WidthType.PERCENTAGE },
      rows: [
        new TableRow({
          children: [
            new TableCell({
              borders: cellBorder,
              shading: { type: ShadingType.CLEAR, fill: '001B71' },
              children: [
                new Paragraph({
                  spacing: { before: 50, after: 50 },
                  children: [new TextRun({ text: `  ${title.toUpperCase()}`, bold: true, color: 'FFFFFF', size: 20, font: 'Arial' })],
                }),
              ],
            }),
          ],
        }),
        new TableRow({
          children: [new TableCell({ borders: cellBorder, children: paragraphs })],
        }),
      ],
    });

  const logoParagraph = logoBytes
    ? new Paragraph({
        alignment: AlignmentType.CENTER,
        children: [
          new ImageRun({
            data: logoBytes,
            transformation: { width: 120, height: 28 },
            type: 'png',
          }),
        ],
      })
    : new Paragraph({
        alignment: AlignmentType.CENTER,
        children: [new TextRun({ text: 'La Santé', bold: true, color: '001B71', size: 26, font: 'Arial' })],
      });

  const headerTable = new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    rows: [
      new TableRow({
        children: [
          new TableCell({ borders: cellBorder, width: { size: 26, type: WidthType.PERCENTAGE }, children: [logoParagraph] }),
          new TableCell({
            borders: cellBorder,
            width: { size: 46, type: WidthType.PERCENTAGE },
            children: [
              new Paragraph({ alignment: AlignmentType.CENTER, children: [new TextRun({ text: 'DESCRIPCIÓN DE CARGOS', bold: true, color: '001B71', size: 22, font: 'Arial' })] }),
              new Paragraph({ alignment: AlignmentType.CENTER, children: [new TextRun({ text: dc.title, bold: true, color: '0F172A', size: 20, font: 'Arial' })] }),
            ],
          }),
          new TableCell({
            borders: cellBorder,
            width: { size: 28, type: WidthType.PERCENTAGE },
            shading: { type: ShadingType.CLEAR, fill: 'F8FAFC' },
            children: [
              new Paragraph({ children: [new TextRun({ text: `Formato: ${dc.formatCode ?? 'E – G – GH – 015#1 v.1'}`, bold: true, size: 16, font: 'Arial' })] }),
              new Paragraph({ children: [new TextRun({ text: `Código DC: ${dc.sgiCode}`, bold: true, size: 16, font: 'Arial', color: '001B71' })] }),
              new Paragraph({ children: [new TextRun({ text: `Versión: ${dc.version} · Creación: ${dc.createdAt}`, size: 15, font: 'Arial' })] }),
              new Paragraph({ children: [new TextRun({ text: `Validación: ${dc.validatedAt ?? 'Pendiente'}`, size: 15, font: 'Arial' })] }),
            ],
          }),
        ],
      }),
      new TableRow({
        children: [
          new TableCell({
            columnSpan: 3,
            borders: cellBorder,
            shading: { type: ShadingType.CLEAR, fill: 'F1F5F9' },
            children: [
              new Paragraph({
                alignment: AlignmentType.CENTER,
                children: [
                  new TextRun({ text: 'Realizado por: ', bold: true, size: 15, font: 'Arial' }),
                  new TextRun({ text: 'Gerente de Compensación, Beneficios y Nómina   |   ', size: 15, font: 'Arial' }),
                  new TextRun({ text: 'Revisado por: ', bold: true, size: 15, font: 'Arial' }),
                  new TextRun({ text: 'Aseguramiento de la Calidad   |   ', size: 15, font: 'Arial' }),
                  new TextRun({ text: 'Aprobado por: ', bold: true, size: 15, font: 'Arial' }),
                  new TextRun({ text: 'COMITÉ DE APROBACIÓN', size: 15, font: 'Arial' }),
                ],
              }),
            ],
          }),
        ],
      }),
    ],
  });

  const idTable = new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    rows: [
      makeHeaderBar('1. Identificación del Cargo'),
      new TableRow({
        children: [
          new TableCell({ borders: cellBorder, width: { size: 18, type: WidthType.PERCENTAGE }, shading: { type: ShadingType.CLEAR, fill: 'F8FAFC' }, children: [new Paragraph({ children: [new TextRun({ text: 'Unidad:', bold: true, size: 18, font: 'Arial' })] })] }),
          new TableCell({ borders: cellBorder, width: { size: 34, type: WidthType.PERCENTAGE }, children: [new Paragraph({ children: [new TextRun({ text: dc.gerenciaName, size: 18, font: 'Arial' })] })] }),
          new TableCell({ borders: cellBorder, width: { size: 18, type: WidthType.PERCENTAGE }, shading: { type: ShadingType.CLEAR, fill: 'F8FAFC' }, children: [new Paragraph({ children: [new TextRun({ text: 'Código:', bold: true, size: 18, font: 'Arial' })] })] }),
          new TableCell({ borders: cellBorder, width: { size: 30, type: WidthType.PERCENTAGE }, children: [new Paragraph({ children: [new TextRun({ text: dc.sgiCode, bold: true, size: 18, font: 'Arial' })] })] }),
        ],
      }),
      new TableRow({
        children: [
          new TableCell({ borders: cellBorder, shading: { type: ShadingType.CLEAR, fill: 'F8FAFC' }, children: [new Paragraph({ children: [new TextRun({ text: 'Cargo:', bold: true, size: 18, font: 'Arial' })] })] }),
          new TableCell({ borders: cellBorder, children: [new Paragraph({ children: [new TextRun({ text: dc.title, bold: true, size: 18, font: 'Arial' })] })] }),
          new TableCell({ borders: cellBorder, shading: { type: ShadingType.CLEAR, fill: 'F8FAFC' }, children: [new Paragraph({ children: [new TextRun({ text: 'Suplente:', bold: true, size: 18, font: 'Arial' })] })] }),
          new TableCell({ borders: cellBorder, children: [new Paragraph({ children: [new TextRun({ text: dc.suplente ?? 'No Aplica', size: 18, font: 'Arial' })] })] }),
        ],
      }),
      new TableRow({
        children: [
          new TableCell({ borders: cellBorder, shading: { type: ShadingType.CLEAR, fill: 'F8FAFC' }, children: [new Paragraph({ children: [new TextRun({ text: 'Localización:', bold: true, size: 18, font: 'Arial' })] })] }),
          new TableCell({ borders: cellBorder, children: [new Paragraph({ children: [new TextRun({ text: dc.sede, size: 18, font: 'Arial' })] })] }),
          new TableCell({ borders: cellBorder, shading: { type: ShadingType.CLEAR, fill: 'F8FAFC' }, children: [new Paragraph({ children: [new TextRun({ text: 'Reporta a:', bold: true, size: 18, font: 'Arial' })] })] }),
          new TableCell({ borders: cellBorder, children: [new Paragraph({ children: [new TextRun({ text: dc.reportsTo, size: 18, font: 'Arial' })] })] }),
        ],
      }),
    ],
  });

  const finalidadesRows: TableRow[] = [
    new TableRow({
      children: [
        new TableCell({
          columnSpan: 2,
          borders: cellBorder,
          shading: { type: ShadingType.CLEAR, fill: '001B71' },
          children: [new Paragraph({ spacing: { before: 50, after: 50 }, children: [new TextRun({ text: '  3. FINALIDADES', bold: true, color: 'FFFFFF', size: 20, font: 'Arial' })] })],
        }),
      ],
    }),
    new TableRow({
      children: [
        new TableCell({
          borders: cellBorder,
          width: { size: 55, type: WidthType.PERCENTAGE },
          shading: { type: ShadingType.CLEAR, fill: 'EFF6FF' },
          children: [new Paragraph({ alignment: AlignmentType.CENTER, children: [new TextRun({ text: 'ACCIÓN Y FUNCIÓN (¿Qué Hace?)', bold: true, color: '001B71', size: 18, font: 'Arial' })] })],
        }),
        new TableCell({
          borders: cellBorder,
          width: { size: 45, type: WidthType.PERCENTAGE },
          shading: { type: ShadingType.CLEAR, fill: 'EFF6FF' },
          children: [new Paragraph({ alignment: AlignmentType.CENTER, children: [new TextRun({ text: 'RESULTADO (¿Para Qué Lo Hace?)', bold: true, color: '001B71', size: 18, font: 'Arial' })] })],
        }),
      ],
    }),
    ...dc.finalidades.map(
      (f) =>
        new TableRow({
          children: [
            new TableCell({ borders: cellBorder, children: [new Paragraph({ spacing: { before: 40, after: 40 }, children: [new TextRun({ text: f.accionFuncion, size: 18, font: 'Arial' })] })] }),
            new TableCell({ borders: cellBorder, children: [new Paragraph({ spacing: { before: 40, after: 40 }, children: [new TextRun({ text: f.resultado, size: 18, font: 'Arial' })] })] }),
          ],
        })
    ),
  ];

  const subP = (label: string, text?: string): Paragraph =>
    new Paragraph({
      spacing: { before: 70, after: 60 },
      children: [
        new TextRun({ text: `${label}: `, bold: true, color: '001B71', size: 18, font: 'Arial' }),
        new TextRun({ text: text || 'No Aplica.', size: 18, font: 'Arial' }),
      ],
    });

  const latestEmpSig = dc.collaboratorSignatures[dc.collaboratorSignatures.length - 1];
  const approvalTable = new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    rows: [
      new TableRow({
        children: ['Elaborado por:', 'Revisado y Aprobado por:', 'Ocupante:'].map(
          (lbl) =>
            new TableCell({
              borders: cellBorder,
              width: { size: 33.3, type: WidthType.PERCENTAGE },
              shading: { type: ShadingType.CLEAR, fill: 'F1F5F9' },
              children: [new Paragraph({ alignment: AlignmentType.CENTER, children: [new TextRun({ text: lbl, bold: true, size: 18, font: 'Arial' })] })],
            })
        ),
      }),
      new TableRow({
        children: [
          new TableCell({
            borders: cellBorder,
            children: [
              new Paragraph({ spacing: { before: 120 }, children: [new TextRun({ text: `Nombre: ${dc.elaboratedBy}`, size: 17, font: 'Arial' })] }),
              new Paragraph({ children: [new TextRun({ text: `Fecha: ${dc.createdAt}`, size: 17, font: 'Arial' })] }),
            ],
          }),
          new TableCell({
            borders: cellBorder,
            children: [
              new Paragraph({ spacing: { before: 120 }, children: [new TextRun({ text: `Nombre: ${dc.managerValidation.validatedBy ?? 'Pendiente'}`, size: 17, font: 'Arial' })] }),
              new Paragraph({ children: [new TextRun({ text: `Fecha: ${dc.managerValidation.validatedAt ? new Date(dc.managerValidation.validatedAt).toLocaleDateString('es-VE') : '___/___/_____'}`, size: 17, font: 'Arial' })] }),
            ],
          }),
          new TableCell({
            borders: cellBorder,
            children: [
              new Paragraph({ spacing: { before: 120 }, children: [new TextRun({ text: `Nombre: ${latestEmpSig ? latestEmpSig.employeeName : 'Pendiente firma'}`, size: 17, font: 'Arial' })] }),
              new Paragraph({ children: [new TextRun({ text: `Fecha: ${latestEmpSig ? new Date(latestEmpSig.signedAt).toLocaleDateString('es-VE') : '___/___/_____'}`, size: 17, font: 'Arial' })] }),
            ],
          }),
        ],
      }),
    ],
  });

  const spacer = () => new Paragraph({ spacing: { before: 110 } });

  const doc = new Document({
    sections: [
      {
        properties: {},
        children: [
          headerTable,
          spacer(),
          idTable,
          spacer(),
          makeBoxSection('2. Propósito General', [new Paragraph({ spacing: { before: 60, after: 60 }, children: [new TextRun({ text: dc.purpose, size: 18, font: 'Arial' })] })]),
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
          makeBoxSection('5. Relaciones', [
            subP('5.1 INTERNAS', dc.relaciones.internas),
            subP('5.2 EXTERNAS', dc.relaciones.externas),
          ]),
          spacer(),
          makeBoxSection('6. Perfil del Cargo', [
            subP('6.1 NIVEL EDUCATIVO', dc.perfil.nivelEducativo),
            subP('6.2 EXPERIENCIA (EN AÑOS)', dc.perfil.experiencia),
            subP('6.3 CONOCIMIENTOS', dc.perfil.conocimientos),
            subP('6.4 HABILIDADES', dc.perfil.habilidades),
          ]),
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
  const pdf = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'letter' });
  const pageW = pdf.internal.pageSize.getWidth();
  const margin = 14;
  const contentW = pageW - margin * 2;
  let y = 12;

  const ensureSpace = (needed = 18) => {
    if (y + needed > 260) {
      pdf.addPage();
      y = 16;
    }
  };

  pdf.setDrawColor(148, 163, 184);
  pdf.rect(margin, y, contentW, 24);
  pdf.line(margin + 48, y, margin + 48, y + 18);
  pdf.line(margin + contentW - 56, y, margin + contentW - 56, y + 18);
  pdf.line(margin, y + 18, margin + contentW, y + 18);

  if (logoDataUrl) {
    pdf.addImage(logoDataUrl, 'PNG', margin + 4, y + 4.5, 40, 9.5);
  }

  pdf.setTextColor(0, 27, 113);
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(11);
  pdf.text('DESCRIPCIÓN DE CARGOS', margin + 48 + (contentW - 104) / 2, y + 7.5, { align: 'center' });
  pdf.setTextColor(15, 23, 42);
  pdf.setFontSize(9.5);
  const titleSplit = pdf.splitTextToSize(dc.title, contentW - 110);
  pdf.text(titleSplit[0] ?? '', margin + 48 + (contentW - 104) / 2, y + 13.5, { align: 'center' });

  pdf.setFontSize(7.5);
  pdf.text(`Formato: ${dc.formatCode ?? 'E-G-GH-015#1 v.1'}`, margin + contentW - 54, y + 5.5);
  pdf.setFont('helvetica', 'bold');
  pdf.text(`Código: ${dc.sgiCode}`, margin + contentW - 54, y + 10.5);
  pdf.setFont('helvetica', 'normal');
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

  const drawBand = (heading: string) => {
    ensureSpace(14);
    pdf.setFillColor(0, 27, 113);
    pdf.rect(margin, y, contentW, 6.5, 'F');
    pdf.setTextColor(255, 255, 255);
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(9);
    pdf.text(heading.toUpperCase(), margin + 3, y + 4.5);
    y += 8.5;
  };

  drawBand('1. Identificación del Cargo');
  pdf.setFillColor(248, 250, 252);
  pdf.setDrawColor(203, 213, 225);
  pdf.rect(margin, y - 2, contentW, 20, 'FD');
  pdf.setTextColor(15, 23, 42);
  pdf.setFont('helvetica', 'normal');
  pdf.setFontSize(8.5);
  pdf.text(`Unidad: ${dc.gerenciaName}`, margin + 3, y + 3);
  pdf.text(`Código: ${dc.sgiCode}`, margin + contentW / 2 + 3, y + 3);
  pdf.text(`Cargo: ${dc.title}`, margin + 3, y + 9);
  pdf.text(`Suplente: ${dc.suplente ?? 'No Aplica'}`, margin + contentW / 2 + 3, y + 9);
  pdf.text(`Localización: ${dc.sede}`, margin + 3, y + 15);
  pdf.text(`Reporta a: ${dc.reportsTo}`, margin + contentW / 2 + 3, y + 15);
  y += 22;

  drawBand('2. Propósito General');
  pdf.setTextColor(15, 23, 42);
  pdf.setFont('helvetica', 'normal');
  pdf.setFontSize(8.8);
  const pLines = pdf.splitTextToSize(dc.purpose || '—', contentW - 4);
  pdf.text(pLines, margin + 2, y + 1);
  y += pLines.length * 4.4 + 4;

  drawBand('3. Finalidades');
  const col1W = contentW * 0.56;
  const col2W = contentW - col1W;
  pdf.setFillColor(239, 246, 255);
  pdf.rect(margin, y - 2, contentW, 6.5, 'FD');
  pdf.setTextColor(0, 27, 113);
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(8.2);
  pdf.text('ACCIÓN Y FUNCIÓN (¿Qué Hace?)', margin + 3, y + 2.2);
  pdf.text('RESULTADO (¿Para Qué Lo Hace?)', margin + col1W + 3, y + 2.2);
  y += 5;

  pdf.setFont('helvetica', 'normal');
  pdf.setTextColor(15, 23, 42);
  pdf.setFontSize(8.2);
  for (const f of dc.finalidades) {
    const l1 = pdf.splitTextToSize(f.accionFuncion, col1W - 5);
    const l2 = pdf.splitTextToSize(f.resultado, col2W - 5);
    const rowH = Math.max(l1.length, l2.length) * 4 + 3.5;
    ensureSpace(rowH + 4);
    pdf.setDrawColor(203, 213, 225);
    pdf.rect(margin, y, col1W, rowH);
    pdf.rect(margin + col1W, y, col2W, rowH);
    pdf.text(l1, margin + 2.5, y + 4);
    pdf.text(l2, margin + col1W + 2.5, y + 4);
    y += rowH;
  }
  y += 4;

  const drawSubList = (heading: string, items: Array<[string, string | undefined]>) => {
    drawBand(heading);
    pdf.setFontSize(8.5);
    for (const [label, val] of items) {
      const wrapped = pdf.splitTextToSize(`${label}: ${val || 'No Aplica.'}`, contentW - 4);
      ensureSpace(wrapped.length * 4.2 + 3);
      pdf.setTextColor(15, 23, 42);
      pdf.setFont('helvetica', 'normal');
      pdf.text(wrapped, margin + 2, y + 1);
      y += wrapped.length * 4.2 + 2;
    }
    y += 2;
  };

  drawSubList('4. Naturaleza y Alcance', [
    ['4.1 ENTORNO', dc.naturalezaAlcance.entorno],
    ['4.2 ACTIVIDADES', dc.naturalezaAlcance.actividades],
    ['4.3 AUTORIDAD Y AUTONOMÍA', dc.naturalezaAlcance.autoridadAutonomia],
    ['4.4 DIMENSIÓN', dc.naturalezaAlcance.dimension],
    ['4.5 ORGANIZACIÓN', dc.naturalezaAlcance.organizacion],
    ['4.6 OTROS ROLES', dc.naturalezaAlcance.otrosRoles],
  ]);

  drawSubList('5. Relaciones', [
    ['5.1 INTERNAS', dc.relaciones.internas],
    ['5.2 EXTERNAS', dc.relaciones.externas],
  ]);

  drawSubList('6. Perfil del Cargo', [
    ['6.1 NIVEL EDUCATIVO', dc.perfil.nivelEducativo],
    ['6.2 EXPERIENCIA (EN AÑOS)', dc.perfil.experiencia],
    ['6.3 CONOCIMIENTOS', dc.perfil.conocimientos],
    ['6.4 HABILIDADES', dc.perfil.habilidades],
  ]);

  ensureSpace(26);
  const boxW = contentW / 3;
  const latestEmp = dc.collaboratorSignatures[dc.collaboratorSignatures.length - 1];
  const cols: Array<[string, string, string]> = [
    ['Elaborado por:', dc.elaboratedBy, dc.createdAt],
    [
      'Revisado y Aprobado por:',
      dc.managerValidation.validatedBy ?? 'Pendiente',
      dc.managerValidation.validatedAt ? new Date(dc.managerValidation.validatedAt).toLocaleDateString('es-VE') : 'Pendiente',
    ],
    [
      'Ocupante:',
      latestEmp ? latestEmp.employeeName : 'Pendiente firma',
      latestEmp ? `${new Date(latestEmp.signedAt).toLocaleDateString('es-VE')} (${latestEmp.hash})` : 'Pendiente',
    ],
  ];
  cols.forEach(([hdr, nm, dt], idx) => {
    const bx = margin + idx * boxW;
    pdf.setDrawColor(148, 163, 184);
    pdf.setFillColor(241, 245, 249);
    pdf.rect(bx, y, boxW, 6.5, 'FD');
    pdf.rect(bx, y + 6.5, boxW, 15);
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(8);
    pdf.setTextColor(0, 27, 113);
    pdf.text(hdr, bx + boxW / 2, y + 4.4, { align: 'center' });
    pdf.setFont('helvetica', 'normal');
    pdf.setTextColor(15, 23, 42);
    pdf.setFontSize(7.6);
    const nSplit = pdf.splitTextToSize(`Nombre: ${nm}`, boxW - 4);
    pdf.text(nSplit, bx + 2, y + 11.5);
    pdf.text(`Fecha: ${dt}`, bx + 2, y + 19);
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
}

const PALETTE_THEMES: Record<
  OrgPalette,
  { header: string; accent: string; nodeBorder: string; topFill: string; topText: string; bg: string }
> = {
  institucional: { header: '#001B71', accent: '#78BE20', nodeBorder: '#CBD5E1', topFill: '#001B71', topText: '#FFFFFF', bg: '#F8FAFC' },
  clinico: { header: '#0D9488', accent: '#001B71', nodeBorder: '#99F6E4', topFill: '#0D9488', topText: '#FFFFFF', bg: '#F0FDFA' },
  ejecutivo: { header: '#1E293B', accent: '#0F4C81', nodeBorder: '#CBD5E1', topFill: '#1E293B', topText: '#FFFFFF', bg: '#F8FAFC' },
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

  const nodeW = 244;
  const nodeH = 88;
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

function getNodeSubline(p: Position, occ: Employee[], viewMode: OrgViewMode): string {
  const isTop = isManagerialLevel(p.level);
  if (viewMode === 'title_count') {
    return occ.length === 0 ? 'VACANTE (0 ocupantes)' : `${occ.length} ocupante${occ.length === 1 ? '' : 's'}`;
  }
  if (viewMode === 'hybrid_gerencial') {
    return isTop
      ? occ.length
        ? occ[0].fullName
        : 'VACANTE'
      : occ.length === 0
      ? 'VACANTE (0 ocupantes)'
      : `${occ.length} ocupante${occ.length === 1 ? '' : 's'}`;
  }
  return '';
}

async function renderOrgChartToCanvas(params: OrgChartExportParams): Promise<HTMLCanvasElement> {
  const { gerencia, positions, employees, viewMode, palette } = params;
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
    `Laboratorios La Santé C.A. · ${gerencia?.sede ?? 'Caracas, Venezuela'} · Procedimiento P-G-GH-013 v.3`,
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
      ctx.setLineDash(k.isAdvisory ? [6, 4] : []);
      ctx.beginPath();
      ctx.moveTo(kPos.x + nodeW / 2, midY);
      ctx.lineTo(kPos.x + nodeW / 2, kPos.y);
      ctx.stroke();
    }
  }
  ctx.setLineDash([]);

  const drawWrapped = (text: string, x: number, y: number, maxW: number, lineH: number, maxLines = 2) => {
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
          ctx.fillText(rest.length > 34 ? `${rest.slice(0, 32)}…` : rest, x, y + lineCount * lineH);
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
    ctx.strokeStyle = p.isAdvisory ? '#0D9488' : isTop ? colors.topFill : colors.nodeBorder;
    ctx.lineWidth = p.isAdvisory ? 2 : 1.5;
    ctx.setLineDash(p.isAdvisory ? [5, 3] : []);
    ctx.beginPath();
    ctx.roundRect(pos.x - extraW / 2, pos.y, nodeW + extraW, nodeH, 8);
    ctx.fill();
    ctx.stroke();
    ctx.setLineDash([]);

    if (!isTop) {
      ctx.fillStyle = occ.length === 0 ? '#DC2626' : colors.accent;
      ctx.fillRect(pos.x, pos.y, nodeW, 4.5);
    }

    ctx.fillStyle = isTop ? '#CBD5E1' : '#64748B';
    ctx.font = 'bold 9.5px Arial, sans-serif';
    ctx.fillText(`${p.code} · ${p.level.toUpperCase()}${p.isAdvisory ? ' (ASESORÍA)' : ''}`, pos.x + 12, pos.y + 19);

    ctx.fillStyle = isTop ? colors.topText : '#0F172A';
    ctx.font = isTop ? 'bold 13px Arial, sans-serif' : 'bold 12px Arial, sans-serif';
    drawWrapped(p.title, pos.x + 12, pos.y + 37, nodeW - 24, 15, 2);

    const subline = getNodeSubline(p, occ, viewMode);
    if (subline) {
      ctx.fillStyle = occ.length === 0 ? (isTop ? '#FCA5A5' : '#DC2626') : isTop ? '#BBF7D0' : '#001B71';
      ctx.font = 'bold 11px Arial, sans-serif';
      ctx.fillText(subline.slice(0, 34), pos.x + 12, pos.y + 75);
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
  const { gerencia, positions, employees, viewMode, palette } = params;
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
      linesSvg.push(`<line x1="${kPos.x + nodeW / 2}" y1="${midY}" x2="${kPos.x + nodeW / 2}" y2="${kPos.y}" stroke="#64748B" stroke-width="1.8"${dash} />`);
    }
  }

  const nodesSvg = positions
    .map((p) => {
      const pos = coords.get(p.id);
      if (!pos) return '';
      const occ = employees.filter((e) => e.positionId === p.id);
      const isTop = isManagerialLevel(p.level);
      const subline = getNodeSubline(p, occ, viewMode);
      const fill = isTop ? colors.topFill : '#FFFFFF';
      const stroke = p.isAdvisory ? '#0D9488' : isTop ? colors.topFill : colors.nodeBorder;
      const dash = p.isAdvisory ? ' stroke-dasharray="5,3"' : '';
      const titleText = p.title.length > 34 ? `${p.title.slice(0, 32)}…` : p.title;
      return `<g>
        <rect x="${pos.x}" y="${pos.y}" width="${nodeW}" height="${nodeH}" rx="8" fill="${fill}" stroke="${stroke}" stroke-width="${p.isAdvisory ? 2 : 1.5}"${dash} />
        ${!isTop ? `<rect x="${pos.x}" y="${pos.y}" width="${nodeW}" height="4.5" fill="${occ.length === 0 ? '#DC2626' : colors.accent}" />` : ''}
        <text x="${pos.x + 12}" y="${pos.y + 20}" font-family="Arial, sans-serif" font-size="9.5" font-weight="700" fill="${isTop ? '#CBD5E1' : '#64748B'}">${esc(p.code)} · ${esc(p.level.toUpperCase())}</text>
        <text x="${pos.x + 12}" y="${pos.y + 44}" font-family="Arial, sans-serif" font-size="12" font-weight="700" fill="${isTop ? '#FFFFFF' : '#0F172A'}">${esc(titleText)}</text>
        ${subline ? `<text x="${pos.x + 12}" y="${pos.y + 72}" font-family="Arial, sans-serif" font-size="11" font-weight="700" fill="${occ.length === 0 ? (isTop ? '#FCA5A5' : '#DC2626') : isTop ? '#BBF7D0' : '#001B71'}">${esc(subline.slice(0, 34))}</text>` : ''}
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

export async function exportOrgChartAsVisualPdf(params: OrgChartExportParams, permissions: RolePermissions): Promise<void> {
  assertDownloadAllowed(permissions);
  const canvas = await renderOrgChartToCanvas(params);
  const imgData = canvas.toDataURL('image/png');
  const pdf = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'letter' });
  const pageW = pdf.internal.pageSize.getWidth();
  const pageH = pdf.internal.pageSize.getHeight();
  const margin = 8;
  const maxW = pageW - margin * 2;
  const maxH = pageH - margin * 2;
  const ratio = Math.min(maxW / canvas.width, maxH / canvas.height);
  const drawW = canvas.width * ratio;
  const drawH = canvas.height * ratio;
  pdf.addImage(imgData, 'PNG', (pageW - drawW) / 2, (pageH - drawH) / 2, drawW, drawH);
  pdf.save(`Organigrama_Diagrama_${params.gerencia?.fullCode ?? 'O-GG-CORPORATIVO'}.pdf`);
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
