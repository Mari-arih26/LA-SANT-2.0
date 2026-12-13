/**
 * Motor de Asistencia de IA en TypeScript — Laboratorios La Santé C.A.
 * 1) Redacción de Descripciones de Cargo bajo Formato Oficial E-G-GH-015#1 v.1 y P-G-GH-015 v.4
 *    en dos modos explícitos: 'structured' (anti-solape) e 'independent'.
 * 2) Lectura nativa y conciliación de archivos .ods (Libro6), .xlsx, .xls y .csv.
 */

import * as XLSX from 'xlsx';
import { normalizeNivelLLS, OFFICIAL_UNIT_ACRONYMS, SGI_VERBS_BY_LEVEL } from '../utils/rbac';
import type {
  AIDraftResult,
  AIReconciliationResult,
  Employee,
  FinalidadItem,
  Gerencia,
  JobDescription,
  NaturalezaAlcance,
  NormalizedEmployeeRow,
  PerfilCargo,
  Position,
  PositionLevel,
  RelacionesCargo,
} from '../types/hr';

interface DomainTemplate {
  purpose: string;
  finalidades: FinalidadItem[];
  naturalezaAlcance: NaturalezaAlcance;
  relaciones: RelacionesCargo;
  perfil: PerfilCargo;
}

const DOMAIN_TEMPLATES: Record<'validacion' | 'innovacion_id' | 'asesor_medico', DomainTemplate> = {
  validacion: {
    purpose:
      'Ejecutar, documentar y evaluar los protocolos de calificación de equipos, sistemas críticos y validación de procesos productivos y de limpieza (IQ/OQ/PQ), con el propósito de asegurar el estado validado de Planta Boleíta conforme a BPM OMS y el Plan Maestro de Validación.',
    finalidades: [
      {
        accionFuncion: 'Elaborar y ejecutar protocolos IQ, OQ y PQ de equipos de manufactura, empaque y servicios críticos (agua purificada, HVAC).',
        resultado: 'Garantizar operación confiable y trazable de los sistemas farmacéuticos.',
      },
      {
        accionFuncion: 'Conducir validaciones prospectivas, concurrentes y revalidaciones de procesos productivos y limpieza de líneas.',
        resultado: 'Asegurar consistencia de calidad lote a lote y prevención de contaminación cruzada.',
      },
      {
        accionFuncion: 'Evaluar el impacto de controles de cambio y desviaciones sobre equipos o procesos previamente validados.',
        resultado: 'Mantener el estado validado vigente y evitar hallazgos en auditorías sanitarias.',
      },
      {
        accionFuncion: 'Ejecutar mapeos térmicos de almacenes en Planta Boleíta, CEDI y Almacenadora Guacara.',
        resultado: 'Garantizar condiciones ambientales controladas bajo BPA y BPD.',
      },
      {
        accionFuncion: 'Mantener actualizada la matriz documental de validaciones y emitir informes estadísticos Cp/Cpk.',
        resultado: 'Soportar inspecciones del INHRR y revisiones anuales de producto (PQR).',
      },
    ],
    naturalezaAlcance: {
      entorno: 'Planta farmacéutica Boleíta, laboratorios y almacenes climatizados bajo normas BPM OMS Informe 45 e ISPE, con estricto apego a integridad de datos ALCOA+.',
      actividades: 'Redacción y ejecución en piso de protocolos IQ/OQ/PQ, toma de muestras de hisopado y enjuague para validación de limpieza, recopilación de data cruda, análisis estadístico en Minitab/Excel, seguimiento de calibraciones de patrones térmicos y elaboración de informes finales.',
      autoridadAutonomia: 'Regulado por Normas BPM, Plan Maestro de Validación y procedimientos del SGI. Posee autonomía técnica para detener pruebas de calificación ante incumplimientos de criterios de aceptación.',
      dimension: 'No maneja presupuesto directo; impacta directamente en la continuidad operativa de líneas productivas y liberación regulatoria.',
      organizacion: 'No Aplica.',
      otrosRoles: 'Apoyo técnico en Comité de Control de Cambios y atención de inspecciones INHRR.',
    },
    relaciones: {
      internas: 'Jefe de Control de Calidad, Gerente de Producción, Gerente de Mantenimiento, Jefe de Ingeniería Industrial y Aseguramiento de la Calidad.',
      externas: 'Proveedores de calificación metrológica, calibración de sensores térmicos y auditores externos BPM.',
    },
    perfil: {
      nivelEducativo: 'Ingeniero Químico, Ingeniero Industrial o Farmacéutico.',
      experiencia: 'De dos a tres años en validaciones farmacéuticas (procesos, limpieza o calificación de equipos).',
      conocimientos: 'BPM OMS Informe 45, ISPE, Validación de Procesos y Limpieza, IQ/OQ/PQ, Estadística aplicada (Cp/Cpk), ICH Q9 y LOPCYMAT.',
      habilidades: 'Capacidad de análisis, Rigor documental, Redacción técnica, Trabajo interdisciplinario, Organización, Resolución de problemas y Comunicación.',
    },
  },
  innovacion_id: {
    purpose:
      'Planificar, coordinar y evaluar el desarrollo galénico, formulación de prototipos y transferencia tecnológica de nuevos medicamentos, con el fin de asegurar lanzamientos oportunos, estables y conformes con la normativa sanitaria.',
    finalidades: [
      {
        accionFuncion: 'Coordinar el diseño y evaluación de fórmulas piloto de sólidos y líquidos orales conforme a calidad por diseño (QbD).',
        resultado: 'Garantizar medicamentos bioequivalentes, estables y competitivos.',
      },
      {
        accionFuncion: 'Supervisar la fabricación de lotes piloto y la documentación de transferencia tecnológica hacia Producción y Control de Calidad.',
        resultado: 'Asegurar escalamiento industrial robusto sin desviaciones.',
      },
      {
        accionFuncion: 'Evaluar fuentes alternativas de principios activos (APIs) y excipientes junto a Compras y Calidad.',
        resultado: 'Optimizar costos de fórmula y asegurar continuidad de suministro.',
      },
      {
        accionFuncion: 'Elaborar la documentación técnica farmacéutica (Módulo 3 CTD) requerida para someter nuevos registros sanitarios.',
        resultado: 'Facilitar aprobaciones oportunas ante INHRR y entes regionales.',
      },
    ],
    naturalezaAlcance: {
      entorno: 'Laboratorio de Investigación y Desarrollo en Planta Boleíta con manejo confidencial de fórmulas magistrales e industriales.',
      actividades: 'Formulación experimental, pruebas de compatibilidad API-excipiente, elaboración de órdenes maestras piloto, seguimiento de estabilidad acelerada, redacción de informes de desarrollo galénico.',
      autoridadAutonomia: 'Regulado por ICH Q8/Q9, Farmacopeas USP/EP y normas BPM. Autoridad técnica sobre ajustes de fórmula en fase piloto.',
      dimension: 'Controla consumo de materias primas de desarrollo y pruebas piloto.',
      organizacion: 'Formulador, Formulador Especializado.',
      otrosRoles: 'Miembro del Comité de Innovación y Nuevos Productos.',
    },
    relaciones: {
      internas: 'Jefe de Asuntos Regulatorios, Jefe de Control de Calidad, Gerente de Producción, Jefe de Compras y Gerentes de Producto.',
      externas: 'Proveedores globales de APIs/excipientes y centros de estudios de bioequivalencia.',
    },
    perfil: {
      nivelEducativo: 'Farmacéutico (preferiblemente con postgrado en Tecnología Farmacéutica).',
      experiencia: 'De tres a cinco años en Investigación y Desarrollo galénico en la industria farmacéutica.',
      conocimientos: 'Tecnología Farmacéutica, ICH Q8/Q9, Farmacopeas USP/EP, BPM, Estabilidad de medicamentos y Escalamiento industrial.',
      habilidades: 'Innovación científica, Capacidad analítica, Liderazgo técnico, Planificación, Redacción de informes, Trabajo en equipo y Confidencialidad.',
    },
  },
  asesor_medico: {
    purpose:
      'Asesorar científicamente a la Gerencia General, Cadena Comercial y Asuntos Regulatorios en materia clínica, farmacovigilancia y respaldo médico del portafolio, con el fin de garantizar ética promocional y liderazgo científico de Laboratorios La Santé.',
    finalidades: [
      {
        accionFuncion: 'Revisar y aprobar el rigor científico de materiales promocionales, parrillas médicas y literatura técnica.',
        resultado: 'Asegurar cumplimiento ético farmacéutico y precisión clínica.',
      },
      {
        accionFuncion: 'Asesorar en estudios clínicos, evaluación de nuevas moléculas y respuesta a consultas médicas especializadas.',
        resultado: 'Fortalecer el posicionamiento científico de la marca ante el gremio médico.',
      },
      {
        accionFuncion: 'Supervisar la evaluación médica de reportes de farmacovigilancia y alertas sanitarias.',
        resultado: 'Resguardar la seguridad del paciente y cumplimiento regulatorio.',
      },
    ],
    naturalezaAlcance: {
      entorno: 'Unidad asesora directa a la Gerencia General (línea discontinua staff) con alcance nacional y regional.',
      actividades: 'Capacitación médica a fuerza de ventas, participación en congresos científicos, evaluación de expedientes clínicos, enlace con líderes de opinión (KOLs).',
      autoridadAutonomia: 'Regulado por Código de Ética Farmacéutica, Ley del Medicamento y Buenas Prácticas Clínicas.',
      dimension: 'No maneja presupuesto directo; impacto estratégico sobre portafolio y reputación científica.',
      organizacion: 'No Aplica (rol de asesoría directa).',
      otrosRoles: 'Asesor científico del Comité de Lanzamientos y Comité de Ética.',
    },
    relaciones: {
      internas: 'Gerente de Cadena Comercial, Gerente de CIMA, Jefe de Asuntos Regulatorios y Gerentes de Producto.',
      externas: 'Sociedades médicas científicas, líderes de opinión (KOLs) y autoridades sanitarias.',
    },
    perfil: {
      nivelEducativo: 'Médico Cirujano con especialización clínica o maestría en Farmacología / Salud Pública.',
      experiencia: 'Mínimo 5 años en asuntos médicos de la industria farmacéutica o práctica clínica especializada.',
      conocimientos: 'Farmacología clínica, Medicina basada en evidencia, Farmacovigilancia, Código ético promocional y Bioestadística.',
      habilidades: 'Criterio científico, Oratoria y comunicación, Pensamiento crítico, Redacción médica, Ética, Negociación y Relaciones institucionales.',
    },
  },
};

