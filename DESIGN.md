---
name: Laboratorios La Santé · Gestión Humana SGI (LA-SANT-2.0)
colors:
  canvas: '#F6F8FC'
  surface: '#FFFFFF'
  surface-subtle: '#F8FAFD'
  surface-hover: '#F1F5FB'
  sidebar-dark: '#0C1E3E'
  sidebar-dark-hover: 'rgba(255, 255, 255, 0.08)'
  border: '#E2E8F0'
  border-strong: '#CBD5E1'
  text-primary: '#0F172A'
  text-secondary: '#475569'
  text-muted: '#64748B'
  clinical-blue: '#1E3A8A'
  clinical-blue-interactive: '#2563EB'
  clinical-blue-tint: 'rgba(37, 99, 235, 0.08)'
  clinical-blue-border: '#BFDBFE'
  smart-lilac: '#6D28D9'
  smart-lilac-interactive: '#7C3AED'
  smart-lilac-tint: 'rgba(124, 58, 237, 0.08)'
  smart-lilac-border: '#DDD6FE'
  clinical-emerald: '#047857'
  clinical-emerald-interactive: '#059669'
  clinical-emerald-tint: 'rgba(5, 150, 105, 0.08)'
  clinical-emerald-border: '#A7F3D0'
  brand-leaf: '#76B82A'
  warning: '#B45309'
  warning-tint: 'rgba(217, 119, 6, 0.08)'
  warning-border: '#FDE68A'
  danger: '#B91C1C'
  danger-tint: 'rgba(220, 38, 38, 0.07)'
  danger-border: '#FECACA'
typography:
  fontFamily: 'Plus Jakarta Sans, Inter, system-ui, sans-serif'
  page-title:
    fontSize: 22px
    fontWeight: '700'
    lineHeight: 28px
    letterSpacing: -0.025em
  section-title:
    fontSize: 15px
    fontWeight: '600'
    lineHeight: 22px
    letterSpacing: -0.015em
  body:
    fontSize: 14px
    fontWeight: '400'
    lineHeight: 21px
  meta:
    fontSize: 13px
    fontWeight: '500'
    lineHeight: 18px
  stat:
    fontSize: 28px
    fontWeight: '700'
    lineHeight: 34px
    letterSpacing: -0.025em
elevation:
  card: '0 1px 2px rgba(15, 35, 71, 0.04), 0 6px 18px -12px rgba(15, 35, 71, 0.10)'
  card-hover: '0 2px 6px rgba(15, 35, 71, 0.05), 0 12px 26px -12px rgba(15, 35, 71, 0.16)'
  popover: '0 4px 12px rgba(15, 35, 71, 0.08), 0 16px 36px -12px rgba(15, 35, 71, 0.18)'
  modal: '0 12px 32px rgba(15, 35, 71, 0.14), 0 24px 60px -20px rgba(15, 35, 71, 0.24)'
motion:
  fast: '150ms'
  normal: '220ms'
  gentle: '280ms'
  easing: 'cubic-bezier(0.22, 1, 0.36, 1)'
rounded:
  sm: 6px
  control: 9px
  card: 14px
  pill: 9999px
spacing:
  unit: 4px
  sm: 8px
  md: 16px
  lg: 24px
  xl: 32px
---

# Sistema de Diseño · Laboratorios La Santé (LA-SANT-2.0)

Fuente única de verdad visual alineada con `/gemini-frontend-design` y `modern-web-guidance`: estética **farmacéutica clínica contemporánea, ejecutiva y a medida** para el equipo de Gestión Humana, Control Documental SGI y Auditoría ISO 9001 / BPM.

## 1. Dirección Estética y Superficies con Profundidad Real
- **Lienzo limpio y equilibrado:** Superficie global `#F6F8FC` con tarjetas en blanco puro `#FFFFFF`, borde fino `#E2E8F0` y sombra multicapa sutil (`--shadow-card`) que aporta profundidad real sin peso visual.
- **Cero apariencia genérica de plantilla:** Se eliminan cajas repetitivas planas, bordes superiores gruesos, fondos pastel recargados, etiquetas decorativas encima de títulos y cajas blancas recortadas para el logotipo.
- **Identidad integrada de Laboratorios La Santé:** El logotipo oficial (`logo-la-sante.png`, azul marino `#001B71` + tilde verde `#76B82A`) se integra en una cabecera de marca limpia en la esquina superior izquierda del sidebar (alineada a `64px` con la barra superior) y directamente sobre la superficie clara del formulario de inicio de sesión. Al colapsar el sidebar, transiciona a un isotipo SVG personalizado (`LS` + hoja verde).

