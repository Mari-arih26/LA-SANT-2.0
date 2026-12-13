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

export type SessionMode = 'firebase' | 'demo';

export type ModuleRoute =
  | 'dashboard'
  | 'captacion'
  | 'organigrama'
  | 'descripciones'
  | 'mi-dc'
  | 'sincronizacion-ia'
  | 'accesos-temporales'
  | 'repositorios'
  | 'auditoria'
  | 'configuracion';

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
  sede?: string;
  ci?: string;
  emailVerified: boolean;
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
  uid?: string | null;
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
}

export type TempAccessType = 'gerente_dc_edit' | 'colaborador_dc_sign';

export interface TemporaryAccessGrant {
  id: string;
  type: TempAccessType;
  targetUid?: string | null;
  targetEmail: string;
  targetName: string;
  targetRole: RoleId;
  employeeId?: string | null;
  dcId: string;
  dcTitle: string;
  gerenciaName: string;
  grantedBy: string;
  grantedByUid?: string;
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
  actorUid?: string;
  timestamp: string;
  actorName: string;
  actorRole: RoleId;
  action: string;
  entityType: string;
  entityCode: string;
  details: string;
}

export interface AppState {
  gerencias: Gerencia[];
  positions: Position[];
  employees: Employee[];
  jobDescriptions: JobDescription[];
  temporaryAccess: TemporaryAccessGrant[];
  orgChartHistory: OrgChartHistoryItem[];
  dcHistory: DCHistoryItem[];
  auditLogs: AuditLogEntry[];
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
}

export interface AIReconciliationResult {
  totalRowsParsed: number;
  touchedGerenciaIds: string[];
  newPositionsToCreate: Position[];
  newHires: Employee[];
  updatedEmployees: Employee[];
  departedEmployees: Employee[];
  vacanciesDetected: Position[];
}
