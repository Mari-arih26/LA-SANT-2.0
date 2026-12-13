---
name: Laboratorios La Santé — Gestión Humana SGI (LA-SANT-2.0)
colors:
  surface: '#F8FAFC'
  surface-dim: '#E2E8F0'
  surface-bright: '#FFFFFF'
  surface-container-lowest: '#FFFFFF'
  surface-container-low: '#F8FAFC'
  surface-container: '#F1F5F9'
  surface-container-high: '#EFF6FF'
  surface-container-highest: '#DBEAFE'
  on-surface: '#0F172A'
  on-surface-variant: '#475569'
  inverse-surface: '#172554'
  inverse-on-surface: '#FFFFFF'
  outline: '#94A3B8'
  outline-variant: '#E2E8F0'
  surface-tint: '#1D4ED8'
  primary: '#1E3A8A'
  on-primary: '#FFFFFF'
  primary-container: '#EFF6FF'
  on-primary-container: '#1E3A8A'
  inverse-primary: '#93C5FD'
  secondary: '#6D28D9'
  on-secondary: '#FFFFFF'
  secondary-container: '#F5F3FF'
  on-secondary-container: '#6D28D9'
  tertiary: '#047857'
  on-tertiary: '#FFFFFF'
  tertiary-container: '#ECFDF5'
  on-tertiary-container: '#047857'
  error: '#B91C1C'
  on-error: '#FFFFFF'
  error-container: '#FEE2E2'
  on-error-container: '#B91C1C'
  warning: '#B45309'
  warning-container: '#FEF3C7'
  background: '#F8FAFC'
  on-background: '#0F172A'
  surface-variant: '#F1F5F9'
typography:
  display-md:
    fontFamily: Plus Jakarta Sans
    fontSize: 32px
    fontWeight: '700'
    lineHeight: 38px
    letterSpacing: -0.02em
  headline-lg:
    fontFamily: Plus Jakarta Sans
    fontSize: 22px
    fontWeight: '700'
    lineHeight: 28px
    letterSpacing: -0.015em
  headline-sm:
    fontFamily: Plus Jakarta Sans
    fontSize: 15px
    fontWeight: '600'
    lineHeight: 22px
    letterSpacing: -0.01em
  body-base:
    fontFamily: Plus Jakarta Sans
    fontSize: 14px
    fontWeight: '400'
    lineHeight: 21px
    letterSpacing: '0'
  body-dense:
    fontFamily: Plus Jakarta Sans
    fontSize: 13.5px
    fontWeight: '400'
    lineHeight: 20px
    letterSpacing: '0'
  label-caps:
    fontFamily: Plus Jakarta Sans
    fontSize: 11.5px
    fontWeight: '600'
    lineHeight: 16px
    letterSpacing: 0.05em
  stat-kpi:
    fontFamily: Plus Jakarta Sans
    fontSize: 26px
    fontWeight: '700'
    lineHeight: 32px
    letterSpacing: -0.02em
rounded:
  sm: 0.375rem
  DEFAULT: 0.5rem
  md: 0.75rem
  lg: 1rem
  full: 9999px
spacing:
  unit: 4px
  xs: 4px
  sm: 8px
  md: 16px
  lg: 24px
  xl: 32px
  gutter: 24px
  margin-mobile: 16px
  margin-desktop: 28px
---

# Design System: Laboratorios La Santé — Gestión Humana SGI (LA-SANT-2.0)

## 1. Visual Theme & Atmosphere

**LA-SANT-2.0** embodies a crisp, authoritative, and clinically dependable B2B enterprise aesthetic crafted specifically for **Pharmaceutical Human Resources and Quality Management Auditing** at Laboratorios La Santé C.A. The atmosphere balances regulatory rigor (ISO 9001 / GMP / SGI document control) with fluid, approachable interactivity—combining an ultra-clean cool-slate canvas (`#F8FAFC`) and pure white workspaces (`#FFFFFF`) against a high-contrast Midnight Institutional Navy navigation rail (`#172554`).