## 2. Paleta Semántica: Azules Clínicos, Lilas Suaves y Verdes Esmeralda
Cada familia cromática comunica intención funcional sobre fondos claros, empleando tintes sutiles al **5–10% de opacidad** en fondos de íconos, badges y estados activos (cumpliendo WCAG AA `>= 4.5:1` en texto y `>= 3:1` en controles):

| Familia semántica | Color base | Tinte sutil (5–10%) | Uso funcional estricto |
|---|---|---|---|
| **Azul clínico** | `#1E3A8A` / `#2563EB` | `rgba(37, 99, 235, 0.08)` | Navegación principal, estructura organizacional, botones primarios, organigramas y Descripciones de Cargo |
| **Lila / Morado suave** | `#6D28D9` / `#7C3AED` | `rgba(124, 58, 237, 0.08)` | Funciones inteligentes (IA, carga de nómina, Objetivos SMART, auditoría SGC/SGI) y acentos secundarios |
| **Verde esmeralda / menta** | `#047857` / `#059669` | `rgba(5, 150, 105, 0.08)` | Estados vigentes, aprobaciones, firmas completadas, indicadores positivos y validaciones |
| **Ámbar sobrio** | `#B45309` | `rgba(217, 119, 6, 0.08)` | Pendientes de validación gerencial, firmas por completar y aviso discreto de auditoría en curso |
| **Carmesí sobrio** | `#B91C1C` | `rgba(220, 38, 38, 0.07)` | Solo errores, accesos vencidos/revocados o no conformidades |

## 3. Tipografía y Escala Controlada
- **Familia principal:** `Plus Jakarta Sans` (con respaldo `Inter` y sans-serif del sistema). Sin fuentes monoespaciadas extra; se usa `font-variant-numeric: tabular-nums` en métricas, códigos SGI, cédulas, fechas y versiones.
- **Escala disciplinada (tipo oración / sentence case):**
  - `<h1>` de vista: `22px`, `font-bold`, tracking `-0.025em`.
  - `<h2>` de bloque: `15px`, `font-semibold`, tracking `-0.015em`.
  - Cuerpo, formularios y tablas: `14px`, `leading-[1.5]`.
  - Metadatos, encabezados de tabla y badges: `12.5px–13px`, `font-medium`.

## 4. Micro-interacciones, Movimiento y Accesibilidad (`modern-web-guidance`)
- **Compositor-only y velocidad ágil:** Todas las entradas y micro-interacciones animan exclusivamente `opacity` y `transform` entre **150ms y 280ms** con curva `cubic-bezier(0.22, 1, 0.36, 1)` (nunca `transition: all`).
- **Movimiento opt-in accesible:** Todas las animaciones de entrada, *stagger* y *shimmer* se activan exclusivamente dentro de `@media (prefers-reduced-motion: no-preference)` para garantizar visibilidad inmediata en reposo y respeto absoluto a usuarios con movimiento reducido.
- **Catálogo de transiciones:**
  - `.ls-enter-up`: Entrada suave en pantalla de Login y cambios de módulo (`240ms`).
  - `.ls-stagger-1` a `.ls-stagger-4`: Entrada escalonada (`45ms` entre tarjetas KPI).
  - `.ls-modal-backdrop` / `.ls-modal-panel`: Apertura fluida de modales con desenfoque sutil.
  - `.ls-popover-in`: Despliegue suave del Centro de Notificaciones.
  - `.ls-skeleton-shimmer`: Estados de carga elegantes con `aria-busy="true"` y `role="status"`.
  - `.ls-sidebar-scroll`: Barra de desplazamiento fina estándar (`scrollbar-width: thin` + `scrollbar-color` con respaldo WebKit).