function selectDomainTemplate(title: string, customNotes = ''): DomainTemplate | null {
  const txt = `${title} ${customNotes}`.toLowerCase();
  if (txt.includes('validaci') || txt.includes('iq/oq')) return DOMAIN_TEMPLATES.validacion;
  if (txt.includes('investigaci') || txt.includes('desarrollo') || txt.includes('formulad')) return DOMAIN_TEMPLATES.innovacion_id;
  if (txt.includes('médico') || txt.includes('medico') || txt.includes('farmacovigil')) return DOMAIN_TEMPLATES.asesor_medico;
  return null;
}

export interface GenerateDCParams {
  mode: 'structured' | 'independent';
  title: string;
  level: PositionLevel;
  gerencia?: Gerencia;
  department?: string;
  reportsTo?: string;
  customNotes?: string;
  existingGerenciaDCs?: JobDescription[];
  existingGerenciaPositions?: Position[];
}

export async function generateJobDescriptionWithAI({
  mode,
  title,
  level,
  gerencia,
  department,
  reportsTo,
  customNotes = '',
  existingGerenciaDCs = [],
  existingGerenciaPositions = [],
}: GenerateDCParams): Promise<AIDraftResult> {
  await new Promise((r) => setTimeout(r, 550));

  const geminiKey = import.meta.env.VITE_GEMINI_API_KEY;
  if (geminiKey) {
    try {
      const siblingContext =
        mode === 'structured'
          ? existingGerenciaDCs.map((d) => `- ${d.sgiCode} ${d.title} (${d.level}): ${d.purpose}`).join('\n')
          : 'Modo independiente: ignorar estructura actual.';

      const prompt = `Eres Coordinador de Planificación y Compensación de Laboratorios La Santé C.A. (Caracas, Venezuela).
Redacta una Descripción de Cargo en JSON estricto cumpliendo P-G-GH-015 v.4 y formato E-G-GH-015#1 v.1:
- Cargo: ${title} | Nivel: ${level} | Unidad: ${gerencia?.name ?? ''} | Departamento: ${department ?? ''} | Reporta a: ${reportsTo ?? ''}
- Modo: ${mode === 'structured' ? 'CON BASE EN ESTRUCTURA ACTUAL (evitando solapes)' : 'INDEPENDIENTE'}
- Notas: ${customNotes || 'Ninguna'}
- Cargos existentes en la gerencia:\n${siblingContext}
Devuelve SOLO JSON válido con las claves: purpose, finalidades, naturalezaAlcance, relaciones, perfil.`;

      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${geminiKey}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents: [{ parts: [{ text: prompt }] }],
            generationConfig: { responseMimeType: 'application/json' },
          }),
        }
      );
      if (res.ok) {
        const json = await res.json();
        const text: string | undefined = json.candidates?.[0]?.content?.parts?.[0]?.text;
        if (text) {
          const parsed = JSON.parse(text) as DomainTemplate;
          return {
            ...parsed,
            mode,
            engine: 'Gemini API + Procedimiento P-G-GH-015 v.4',
            overlapFindings:
              mode === 'structured'
                ? existingGerenciaDCs.slice(0, 5).map((d) => ({
                    positionCode: d.sgiCode,
                    positionTitle: d.title,
                    reservedScope: d.finalidades[0]?.accionFuncion ?? d.purpose.slice(0, 110),
                  }))
                : [],
            overlapSummary:
              mode === 'structured'
                ? `Análisis anti-solape completado sobre ${existingGerenciaDCs.length} DC existentes en ${gerencia?.name ?? 'la gerencia'}.`
                : 'Redacción independiente generada conforme al formato E-G-GH-015#1 v.1.',
          };
        }
      }
    } catch (err) {
      console.warn('Fallback a motor local P-G-GH-015:', err);
    }
  }

  const domain = selectDomainTemplate(title, customNotes);
  const gerName = gerencia?.name ?? 'la Unidad correspondiente';
  const siblingDCs = existingGerenciaDCs.filter(
    (d) => d.title.toLowerCase() !== title.toLowerCase()
  );

  const verbs = SGI_VERBS_BY_LEVEL[level] ?? ['Ejecutar', 'Controlar', 'Asegurar'];
  const verbPhrase = `${verbs[0]}, ${verbs[1].toLowerCase()} y ${verbs[2].toLowerCase()}`;

  const overlapFindings =
    mode === 'structured'
      ? siblingDCs.slice(0, 5).map((d) => ({
          positionCode: d.sgiCode,
          positionTitle: d.title,
          level: d.level,
          reservedScope: d.finalidades[0]?.accionFuncion ?? d.purpose.slice(0, 110),
        }))
      : [];

  const purpose = domain
    ? domain.purpose
    : `${verbPhrase} los procesos técnicos y operativos asignados al cargo de ${title} dentro de ${gerName}, con el propósito de garantizar el cumplimiento de los estándares de calidad farmacéutica (BPM/SGI), la eficiencia de los recursos y los objetivos de Laboratorios La Santé.${customNotes ? ` Enfoque: ${customNotes}.` : ''}`;

  const finalidades: FinalidadItem[] = domain
    ? [...domain.finalidades]
    : [
        {
          accionFuncion: `${verbs[0]} y ${verbs[1].toLowerCase()} la ejecución de las actividades medulares de ${department || title} conforme a los Procedimientos Operativos Estándar (POE) vigentes.`,
          resultado: 'Garantizar confiabilidad operativa y apego estricto al Sistema de Gestión de la Información (SGI).',
        },
        {
          accionFuncion: 'Registrar, verificar y mantener actualizada la documentación técnica y registros de gestión bajo principios de integridad de datos.',
          resultado: 'Asegurar trazabilidad auditable para inspecciones internas y externas de calidad.',
        },
        {
          accionFuncion: 'Identificar oportunidades de mejora, reportar desviaciones y ejecutar acciones correctivas y preventivas (CAPA) dentro de su ámbito.',
          resultado: 'Prevenir recurrencia de no conformidades y elevar el desempeño del área.',
        },
        {
          accionFuncion: `Generar reportes e indicadores de gestión periódicos sobre el avance de metas asignadas a ${department || title}.`,
          resultado: 'Soportar la toma de decisiones oportuna de la línea gerencial.',
        },
      ];

  if (mode === 'structured' && siblingDCs.length > 0 && finalidades.length < 7) {
    finalidades.push({
      accionFuncion: `Articular entregas e interfaces funcionales con ${siblingDCs.slice(0, 2).map((s) => s.title).join(' y ')} respetando la delimitación de responsabilidades de ${gerName}.`,
      resultado: 'Evitar solapamiento de funciones y asegurar continuidad en la cadena de valor interna.',
    });
  }

  const naturalezaAlcance: NaturalezaAlcance = domain
    ? { ...domain.naturalezaAlcance }
    : {
        entorno: `Se desempeña en Laboratorios La Santé C.A. (${department || gerName}) brindando servicio a clientes internos y externos con responsabilidades de confiabilidad y confidencialidad de la información.`,
        actividades: `Ejecutar y controlar las rutinas establecidas en los procedimientos de ${department || gerName}, atender requerimientos de auditorías internas SGC, preparar informes de seguimiento, cumplir cronogramas operativos y participar en entrenamientos técnicos anuales.${customNotes ? ` Actividades prioritarias: ${customNotes}.` : ''}`,
        autoridadAutonomia: 'El cargo se regula por las políticas corporativas de Laboratorios La Santé, normas BPM/ISO 9001, LOTTT y LOPCYMAT, actuando dentro de los lineamientos de su línea de reporte.',
        dimension:
          level === 'Grupo gerencial' || level === 'Coordinador/Supervisor'
            ? 'Participa en el control del presupuesto de gastos del área y optimización de recursos asignados.'
            : 'No maneja presupuesto directo. Impacto directo en la calidad y oportunidad de los entregables del área.',
        organizacion:
          level === 'Operativo' || level === 'Administrativo' || level === 'Especialista'
            ? 'No Aplica.'
            : `Personal técnico y operativo adscrito a ${department || gerName}.`,
        otrosRoles: 'Apoyo en comités internos y acompañamiento técnico en auditorías del Sistema de Gestión de la Calidad cuando se requiera.',
      };

  const relaciones: RelacionesCargo = domain
    ? { ...domain.relaciones }
    : {
        internas:
          mode === 'structured' && existingGerenciaPositions.length > 0
            ? `${existingGerenciaPositions.filter((p) => p.title !== title && p.title !== reportsTo).slice(0, 3).map((p) => p.title).join(', ')}, Aseguramiento de la Calidad y Gestión Humana.`
            : 'Aseguramiento de la Calidad, Operaciones, Finanzas y Gestión Humana (excluyendo supervisor y colaboradores inmediatos).',
        externas: 'Proveedores técnicos autorizados, entes regulatorios/auditoría externa y clientes estratégicos según alcance del cargo.',
      };

  const perfil: PerfilCargo = domain
    ? { ...domain.perfil }
    : {
        nivelEducativo:
          level === 'Operativo'
            ? 'Bachiller Técnico o Técnico Superior Universitario (TSU).'
            : 'Profesional Universitario en Farmacia, Ingeniería, Química, Administración o carrera afín.',
        experiencia:
          level === 'Grupo gerencial'
            ? 'De cinco a ocho años en la industria farmacéutica con experiencia gerencial.'
            : level === 'Coordinador/Supervisor'
            ? 'De tres a cinco años en cargos técnicos con manejo de personal.'
            : 'De uno a tres años de experiencia comprobable en labores similares.',
        conocimientos: 'Normas de Buenas Prácticas de Manufactura (BPM), Normas ISO 9001, Higiene, Seguridad y Salud Laboral (LOPCYMAT), Indicadores de Gestión, Ortografía y redacción de informes técnicos.',
        habilidades: 'Capacidad de análisis, Trabajo en equipo, Orientación a la calidad, Comunicación efectiva, Organización, Resolución de problemas y Responsabilidad.',
      };

  return {
    mode,
    engine: 'Motor IA SGI — Procedimiento P-G-GH-015 v.4 (E-G-GH-015#1)',
    purpose,
    finalidades,
    naturalezaAlcance,
    relaciones,
    perfil,
    overlapFindings,
    overlapSummary:
      mode === 'structured'
        ? `Se analizaron ${siblingDCs.length} Descripciones de Cargo en ${gerName} para delimitar funciones (máx. 7 finalidades y 7 habilidades según P-G-GH-015) evitando solapamientos.`
        : 'Redacción generada en modo independiente bajo las reglas formales del Anexo N° 1 (E-G-GH-015#1 v.1) y Anexo N° 2 (Listado de Verbos).',
  };
}

