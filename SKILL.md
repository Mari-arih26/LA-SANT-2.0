---
name: pharma-hr-interactive-ui
description: Diseño de interfaz interactiva, profesional y confiable para aplicaciones corporativas del sector farmacéutico y Gestión Humana (organigramas, descripciones de cargo, flujos de aprobación, repositorios y auditoría) utilizando paletas de azules, morados/lilas y verdes.
---

# Pharma & HR Interactive UI Skill

## 1. Dirección estética y propósito
- Diseña interfaces **profesionales, precisas, interactivas y de alta legibilidad**, pensadas para el sector farmacéutico y equipos de Gestión Humana.
- Combina la **solidez clínica y corporativa** con **interactividad fluida** (paneles deslizantes, nodos expandibles, estados visuales claros, previsualizaciones documentales y microinteracciones sutiles).
- Evita saturar la pantalla con elementos decorativos innecesarios, degradados excesivos o bloques visuales que compitan con los datos críticos (cargos, ocupantes, versiones, fechas, firmas y estados de validación).

## 2. Sistema de color (Azules, Morados/Lilas y Verdes)
Usa esta paleta armonizada y con buen contraste (objetivo WCAG AA en textos y controles):

### Azules (Base institucional y estructura)
- **Azul profundo principal (`#1E3A8A` / `#1D4ED8`):** acciones primarias, elementos activos del menú lateral, títulos de sección y nodos principales del organigrama.
- **Azul suave / hielo (`#EFF6FF` / `#DBEAFE`):** fondos sutiles de selección, encabezados de tabla/panel y contenedores de información estructurada.

### Morados y Lilas (Interactividad, IA y flujos dinámicos)
- **Morado corporativo (`#6D28D9` / `#7C3AED`):** acentos interactivos, botones o pestañas vinculadas a asistencia de IA, modos de visualización del organigrama, filtros avanzados y estados en actualización o revisión gerencial.
- **Lila suave (`#F5F3FF` / `#EDE9FE`):** fondos delicados para tarjetas interactivas, chips de filtro activos, ventanas de permiso temporal o bloques de sugerencia de IA.

### Verdes (Validación, vigencia y conformidad)
- **Verde clínico / esmeralda (`#047857` / `#059669`):** documentos vigentes, descripciones de cargo firmadas, validaciones completadas y métricas favorables.
- **Verde menta suave (`#ECFDF5` / `#D1FAE5`):** badges de estado aprobado/vigente y avisos de confirmación.

### Neutros de soporte y alertas
- **Fondo general:** `#F8FAFC` (gris neutro muy limpio) con tarjetas en `#FFFFFF` y bordes sutiles `#E2E8F0` o `#DDD6FE` en acentos lila.
- **Texto principal:** `#0F172A` y texto secundario/metadatos: `#475569`.
- **Alertas / vacantes / vencimientos:** usa ámbar (`#B45309` / `#FEF3C7`) para pendientes y rojo suave (`#B91C1C` / `#FEE2E2`) para cargos vacantes, accesos vencidos o restricciones.

## 3. Tipografía y jerarquía de datos
- Emplea tipografías sans-serif limpias y modernas (`Inter`, `Plus Jakarta Sans` o `DM Sans`).
- Aplica `tabular-nums` en métricas (KPIs), códigos de cargo, cédulas de identidad, antigüedad, números de versión, fechas y horas de auditoría para facilitar la comparación visual.
- Mantén una jerarquía tipográfica clara: títulos de pantalla bien definidos, subtítulos concisos y metadatos discretos.

## 4. Layout e interactividad
- **Menú lateral (`sidebar`) + barra superior (`topbar`):** navegación clara por módulos adaptada al rol activo, con buscador rápido, indicadores de estado/notificaciones y perfil de usuario.
- **Revelación progresiva:** muestra primero la información esencial y abre detalles profundos (ficha de ocupantes, vista previa de descripción de cargo, historial de cambios o panel de permisos) en drawers, modales o vistas divididas sin perder el contexto.
- **Interactividad con feedback inmediato:** los nodos desplegables, selectores de vista, filtros, pestañas y acciones de descarga/exportación deben tener estados *hover*, *active*, *disabled* y *loading* claros y responsivos.
- **Vista previa documental:** cuando se muestre una Descripción de Cargo o un reporte, preséntala como una hoja/documento ordenado con membrete claro, bloques de metadatos y firmas visibles, separando las acciones de edición y exportación.

## 5. Estados vacíos, carga y errores
- Diseña estados vacíos útiles (con mensaje claro y acción siguiente sugerida) cuando no haya registros, filtros sin resultados o historial vacío.
- Muestra indicadores de carga suaves (skeletons o spinners discretos) al consultar datos, generar previsualizaciones o exportar documentos.
