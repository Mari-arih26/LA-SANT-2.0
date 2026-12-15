import React, { useEffect, useMemo, useState } from 'react';
import { MessageSquare, Send, Search, User, ArrowUpRight, ShieldCheck } from 'lucide-react';
import { ROLE_META, ROLES } from '../utils/rbac';
import type { AppState, InternalMessage, ModuleRoute, RoleId, UserProfile } from '../types/hr';

interface ContactEntry {
  uid?: string;
  email: string;
  name: string;
  role: RoleId;
  subtitle: string;
  isRegisteredAccount: boolean;
}

interface MessagingModuleProps {
  user: UserProfile;
  state: AppState;
  initialThreadId?: string | null;
  onClearInitialThread?: () => void;
  onOpenActionLink?: (route: ModuleRoute, targetId?: string) => void;
  onSendMessage: (payload: {
    recipientUid?: string;
    recipientEmail: string;
    recipientName: string;
    recipientRole?: RoleId;
    subject?: string;
    body: string;
  }) => void;
  onMarkThreadRead: (threadId: string) => void;
}

export function buildThreadId(emailA: string, emailB: string): string {
  const pair = [emailA.trim().toLowerCase(), emailB.trim().toLowerCase()].sort();
  return `thread_${pair[0]}__${pair[1]}`;
}