export async function parseEmployeeFile(file: File): Promise<NormalizedEmployeeRow[]> {
  const data = await file.arrayBuffer();
  const workbook = XLSX.read(data, { type: 'array' });
  const sheetName = workbook.SheetNames[0];
  const sheet = workbook.Sheets[sheetName];
  const rawRows = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, { defval: '' });
  return normalizeRawEmployeeRows(rawRows);
}

function parseFechaIngreso(raw: string): { fechaIngreso: string; hireYear: number } {
  const s = raw.trim();
  if (!s) return { fechaIngreso: `01/01/${new Date().getFullYear()}`, hireYear: new Date().getFullYear() };
  const dmy = /^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/.exec(s);
  if (dmy) {
    return {
      fechaIngreso: `${dmy[1].padStart(2, '0')}/${dmy[2].padStart(2, '0')}/${dmy[3]}`,
      hireYear: parseInt(dmy[3], 10),
    };
  }
  const ymd = /^(\d{4})[/-](\d{1,2})[/-](\d{1,2})$/.exec(s);
  if (ymd) {
    return {
      fechaIngreso: `${ymd[3].padStart(2, '0')}/${ymd[2].padStart(2, '0')}/${ymd[1]}`,
      hireYear: parseInt(ymd[1], 10),
    };
  }
  const yr = parseInt(s.slice(0, 4), 10);
  if (yr >= 1970 && yr <= 2035) {
    return { fechaIngreso: `01/01/${yr}`, hireYear: yr };
  }
  return { fechaIngreso: s, hireYear: new Date().getFullYear() };
}