Rather than decorative gradients or heavy drop shadows, visual hierarchy is established through disciplined 8pt spacing, crisp 1px borders, semantic top-accent rules on KPI cards, and a harmonized **tri-color pharmaceutical palette**: institutional blues for structure and governance, refined royal purples and soft lilacs for AI assistance and dynamic workflows, and clinical emeralds for approved documents, active signatures, and verified compliance. Every screen prioritizes scannability, progressive disclosure (slide-over drawers, collapsible control panels, interactive org trees), and zero visual crowding across desktop, tablet, and mobile PWA viewports.

---

## 2. Color Palette & Roles

### Primary Foundation
- **Clinical Alabaster Canvas (`#F8FAFC`)** — Global application background (`html`, `body`), keeping long reading and auditing sessions calm and glare-free.
- **Pure Laboratory White (`#FFFFFF`)** — Primary card surfaces, official Job Description letter sheets, modals, tables, and form containers.
- **Midnight Institutional Navy (`#172554`)** — High-contrast left navigation sidebar and mobile drawer background, creating immediate visual separation between navigation and operational workspaces.
- **Ice Blue Surface (`#EFF6FF`) & Frost Blue Hairline (`#DBEAFE`)** — Topbar tint, structured section headers, read-only document metadata headers, and active organizational selection panels.
- **Slate Hairline (`#E2E8F0`)** — Standard `1px` container borders and subtle horizontal dividers across tables and cards.

### Accent & Interactive
- **La Santé Institutional Navy (`#1E3A8A`)** — Primary screen titles, login brand panel, active tab containers, and official document headers (`E-G-GH-015#1`, `P-G-GH-013`).
- **Executive Cobalt (`#1D4ED8`)** — Primary structural CTAs, focus rings on standard inputs, active organizational links, and primary structure KPI accent rules.
- **Interactive Royal Violet (`#6D28D9`) & Bright Amethyst (`#7C3AED`)** — Interactive and AI-powered actions (AI Job Description drafting, SMART Objective AI Evaluator, Visual Flyer Designer, temporary access provisioning, and advisory org-chart dashed connectors).
- **Soft Lilac Wash (`#F5F3FF`) & Lilac Border (`#DDD6FE`)** — Subtle tinted containers for AI suggestions, interactive hover borders, role pills, global search results panel, and temporary access windows.

### Typography & Text Hierarchy
- **Deep Carbon Ink (`#0F172A`)** — Primary body copy, employee names, position titles, and document content (exceeds WCAG AA 4.5:1 contrast on white and alabaster).
- **Clinical Slate (`#475569`)** — Secondary descriptions, subtitles, form helper text, and table metadata.
- **Muted Steel (`#64748B` / `#94A3B8`)** — Uppercase table column headers, section micro-labels, placeholder copy, and orthogonal org-chart connector lines (`#94A3B8`).

### Functional States
- **Clinical Emerald (`#047857` / `#059669`) on Mint Wash (`#ECFDF5` / `#D1FAE5`)** — `Vigente`, `Firmada`, `Validado`, `Activo`, `Aprobado`, completed approval timeline stages, and strong SMART criteria scores.
- **Interactive Violet (`#6D28D9`) on Soft Lilac (`#F5F3FF` / `#DDD6FE`)** — `Actualización en curso`, `En revisión`, `Revisado por Gerente`, and active AI-assisted workflows.
- **Regulatory Amber (`#B45309`) on Warm Amber Wash (`#FEF3C7` / `#FDE68A`)** — `Pendiente validación gerencial`, `Pendiente firma colaborador`, and partial SMART criterion warnings.
- **Clinical Crimson (`#B91C1C` / `#DC2626`) on Soft Rose (`#FEE2E2`)** — Reserved strictly for critical exceptions: `Revocado`, `Acceso vencido`, `Sin DC`, suspended user accounts, and vacancy KPI counts (never plastered as noisy red `"VACANTE"` labels inside clean org-chart hierarchy cards).
- **Archival Slate (`#334155`) on Cool Gray (`#F1F5F9` / `#CBD5E1`)** — `Obsoleta`, `OBSOLETO`, and archived historical versions.

---

## 3. Typography Rules

### Hierarchy & Weights
The application uses **Plus Jakarta Sans** as its primary geometric-humanist sans-serif typeface (loaded via Google Fonts with `Inter` and system sans-serif fallbacks), chosen for its friendly yet executive clarity at medium enterprise sizes.