export default function MessagingModule({
  user,
  state,
  initialThreadId,
  onClearInitialThread,
  onOpenActionLink,
  onSendMessage,
  onMarkThreadRead,
}: MessagingModuleProps) {
  const [search, setSearch] = useState('');
  const [selectedEmail, setSelectedEmail] = useState<string>('');
  const [subject, setSubject] = useState('');
  const [draftBody, setDraftBody] = useState('');

  const myEmail = user.email.trim().toLowerCase();
  const isAdmin = user.role === ROLES.ADMIN_PLANIFICACION;

  // Matriz estricta de comunicación entre roles usando exclusivamente usuarios reales de Firestore (`state.users`)
  const contacts = useMemo<ContactEntry[]>(() => {
    const map = new Map<string, ContactEntry>();
    const addContact = (c: ContactEntry) => {
      const key = c.email.trim().toLowerCase();
      if (!key || key === myEmail) return;
      const existing = map.get(key);
      if (!existing || (!existing.isRegisteredAccount && c.isRegisteredAccount)) {
        map.set(key, { ...c, email: key });
      }
    };

    if (isAdmin) {
      // Administrador (Planificación) puede comunicarse con TODOS los roles reales registrados en Firestore
      for (const u of state.users) {
        if (u.active === false) continue;
        const gerName = state.gerencias.find((g) => g.id === u.gerenciaId)?.name;
        addContact({
          uid: u.uid,
          email: u.email,
          name: u.displayName,
          role: u.role,
          subtitle: u.externalOrganization
            ? `${u.title} · ${u.externalOrganization}`
            : gerName
              ? `${u.title} · ${gerName}`
              : u.title,
          isRegisteredAccount: true,
        });
      }
      // Incluir participantes con hilos existentes si aún no aparecieron arriba
      for (const m of state.messages) {
        const otherEmail =
          m.senderEmail.toLowerCase() === myEmail ? m.recipientEmail : m.senderEmail;
        const otherName =
          m.senderEmail.toLowerCase() === myEmail ? m.recipientName : m.senderName;
        const otherRole =
          m.senderEmail.toLowerCase() === myEmail
            ? (m.recipientRole ?? ROLES.COLABORADOR)
            : m.senderRole;
        const otherUid =
          m.senderEmail.toLowerCase() === myEmail ? m.recipientUid : m.senderUid;
        addContact({
          uid: otherUid,
          email: otherEmail,
          name: otherName,
          role: otherRole,
          subtitle: 'Conversación activa',
          isRegisteredAccount: Boolean(otherUid),
        });
      }
    } else {
      // Gerente de Área, Colaborador, Auditor y Captación se comunican directamente con Administración (Planificación) real
      const realAdmins = state.users.filter(
        (u) => u.role === ROLES.ADMIN_PLANIFICACION && u.active !== false
      );
      for (const a of realAdmins) {
        addContact({
          uid: a.uid,
          email: a.email,
          name: a.displayName,
          role: a.role,
          subtitle: a.title || 'Administrador · Planificación, Compensación y Nómina',
          isRegisteredAccount: true,
        });
      }
      // Incluir únicamente hilos previos con Administración (Planificación)
      for (const m of state.messages) {
        const isSenderMe = m.senderEmail.toLowerCase() === myEmail || m.senderUid === user.uid;
        const isRecipientMe =
          m.recipientEmail.toLowerCase() === myEmail || m.recipientUid === user.uid;
        if (!isSenderMe && !isRecipientMe) continue;
        const otherEmail = isSenderMe ? m.recipientEmail : m.senderEmail;
        const otherName = isSenderMe ? m.recipientName : m.senderName;
        const otherRole = isSenderMe
          ? (m.recipientRole ?? ROLES.ADMIN_PLANIFICACION)
          : m.senderRole;
        const otherUid = isSenderMe ? m.recipientUid : m.senderUid;
        if (otherRole === ROLES.ADMIN_PLANIFICACION) {
          addContact({
            uid: otherUid,
            email: otherEmail,
            name: otherName,
            role: otherRole,
            subtitle: 'Administración · Planificación y Nómina',
            isRegisteredAccount: Boolean(otherUid),
          });
        }
      }
    }

    const list = Array.from(map.values());
    // Ordenar primero quienes tienen mensajes recientes, luego cuentas activas
    return list.sort((a, b) => {
      const threadA = buildThreadId(myEmail, a.email);
      const threadB = buildThreadId(myEmail, b.email);
      const lastA =
        state.messages
          .filter((m) => m.threadId === threadA)
          .map((m) => m.createdAt)
          .sort()
          .pop() ?? '';
      const lastB =
        state.messages
          .filter((m) => m.threadId === threadB)
          .map((m) => m.createdAt)
          .sort()
          .pop() ?? '';
      if (lastA !== lastB) return lastB.localeCompare(lastA);
      return a.name.localeCompare(b.name);
    });
  }, [isAdmin, myEmail, user.uid, state.users, state.gerencias, state.messages]);

  // Abrir directamente un hilo cuando el usuario llega desde una notificación
  useEffect(() => {
    if (!initialThreadId) return;
    const match = contacts.find((c) => buildThreadId(myEmail, c.email) === initialThreadId);
    if (match) {
      setSelectedEmail(match.email);
      onClearInitialThread?.();
    }
  }, [initialThreadId, contacts, myEmail, onClearInitialThread]);

  const filteredContacts = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return contacts;
    return contacts.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        c.email.toLowerCase().includes(q) ||
        c.subtitle.toLowerCase().includes(q)
    );
  }, [contacts, search]);

  const activeContact =
    contacts.find((c) => c.email === selectedEmail) ?? filteredContacts[0] ?? null;

  const activeThreadId = activeContact ? buildThreadId(myEmail, activeContact.email) : '';

  const threadMessages = useMemo<InternalMessage[]>(() => {
    if (!activeThreadId || !activeContact) return [];
    const targetEmail = activeContact.email.toLowerCase();
    return state.messages
      .filter(
        (m) =>
          m.threadId === activeThreadId ||
          (m.senderEmail.toLowerCase() === myEmail &&
            m.recipientEmail.toLowerCase() === targetEmail) ||
          (m.senderEmail.toLowerCase() === targetEmail &&
            m.recipientEmail.toLowerCase() === myEmail)
      )
      .sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  }, [state.messages, activeThreadId, activeContact, myEmail]);

  useEffect(() => {
    if (!activeThreadId) return;
    const hasUnread = threadMessages.some(
      (m) =>
        (m.recipientEmail.toLowerCase() === myEmail || m.recipientUid === user.uid) && !m.read
    );
    if (hasUnread) {
      onMarkThreadRead(activeThreadId);
    }
  }, [activeThreadId, threadMessages, myEmail, user.uid, onMarkThreadRead]);

  const handleSend = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeContact || !draftBody.trim()) return;
    onSendMessage({
      recipientUid: activeContact.uid,
      recipientEmail: activeContact.email,
      recipientName: activeContact.name,
      recipientRole: activeContact.role,
      subject: subject.trim() || undefined,
      body: draftBody.trim(),
    });
    setDraftBody('');
    setSubject('');
  };

  const roleChannelHint = isAdmin
    ? 'Canal directo en tiempo real con Gerentes de Área, Captación, Colaboradores y Auditores registrados.'
    : user.role === ROLES.GERENTE_AREA
      ? 'Canal directo con Administración (Planificación) para validación de Organigramas y Descripciones de Cargo de su área.'
      : user.role === ROLES.COLABORADOR
        ? 'Canal directo con Administración (Planificación) para recibir su acceso temporal y confirmar la firma de su Descripción de Cargo.'
        : user.role === ROLES.AUDITOR_SGC
          ? 'Canal directo con Administración (Planificación) para activar auditorías, enviar observaciones y remitir informes.'
          : 'Canal directo con Administración (Planificación) para coordinación de Descripciones de Cargo y Captación.';

  return (
    <div className="flex flex-col gap-5">
      <div>
        <h1 className="text-[22px] font-bold tracking-[-0.025em] text-slate-900">
          Mensajería Interna
        </h1>
        <p className="mt-0.5 text-[13.5px] text-slate-600">{roleChannelHint}</p>
      </div>

      <div className="ls-card grid min-h-[540px] grid-cols-1 overflow-hidden lg:grid-cols-[320px_minmax(0,1fr)]">
        {/* Lista de conversaciones / contactos reales */}
        <aside className="flex flex-col border-b border-slate-100 lg:border-r lg:border-b-0">
          <div className="border-b border-slate-100 bg-[#F8FAFD] p-3.5">
            <div className="relative">
              <Search
                size={14}
                className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-slate-400"
              />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Buscar usuario o correo..."
                className="h-9 w-full rounded-xl border border-slate-200 bg-white pr-3 pl-8.5 text-[13px] transition-colors focus:border-[#2563EB] focus:ring-3 focus:ring-blue-500/12 focus:outline-none"
              />
            </div>
          </div>

          <div className="ls-light-scroll max-h-72 flex-1 divide-y divide-slate-100 overflow-y-auto lg:max-h-[560px]">
            {filteredContacts.length === 0 ? (
              <div className="p-6 text-center text-[13px] text-slate-500">
                {isAdmin
                  ? 'Aún no hay otros usuarios registrados en el directorio. Cree cuentas en Usuarios y Accesos para iniciar conversaciones.'
                  : 'No se encontró una cuenta activa de Administración (Planificación) en el directorio. Verifique la conexión con Firestore.'}
              </div>
            ) : (
              filteredContacts.map((contact) => {
                const tId = buildThreadId(myEmail, contact.email);
                const unreadCount = state.messages.filter(
                  (m) =>
                    m.threadId === tId &&
                    (m.recipientEmail.toLowerCase() === myEmail || m.recipientUid === user.uid) &&
                    !m.read
                ).length;
                const isSelected = activeContact?.email === contact.email;
                const roleMeta = ROLE_META[contact.role];
                return (
                  <button
                    key={contact.email}
                    type="button"
                    onClick={() => setSelectedEmail(contact.email)}
                    className={`ls-row-hover relative flex w-full items-start justify-between gap-2.5 px-4 py-3.5 text-left ${
                      isSelected ? 'bg-blue-500/8' : 'bg-white'
                    }`}
                  >
                    {isSelected && (
                      <span
                        className="absolute top-2 bottom-2 left-0 w-1 rounded-r-full bg-[#2563EB]"
                        aria-hidden="true"
                      />
                    )}
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5">
                        <span className="truncate text-[13.5px] font-semibold text-slate-900">
                          {contact.name}
                        </span>
                        {contact.isRegisteredAccount && (
                          <ShieldCheck
                            size={13}
                            className="shrink-0 text-[#059669]"
                            aria-label="Usuario verificado"
                          />
                        )}
                      </div>
                      <div className="mt-0.5 truncate text-xs font-medium text-[#1E3A8A]">
                        {roleMeta?.shortLabel ?? contact.role}
                      </div>
                      <div className="truncate text-[11.5px] text-slate-500">{contact.email}</div>
                    </div>
                    {unreadCount > 0 && (
                      <span className="tabular-nums mt-0.5 rounded-full bg-emerald-500/15 px-2 py-0.5 text-[11px] font-semibold text-[#047857]">
                        {unreadCount}
                      </span>
                    )}
                  </button>
                );
              })
            )}
          </div>
        </aside>

        {/* Hilo de mensajes en tiempo real */}
        <section className="flex flex-col bg-[#F6F8FC]/60">
          {!activeContact ? (
            <div className="flex flex-1 flex-col items-center justify-center p-10 text-center">
              <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-500/10 text-[#047857]">
                <MessageSquare size={22} />
              </span>
              <div className="mt-3 text-[14.5px] font-semibold text-slate-800">
                Seleccione un contacto para conversar
              </div>
              <p className="mt-1 max-w-sm text-[13px] text-slate-500">
                Los mensajes y solicitudes de validación se sincronizan en tiempo real con Cloud Firestore y el centro de notificaciones.
              </p>
            </div>
          ) : (
            <>
              <div className="flex items-center justify-between gap-3 border-b border-slate-100 bg-white px-5 py-3.5">
                <div className="flex items-center gap-3">
                  <div className="flex h-9.5 w-9.5 items-center justify-center rounded-xl bg-blue-500/10 text-[#1E3A8A]">
                    <User size={16} />
                  </div>
                  <div>
                    <div className="text-[14px] font-semibold text-slate-900">
                      {activeContact.name}
                    </div>
                    <div className="text-xs text-slate-500">
                      {ROLE_META[activeContact.role]?.shortLabel} · {activeContact.email}
                    </div>
                  </div>
                </div>
              </div>

              <div
                className="ls-light-scroll flex-1 space-y-3 overflow-y-auto p-5"
                style={{ maxHeight: 420 }}
              >
                {threadMessages.length === 0 ? (
                  <div className="py-12 text-center text-[13px] text-slate-500">
                    Inicie la conversación con {activeContact.name}. El mensaje le llegará en tiempo real a su campana de notificaciones.
                  </div>
                ) : (
                  threadMessages.map((msg) => {
                    const isMine =
                      msg.senderEmail.toLowerCase() === myEmail || msg.senderUid === user.uid;
                    return (
                      <div
                        key={msg.id}
                        className={`ls-enter-up flex flex-col ${isMine ? 'items-end' : 'items-start'}`}
                      >
                        <div
                          className={`max-w-[84%] rounded-2xl px-4 py-2.5 text-[13.5px] shadow-2xs ${
                            isMine
                              ? 'bg-[#1E3A8A] text-white'
                              : 'border border-slate-200/80 bg-white text-slate-900'
                          }`}
                        >
                          {msg.subject && (
                            <div
                              className={`mb-1 text-xs font-semibold ${
                                isMine ? 'text-blue-100' : 'text-[#1E3A8A]'
                              }`}
                            >
                              {msg.subject}
                            </div>
                          )}
                          <div className="whitespace-pre-wrap leading-relaxed">{msg.body}</div>

                          {msg.actionRoute && onOpenActionLink && (
                            <div className="mt-2.5 pt-2 border-t border-current/15">
                              <button
                                type="button"
                                onClick={() =>
                                  onOpenActionLink(msg.actionRoute!, msg.actionTargetId)
                                }
                                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                                  isMine
                                    ? 'bg-white/15 text-white hover:bg-white/25'
                                    : 'bg-[#1D4ED8] text-white hover:bg-[#1E3A8A]'
                                }`}
                              >
                                {msg.actionLabel || 'Abrir documento'}
                                <ArrowUpRight size={13} />
                              </button>
                            </div>
                          )}
                        </div>
                        <div className="tabular-nums mt-1 px-1 text-[11px] text-slate-400">
                          {msg.senderName} · {new Date(msg.createdAt).toLocaleString('es-VE')}
                        </div>
                      </div>
                    );
                  })
                )}
              </div>

              <form
                onSubmit={handleSend}
                className="flex flex-col gap-2.5 border-t border-slate-100 bg-white p-4"
              >
                <input
                  type="text"
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  placeholder="Asunto o referencia de documento (opcional, ej. DC-GGCR-CC-JECC)"
                  className="h-9 w-full rounded-xl border border-slate-200 bg-[#F6F8FC] px-3 text-[13px] transition-colors focus:border-[#2563EB] focus:bg-white focus:outline-none"
                />
                <div className="flex items-end gap-2">
                  <textarea
                    rows={2}
                    required
                    value={draftBody}
                    onChange={(e) => setDraftBody(e.target.value)}
                    placeholder={`Escribir mensaje para ${activeContact.name}...`}
                    className="flex-1 rounded-xl border border-slate-300/90 bg-white p-2.5 text-[13.5px] transition-colors focus:border-[#2563EB] focus:ring-3 focus:ring-blue-500/12 focus:outline-none"
                  />
                  <button
                    type="submit"
                    className="ls-btn inline-flex h-10 shrink-0 items-center gap-1.5 rounded-xl bg-[#1E3A8A] px-4 text-[13px] font-semibold text-white shadow-xs hover:bg-[#172554]"
                  >
                    <Send size={14} /> Enviar
                  </button>
                </div>
              </form>
            </>
          )}
        </section>
      </div>
    </div>
  );
}