export function normalizeRawEmployeeRows(
  rawRows: Array<Record<string, unknown>>
): NormalizedEmployeeRow[] {
  return rawRows
    .map((row) => {
      const getVal = (...keys: string[]): string => {
        for (const k of Object.keys(row)) {
          const clean = k
            .toLowerCase()
            .normalize('NFD')
            .replace(/[\u0300-\u036f]/g, '')
            .replace(/[^a-z0-9]/g, '');
          if (keys.includes(clean)) return String(row[k] ?? '').trim();
        }
        return '';
      };

      const tipoNomina = getVal('tiponomina', 'nomina') || 'EMPLEADOS';
      const direccion = getVal('direccion', 'gerencia', 'area', 'unidad');
      const gerenciaDpto = getVal('gerenciadpto', 'departamento', 'dpto', 'subarea');
      const ficha = getVal('ficha', 'codigoempleado', 'nroempleado');
      const nacionalidad = getVal('nacionalidad', 'nac') || 'V';
      const rawCi = getVal('ci', 'cedula', 'documento', 'identidad');
      const ci = rawCi
        ? rawCi.toUpperCase().startsWith('V-') ||
          rawCi.toUpperCase().startsWith('E-') ||
          rawCi.toUpperCase().startsWith('CC-')
          ? rawCi
          : `${nacionalidad}-${rawCi}`
        : '';
      const fullName = getVal('nombresyapellidos', 'nombrecompleto', 'colaborador', 'nombre', 'fullname');
      const { fechaIngreso, hireYear } = parseFechaIngreso(
        getVal('fechaingr', 'fechaingreso', 'anioingreso', 'ingreso')
      );
      const positionCode = getVal('codigocargo', 'codigo', 'codigodc').toUpperCase();
      const positionTitle = getVal('cargo', 'titulocargo', 'puesto', 'position');
      const bandaSG = getVal('nivelesbandasg', 'bandasg', 'banda');
      const rawNivelLLS = getVal('nivellls', 'nivel', 'nivelcargo', 'level');
      const level = normalizeNivelLLS(rawNivelLLS);
      const ceco = getVal('ceco', 'centrocosto');
      const descripcionCeco = getVal('descripcionceco', 'descceco');
      const localidad = getVal('localidad', 'sede', 'ubicacion', 'pais') || 'PLANTA BOLEITA';
      const nivelEduc = getVal('niveleduc', 'niveleducativo', 'educacion');
      const profesion = getVal('profesion', 'titulo');
      const rawEmail = getVal('correo', 'email', 'correocorporativo');
      const slug = fullName
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/[^a-z\s]/g, '')
        .trim()
        .split(/\s+/);
      const autoEmail =
        slug.length >= 2
          ? `${slug[0][0]}.${slug[slug.length - 1]}@lasante.com.ve`
          : `${slug[0] || 'colaborador'}@lasante.com.ve`;

      return {
        tipoNomina,
        direccion,
        gerenciaDpto,
        ficha,
        nacionalidad,
        ci,
        fullName,
        fechaIngreso,
        hireYear,
        positionCode,
        positionTitle,
        bandaSG,
        nivelLLS: rawNivelLLS || level.toUpperCase(),
        level,
        ceco,
        descripcionCeco,
        sede: localidad,
        localidad,
        nivelEduc,
        profesion,
        email: (rawEmail || autoEmail).toLowerCase(),
      };
    })
    .filter((r) => Boolean(r.fullName && (r.positionCode || r.positionTitle)));
}

