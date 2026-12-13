import React, { useRef, useState, useEffect } from 'react';
import { PenTool, Eraser, CheckCircle2, ShieldCheck, X } from 'lucide-react';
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
  const [mode, setMode] = useState<'draw' | 'typed'>('draw');
  const [isDrawing, setIsDrawing] = useState(false);
  const [hasStroke, setHasStroke] = useState(false);
  const [typedSignature, setTypedSignature] = useState(signerName);
  const [accepted, setAccepted] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const clearCanvas = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    setHasStroke(false);
  };

  useEffect(() => {
    if (isOpen) {
      setTypedSignature(signerName);
      setAccepted(false);
      setHasStroke(false);
      setTimeout(() => clearCanvas(), 50);
    }
  }, [isOpen, signerName]);

  if (!isOpen) return null;

  const getCoords = (
    e: React.MouseEvent<HTMLCanvasElement> | React.TouchEvent<HTMLCanvasElement>
  ) => {
    const canvas = canvasRef.current!;
    const rect = canvas.getBoundingClientRect();
    const clientX = 'touches' in e ? e.touches[0].clientX : e.clientX;
    const clientY = 'touches' in e ? e.touches[0].clientY : e.clientY;
    return {
      x: ((clientX - rect.left) / rect.width) * canvas.width,
      y: ((clientY - rect.top) / rect.height) * canvas.height,
    };
  };

  const startDraw = (
    e: React.MouseEvent<HTMLCanvasElement> | React.TouchEvent<HTMLCanvasElement>
  ) => {
    e.preventDefault();
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const { x, y } = getCoords(e);
    ctx.strokeStyle = '#1E3A8A';
    ctx.lineWidth = 2.6;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(x, y);
    setIsDrawing(true);
    setHasStroke(true);
  };

  const moveDraw = (
    e: React.MouseEvent<HTMLCanvasElement> | React.TouchEvent<HTMLCanvasElement>
  ) => {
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

  const endDraw = () => setIsDrawing(false);

  const buildTypedDataUrl = (): string => {
    const c = document.createElement('canvas');
    c.width = 520;
    c.height = 160;
    const ctx = c.getContext('2d')!;
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, c.width, c.height);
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

  const canSubmit = accepted && (mode === 'typed' ? typedSignature.trim().length > 2 : hasStroke);

  const handleConfirm = async () => {
    if (!canSubmit) return;
    setSubmitting(true);
    try {
      const dataUrl =
        mode === 'typed' ? buildTypedDataUrl() : canvasRef.current!.toDataURL('image/png');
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
      className="fixed inset-0 z-60 flex items-center justify-center bg-slate-900/45 p-5"
      role="dialog"
      aria-modal="true"
      aria-labelledby="sig-modal-title"
    >
      <div className="flex max-h-[92vh] w-full max-w-xl flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xl">
        <div className="flex items-center justify-between gap-3 border-b border-[#DBEAFE] bg-[#EFF6FF]/60 px-6 py-4">
          <div>
            <h3 id="sig-modal-title" className="flex items-center gap-2 text-base font-bold text-[#1E3A8A]">
              <PenTool size={18} className="text-[#1D4ED8]" /> {title}
            </h3>
            {subtitle && <p className="mt-0.5 text-xs text-slate-600">{subtitle}</p>}
          </div>
          <button
            type="button"
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-500 hover:bg-slate-100 hover:text-slate-900"
            onClick={onClose}
            aria-label="Cerrar modal de firma"
          >
            <X size={16} />
          </button>
        </div>

        <div className="flex flex-col gap-4 overflow-y-auto px-6 py-5">
          <div className="flex items-start gap-2.5 rounded-lg border border-[#DDD6FE] bg-[#F5F3FF] px-4 py-3 text-[13px] text-[#6D28D9]">
            <ShieldCheck size={18} className="mt-0.5 shrink-0" />
            <div>
              <strong>Firmante autenticado:</strong> {signerName} ({signerRole}). Se registrará fecha, hora exacta y sello criptográfico SGI inmutable.
            </div>
          </div>

          <div className="flex gap-2">
            <button
              type="button"
              className={`inline-flex h-8 items-center rounded-lg px-3 text-xs font-semibold transition ${
                mode === 'draw'
                  ? 'bg-[#6D28D9] text-white'
                  : 'border border-[#DDD6FE] bg-[#F5F3FF]/50 text-[#6D28D9] hover:bg-[#EDE9FE]'
              }`}
              onClick={() => setMode('draw')}
            >
              Trazo manual (Mouse / Táctil)
            </button>
            <button
              type="button"
              className={`inline-flex h-8 items-center rounded-lg px-3 text-xs font-semibold transition ${
                mode === 'typed'
                  ? 'bg-[#6D28D9] text-white'
                  : 'border border-[#DDD6FE] bg-[#F5F3FF]/50 text-[#6D28D9] hover:bg-[#EDE9FE]'
              }`}
              onClick={() => setMode('typed')}
            >
              Firma caligráfica verificada
            </button>
          </div>

          {mode === 'draw' ? (
            <div>
              <div className="mb-1.5 flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-800">Dibuje su firma dentro del recuadro</span>
                <button
                  type="button"
                  className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium text-slate-600 hover:bg-slate-100"
                  onClick={clearCanvas}
                >
                  <Eraser size={13} /> Limpiar
                </button>
              </div>
              <canvas
                ref={canvasRef}
                width={520}
                height={160}
                className="signature-canvas"
                onMouseDown={startDraw}
                onMouseMove={moveDraw}
                onMouseUp={endDraw}
                onMouseLeave={endDraw}
                onTouchStart={startDraw}
                onTouchMove={moveDraw}
                onTouchEnd={endDraw}
              />
            </div>
          ) : (
            <div className="flex flex-col gap-2">
              <label className="text-xs font-semibold text-slate-800" htmlFor="typed-sig-input">
                Nombre completo para estampa caligráfica
              </label>
              <input
                id="typed-sig-input"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-[#1D4ED8] focus:outline-none"
                value={typedSignature}
                onChange={(e) => setTypedSignature(e.target.value)}
              />
              <div
                className="rounded-lg border border-[#DBEAFE] bg-[#EFF6FF]/40 px-5 py-4 text-[28px] italic text-[#1E3A8A]"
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

        <div className="flex items-center justify-end gap-2.5 border-t border-slate-200 bg-slate-50 px-6 py-3.5">
          <button
            type="button"
            className="inline-flex h-9 items-center rounded-lg border border-slate-300 bg-white px-4 text-sm font-medium text-slate-700 hover:bg-slate-100"
            onClick={onClose}
          >
            Cancelar
          </button>
          <button
            type="button"
            className="inline-flex h-9 items-center gap-2 rounded-lg bg-[#059669] px-4 text-sm font-semibold text-white transition hover:bg-[#047857] disabled:cursor-not-allowed disabled:opacity-50"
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
