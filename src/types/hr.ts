/**
 * Tipos y Modelos de Dominio — Gestión Humana SGI (Laboratorios La Santé C.A.)
 * Alineado con P-G-GH-013 v.3, P-G-GH-015 v.4, Formato E-G-GH-015#1 v.1 y Libro6.ods
 */

export type RoleId =
  | 'admin_planificacion'
  | 'admin_captacion'
  | 'gerente_area'
  | 'colaborador'
  | 'auditor_sgc';

export type ModuleRoute =
  | 'dashboard'
  | 'captacion'
  | 'organigrama'
  | 'descripciones'
  | 'objetivos-smart'
  | 'mi-dc'
  | 'mensajeria'
  | 'sincronizacion-ia'
  | 'accesos-temporales'
  | 'repositorios'
  | 'auditoria';

export type PositionLevel =
  | 'Comité ejecutivo'
  | 'Grupo gerencial'
  | 'Coordinador/Supervisor'
  | 'Especialista'
  | 'Administrativo'
  | 'Operativo';

export type DCStatus =
  | 'Nueva'
  | 'Actualización en curso'
  | 'Pendiente validación gerencial'
  | 'Pendiente firma colaborador'
  | 'Vigente'
  | 'Obsoleta';

export type OrgViewMode = 'title_count' | 'title_only' | 'hybrid_gerencial';
export type OrgPalette = 'institucional' | 'clinico' | 'ejecutivo' | 'auditoria';
export type OrgCardStyle = 'clasico' | 'compacto' | 'detallado';

export interface RoleMetadata {
  id: RoleId;
  label: string;
  shortLabel: string;
  badgeClass: string;
  description: string;
  defaultRoute: ModuleRoute;
}

export interface RolePermissions {
  modules: ModuleRoute[];
  canViewCI: boolean;
  canViewSalary: boolean;
  canEditSalary: boolean;
  canCreateEditDC: boolean;
  canDeleteArchiveDC: boolean;
  canDeleteOrgPosition: boolean;
  canApproveDC: boolean;
  canManageOrgChart: boolean;
  canValidateOrgChart: boolean;
  canUploadDB: boolean;
  canManageTempAccess: boolean;
  canViewManagerDiffs: boolean;
  canDownloadFiles: boolean;
  canExportOrgChart: boolean;
  canUseAI: boolean;
  canSignOwnDC: boolean;
  canViewAuditReports: boolean;
  canDownloadAuditReports: boolean;
  canManageSmartObjectives: boolean;
  canEvaluateSmartObjectives: boolean;
}

export interface UserProfile {
  uid: string;
  email: string;
  displayName: string;
  title: string;
  role: RoleId;
  gerenciaId: string | null;
  employeeId?: string;
  positionId?: string;
  assignedDcId?: string;
  sede?: string;
  ci?: string;
  emailVerified: boolean;
  active?: boolean;
  userType?: 'interno' | 'externo';
  externalOrganization?: string;
  accessExpiresAt?: string | null;
  createdAt?: string;
  updatedAt?: string;
  lastLoginAt?: string;
}

export interface DemoUserCredential extends UserProfile {
  password: string;
}

export interface SignaturePayload {
  signatureDataUrl: string;
  signedAt: string;
  hash: string;
}

export interface ManagerValidationRecord {
  validated: boolean;
  validatedBy: string | null;
  validatedAt: string | null;
  signatureDataUrl: string | null;
  verificationHash?: string | null;
}

export interface GHApprovalRecord {
  approved: boolean;
  approvedBy: string | null;
  approvedAt: string | null;
}

export interface Gerencia {
  id: string;
  sigla: string;
  code: string;
  fullCode: string;
  footerCode: string;
  name: string;
  direccionLibro6: string;
  sede: string;
  version: string;
  effectiveDate: string;
  lastUpdated: string;
  status: string;
  managerName: string;
  managerEmail: string;
  managerValidation: ManagerValidationRecord;
  ghApproval?: GHApprovalRecord;
  managerSignAllowedUntilMs?: number | null;
}