- **Display / Auth Hero (`32px`, `700` Bold, `-0.02em` tracking, `1.2` line-height)** — Institutional login hero headline on the Midnight Navy panel.
- **Page Title / H1 (`22px`, `700` Bold, `-0.015em` tracking, `1.28` line-height)** — Module headers rendered in La Santé Institutional Navy (`#1E3A8A`).
- **Card / Section Header (`15px`, `600` SemiBold, `-0.01em` tracking)** — Panel headers, modal titles, and table section bars.
- **Primary Body (`14px`, `400` Regular, `1.5` line-height)** — Balanced medium base scale preventing oversized UI bloat while preserving comfortable reading density.
- **Dense Data & Tables (`13.5px`, `400–500` Regular/Medium, `1.45` line-height)** — Data tables, Job Description document content, and audit logs.
- **Micro Labels & Table Headers (`11.5px`, `600` SemiBold, `uppercase`, `+0.05em` tracking)** — Sidebar group headers, table `<th>` cells, and status pills.
- **KPI Numerals (`24px–28px`, `700` Bold, `tabular-nums`)** — Always paired with `font-variant-numeric: tabular-nums` alongside position codes, national IDs (CI), versions (`v.11`), seniority years, SMART scores (`0–100`), and audit timestamps for exact vertical alignment.

### Spacing Principles
- Generous vertical breathing room (`24px`–`32px` between major sections) paired with balanced internal card padding (`16px`–`20px`).
- Headings use slightly tightened negative tracking (`-0.015em`) while uppercase micro-labels expand tracking (`+0.05em`) to remain legible at `11.5px`.
- Official printed and exported Job Descriptions enforce a **single uniform sans-serif typeface and consistent body scale** across all 6 boxed sections with centered dark-navy section titles to eliminate typographic drift between screen, PDF, and `.docx`.

---

## 4. Component Stylings

### Buttons
- **Shape:** Clean `8px` (`rounded-lg`) corners communicating structured enterprise precision, `36px–40px` height (`h-9` / `h-9.5` / `h-10`) for comfortable pointer and touch targets.
- **Primary Structural CTA:** Solid Executive Cobalt (`#1D4ED8`) with pure white text, hovering to La Santé Institutional Navy (`#1E3A8A`).
- **Interactive / AI CTA:** Solid Royal Violet (`#6D28D9`) with pure white text, hovering to `#5B21B6` (used for AI drafting, SMART evaluation, new user provisioning, and flyer export).
- **Approval / Confirmation CTA:** Solid Clinical Emerald (`#059669`) with pure white text, hovering to `#047857`.
- **Secondary & Soft Tinted Actions:** Soft Ice Blue (`#EFF6FF` / `#DBEAFE` border) or Soft Lilac (`#F5F3FF` / `#DDD6FE` border) with high-contrast tinted ink, transitioning smoothly (`160ms ease`) on hover.

### Cards & Containers
- **Standard Surface Card:** Pure White (`#FFFFFF`), `12px` (`rounded-xl`) corners, `1px solid #E2E8F0` border, and whisper-light `shadow-2xs` elevation.
- **Semantic KPI Card:** Pure White card crowned with a `3px` semantic top accent border (`#1D4ED8` structure, `#059669` valid/signed, `#7C3AED` AI/SMART/updates, `#F59E0B` pending approval, `#DC2626` vacancies/suspensions) so executive dashboards scan in a single glance.
- **Interactive Hover Card (`.interactive-card`):** Transitions border to Lilac (`#DDD6FE`) and lifts with a subtle violet ambient shadow (`rgba(109, 40, 217, 0.12)`) on hover.

