/**
 * Motor de Asistencia de IA en TypeScript — Laboratorios La Santé C.A.
 * 1) Redacción de Descripciones de Cargo bajo Formato Oficial E-G-GH-015#1 v.1 y P-G-GH-015 v.4
 *    en dos modos explícitos: 'structured' (anti-solape) e 'independent'.
 * 2) Lectura nativa y conciliación de archivos .ods (Libro6), .xlsx, .xls y .csv.
 */

import * as XLSX from 'xlsx';
import { DC_STATUSES, normalizeNivelLLS, OFFICIAL_UNIT_ACRONYMS, SGI_VERBS_BY_LEVEL } from '../utils/rbac';
import type {
  AIDraftResult,
  AIReconciliationResult,
  Employee,
  FilledVacancyRecord,
  FinalidadItem,
  Gerencia,
  JobDescription,
  NaturalezaAlcance,
  NormalizedEmployeeRow,
  PerfilCargo,
  Position,
  PositionLevel,
  RelacionesCargo,
  SmartAiEvaluation,
  SmartCriterionCheck,
  SmartObjective,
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
      const direccion = getVal('direccion', 'gerencia', 'area', 'unidad') || 'GERENCIA GENERAL';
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
      const rawName = getVal('nombresyapellidos', 'nombrecompleto', 'colaborador', 'nombre', 'fullname');
      const rawStatus = getVal('estatus', 'estado', 'ocupacion', 'condicion').toUpperCase();
      const upperName = rawName.toUpperCase();
      const isVacancyRow =
        !rawName ||
        upperName === 'VACANTE' ||
        upperName.includes('VACANTE') ||
        upperName === 'POR CUBRIR' ||
        upperName === 'SIN OCUPANTE' ||
        rawStatus === 'VACANTE';

      const fullName = isVacancyRow ? '' : rawName;
      const { fechaIngreso, hireYear } = parseFechaIngreso(
        getVal('fechaingr', 'fechaingreso', 'anioingreso', 'ingreso')
      );
      const positionCode = getVal('codigocargo', 'codigo', 'codigodc').toUpperCase();
      const positionTitle = getVal('cargo', 'titulocargo', 'puesto', 'position');
      const reportsToCode = getVal('reportaa', 'codigojefe', 'codigopadre', 'jefe').toUpperCase();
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
      const autoEmail = isVacancyRow
        ? ''
        : slug.length >= 2
          ? `${slug[0][0]}.${slug[slug.length - 1]}@lasante.com.ve`
          : `${slug[0] || 'colaborador'}@lasante.com.ve`;

      return {
        tipoNomina,
        direccion,
        gerenciaDpto,
        ficha: isVacancyRow ? '' : ficha,
        nacionalidad,
        ci: isVacancyRow ? '' : ci,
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
        email: isVacancyRow ? '' : (rawEmail || autoEmail).toLowerCase(),
        isVacancyRow,
        reportsToCode: reportsToCode || undefined,
      };
    })
    .filter((r) => Boolean(r.positionCode || r.positionTitle));
}

const KNOWN_GERENCIA_CATALOG: Array<{
  id: string;
  sigla: string;
  name: string;
  matchKeys: string[];
}> = [
  {
    id: 'ger-ggcr',
    sigla: 'GGCR',
    name: 'Gerencia de Gestión de la Calidad y Asuntos Regulatorios',
    matchKeys: ['calidad', 'regulat', 'ggcr'],
  },
  {
    id: 'ger-gope',
    sigla: 'GOPE',
    name: 'Gerencia de Operaciones',
    matchKeys: ['operacion', 'produccion', 'planta', 'gope'],
  },
  {
    id: 'ger-gcc',
    sigla: 'GCC',
    name: 'Gerencia de Cadena Comercial',
    matchKeys: ['comercial', 'venta', 'cadena', 'gcc'],
  },
  {
    id: 'ger-ggh',
    sigla: 'GGH',
    name: 'Gerencia de Gestión Humana',
    matchKeys: ['humana', 'talento', 'nomina', 'ggh'],
  },
  {
    id: 'ger-gfti',
    sigla: 'GFTI',
    name: 'Gerencia de Finanzas y TI',
    matchKeys: ['finanza', 'tecnologia', 'gfti', 'administracion'],
  },
  {
    id: 'ger-gcima',
    sigla: 'GCIMA',
    name: 'Gerencia de Comunicaciones Institucionales y Marketing',
    matchKeys: ['institucional', 'market', 'gcima'],
  },
  {
    id: 'ger-gci',
    sigla: 'GCI',
    name: 'Gerencia de Calidad e Innovación',
    matchKeys: ['innovacion', 'gci'],
  },
  {
    id: 'ger-gg',
    sigla: 'GG',
    name: 'Gerencia General',
    matchKeys: ['general', 'presidencia', 'gg'],
  },
];