export interface SalaryOffer {
  currency: string;
  min: number;
  max: number;
  packageNotes: string;
}

export interface Position {
  id: string;
  code: string;
  title: string;
  gerenciaId: string;
  department: string;
  sede: string;
  level: PositionLevel;
  bandaSG?: string;
  parentId: string | null;
  isAdvisory?: boolean;
  headcountBudget: number;
  dcId: string | null;
  salaryOffer: SalaryOffer;
}

export interface Employee {
  id: string;
  ficha?: string;
  tipoNomina?: string;
  positionId: string;
  positionCode?: string;
  positionTitle?: string;
  gerenciaId: string;
  gerenciaDpto?: string;
  fullName: string;
  nacionalidad?: string;
  ci: string;
  email: string;
  fechaIngreso?: string;
  hireYear: number;
  bandaSG?: string;
  nivelLLS?: string;
  ceco?: string;
  descripcionCeco?: string;
  localidad?: string;
  sede?: string;
  nivelEduc?: string;
  profesion?: string;
  dcSigned: boolean;
  dcSignedAt: string | null;
  movedPosition?: boolean;
}

export interface FinalidadItem {
  accionFuncion: string;
  resultado: string;
}

export interface NaturalezaAlcance {
  entorno: string;
  actividades: string;
  autoridadAutonomia: string;
  dimension: string;
  organizacion: string;
  otrosRoles: string;
}

export interface RelacionesCargo {
  internas: string;
  externas: string;
}

export interface PerfilCargo {
  nivelEducativo: string;
  experiencia: string;
  conocimientos: string;
  habilidades: string;
}

export interface CollaboratorSignature {
  employeeId: string;
  employeeName: string;
  ci: string;
  email: string;
  signedAt: string;
  signatureDataUrl: string;
  hash: string;
}

export interface ManagerChangeLog {
  id: string;
  changedBy: string;
  changedByEmail: string;
  timestamp: string;
  field: string;
  fieldLabel: string;
  oldValue: string;
  newValue: string;
}

export interface JobDescription {
  id: string;
  formatCode?: string;
  procedureCode?: string;
  sgiCode: string;
  positionId: string;
  positionCode: string;
  title: string;
  suplente?: string;
  gerenciaId: string;
  gerenciaName: string;
  department: string;
  sede: string;
  level: PositionLevel;
  reportsTo: string;
  version: string;
  status: DCStatus;
  createdAt: string;
  updatedAt: string;
  validatedAt: string | null;
  validatedBy: string | null;
  elaboratedBy: string;
  reviewedByQuality?: string;
  approvedByCommittee?: string;
  purpose: string;
  finalidades: FinalidadItem[];
  naturalezaAlcance: NaturalezaAlcance;
  relaciones: RelacionesCargo;
  perfil: PerfilCargo;
  managerValidation: ManagerValidationRecord;
  collaboratorSignatures: CollaboratorSignature[];
  managerChangeLogs: ManagerChangeLog[];
  managerEditAllowedUntilMs?: number | null;
  managerSignAllowedUntilMs?: number | null;
  collaboratorSignAllowedUntilMs?: number | null;
}

export type TempAccessType =
  | 'gerente_org_sign'
  | 'gerente_dc_edit'
  | 'gerente_dc_sign'
  | 'colaborador_dc_sign';

export interface TemporaryAccessGrant {
  id: string;
  type: TempAccessType;
  targetUid?: string | null;
  targetEmail: string;
  targetName: string;
  targetRole: RoleId;
  employeeId?: string | null;
  gerenciaId?: string | null;
  dcId: string;
  dcTitle: string;
  gerenciaName: string;
  grantedBy: string;
  grantedAt: string;
  expiresAt: string;
  active: boolean;
  reason: string;
  accessToken: string;
}