### Navigation
- **Desktop Sidebar:** Fixed `256px` (`w-64`, collapsible to `72px` icon rail) Midnight Institutional Navy (`#172554`) rail with crisp white La Santé logo pill at the top, uppercase muted section dividers (`GESTIÓN`, `TALENTO Y DESEMPEÑO`, `ESTRUCTURA`, `AUTOMATIZACIÓN`, `GOBIERNO Y CONTROL`), high-contrast white active item pill (`bg-white text-[#1E3A8A]`), semantic notification count badges, and a discreet PWA `Instalar aplicación` button at the footer.
- **Topbar (`LA-SANT-2.0 · SGI`):** Sticky header with an Ice Blue (`#EFF6FF`) and crisp bottom hairline (`#DBEAFE`), featuring the deep-navy `LA-SANT-2.0 · SGI` brand pill, multi-entity Global Search input with quick clear (`X`) button, color-coded active RBAC role badge, notification popover bell, and user profile summary.
- **Mobile & Tablet Drawer (`< 1024px`):** Sidebar automatically converts into a slide-over Midnight Navy drawer triggered from a topbar hamburger button, preserving 100% horizontal workspace width.

### Inputs & Forms
- **Text Inputs & Selects:** `8px` (`rounded-lg`) corners, `1px solid #CBD5E1` border on Pure White, `8px` vertical / `12px` horizontal padding, shifting cleanly to Cobalt (`#1D4ED8`) or Royal Violet (`#6D28D9`) on focus without harsh browser outlines.
- **Read-Only RBAC Enforcement:** Unauthorized or read-only fields (such as *Estatus de la DC* in the Captación portal) render exclusively as semantic `<StatusBadge />` pills—never as disabled or editable `<select>` inputs.
- **Digital Signature Capture:** Three-mode modal (`Dibujar firma`, `Caligrafía`, `Importar firma PNG/JPG`) with unified touch/pointer canvas (`.signature-canvas` with dashed lilac border and `touch-action: none`) and checkered transparency preview (`.signature-checker`) for imported transparent PNG signatures.

### Domain-Specific Components
1. **Approval Lifecycle Stepper (`ApprovalTimeline`):** Horizontal 3-stage visual timeline (`1. Elaboración / Actualización` → `2. Solicitud de validación / En revisión` → `3. Aprobación final / Vigente`) rendered atop every Job Description and Org Chart with emerald checkmarks for completed stages, violet/amber active indicators, and explicit next-action prompts.
2. **Interactive Organizational Chart (`P-G-GH-013 v.3`):** Crisp white hierarchical cards connected by orthogonal slate subordination lines (`1.5px solid #94A3B8`) and violet dashed staff/advisory lines (`1.5px dashed #7C3AED`). Supports pan/drag, touch pinch-to-zoom, auto-fit, fullscreen, vacancy visibility switch (*Estructura pura* vs. *Incluir ocupación*), slide-over position detail drawer, and landscape corporate PDF export with fixed top letterhead and bottom 3-column approval footer.
3. **Official Job Description Letter Sheet (`E-G-GH-015#1 v.1`):** Wide letter-format corporate sheet with centered La Santé letterhead, zoom (`75%–125%`), fullscreen reading mode, collapsible *Control Documental SGI* side panel, and all **6 official sections enclosed in bordered boxes with centered Institutional Navy headers**, faithfully mirrored in Word (`.docx`) and PDF exports.
4. **SMART Objectives AI Evaluator & Corporate Vacancy Flyer Designer:** Interactive `S-M-A-R-T` letter-by-letter diagnostic badges with `0–100` quality scoring and coaching feedback, paired with a live real-time `1:1` / `4:5` La Santé corporate recruitment flyer canvas exporting crisp PNG and PDF assets without exposing confidential salary or ID data.

---

## 5. Layout Principles

### Grid & Structure
- **App Shell:** Two-region enterprise shell (`256px` fixed left sidebar on `lg+` + fluid main workspace `min-w-0 flex-1`).
- **Responsive Grids:** CSS Grid collapsing cleanly from 4-column KPI rows (`grid-cols-2 lg:grid-cols-4`) and split document editors (`grid-cols-1 xl:grid-cols-[minmax(0,1fr)_310px]`) down to single-column stacked mobile layouts with zero horizontal overflow (`overflow-x: hidden`).
- **Breakpoints:** Standard Tailwind responsive breakpoints (`sm: 640px`, `md: 768px`, `lg: 1024px`, `xl: 1280px`).

### Whitespace Strategy
- Strict **4px / 8px spatial rhythm**: `4px` micro-gaps, `8px–12px` control clusters, `16px–20px` card internal padding, and `24px–32px` vertical rhythm between page sections (`gap-6`).
- Collapsible subpanels (such as org-chart visual customization and SGI document controls) keep primary canvases spacious and focused.