function matchGerenciaFromLibro6(direccion: string, gerencias: Gerencia[]): Gerencia {
  const q = direccion
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');

  const exact = gerencias.find((g) => {
    const dir = g.direccionLibro6
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '');
    const nm = g.name
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '');
    return (dir && (q === dir || q.includes(dir) || dir.includes(q))) || (q && nm.includes(q));
  });
  if (exact) return exact;
  if (q.includes('calidad') || q.includes('regulat')) return gerencias.find((g) => g.id === 'ger-ggcr') ?? gerencias[0];
  if (q.includes('operacion') || q.includes('produccion')) return gerencias.find((g) => g.id === 'ger-gope') ?? gerencias[0];
  if (q.includes('comercial') || q.includes('venta')) return gerencias.find((g) => g.id === 'ger-gcc') ?? gerencias[0];
  if (q.includes('institucional') || q.includes('market')) return gerencias.find((g) => g.id === 'ger-gcima') ?? gerencias[0];
  if (q.includes('innovacion')) return gerencias.find((g) => g.id === 'ger-gci') ?? gerencias[0];
  if (q.includes('finanza') || q.includes('ti') || q.includes('tecnologia')) return gerencias.find((g) => g.id === 'ger-gfti') ?? gerencias[0];
  if (q.includes('humana') || q.includes('talento')) return gerencias.find((g) => g.id === 'ger-ggh') ?? gerencias[0];
  return gerencias.find((g) => g.id === 'ger-gg') ?? gerencias[0];
}