function resolveOrCreateGerencia(
  direccion: string,
  allGerencias: Gerencia[],
  newGerenciasToCreate: Gerencia[]
): Gerencia {
  const cleanDir = (direccion || 'Gerencia General').trim();
  const q = cleanDir
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');

  const existing = allGerencias.find((g) => {
    const dir = g.direccionLibro6
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '');
    const nm = g.name
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '');
    const sg = g.sigla.toLowerCase();
    return (
      (dir && (q === dir || q.includes(dir) || dir.includes(q))) ||
      (nm && (q === nm || nm.includes(q) || q.includes(nm))) ||
      q === sg
    );
  });
  if (existing) return existing;

  const catalogHit = KNOWN_GERENCIA_CATALOG.find((c) =>
    c.matchKeys.some((k) => q.includes(k))
  );
  if (catalogHit) {
    const existingById = allGerencias.find((g) => g.id === catalogHit.id);
    if (existingById) return existingById;
  }

  const sigla =
    catalogHit?.sigla ??
    (cleanDir
      .toUpperCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^A-Z\s]/g, '')
      .split(/\s+/)
      .filter((w) => !['DE', 'LA', 'EL', 'Y', 'DEL'].includes(w))
      .map((w) => w[0])
      .join('')
      .slice(0, 5) || 'GER');

  const id = catalogHit?.id ?? `ger-${sigla.toLowerCase()}`;
  const name = catalogHit?.name ?? cleanDir;
  const today = new Date().toISOString().slice(0, 10);
  const created: Gerencia = {
    id,
    sigla,
    code: `O-GG-${sigla}`,
    fullCode: `O-GG-${sigla}-v.1`,
    footerCode: `E-O-${sigla}-v.1-p1v.0`,
    name,
    direccionLibro6: cleanDir.toUpperCase(),
    sede: 'PLANTA BOLEITA · Caracas',
    version: 'v.1',
    effectiveDate: today,
    lastUpdated: new Date().toISOString(),
    status: 'Pendiente validación gerencial',
    managerName: 'Por asignar',
    managerEmail: `gerencia.${sigla.toLowerCase()}@lasante.com.ve`,
    managerValidation: {
      validated: false,
      validatedBy: null,
      validatedAt: null,
      signatureDataUrl: null,
      verificationHash: null,
    },
    ghApproval: { approved: false, approvedBy: null, approvedAt: null },
  };
  allGerencias.push(created);
  newGerenciasToCreate.push(created);
  return created;
}