### Alignment & Visual Balance
- **Left-aligned operational copy & tables** for rapid scanning; **centered headers exclusively** inside the 6 boxed sections of official Job Descriptions, org-chart hierarchy trees, and corporate letterhead banners.
- High visual anchor weight on the left Midnight Navy sidebar balanced by airy white/alabaster surfaces and targeted violet/emerald action pills on the right.

### Responsive Behavior & Touch / PWA
- Mobile-first adaptive containers with iOS safe-area support (`viewport-fit=cover`, `env(safe-area-inset-bottom)`), standalone PWA display (`#1E3A8A` theme color), and full touch support for signature drawing and org-chart pan/pinch gestures.

---

## 6. Design System Notes for Stitch Generation

### Language to Use
Describe screens as *"a crisp, clinical, high-contrast pharmaceutical HR enterprise web application for Laboratorios La Santé with a deep Midnight Navy left navigation rail, airy Clinical Alabaster background, pure white 1px-bordered cards, generous 24px spacing, Plus Jakarta Sans typography with tabular numerals, and semantic accents in Institutional Navy, Interactive Royal Violet, and Clinical Emerald."* Avoid generic startup gradients, glassmorphism blur, neon glows, or cluttered dense tables.

### Color References
- **Midnight Institutional Navy (`#172554`)** — Left sidebar and mobile navigation drawer.
- **La Santé Institutional Navy (`#1E3A8A`)** & **Executive Cobalt (`#1D4ED8`)** — Headings, structural CTAs, active tabs, and official document headers.
- **Interactive Royal Violet (`#6D28D9`)** & **Soft Lilac (`#F5F3FF` / `#DDD6FE`)** — AI assistants, SMART evaluation, user provisioning, interactive accents, and advisory lines.
- **Clinical Emerald (`#047857` / `#059669`)** & **Mint Wash (`#ECFDF5`)** — Approved/valid states, signed documents, active users, and positive KPI indicators.
- **Clinical Alabaster (`#F8FAFC`)** & **Pure White (`#FFFFFF`)** — Page canvas and elevated card containers with `#E2E8F0` borders.
- **Deep Carbon Ink (`#0F172A`)** & **Clinical Slate (`#475569`)** — High-contrast primary and secondary text.

### Component Prompts
- **Executive HR Dashboard:** *"Create a pharmaceutical HR metrics dashboard on a Clinical Alabaster (`#F8FAFC`) canvas with a dark Midnight Navy (`#172554`) left sidebar and Ice Blue (`#EFF6FF`) topbar featuring global search and a role badge. Display a 4-column grid of crisp white `12px`-rounded KPI cards with `3px` semantic top accent borders (Cobalt, Emerald, Royal Violet, Amber, and Soft Red) and bold tabular numerals in Plus Jakarta Sans."*
- **Official Job Description Workspace:** *"Design a split-view official document workspace showing a wide white letter-sized pharmaceutical Job Description on the left with a 3-step emerald/violet approval timeline stepper above it, La Santé letterhead, and 6 clearly boxed sections with centered Institutional Navy (`#1E3A8A`) header bars. Place a compact collapsible SGI Document Control side panel (`310px`) on the right with AI drafting in Royal Violet (`#6D28D9`) and Word/PDF export actions."*
- **RBAC Access & SMART Management:** *"Build an enterprise administration screen with two crisp pills tabs (User Directory and Temporary Access Windows), four top-accented summary cards, a clean filter bar with search and role selectors, and a breathable white data table displaying pill-shaped role badges, active emerald pills, and compact Cobalt/Violet/Red inline action buttons."*

### Incremental Iteration
When refining screens in Stitch or frontend code, preserve the exact separation of semantic hues (Blue = structure/governance, Violet = AI/interactivity, Emerald = approved/signed, Amber = pending, Red = critical exception only), keep `tabular-nums` on every metric/code/date, verify WCAG AA (`>= 4.5:1`) contrast with the `a11y-debugging` skill, and maintain clean single-column mobile collapse with zero horizontal overflow.