export interface OrgNodeSnapshot {
  code: string;
  title: string;
  level: string;
  occupants: number;
}

export interface OrgChartHistoryItem {
  id: string;
  gerenciaId: string;
  gerenciaCode: string;
  gerenciaName: string;
  version: string;
  createdAt: string;
  archivedAt: string;
  validatedBy: string;
  validatedAt: string;
  totalPositions: number;
  totalEmployees: number;
  summary: string;
  nodesSnapshot: OrgNodeSnapshot[];
}

export interface DCHistoryItem {
  id: string;
  dcId: string;
  sgiCode: string;
  positionCode: string;
  title: string;
  gerenciaId: string;
  gerenciaName: string;
  version: string;
  createdAt: string;
  validatedAt: string;
  archivedAt: string;
  validatedBy: string;
  changeSummary: string;
  purpose: string;
  finalidades: FinalidadItem[];
}

export interface AuditLogEntry {
  id: string;
  timestamp: string;
  actorName: string;
  actorRole: RoleId;
  action: string;
  entityType: string;
  entityCode: string;
  details: string;
}

export type SmartCriterionLetter = 'S' | 'M' | 'A' | 'R' | 'T';
export type SmartCriterionStatus = 'pass' | 'partial' | 'fail';

export interface SmartCriterionCheck {
  letter: SmartCriterionLetter;
  label: string;
  status: SmartCriterionStatus;
  score: number; // 0..20
  note: string;
}

export interface SmartAiEvaluation {
  evaluatedAt: string;
  evaluatedBy: string;
  overallScore: number; // 0..100
  qualityTier: 'Excelente' | 'Sólido' | 'Requiere ajustes';
  criteria: SmartCriterionCheck[];
  feedbackSummary: string;
  recommendations: string[];
}

export interface SmartObjective {
  id: string;
  gerenciaId: string;
  gerenciaName: string;
  positionId: string;
  positionCode: string;
  positionTitle: string;
  cycle: string; // e.g. 'Ciclo Desempeño 2026-2027'
  title: string;
  statement: string;
  specific: string;
  measurable: string;
  achievable: string;
  relevant: string;
  timeBound: string;
  targetDate: string;
  weightPct?: number;
  createdBy: string;
  createdByEmail: string;
  createdAt: string;
  updatedAt: string;
  aiGenerated?: boolean;
  evaluation?: SmartAiEvaluation | null;
}

export interface NewUserAccountInput {
  displayName: string;
  email: string;
  password: string;
  role: RoleId;
  title: string;
  gerenciaId: string | null;
  employeeId?: string;
  positionId?: string;
  sede?: string;
  userType?: 'interno' | 'externo';
  externalOrganization?: string;
  accessExpiresAt?: string | null;
  sendResetEmail?: boolean;
}

export interface ActiveAuditSession {
  id: string;
  active: boolean;
  auditorUid: string;
  auditorName: string;
  auditorEmail: string;
  auditorOrg?: string;
  startedAt: string;
  endedAt?: string | null;
  scopeNote?: string;
}

export type AuditReportStatus =
  | 'Conforme'
  | 'Conforme con observaciones'
  | 'No conformidad menor'
  | 'No conformidad mayor';

export interface AuditReport {
  id: string;
  code: string;
  title: string;
  auditType: 'Interna' | 'Externa';
  auditDate: string;
  submittedAt: string;
  auditorUid: string;
  auditorName: string;
  auditorEmail: string;
  auditorOrg?: string;
  scope: string;
  findings: string;
  observations: string;
  recommendations: string;
  status: AuditReportStatus;
}

export type NotificationCategory =
  | 'validacion_dc'
  | 'validacion_org'
  | 'firma_dc'
  | 'auditoria'
  | 'mensaje'
  | 'sistema';