function generateOfficialDCCode(gerenciaId: string, deptName: string, title: string): string {
  const unit = OFFICIAL_UNIT_ACRONYMS[gerenciaId] ?? gerenciaId.replace('ger-', '').toUpperCase();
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

const LEVEL_RANK: Record<PositionLevel, number> = {
  'Comité ejecutivo': 0,
  'Grupo gerencial': 1,
  'Coordinador/Supervisor': 2,
  Especialista: 3,
  Administrativo: 4,
  Operativo: 5,
};

function buildInitialDCForPosition(
  pos: Position,
  ger: Gerencia,
  reportsToTitle: string,
  hasOccupant: boolean
): JobDescription {
  const today = new Date().toISOString().slice(0, 10);
  const now = new Date().toISOString();
  const sgiCode = pos.code.startsWith('DC-') ? pos.code : `DC-${ger.sigla}-${pos.code}`;
  return {
    id: `dc-${pos.id}`,
    formatCode: 'E – G – GH – 015#1 v.1',
    procedureCode: 'P-G-GH-015 v.4',
    sgiCode,
    positionId: pos.id,
    positionCode: pos.code,
    title: pos.title,
    suplente: 'Por definir',
    gerenciaId: ger.id,
    gerenciaName: ger.name,
    department: pos.department,
    sede: pos.sede === 'PLANTA BOLEITA' ? 'Caracas · Planta Boleíta' : pos.sede,
    level: pos.level,
    reportsTo: reportsToTitle,
    version: 'v.1',
    status: hasOccupant ? DC_STATUSES.PENDIENTE_FIRMA : DC_STATUSES.NUEVA,
    createdAt: today,
    updatedAt: now,
    validatedAt: null,
    validatedBy: null,
    elaboratedBy: 'Planificación, Compensación y Nómina (Carga de Nómina)',
    purpose: `Ejecutar y controlar las funciones técnicas y administrativas propias del cargo ${pos.title} dentro de ${ger.name}, asegurando el cumplimiento de los estándares de calidad farmacéutica y del Sistema de Gestión de la Información (SGI).`,
    finalidades: [
      {
        accionFuncion: `Cumplir con los procedimientos y controles establecidos para ${pos.department || pos.title} conforme al SGI vigente.`,
        resultado: 'Garantizar continuidad operativa, trazabilidad y cumplimiento regulatorio BPM / ISO 9001.',
      },
      {
        accionFuncion: 'Mantener registros actualizados y reportar indicadores clave de gestión a la línea supervisoria.',
        resultado: 'Respaldar la toma de decisiones oportuna y la conformidad en auditorías internas y externas.',
      },
    ],
    naturalezaAlcance: {
      entorno: `Laboratorios La Santé C.A. (${ger.name} · ${pos.department}).`,
      actividades: `Ejecución de rutinas técnicas de ${pos.title}, control documental SGI y seguimiento de metas del área.`,
      autoridadAutonomia: 'Regulado por políticas internas de Laboratorios La Santé, normas BPM/ISO 9001 y lineamientos de su supervisor inmediato.',
      dimension: 'Impacto directo en la calidad y oportunidad de los entregables del departamento.',
      organizacion: pos.level === 'Grupo gerencial' || pos.level === 'Coordinador/Supervisor' ? `Equipo adscrito a ${pos.department}.` : 'No Aplica.',
      otrosRoles: 'Participación en auditorías SGC y comités técnicos de mejora continua cuando sea requerido.',
    },
    relaciones: {
      internas: 'Gestión Humana, Aseguramiento de la Calidad y áreas operativas relacionadas.',
      externas: 'Proveedores técnicos autorizados o entes externos según alcance del cargo.',
    },
    perfil: {
      nivelEducativo: pos.level === 'Operativo' ? 'Bachiller Técnico o TSU.' : 'Profesional Universitario en carrera afín al área.',
      experiencia: pos.level === 'Grupo gerencial' ? '5+ años en industria farmacéutica.' : '2 a 4 años de experiencia comprobable en cargos similares.',
      conocimientos: 'Normas BPM, ISO 9001, SGI, herramientas ofimáticas e indicadores de gestión.',
      habilidades: 'Análisis, trabajo en equipo, orientación a la calidad, comunicación efectiva y organización.',
    },
    managerValidation: {
      validated: false,
      validatedBy: null,
      validatedAt: null,
      signatureDataUrl: null,
    },
    collaboratorSignatures: [],
    managerChangeLogs: [],
  };
}

export function reconcileEmployeeDatabase(
  normalizedRows: NormalizedEmployeeRow[],
  {
    gerencias,
    positions,
    employees,
    jobDescriptions = [],
  }: {
    gerencias: Gerencia[];
    positions: Position[];
    employees: Employee[];
    jobDescriptions?: JobDescription[];
  }
): AIReconciliationResult {
  const allGerencias = [...gerencias];
  const newGerenciasToCreate: Gerencia[] = [];

  const posByCode = new Map(positions.map((p) => [p.code.toUpperCase(), p]));
  const posByTitle = new Map(
    positions.map((p) => [
      `${p.gerenciaId}:${p.title
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')}`,
      p,
    ])
  );
  const prevOccCountByPosId = new Map<string, number>();
  for (const e of employees) {
    prevOccCountByPosId.set(e.positionId, (prevOccCountByPosId.get(e.positionId) ?? 0) + 1);
  }

  const empByFicha = new Map(employees.filter((e) => e.ficha).map((e) => [String(e.ficha), e]));
  const empByEmail = new Map(employees.map((e) => [e.email.toLowerCase(), e]));
  const empByCi = new Map(employees.map((e) => [e.ci.replace(/[^0-9]/g, ''), e]));

  const newPositionsToCreate: Position[] = [];
  const newDCsToCreate: JobDescription[] = [];
  const newPositionMap = new Map<string, Position>();
  const newHires: Employee[] = [];
  const updatedEmployees: Employee[] = [];
  const filledVacancies: FilledVacancyRecord[] = [];
  const touchedGerenciaIds = new Set<string>();
  const seenEmpIds = new Set<string>();
  const reportsToByPosId = new Map<string, string>();
  const nowBase = Date.now();
  let seq = 1;

  // Ordenar filas de mayor a menor nivel para que los jefes existan antes que sus subordinados
  const sortedRows = [...normalizedRows].sort(
    (a, b) => (LEVEL_RANK[a.level] ?? 3) - (LEVEL_RANK[b.level] ?? 3)
  );

  for (const row of sortedRows) {
    const matchedGerencia = resolveOrCreateGerencia(
      row.direccion || row.gerenciaDpto,
      allGerencias,
      newGerenciasToCreate
    );
    touchedGerenciaIds.add(matchedGerencia.id);

    const normTitle = row.positionTitle
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '');

    let matchedPos =
      (row.positionCode ? posByCode.get(row.positionCode) : undefined) ??
      posByTitle.get(`${matchedGerencia.id}:${normTitle}`) ??
      newPositionMap.get(`${matchedGerencia.id}:${normTitle}`);

    const isExistingPos = Boolean(matchedPos);

    if (!matchedPos) {
      const code =
        row.positionCode ||
        generateOfficialDCCode(matchedGerencia.id, row.gerenciaDpto, row.positionTitle);
      const posId = `pos-${nowBase}-${seq++}`;

      // Buscar nodo superior dentro de la misma gerencia
      const gerPositions = [...positions, ...newPositionsToCreate].filter(
        (p) => p.gerenciaId === matchedGerencia.id
      );
      const explicitParent = row.reportsToCode
        ? gerPositions.find((p) => p.code.toUpperCase() === row.reportsToCode) ??
          posByCode.get(row.reportsToCode)
        : undefined;
      const inferredParent =
        explicitParent ??
        gerPositions.find((p) => LEVEL_RANK[p.level] < LEVEL_RANK[row.level]) ??
        gerPositions[0] ??
        null;

      matchedPos = {
        id: posId,
        code,
        title: row.positionTitle || `Cargo ${code}`,
        gerenciaId: matchedGerencia.id,
        department: row.gerenciaDpto || matchedGerencia.name.replace('Gerencia de ', ''),
        sede: row.localidad || 'PLANTA BOLEITA',
        level: row.level,
        bandaSG: row.bandaSG || '6',
        parentId: inferredParent ? inferredParent.id : null,
        isAdvisory: false,
        headcountBudget: 1,
        dcId: `dc-${posId}`,
        salaryOffer: {
          currency: 'USD',
          min: row.level === 'Grupo gerencial' ? 2800 : row.level === 'Coordinador/Supervisor' ? 1800 : 1200,
          max: row.level === 'Grupo gerencial' ? 3600 : row.level === 'Coordinador/Supervisor' ? 2400 : 1650,
          packageNotes: `Banda SG ${row.bandaSG || 'N/A'} · Por confirmar por Planificación y Compensación.`,
        },
      };

      const initialDC = buildInitialDCForPosition(
        matchedPos,
        matchedGerencia,
        inferredParent?.title ?? matchedGerencia.name,
        !row.isVacancyRow
      );
      newPositionsToCreate.push(matchedPos);
      newDCsToCreate.push(initialDC);
      posByCode.set(code.toUpperCase(), matchedPos);
      newPositionMap.set(`${matchedGerencia.id}:${normTitle}`, matchedPos);
      if (row.reportsToCode) {
        reportsToByPosId.set(matchedPos.id, row.reportsToCode);
      }
    }

    // Si es fila explícita de VACANTE, no creamos ocupante (la caja queda en el organigrama con 0 ocupantes)
    if (row.isVacancyRow || !row.fullName) {
      continue;
    }

    // Actualizar gerente de la gerencia si este colaborador es Grupo Gerencial / Comité Ejecutivo y la gerencia tenía "Por asignar"
    if (
      (row.level === 'Grupo gerencial' || row.level === 'Comité ejecutivo') &&
      matchedGerencia.managerName === 'Por asignar'
    ) {
      matchedGerencia.managerName = row.fullName;
      matchedGerencia.managerEmail = row.email;
    }

    const ciDigits = row.ci.replace(/[^0-9]/g, '');
    const existingEmp =
      (row.ficha ? empByFicha.get(String(row.ficha)) : undefined) ??
      (row.email ? empByEmail.get(row.email.toLowerCase()) : undefined) ??
      (ciDigits ? empByCi.get(ciDigits) : undefined);

    const wasPreviouslyVacant =
      isExistingPos && (prevOccCountByPosId.get(matchedPos.id) ?? 0) === 0;

    if (!existingEmp) {
      const createdEmp: Employee = {
        id: `emp-${nowBase}-${seq++}`,
        ficha: row.ficha || `2000${seq}`,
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
        sede: row.localidad,
        nivelEduc: row.nivelEduc,
        profesion: row.profesion,
        dcSigned: false,
        dcSignedAt: null,
      };
      newHires.push(createdEmp);

      if (wasPreviouslyVacant) {
        const linkedDc =
          jobDescriptions.find((d) => d.id === matchedPos?.dcId || d.positionId === matchedPos?.id) ??
          newDCsToCreate.find((d) => d.positionId === matchedPos?.id);
        filledVacancies.push({
          positionId: matchedPos.id,
          positionCode: matchedPos.code,
          positionTitle: matchedPos.title,
          gerenciaId: matchedGerencia.id,
          gerenciaName: matchedGerencia.name,
          employee: createdEmp,
          dcId: linkedDc?.id ?? matchedPos.dcId ?? null,
          dcStatusLabel: 'Pendiente por firma del colaborador',
        });
      }
    } else {
      seenEmpIds.add(existingEmp.id);
      const updatedEmp: Employee = {
        ...existingEmp,
        positionId: matchedPos.id,
        positionCode: matchedPos.code,
        positionTitle: matchedPos.title,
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
      };
      updatedEmployees.push(updatedEmp);

      if (wasPreviouslyVacant) {
        const linkedDc = jobDescriptions.find(
          (d) => d.id === matchedPos?.dcId || d.positionId === matchedPos?.id
        );
        filledVacancies.push({
          positionId: matchedPos.id,
          positionCode: matchedPos.code,
          positionTitle: matchedPos.title,
          gerenciaId: matchedGerencia.id,
          gerenciaName: matchedGerencia.name,
          employee: updatedEmp,
          dcId: linkedDc?.id ?? matchedPos.dcId ?? null,
          dcStatusLabel: 'Pendiente por firma del colaborador',
        });
      }
    }
  }

  // Segunda pasada para resolver parentId explícitos si aparecieron en orden distinto
  for (const pos of newPositionsToCreate) {
    const targetParentCode = reportsToByPosId.get(pos.id);
    if (targetParentCode) {
      const parentObj = posByCode.get(targetParentCode);
      if (parentObj && parentObj.id !== pos.id) {
        pos.parentId = parentObj.id;
      }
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
    newGerenciasToCreate,
    newPositionsToCreate,
    newDCsToCreate,
    newHires,
    updatedEmployees,
    departedEmployees,
    vacanciesDetected,
    filledVacancies,
  };
}

export interface SmartSuggestionDraft {
  title: string;
  statement: string;
  specific: string;
  measurable: string;
  achievable: string;
  relevant: string;
  timeBound: string;
  targetDate: string;
  weightPct: number;
}

/**
 * Genera 3 propuestas de Objetivos SMART basadas en la Descripción de Cargo vigente
 * y el contexto farmacéutico de Laboratorios La Santé C.A.
 */
export async function generateSmartSuggestionsForPosition({
  position,
  dc,
  gerencia,
}: {
  position: Position;
  dc?: JobDescription | null;
  gerencia?: Gerencia | null;
}): Promise<SmartSuggestionDraft[]> {
  await new Promise((r) => setTimeout(r, 320));

  const gerName = gerencia?.name ?? dc?.gerenciaName ?? 'la gerencia';
  const titleLower = `${position.title} ${position.department} ${gerName}`.toLowerCase();
  const primaryFin = dc?.finalidades?.[0]?.accionFuncion ?? `ejecutar los procesos críticos del cargo ${position.title}`;
  const secondaryFin = dc?.finalidades?.[1]?.accionFuncion ?? `mantener la trazabilidad documental y de indicadores SGI`;
  const dcRef = dc ? `la Descripción de Cargo ${dc.sgiCode} (${dc.version})` : `las responsabilidades oficiales de ${position.code}`;

  if (titleLower.includes('calidad') || titleLower.includes('físico') || titleLower.includes('fisico') || titleLower.includes('microbio') || titleLower.includes('validaci')) {
    return [
      {
        title: `Cumplimiento de tiempos de respuesta analíticos / validación (${position.department})`,
        statement: `Alcanzar ≥ 96% de cumplimiento en los cronogramas técnicos de ${position.department} (liberación analítica / protocolos IQ-OQ-PQ) reduciendo en 15% el tiempo promedio de cierre de registros al 30/06/2027.`,
        specific: `Optimizar la planificación y revisión cruzada de ${primaryFin.slice(0, 120)}.`,
        measurable: '≥ 96% de cumplimiento mensual en cronograma y -15% de Lead Time auditado en LIMS / SGI.',
        achievable: 'Respaldado por la capacidad analítica instalada, equipos calibrados y POE vigentes en Planta Boleíta.',
        relevant: `Directamente alineado con ${dcRef} y la continuidad de manufactura bajo normas BPM/BPL.`,
        timeBound: 'Revisiones trimestrales con meta intermedia al 31/03/2027 y cierre definitivo el 30/06/2027.',
        targetDate: '2027-06-30',
        weightPct: 40,
      },
      {
        title: 'Cero observaciones críticas/mayores BPM-BPL e integridad ALCOA+',
        statement: `Mantener 0 observaciones críticas o mayores en integridad de datos ALCOA+ y lograr el cierre oportuno (≤ 30 días) del 100% de desviaciones y CAPA asignadas a ${position.title} hasta el 30/09/2027.`,
        specific: `Ejecutar verificaciones preventivas de documentación y ${secondaryFin.slice(0, 110)}.`,
        measurable: '0 hallazgos críticos/mayores en auditorías internas/INHRR y 100% de CAPA cerradas en ≤ 30 días.',
        achievable: 'Viable mediante listas de verificación ALCOA+ vigentes y seguimiento semanal de indicadores de calidad.',
        relevant: `Protege la certificación BPM de Laboratorios La Santé y el cumplimiento regulatorio de ${gerName}.`,
        timeBound: 'Evaluación continua en auditoría semestral con cierre al 30/09/2027.',
        targetDate: '2027-09-30',
        weightPct: 35,
      },
      {
        title: 'Actualización de procedimientos POE y formación técnica del equipo',
        statement: `Completar el 100% de la revisión/actualización de los POE técnicos y ejecutar al menos 95% del plan de entrenamiento anual del área de ${position.department} antes del 15/11/2027.`,
        specific: 'Revisar procedimientos próximos a vencer, actualizar instructivos y documentar evaluaciones de eficacia.',
        measurable: '100% de POE vigentes en SGI y ≥ 95% de asistencia con aprobación en plan de entrenamiento.',
        achievable: 'Alineado con el calendario anual de Aseguramiento de la Calidad y Gestión Humana.',
        relevant: `Asegura competencias técnicas auditables y estandarización de procesos conforme a ${dcRef}.`,
        timeBound: 'Avance del 50% al 30/06/2027 y cumplimiento total el 15/11/2027.',
        targetDate: '2027-11-15',
        weightPct: 25,
      },
    ];
  }

  if (titleLower.includes('producci') || titleLower.includes('operacion') || titleLower.includes('almac') || titleLower.includes('logíst') || titleLower.includes('logist')) {
    return [
      {
        title: `Cumplimiento del Plan Maestro y eficiencia operativa en ${position.department}`,
        statement: `Lograr ≥ 95% de cumplimiento del programa mensual de ${position.department} incrementando la eficiencia operativa (OEE / OTIF) en +6 puntos porcentuales sin desviaciones mayores BPM al 31/08/2027.`,
        specific: `Controlar programación de lotes/despachos, cambios de formato y tiempos de parada en ${position.sede}.`,
        measurable: '≥ 95% de cumplimiento del plan y +6 pp en OEE/OTIF registrados en SAP/MES.',
        achievable: 'Sustentado en la dotación actual, plan de mantenimiento preventivo y abastecimiento coordinado.',
        relevant: `Alineado con ${dcRef} para garantizar el abastecimiento oportuno al mercado farmacéutico.`,
        timeBound: 'Seguimiento mensual con hito intermedio al 30/04/2027 y cierre al 31/08/2027.',
        targetDate: '2027-08-31',
        weightPct: 40,
      },
      {
        title: 'Reducción de mermas, reprocesos y paradas no planificadas',
        statement: `Reducir en al menos 18% el índice de mermas y reprocesos operativos en ${position.department} mediante análisis de causa raíz y estandarización de arranques antes del 30/09/2027.`,
        specific: 'Monitorear rechazos por lote, implementar listas de verificación de arranque y cerrar acciones preventivas.',
        measurable: 'Reducción ≥ 18% frente a la línea base 2026 reportada por Control de Gestión y Costos.',
        achievable: 'Alcanzable mediante mejoras operativas de bajo costo y coordinación con Mantenimiento y Calidad.',
        relevant: 'Impacta directamente en el costo unitario de manufactura y rentabilidad de Operaciones.',
        timeBound: 'Medición mensual con evaluación definitiva al 30/09/2027.',
        targetDate: '2027-09-30',
        weightPct: 35,
      },
      {
        title: 'Cero accidentes incapacitantes y 100% cumplimiento SSL / BPM',
        statement: `Mantener 0 accidentes laborales incapacitantes y ≥ 98% de cumplimiento en inspecciones de orden, limpieza y seguridad industrial (LOPCYMAT/BPM) durante el ciclo hasta el 30/11/2027.`,
        specific: 'Ejecutar charlas de seguridad, auditorías 5S y verificación de EPP en cada turno operativo.',
        measurable: '0 accidentes incapacitantes y ≥ 98% de puntaje en inspecciones mensuales de Seguridad Integral.',
        achievable: 'Factible con el acompañamiento del Comité de Seguridad y Salud Laboral y supervisores de área.',
        relevant: `Cumple los requisitos legales LOPCYMAT y las responsabilidades de ${dcRef}.`,
        timeBound: 'Evaluación mensual continua con cierre anual el 30/11/2027.',
        targetDate: '2027-11-30',
        weightPct: 25,
      },
    ];
  }

  if (titleLower.includes('comercial') || titleLower.includes('venta') || titleLower.includes('promoci') || titleLower.includes('market') || titleLower.includes('institucional')) {
    return [
      {
        title: `Cumplimiento de cuota comercial y cobertura de territorio (${position.department})`,
        statement: `Alcanzar ≥ 100% del presupuesto de ventas/prescripción asignado y mantener ≥ 92% de cobertura mensual del panel objetivo de clientes/médicos al 30/09/2027.`,
        specific: `Ejecutar plan de visitas estructuradas y seguimiento comercial de líneas prioritarias en ${position.sede}.`,
        measurable: '≥ 100% de cuota mensual en reporte comercial y ≥ 92% de cobertura registrada en CRM.',
        achievable: 'Acorde con la capacidad de cobertura diaria, cartera activa y material promocional aprobado.',
        relevant: `Alineado con ${dcRef} y el plan estratégico de crecimiento de ${gerName}.`,
        timeBound: 'Revisiones mensuales de ciclo promocional con cierre evaluativo el 30/09/2027.',
        targetDate: '2027-09-30',
        weightPct: 45,
      },
      {
        title: 'Crecimiento de participación en líneas estratégicas y clientes clave',
        statement: `Incrementar en 14% la facturación o prescripción de las 3 marcas prioritarias mediante ejecución del 100% de actividades científicas y comerciales aprobadas antes del 31/10/2027.`,
        specific: 'Impulsar presentaciones técnico-científicas, seguimiento a cuentas clave y cierre de acuerdos.',
        measurable: '+14% de crecimiento interanual auditado en reportes de ventas / Close-Up.',
        achievable: 'Respaldado por el presupuesto de mercadeo, stock disponible y soporte de Asuntos Médicos.',
        relevant: 'Eleva la rentabilidad del portafolio y consolida el posicionamiento de Laboratorios La Santé.',
        timeBound: 'Avance del 7% al 31/05/2027 y meta final de +14% al 31/10/2027.',
        targetDate: '2027-10-31',
        weightPct: 35,
      },
      {
        title: 'Calidad de gestión CRM y cumplimiento de reportes comerciales',
        statement: `Mantener ≥ 98% de oportunidad y exactitud en el registro diario de visitas, pronósticos de demanda y reportes de mercado en CRM hasta el 30/11/2027.`,
        specific: 'Registrar diariamente visitas, retroalimentación de mercado y actualización de ficheros médicos/clientes.',
        measurable: '≥ 98% de cumplimiento en auditoría mensual de CRM e índice de precisión de forecast ≥ 85%.',
        achievable: 'Soportado por la plataforma CRM móvil corporativa y rutinas semanales de seguimiento.',
        relevant: 'Mejora la planificación de producción/abastecimiento y trazabilidad de la gestión comercial.',
        timeBound: 'Control mensual continuo con cierre al 30/11/2027.',
        targetDate: '2027-11-30',
        weightPct: 20,
      },
    ];
  }

  // Plantilla corporativa adaptable a cualquier otra gerencia (GH, Finanzas, TI, Innovación, Legal)
  return [
    {
      title: `Cumplimiento de entregables críticos y acuerdos de servicio de ${position.title}`,
      statement: `Alcanzar ≥ 95% de cumplimiento en los entregables clave de ${position.department} reduciendo en 15% el tiempo promedio de respuesta a clientes internos antes del 30/06/2027.`,
      specific: `Estandarizar y ejecutar con trazabilidad ${primaryFin.slice(0, 125)}.`,
      measurable: '≥ 95% de SLA cumplido y -15% en tiempo de atención medido en el tablero mensual del área.',
      achievable: 'Respaldado por las herramientas corporativas actuales, procedimientos vigentes y plan operativo 2026-2027.',
      relevant: `Alineado directamente con ${dcRef} y los objetivos estratégicos de ${gerName}.`,
      timeBound: 'Hitos trimestrales con evaluación intermedia el 31/03/2027 y cierre el 30/06/2027.',
      targetDate: '2027-06-30',
      weightPct: 40,
    },
    {
      title: 'Cero no conformidades documentales y trazabilidad SGI',
      statement: `Mantener 100% de actualización documental y 0 no conformidades mayores en auditorías internas SGI relacionadas con los procesos de ${position.title} al 30/09/2027.`,
      specific: `Garantizar control de versiones, evidencia auditable y ${secondaryFin.slice(0, 110)}.`,
      measurable: '100% de registros conformes y 0 no conformidades mayores en informe de Auditoría SGC.',
      achievable: 'Viable mediante revisiones preventivas mensuales y uso sistemático de los formatos SGI vigentes.',
      relevant: 'Fortalece el gobierno corporativo y cumplimiento normativo de Laboratorios La Santé C.A.',
      timeBound: 'Revisión semestral en mayo 2027 y cierre definitivo el 30/09/2027.',
      targetDate: '2027-09-30',
      weightPct: 35,
    },
    {
      title: 'Optimización de eficiencia y mejora continua del proceso',
      statement: `Implementar 2 mejoras medibles de automatización o eficiencia en los flujos de ${position.department} logrando un ahorro ≥ 12% en horas operativas de gestión antes del 15/11/2027.`,
      specific: 'Identificar cuellos de botella, documentar flujo optimizado y capacitar a los usuarios involucrados.',
      measurable: '2 iniciativas implementadas y ≥ 12% de reducción en tiempo operativo verificado por la gerencia.',
      achievable: 'Ejecutable con recursos internos y coordinación interáreas sin requerir inversión extraordinaria.',
      relevant: `Incrementa la productividad sostenible de ${gerName} conforme a ${dcRef}.`,
      timeBound: '1ra mejora operativa al 30/06/2027 y 2da mejora validada el 15/11/2027.',
      targetDate: '2027-11-15',
      weightPct: 25,
    },
  ];
}

/**
 * Evaluador de Objetivos SMART con IA para Captación y Desempeño / Planificación.
 * Analiza rigurosamente las 5 letras (S-M-A-R-T), calcula puntaje 0-100 y genera
 * recomendaciones accionables de feedback para el gerente formulador.
 */
export async function evaluateSmartObjectiveWithAI(
  obj: SmartObjective,
  dc: JobDescription | null | undefined,
  evaluatorName: string
): Promise<SmartAiEvaluation> {
  await new Promise((r) => setTimeout(r, 260));

  const fullText = `${obj.title} ${obj.statement} ${obj.specific} ${obj.measurable} ${obj.achievable} ${obj.relevant} ${obj.timeBound}`.toLowerCase();
  const statementLower = `${obj.title} ${obj.statement}`.toLowerCase();

  // S — Específico: verbo de acción concreto + qué/dónde suficientemente detallado (no genérico)
  const strongActionVerbs = /(reducir|incrementar|alcanzar|mantener|implementar|completar|ejecutar|lograr|optimizar|disminuir|garantizar|cerrar|actualizar|elevar|cubrir|disenar|diseñar)/i;
  const vagueWords = /(mejorar las|apoyar a|trabajar en|lo más posible|avanzar lo más|cosas|varios)/i;
  const sDetailLen = (obj.specific.trim() + ' ' + obj.statement.trim()).length;
  let sScore = 8;
  if (strongActionVerbs.test(statementLower)) sScore += 6;
  if (sDetailLen >= 110) sScore += 6;
  else if (sDetailLen >= 65) sScore += 3;
  if (vagueWords.test(fullText)) sScore -= 5;
  sScore = Math.max(4, Math.min(20, sScore));
  const sStatus = sScore >= 16 ? 'pass' : sScore >= 11 ? 'partial' : 'fail';

  // M — Medible: presencia de cifras, porcentajes, horas, días, cantidades o fuente de medición
  const hasNumbers = /(\d+\s*(%|horas|h\b|días|dias|lotes|pp|puntos|auditorías|auditorias|iniciativas|visitas|médicos|medicos|observaciones|accidentes|marcas|meses|semanas)|\b0\s+(observaciones|accidentes|no conformidades|desviaciones)|≥|<=|>=|\+\d+|-\d+)/i;
  const hasMetricSource = /(lims|sap|mes|crm|sgi|kpi|indicador|reporte|auditoría|auditoria|informe|close-up|iqvia|tablero|índice|indice)/i;
  let mScore = 4;
  if (hasNumbers.test(`${obj.statement} ${obj.measurable}`)) mScore += 11;
  if (hasMetricSource.test(`${obj.statement} ${obj.measurable}`)) mScore += 5;
  if (vagueWords.test(obj.measurable)) mScore = Math.min(mScore, 8);
  mScore = Math.max(4, Math.min(20, mScore));
  const mStatus = mScore >= 16 ? 'pass' : mScore >= 11 ? 'partial' : 'fail';

  // A — Alcanzable: menciona recursos, método, capacidad, herramientas o viabilidad realista
  const hasResources = /(capacidad|recursos|equipo|herramientas|poe|presupuesto|plan|calibrad|turno|metodología|metodologia|capacitación|capacitacion|crm|sap|lims|viable|factible|respaldado|sustentado|soportado|mantenimiento|verificación|verificacion)/i;
  let aScore = 6;
  if (obj.achievable.trim().length >= 45) aScore += 8;
  else if (obj.achievable.trim().length >= 22) aScore += 4;
  if (hasResources.test(obj.achievable)) aScore += 6;
  aScore = Math.max(4, Math.min(20, aScore));
  const aStatus = aScore >= 16 ? 'pass' : aScore >= 11 ? 'partial' : 'fail';

  // R — Relevante: alineación con la DC, gerencia, BPM/SGI o impacto estratégico del negocio
  const hasStrategicLink = /(dc-|descripción de cargo|descripcion de cargo|finalidad|bpm|bpl|sgi|inhrr|mpps|calidad|manufactura|producción|produccion|rentabilidad|mercado|estratégic|estrategic|cliente|abastecimiento|cumplimiento|lopcymat|presupuesto)/i;
  let rScore = 6;
  if (obj.relevant.trim().length >= 45) rScore += 7;
  else if (obj.relevant.trim().length >= 22) rScore += 4;
  if (hasStrategicLink.test(`${obj.relevant} ${obj.statement}`)) rScore += 7;
  if (dc && obj.relevant.toLowerCase().includes(dc.sgiCode.toLowerCase())) rScore = Math.min(20, rScore + 2);
  rScore = Math.max(4, Math.min(20, rScore));
  const rStatus = rScore >= 16 ? 'pass' : rScore >= 11 ? 'partial' : 'fail';

  // T — Tiempo definido: fecha concreta (YYYY-MM-DD, DD/MM/YYYY, mes+año) o hitos definidos
  const hasConcreteDate = /(\d{2}\/\d{2}\/\d{4}|\d{4}-\d{2}-\d{2}|(enero|febrero|marzo|abril|mayo|junio|julio|agosto|septiembre|octubre|noviembre|diciembre)\s+20\d{2}|q[1-4])/i;
  const vagueTime = /(durante el año|próximo año|proximo ano|cuando se pueda|en el futuro)/i;
  let tScore = 5;
  if (obj.targetDate && /^\d{4}-\d{2}-\d{2}$/.test(obj.targetDate)) tScore += 6;
  if (hasConcreteDate.test(`${obj.statement} ${obj.timeBound}`)) tScore += 9;
  else if (obj.timeBound.trim().length >= 25 && !vagueTime.test(obj.timeBound)) tScore += 5;
  if (vagueTime.test(obj.timeBound) && !hasConcreteDate.test(obj.statement)) tScore = Math.min(tScore, 10);
  tScore = Math.max(4, Math.min(20, tScore));
  const tStatus = tScore >= 16 ? 'pass' : tScore >= 11 ? 'partial' : 'fail';

  const criteria: SmartCriterionCheck[] = [
    {
      letter: 'S',
      label: 'Específico',
      status: sStatus,
      score: sScore,
      note:
        sStatus === 'pass'
          ? 'Acción clara, proceso delimitado y alcance bien definido sin ambigüedades.'
          : sStatus === 'partial'
            ? 'Define un objetivo general, pero conviene precisar el proceso exacto y alcance esperado.'
            : 'Redacción demasiado genérica ("mejorar / trabajar en"); requiere verbo de acción y entregable concreto.',
    },
    {
      letter: 'M',
      label: 'Medible',
      status: mStatus,
      score: mScore,
      note:
        mStatus === 'pass'
          ? 'Incluye meta numérica verificable y fuente/indicador objetivo de medición.'
          : mStatus === 'partial'
            ? 'Posee noción de medición, pero falta especificar línea base, porcentaje exacto o fuente del dato.'
            : 'No incluye indicador cuantitativo ni meta numérica verificable (ej. %, horas, lotes, 0 hallazgos).',
    },
    {
      letter: 'A',
      label: 'Alcanzable',
      status: aStatus,
      score: aScore,
      note:
        aStatus === 'pass'
          ? 'Justifica viabilidad con recursos, herramientas y capacidad operativa realista.'
          : aStatus === 'partial'
            ? 'Conviene detallar qué recursos, herramientas o soporte interárea garantizan el logro.'
            : 'No explica cómo ni con qué recursos operativos el cargo podrá alcanzar la meta.',
    },
    {
      letter: 'R',
      label: 'Relevante',
      status: rStatus,
      score: rScore,
      note:
        rStatus === 'pass'
          ? `Vinculado claramente con ${dc ? dc.sgiCode : 'las funciones del cargo'} y el impacto en Laboratorios La Santé.`
          : rStatus === 'partial'
            ? 'Existe relación con el área, pero se recomienda conectarlo explícitamente con una finalidad de la DC.'
            : 'Falta evidenciar el impacto de negocio, calidad (BPM/SGI) o vínculo con la Descripción de Cargo.',
    },
    {
      letter: 'T',
      label: 'Tiempo definido',
      status: tStatus,
      score: tScore,
      note:
        tStatus === 'pass'
          ? 'Establece fecha límite exacta e hitos de seguimiento verificables.'
          : tStatus === 'partial'
            ? 'Posee fecha objetivo, pero el enunciado debe incluir fecha de cierre e hitos intermedios.'
            : 'Plazo ambiguo ("durante el año"); incluya fecha concreta (DD/MM/AAAA) e hitos trimestrales.',
    },
  ];

  const overallScore = criteria.reduce((sum, c) => sum + c.score, 0);
  const qualityTier: SmartAiEvaluation['qualityTier'] =
    overallScore >= 85 ? 'Excelente' : overallScore >= 68 ? 'Sólido' : 'Requiere ajustes';

  const recommendations: string[] = [];
  if (sStatus !== 'pass') {
    recommendations.push(
      `Reemplazar expresiones genéricas por un verbo medible y precisar el proceso/entregable exacto de ${obj.positionTitle}.`
    );
  }
  if (mStatus !== 'pass') {
    recommendations.push(
      'Incorporar un indicador cuantitativo con línea base y meta (ej.: "de 75% a ≥ 95%" o "≤ 48 horas") indicando el sistema fuente (LIMS, SAP, CRM o SGI).'
    );
  }
  if (aStatus !== 'pass') {
    recommendations.push(
      'Especificar los recursos, metodología o capacidad instalada que hacen alcanzable la meta dentro del ciclo evaluado.'
    );
  }
  if (rStatus !== 'pass') {
    recommendations.push(
      `Alinear explícitamente el objetivo con una Finalidad clave de ${dc ? `la DC ${dc.sgiCode}` : 'la Descripción de Cargo vigente'} y las metas de ${obj.gerenciaName}.`
    );
  }
  if (tStatus !== 'pass') {
    recommendations.push(
      `Incluir la fecha límite exacta (${obj.targetDate || 'DD/MM/AAAA'}) dentro del enunciado y definir al menos 1 hito de revisión intermedia.`
    );
  }
  if (recommendations.length === 0) {
    recommendations.push(
      'Objetivo formulado con alta calidad metodológica SMART. Listo para formalizar en la evaluación de desempeño del período.'
    );
  }

  const feedbackSummary =
    qualityTier === 'Excelente'
      ? `Calidad sobresaliente (${overallScore}/100). El objetivo cumple consistentemente los 5 criterios SMART y se alinea con el perfil del cargo.`
      : qualityTier === 'Sólido'
        ? `Calidad adecuada (${overallScore}/100), con oportunidades puntuales de precisión para maximizar su objetividad en la evaluación de desempeño.`
        : `Requiere reformulación antes de aprobar (${overallScore}/100). Se detectaron brechas clave en los criterios SMART que dificultan su medición objetiva.`;

  return {
    evaluatedAt: new Date().toISOString(),
    evaluatedBy: `${evaluatorName} (Evaluador IA SMART)`,
    overallScore,
    qualityTier,
    criteria,
    feedbackSummary,
    recommendations,
  };
}

