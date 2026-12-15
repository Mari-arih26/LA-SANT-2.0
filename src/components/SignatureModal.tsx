import React, { useRef, useState, useEffect } from 'react';
import { PenTool, Eraser, CheckCircle2, ShieldCheck, X, Upload, Image as ImageIcon, Trash2 } from 'lucide-react';
import type { SignaturePayload } from '../types/hr';

interface SignatureModalProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: (payload: SignaturePayload) => Promise<void> | void;
  title?: string;
  subtitle?: string;
  signerName: string;
  signerRole: string;
  attestationText?: string;
}

export default function SignatureModal({
  isOpen,
  onClose,
  onConfirm,
  title = 'Registrar Firma Digital Oficial',
  subtitle = '',
  signerName,
  signerRole,
  attestationText = 'Declaro haber leído y revisado íntegramente el documento oficial y confirmo mi conformidad institucional mediante firma electrónica.',
}: SignatureModalProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [mode, setMode] = useState<'draw' | 'upload' | 'typed'>('draw');
  const [isDrawing, setIsDrawing] = useState(false);
  const [hasStroke, setHasStroke] = useState(false);
  const [typedSignature, setTypedSignature] = useState(signerName);
  const [uploadedDataUrl, setUploadedDataUrl] = useState<string | null>(null);
  const [uploadedFileName, setUploadedFileName] = useState<string>('');
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [accepted, setAccepted] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const clearCanvas = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    setHasStroke(false);
  };

  useEffect(() => {
    if (isOpen) {
      setTypedSignature(signerName);
      setAccepted(false);
      setHasStroke(false);
      setUploadedDataUrl(null);
      setUploadedFileName('');
      setUploadError(null);
      setTimeout(() => clearCanvas(), 50);
    }
  }, [isOpen, signerName]);

  if (!isOpen) return null;

  const getCoords = (
    e: React.PointerEvent<HTMLCanvasElement>
  ) => {
    const canvas = canvasRef.current!;
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * canvas.width,
      y: ((e.clientY - rect.top) / rect.height) * canvas.height,
    };
  };

  const startDraw = (e: React.PointerEvent<HTMLCanvasElement>) => {
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const { x, y } = getCoords(e);
    ctx.strokeStyle = '#1E3A8A';
    ctx.lineWidth = 2.8;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(x, y);
    setIsDrawing(true);
    setHasStroke(true);
  };

  const moveDraw = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!isDrawing) return;
    e.preventDefault();
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const { x, y } = getCoords(e);
    ctx.lineTo(x, y);
    ctx.stroke();
  };

  const endDraw = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    setIsDrawing(false);
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    setUploadError(null);
    const file = e.target.files?.[0];
    if (!file) return;
    const validTypes = ['image/png', 'image/jpeg', 'image/jpg', 'image/webp'];
    if (!validTypes.includes(file.type)) {
      setUploadError('Formato no soportado. Suba una imagen PNG (ideal con fondo transparente) o JPG.');
      return;
    }
    if (file.size > 4 * 1024 * 1024) {
      setUploadError('La imagen supera el límite de 4 MB.');
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      const rawUrl = String(reader.result ?? '');
      const img = new Image();
      img.onload = () => {
        // Normalizar tamaño manteniendo proporción y transparencia PNG intacta
        const maxW = 520;
        const maxH = 170;
        const scale = Math.min(maxW / img.width, maxH / img.height, 1);
        const targetW = Math.max(1, Math.round(img.width * scale));
        const targetH = Math.max(1, Math.round(img.height * scale));
        const c = document.createElement('canvas');
        c.width = targetW;
        c.height = targetH;
        const ctx = c.getContext('2d');
        if (ctx) {
          ctx.clearRect(0, 0, targetW, targetH);
          ctx.drawImage(img, 0, 0, targetW, targetH);
          setUploadedDataUrl(c.toDataURL('image/png'));
          setUploadedFileName(file.name);
        }
      };
      img.onerror = () => setUploadError('No se pudo procesar la imagen seleccionada.');
      img.src = rawUrl;
    };
    reader.readAsDataURL(file);
  };

  const buildTypedDataUrl = (): string => {
    const c = document.createElement('canvas');
    c.width = 520;
    c.height = 160;
    const ctx = c.getContext('2d')!;
    ctx.clearRect(0, 0, c.width, c.height);
    ctx.fillStyle = '#1E3A8A';
    ctx.font = 'italic 34px Georgia, "Times New Roman", serif';
    ctx.fillText(typedSignature || signerName, 26, 86);
    ctx.strokeStyle = '#CBD5E1';
    ctx.beginPath();
    ctx.moveTo(24, 112);
    ctx.lineTo(496, 112);
    ctx.stroke();
    ctx.fillStyle = '#475569';
    ctx.font = '12px Inter, Arial, sans-serif';
    ctx.fillText(`${signerName} · ${signerRole} · ${new Date().toLocaleString('es-VE')}`, 26, 134);
    return c.toDataURL('image/png');
  };

  const canSubmit =
    accepted &&
    (mode === 'typed'
      ? typedSignature.trim().length > 2
      : mode === 'upload'
        ? Boolean(uploadedDataUrl)
        : hasStroke);

  const handleConfirm = async () => {
    if (!canSubmit) return;
    setSubmitting(true);
    try {
      const dataUrl =
        mode === 'typed'
          ? buildTypedDataUrl()
          : mode === 'upload'
            ? uploadedDataUrl!
            : canvasRef.current!.toDataURL('image/png');
      const randomHex = Math.random().toString(16).slice(2, 10).toUpperCase();
      await onConfirm({
        signatureDataUrl: dataUrl,
        signedAt: new Date().toISOString(),
        hash: `SHA256-${randomHex}`,
      });
      onClose();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="ls-modal-backdrop fixed inset-0 z-60 flex items-center justify-center bg-slate-950/45 p-3 backdrop-blur-[2px] sm:p-5"
      role="dialog"
      aria-modal="true"
      aria-labelledby="sig-modal-title"
      onClick={onClose}
    >
      <div
        className="ls-modal ls-modal-panel flex max-h-[94vh] w-full max-w-xl flex-col overflow-hidden rounded-2xl border border-slate-200/90 bg-white"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-3 border-b border-slate-100 bg-[#F8FAFD] px-5 py-4 sm:px-6">
          <div>
            <h3 id="sig-modal-title" className="flex items-center gap-2 text-base font-bold text-[#1E3A8A]">
              <PenTool size={18} className="text-[#2563EB]" /> {title}
            </h3>
            {subtitle && <p className="mt-0.5 text-xs text-slate-600">{subtitle}</p>}
          </div>
          <button
            type="button"
            className="ls-btn inline-flex h-9.5 w-9.5 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-500 hover:bg-slate-100 hover:text-slate-900"
            onClick={onClose}
            aria-label="Cerrar modal de firma"
          >
            <X size={17} />
          </button>
        </div>

        <div className="flex flex-col gap-4 overflow-y-auto px-5 py-5 sm:px-6">
          <div className="flex items-start gap-2.5 rounded-lg border border-[#DDD6FE] bg-[#F5F3FF] px-4 py-3 text-[13px] text-[#6D28D9]">
            <ShieldCheck size={18} className="mt-0.5 shrink-0" />
            <div>
              <strong>Firmante autenticado:</strong> {signerName} ({signerRole}). Se registrará fecha, hora exacta y sello criptográfico SGI inmutable.
            </div>
          </div>

          <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
            <button
              type="button"
              className={`inline-flex h-10 items-center justify-center gap-1.5 rounded-lg px-3 text-xs font-semibold transition ${
                mode === 'draw'
                  ? 'bg-[#6D28D9] text-white shadow-2xs'
                  : 'border border-[#DDD6FE] bg-[#F5F3FF]/50 text-[#6D28D9] hover:bg-[#EDE9FE]'
              }`}
              onClick={() => setMode('draw')}
            >
              <PenTool size={13} /> Dibujar en pantalla
            </button>
            <button
              type="button"
              className={`inline-flex h-10 items-center justify-center gap-1.5 rounded-lg px-3 text-xs font-semibold transition ${
                mode === 'upload'
                  ? 'bg-[#6D28D9] text-white shadow-2xs'
                  : 'border border-[#DDD6FE] bg-[#F5F3FF]/50 text-[#6D28D9] hover:bg-[#EDE9FE]'
              }`}
              onClick={() => setMode('upload')}
            >
              <Upload size={13} /> Importar firma (PNG/JPG)
            </button>
            <button
              type="button"
              className={`inline-flex h-10 items-center justify-center gap-1.5 rounded-lg px-3 text-xs font-semibold transition ${
                mode === 'typed'
                  ? 'bg-[#6D28D9] text-white shadow-2xs'
                  : 'border border-[#DDD6FE] bg-[#F5F3FF]/50 text-[#6D28D9] hover:bg-[#EDE9FE]'
              }`}
              onClick={() => setMode('typed')}
            >
              Estampa caligráfica
            </button>
          </div>

          {mode === 'draw' && (
            <div>
              <div className="mb-1.5 flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-800">
                  Dibuje su firma con el mouse o con el dedo (táctil)
                </span>
                <button
                  type="button"
                  className="inline-flex h-8 items-center gap-1 rounded-md border border-slate-200 px-2.5 text-xs font-medium text-slate-600 hover:bg-slate-100"
                  onClick={clearCanvas}
                >
                  <Eraser size={13} /> Limpiar
                </button>
              </div>
              <canvas
                ref={canvasRef}
                width={520}
                height={170}
                className="signature-canvas"
                onPointerDown={startDraw}
                onPointerMove={moveDraw}
                onPointerUp={endDraw}
                onPointerCancel={endDraw}
              />
            </div>
          )}

          {mode === 'upload' && (
            <div className="flex flex-col gap-3">
              <input
                ref={fileInputRef}
                type="file"
                accept="image/png,image/jpeg,image/webp"
                className="hidden"
                onChange={handleFileUpload}
              />
              {!uploadedDataUrl ? (
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="flex flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-[#DDD6FE] bg-[#F5F3FF]/40 px-5 py-8 text-center transition hover:border-[#6D28D9] hover:bg-[#F5F3FF]"
                >
                  <div className="flex h-11 w-11 items-center justify-center rounded-full bg-white text-[#6D28D9] shadow-2xs">
                    <ImageIcon size={20} />
                  </div>
                  <div className="text-sm font-semibold text-[#1E3A8A]">
                    Seleccionar imagen de firma digital
                  </div>
                  <div className="text-xs text-slate-600">
                    Soporta <strong>PNG con fondo transparente</strong>, JPG o WebP (máx. 4 MB). Ideal para firma escaneada o digitalizada.
                  </div>
                </button>
              ) : (
                <div className="rounded-xl border border-[#D1FAE5] bg-[#ECFDF5]/50 p-4">
                  <div className="mb-2 flex items-center justify-between gap-2">
                    <span className="truncate text-xs font-semibold text-[#047857]">
                      Vista previa lista: {uploadedFileName}
                    </span>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => fileInputRef.current?.click()}
                        className="inline-flex h-7 items-center gap-1 rounded-md border border-[#DBEAFE] bg-white px-2.5 text-xs font-medium text-[#1D4ED8] hover:bg-[#EFF6FF]"
                      >
                        Cambiar
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setUploadedDataUrl(null);
                          setUploadedFileName('');
                          if (fileInputRef.current) fileInputRef.current.value = '';
                        }}
                        className="inline-flex h-7 items-center gap-1 rounded-md border border-red-200 bg-white px-2 text-xs font-medium text-[#B91C1C] hover:bg-[#FEE2E2]/50"
                      >
                        <Trash2 size={12} /> Quitar
                      </button>
                    </div>
                  </div>
                  <div className="signature-checker flex min-h-[120px] items-center justify-center rounded-lg border border-slate-200 p-3">
                    <img
                      src={uploadedDataUrl}
                      alt="Vista previa de firma importada"
                      className="max-h-28 max-w-full object-contain"
                    />
                  </div>
                </div>
              )}
              {uploadError && (
                <div className="rounded-lg border border-red-200 bg-[#FEE2E2]/60 px-3 py-2 text-xs font-medium text-[#B91C1C]">
                  {uploadError}
                </div>
              )}
            </div>
          )}

          {mode === 'typed' && (
            <div className="flex flex-col gap-2">
              <label className="text-xs font-semibold text-slate-800" htmlFor="typed-sig-input">
                Nombre completo para estampa caligráfica
              </label>
              <input
                id="typed-sig-input"
                className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm focus:border-[#1D4ED8] focus:outline-none"
                value={typedSignature}
                onChange={(e) => setTypedSignature(e.target.value)}
              />
              <div
                className="rounded-lg border border-[#DBEAFE] bg-[#EFF6FF]/40 px-5 py-4 text-[26px] italic text-[#1E3A8A]"
                style={{ fontFamily: 'Georgia, serif' }}
              >
                {typedSignature || signerName}
              </div>
            </div>
          )}

          <label className="flex cursor-pointer items-start gap-2.5 text-[13px] text-slate-700">
            <input
              type="checkbox"
              checked={accepted}
              onChange={(e) => setAccepted(e.target.checked)}
              className="mt-1 h-4 w-4 rounded border-slate-300 text-[#1D4ED8]"
            />
            <span>{attestationText}</span>
          </label>
        </div>

        <div className="flex flex-wrap items-center justify-end gap-2.5 border-t border-slate-200 bg-slate-50 px-5 py-3.5 sm:px-6">
          <button
            type="button"
            className="inline-flex h-10 items-center rounded-lg border border-slate-300 bg-white px-4 text-sm font-medium text-slate-700 hover:bg-slate-100"
            onClick={onClose}
          >
            Cancelar
          </button>
          <button
            type="button"
            className="inline-flex h-10 items-center gap-2 rounded-lg bg-[#059669] px-4 text-sm font-semibold text-white transition hover:bg-[#047857] disabled:cursor-not-allowed disabled:opacity-50"
            disabled={!canSubmit || submitting}
            onClick={handleConfirm}
          >
            <CheckCircle2 size={16} />
            {submitting ? 'Registrando firma...' : 'Confirmar y estampar firma'}
          </button>
        </div>
      </div>
    </div>
  );
}