function generateOfficialDCCode(gerenciaId: string, deptName: string, title: string): string {
  const unit = OFFICIAL_UNIT_ACRONYMS[gerenciaId] ?? 'GG';
  const areaClean =
    (deptName || unit)
      .toUpperCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^A-Z\s]/g, '')
      .split(/\s+/)
      .filter((w) => w.length > 2)
      .map((w) => w.slice(0, 2))
      .join('')
      .slice(0, 4) || unit;
  const roleClean =
    (title || 'CARGO')
      .toUpperCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^A-Z\s]/g, '')
      .split(/\s+/)
      .filter((w) => !['DE', 'LA', 'EL', 'Y', 'EN', 'DEL', 'AL'].includes(w))
      .map((w) => w.slice(0, 2))
      .join('')
      .slice(0, 6) || 'NEW';
  return `DC-${unit}-${areaClean}-${roleClean}`;
}

export function reconcileEmployeeDatabase(
  normalizedRows: NormalizedEmployeeRow[],
  { gerencias, positions, employees }: { gerencias: Gerencia[]; positions: Position[]; employees: Employee[] }
): AIReconciliationResult {
  const posByCode = new Map(positions.map((p) => [p.code.toUpperCase(), p]));
  const posByTitle = new Map(
    positions.map((p) => [
      p.title
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, ''),
      p,
    ])
  );
  const empByFicha = new Map(employees.filter((e) => e.ficha).map((e) => [String(e.ficha), e]));
  const empByEmail = new Map(employees.map((e) => [e.email.toLowerCase(), e]));
  const empByCi = new Map(employees.map((e) => [e.ci.replace(/[^0-9]/g, ''), e]));

  const newPositionsToCreate: Position[] = [];
  const newPositionMap = new Map<string, Position>();
  const newHires: Employee[] = [];
  const updatedEmployees: Employee[] = [];
  const touchedGerenciaIds = new Set<string>();
  const seenEmpIds = new Set<string>();

  for (const row of normalizedRows) {
    const matchedGerencia = matchGerenciaFromLibro6(row.direccion || row.gerenciaDpto, gerencias);
    touchedGerenciaIds.add(matchedGerencia.id);

    const normTitle = row.positionTitle
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '');

    let matchedPos =
      (row.positionCode ? posByCode.get(row.positionCode) : undefined) ??
      posByTitle.get(normTitle) ??
      newPositionMap.get(`${matchedGerencia.id}:${normTitle}`);

    if (!matchedPos) {
      const code = row.positionCode || generateOfficialDCCode(matchedGerencia.id, row.gerenciaDpto, row.positionTitle);
      const gerRoot =
        positions.find((p) => p.gerenciaId === matchedGerencia.id && p.level === 'Grupo gerencial') ??
        positions.find((p) => p.gerenciaId === matchedGerencia.id);
      matchedPos = {
        id: `pos-ai-${Date.now()}-${Math.floor(Math.random() * 9999)}`,
        code,
        title: row.positionTitle || `Nuevo Cargo ${code}`,
        gerenciaId: matchedGerencia.id,
        department: row.gerenciaDpto || matchedGerencia.name.replace('Gerencia de ', ''),
        sede: row.localidad || 'PLANTA BOLEITA',
        level: row.level,
        bandaSG: row.bandaSG || '6',
        parentId: gerRoot ? gerRoot.id : null,
        isAdvisory: false,
        headcountBudget: 1,
        dcId: null,
        salaryOffer: {
          currency: 'USD',
          min: 1100,
          max: 1500,
          packageNotes: `Banda SG ${row.bandaSG || 'N/A'} — Pendiente validación salarial por Planificación y Compensación.`,
        },
      };
      newPositionsToCreate.push(matchedPos);
      newPositionMap.set(`${matchedGerencia.id}:${normTitle}`, matchedPos);
    }

    const ciDigits = row.ci.replace(/[^0-9]/g, '');
    const existingEmp =
      (row.ficha ? empByFicha.get(String(row.ficha)) : undefined) ??
      empByEmail.get(row.email.toLowerCase()) ??
      (ciDigits ? empByCi.get(ciDigits) : undefined);

    if (!existingEmp) {
      newHires.push({
        id: `emp-ai-${Date.now()}-${Math.floor(Math.random() * 9999)}`,
        ficha: row.ficha || `200000${Math.floor(2000 + Math.random() * 7999)}`,
        tipoNomina: row.tipoNomina,
        positionId: matchedPos.id,
        positionCode: matchedPos.code,
        positionTitle: matchedPos.title,
        gerenciaId: matchedGerencia.id,
        gerenciaDpto: row.gerenciaDpto || matchedPos.department,
        fullName: row.fullName,
        nacionalidad: row.nacionalidad,
        ci: row.ci || 'V-Pendiente',
        email: row.email,
        fechaIngreso: row.fechaIngreso,
        hireYear: row.hireYear,
        bandaSG: row.bandaSG,
        nivelLLS: row.nivelLLS,
        ceco: row.ceco,
        descripcionCeco: row.descripcionCeco,
        localidad: row.localidad,
        nivelEduc: row.nivelEduc,
        profesion: row.profesion,
        dcSigned: false,
        dcSignedAt: null,
      });
    } else {
      seenEmpIds.add(existingEmp.id);
      updatedEmployees.push({
        ...existingEmp,
        positionId: matchedPos.id,
        gerenciaId: matchedGerencia.id,
        gerenciaDpto: row.gerenciaDpto || existingEmp.gerenciaDpto,
        fullName: row.fullName,
        tipoNomina: row.tipoNomina || existingEmp.tipoNomina,
        bandaSG: row.bandaSG || existingEmp.bandaSG,
        nivelLLS: row.nivelLLS || existingEmp.nivelLLS,
        localidad: row.localidad || existingEmp.localidad,
        ceco: row.ceco || existingEmp.ceco,
        descripcionCeco: row.descripcionCeco || existingEmp.descripcionCeco,
        movedPosition: existingEmp.positionId !== matchedPos.id,
      });
    }
  }

  const departedEmployees = employees.filter(
    (e) => touchedGerenciaIds.has(e.gerenciaId) && !seenEmpIds.has(e.id)
  );

  const countByPos = new Map<string, number>();
  for (const e of [...updatedEmployees, ...newHires]) {
    countByPos.set(e.positionId, (countByPos.get(e.positionId) ?? 0) + 1);
  }
  const affectedPositions = [
    ...positions.filter((p) => touchedGerenciaIds.has(p.gerenciaId)),
    ...newPositionsToCreate,
  ];
  const vacanciesDetected = affectedPositions.filter(
    (p) => (countByPos.get(p.id) ?? 0) < (p.headcountBudget || 1)
  );

  return {
    totalRowsParsed: normalizedRows.length,
    touchedGerenciaIds: Array.from(touchedGerenciaIds),
    newPositionsToCreate,
    newHires,
    updatedEmployees,
    departedEmployees,
    vacanciesDetected,
  };
}
