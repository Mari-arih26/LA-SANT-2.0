export interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

declare global {
  interface Window {
    __lasanteDeferredInstallPrompt?: BeforeInstallPromptEvent | null;
    __lasanteAppInstalled?: boolean;
  }
}

type Listener = (prompt: BeforeInstallPromptEvent | null, installed: boolean) => void;

const listeners = new Set<Listener>();
let initialized = false;

function notifyAll() {
  const prompt = window.__lasanteDeferredInstallPrompt ?? null;
  const installed = Boolean(window.__lasanteAppInstalled);
  listeners.forEach((fn) => fn(prompt, installed));
}

export function initPwaInstallCapture(): void {
  if (initialized || typeof window === 'undefined') return;
  initialized = true;

  window.addEventListener('beforeinstallprompt', (e: Event) => {
    e.preventDefault();
    window.__lasanteDeferredInstallPrompt = e as BeforeInstallPromptEvent;
    notifyAll();
  });

  window.addEventListener('appinstalled', () => {
    window.__lasanteDeferredInstallPrompt = null;
    window.__lasanteAppInstalled = true;
    notifyAll();
  });
}

export function getDeferredInstallPrompt(): BeforeInstallPromptEvent | null {
  if (typeof window === 'undefined') return null;
  return window.__lasanteDeferredInstallPrompt ?? null;
}

export function clearDeferredInstallPrompt(): void {
  if (typeof window === 'undefined') return;
  window.__lasanteDeferredInstallPrompt = null;
  notifyAll();
}

export function isAppAlreadyInstalled(): boolean {
  if (typeof window === 'undefined') return false;
  return Boolean(
    window.__lasanteAppInstalled ||
      window.matchMedia('(display-mode: standalone)').matches ||
      (window.navigator as Navigator & { standalone?: boolean }).standalone
  );
}

export function subscribePwaInstall(listener: Listener): () => void {
  initPwaInstallCapture();
  listeners.add(listener);
  listener(getDeferredInstallPrompt(), isAppAlreadyInstalled());
  return () => {
    listeners.delete(listener);
  };
}
