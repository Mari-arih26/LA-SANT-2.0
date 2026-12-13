import React, { Component, type ErrorInfo, type ReactNode } from 'react';
import { AlertTriangle, RefreshCw, ShieldAlert } from 'lucide-react';
import type { FirestoreErrorInfo } from '../firebase/config';

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
  firestoreError: FirestoreErrorInfo | null;
}

function tryParseFirestoreError(message: string): FirestoreErrorInfo | null {
  try {
    const parsed = JSON.parse(message) as Partial<FirestoreErrorInfo>;
    if (parsed && typeof parsed.error === 'string' && typeof parsed.operationType === 'string') {
      return parsed as FirestoreErrorInfo;
    }
    return null;
  } catch {
    return null;
  }
}

export default class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  public state: ErrorBoundaryState = {
    hasError: false,
    errorMessage: '',
    firestoreError: null,
  };

  public static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    const firestoreError = tryParseFirestoreError(error.message);
    return {
      hasError: true,
      errorMessage: error.message || 'Ocurrió un error inesperado en la plataforma.',
      firestoreError,
    };
  }

  public componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error('ErrorBoundary capturó un error:', error, info.componentStack);
  }

  private handleReload = () => {
    this.setState({ hasError: false, errorMessage: '', firestoreError: null });
    window.location.reload();
  };

  public render(): ReactNode {
    if (!this.state.hasError) {
      return this.props.children;
    }

    const fsErr = this.state.firestoreError;
    const isPermissionError =
      fsErr?.error.toLowerCase().includes('permission') ||
      this.state.errorMessage.toLowerCase().includes('permission');

    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F8FAFC] p-6">
        <div className="w-full max-w-lg rounded-xl border border-slate-200 bg-white p-7 shadow-sm">
          <div className="mb-4 flex items-center gap-3">
            <div
              className={`flex h-11 w-11 items-center justify-center rounded-lg ${
                isPermissionError ? 'bg-amber-50 text-amber-700' : 'bg-red-50 text-red-700'
              }`}
            >
              {isPermissionError ? <ShieldAlert size={22} /> : <AlertTriangle size={22} />}
            </div>
            <div>
              <h1 className="text-base font-bold text-slate-900">
                {isPermissionError
                  ? 'Acceso restringido por política de seguridad Firestore'
                  : 'Error de ejecución en Gestión Humana SGI'}
              </h1>
              <p className="text-xs text-slate-500">
                Laboratorios La Santé C.A. · Protección de Integridad de Datos
              </p>
            </div>
          </div>

          <div className="rounded-lg border border-slate-200 bg-slate-50 p-3.5 text-xs text-slate-700">
            {fsErr ? (
              <div className="space-y-1.5">
                <div>
                  <span className="font-semibold text-slate-900">Operación:</span>{' '}
                  <span className="uppercase">{fsErr.operationType}</span>
                </div>
                {fsErr.path && (
                  <div>
                    <span className="font-semibold text-slate-900">Colección / Ruta:</span>{' '}
                    <code>{fsErr.path}</code>
                  </div>
                )}
                <div>
                  <span className="font-semibold text-slate-900">Detalle:</span> {fsErr.error}
                </div>
              </div>
            ) : (
              <div>{this.state.errorMessage}</div>
            )}
          </div>

          <p className="mt-4 text-xs leading-relaxed text-slate-600">
            {isPermissionError
              ? 'Su rol actual no tiene permisos para realizar esta operación en Cloud Firestore. Verifique su perfil asignado con Administración de Planificación.'
              : 'Puede recargar la aplicación para restablecer su sesión de manera segura.'}
          </p>

          <button
            type="button"
            onClick={this.handleReload}
            className="mt-5 inline-flex h-10 w-full items-center justify-center gap-2 rounded-lg bg-[#0F4C81] px-4 text-sm font-semibold text-white hover:bg-[#0B3A63]"
          >
            <RefreshCw size={15} /> Recargar plataforma
          </button>
        </div>
      </div>
    );
  }
}