export interface InternalNotification {
  id: string;
  recipientUid?: string;
  recipientEmail: string;
  recipientRole?: RoleId;
  senderUid?: string;
  senderName: string;
  senderEmail: string;
  senderRole: RoleId;
  category: NotificationCategory;
  title: string;
  body: string;
  route: ModuleRoute;
  targetId?: string;
  createdAt: string;
  read: boolean;
}

export interface InternalMessage {
  id: string;
  threadId: string;
  senderUid: string;
  senderName: string;
  senderEmail: string;
  senderRole: RoleId;
  recipientUid?: string;
  recipientEmail: string;
  recipientName: string;
  recipientRole?: RoleId;
  subject?: string;
  body: string;
  actionRoute?: ModuleRoute;
  actionTargetId?: string;
  actionLabel?: string;
  createdAt: string;
  read: boolean;
}

export interface AppState {
  users: UserProfile[];
  gerencias: Gerencia[];
  positions: Position[];
  employees: Employee[];
  jobDescriptions: JobDescription[];
  smartObjectives: SmartObjective[];
  temporaryAccess: TemporaryAccessGrant[];
  orgChartHistory: OrgChartHistoryItem[];
  dcHistory: DCHistoryItem[];
  auditLogs: AuditLogEntry[];
  activeAudit: ActiveAuditSession | null;
  auditReports: AuditReport[];
  notifications: InternalNotification[];
  messages: InternalMessage[];
}

export interface KpiSummary {
  totalPositions: number;
  totalEmployees: number;
  vacantPositions: number;
  totalOpenSlots: number;
  vacantPositionsList: Position[];
  totalDCsCreated: number;
  missingDCs: number;
  positionsWithoutDC: Position[];
  signedAssignments: number;
  pendingSignatures: number;
  pendingValidationDCs: number;
  draftOrUpdatingDCs: number;
  vigenteDCs: number;
  validOrgCharts: number;
  totalOrgCharts: number;
}

export interface AppNotification {
  id: string;
  title: string;
  description: string;
  route: ModuleRoute;
  dcId?: string;
  targetId?: string;
  createdAt?: string;
  read?: boolean;
  persistedId?: string;
  category?: NotificationCategory;
}

export interface AIDraftResult {
  mode: 'structured' | 'independent';
  engine: string;
  purpose: string;
  finalidades: FinalidadItem[];
  naturalezaAlcance: NaturalezaAlcance;
  relaciones: RelacionesCargo;
  perfil: PerfilCargo;
  overlapFindings: Array<{
    positionCode: string;
    positionTitle: string;
    level?: string;
    reservedScope: string;
  }>;
  overlapSummary: string;
}

export interface NormalizedEmployeeRow {
  tipoNomina: string;
  direccion: string;
  gerenciaDpto: string;
  ficha: string;
  nacionalidad: string;
  ci: string;
  fullName: string;
  fechaIngreso: string;
  hireYear: number;
  positionCode: string;
  positionTitle: string;
  bandaSG: string;
  nivelLLS: string;
  level: PositionLevel;
  ceco: string;
  descripcionCeco: string;
  sede: string;
  localidad: string;
  nivelEduc: string;
  profesion: string;
  email: string;
  isVacancyRow?: boolean;
  reportsToCode?: string;
}

export interface FilledVacancyRecord {
  positionId: string;
  positionCode: string;
  positionTitle: string;
  gerenciaId: string;
  gerenciaName: string;
  employee: Employee;
  dcId: string | null;
  dcStatusLabel: string;
}

export interface AIReconciliationResult {
  totalRowsParsed: number;
  touchedGerenciaIds: string[];
  newGerenciasToCreate: Gerencia[];
  newPositionsToCreate: Position[];
  newDCsToCreate: JobDescription[];
  newHires: Employee[];
  updatedEmployees: Employee[];
  departedEmployees: Employee[];
  vacanciesDetected: Position[];
  filledVacancies: FilledVacancyRecord[];
}
