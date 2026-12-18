# UI/UX redesign plan — QLTD Bank

## Context

The protected application screens currently rely on a persistent dark sidebar and a repeated admin-dashboard composition. The requested change is a complete redesign of every authenticated functional screen while keeping the public homepage at `/` unchanged. The goal is a premium, dense but calm enterprise banking operations platform for Vietnamese banking staff, with clearer workflow navigation, purpose-specific page compositions, and stronger responsive/accessibility behavior.

The user chose a staged implementation and asked to preserve APIs and behavior: routes, authentication, permissions, CRUD, validation, filtering, pagination, export, approval workflows, payments, and business rules remain intact. No database schema, backend business logic, or mock financial data will be introduced for visual work.

## Recommended direction

Adopt an institutional “operations ledger” visual system:

- Replace the desktop fixed sidebar with a two-level horizontal shell: a 64–72px global header and a 48–52px module navigation row.
- Keep one QLTD Bank identity in the shell; expose branch/workspace context, search, quick actions, notifications, and user controls in the header.
- Group navigation into Tổng quan, Tín dụng, Sau giải ngân, and Danh mục & quản trị, with accessible dropdown/mega-menu behavior and a responsive mobile drawer.
- Use the brief’s palette: deep navy `#123B5D`, teal `#0F766E`, paper canvas `#F3F6F9`, white work surfaces, slate text/borders, and semantic success/warning/error/info colors.
- Use the existing Vietnamese-supported typography foundation, refine hierarchy and tabular financial numerals, and avoid decorative AI gradients, repetitive KPI mosaics, and identical card grids.
- Use purpose-specific compositions: directory-first CRM for customers, pipeline/work queue for loans, risk workbench for appraisal, decision desk for approval, contract register, reconciliation workspace, document workspace, collateral register, and clear administrative workspaces.
- Use restrained motion: shell dropdowns, route transitions, drawer/modal states, table feedback, skeletons, and validation feedback; honor reduced motion.

## Implementation stages

### Stage 1 — Design foundations and application shell

1. Update the durable design documentation and create the requested `docs/BRAND_GUIDELINES.md`, `docs/DESIGN_SYSTEM.md`, and `docs/MOTION_DESIGN.md` without changing product facts.
2. Extend the global tokens in [src/index.css](src/index.css) and, if needed, [tailwind.config.js](tailwind.config.js): semantic color roles, typography scale, spacing, borders, shadows, focus rings, motion timings, and responsive breakpoints.
3. Replace [src/layouts/PrivateLayout.tsx](src/layouts/PrivateLayout.tsx), [src/components/layout/Header.tsx](src/components/layout/Header.tsx), and [src/components/layout/Sidebar.tsx](src/components/layout/Sidebar.tsx) with the horizontal shell. Preserve the existing permission filtering, route links, notification bell, password modal, logout, mobile close behavior, and focus management.
4. Add reusable shell primitives for module menus, breadcrumbs/context, global search/command palette (`Ctrl+K`), page transition, responsive drawer, and action clusters. Command palette actions must route to existing pages only.
5. Keep [src/features/home/pages/HomePage.tsx](src/features/home/pages/HomePage.tsx) and public `/` visually/functionally untouched.

### Stage 2 — Shared functional UI primitives

Refine/reuse existing components rather than replacing behavior: [PageHeader.tsx](src/components/common/PageHeader.tsx), [FilterBar.tsx](src/components/common/FilterBar.tsx), [Table.tsx](src/components/common/Table.tsx), [StatusBadge.tsx](src/components/common/StatusBadge.tsx), [StatTile.tsx](src/components/common/StatTile.tsx), [SectionCard.tsx](src/components/common/SectionCard.tsx), [Input.tsx](src/components/common/Input.tsx), [Select.tsx](src/components/common/Select.tsx), [Button.tsx](src/components/common/Button.tsx), [Modal.tsx](src/components/common/Modal.tsx), [EmptyState.tsx](src/components/common/EmptyState.tsx), and [Skeleton.tsx](src/components/common/Skeleton.tsx).

Give these primitives explicit variants/states for dense tables, filters, selected rows, warnings, errors, loading, empty, disabled, keyboard focus, and mobile containment. Avoid forcing every surface into a card.

### Stage 3 — Dashboard and credit operations

1. Recompose [Dashboard.tsx](src/features/dashboard/pages/Dashboard.tsx) as an operational cockpit: portfolio overview, pending queue, risk/overdue attention, disbursement trend, distribution, recent activity, Risk Heatmap, Portfolio Stress Testing, and Credit Policy Lab. Preserve real API data, permissions, and simulation behavior.
2. Redesign [CustomerList.tsx](src/features/customers/pages/CustomerList.tsx) as a directory-first CRM workspace with search, classification, risk indicators, and contextual detail.
3. Redesign [LoanList.tsx](src/features/loans/pages/LoanList.tsx) as a credit pipeline/work queue with stage visibility, waiting time, assignee, outstanding task, filters, pagination, and existing CRUD.
4. Redesign [TaiSanDamBaoList.tsx](src/features/taisandambao/pages/TaiSanDamBaoList.tsx) as a collateral register with valuation/LTV/legal/insurance emphasis.
5. Redesign [TaiLieuVayList.tsx](src/features/tailieuvay/pages/TaiLieuVayList.tsx) as a document workspace with verification, type, relation, upload/preview and existing data states.
6. Redesign [AppraisalList.tsx](src/features/appraisal/pages/AppraisalList.tsx) as a split risk-assessment workbench: queue on the left, selected application and appraisal/collateral/risk details on the right.
7. Redesign [ApprovalList.tsx](src/features/approval/pages/ApprovalList.tsx) as a Decision Desk. Preserve Approval Advisor, Credit Copilot/Gemini fallback labels, Credit Scenario Simulator, Decision Evidence Pack, decision validation, role guards, and audit behavior.

### Stage 4 — Post-disbursement and administration

1. Redesign [ContractList.tsx](src/features/contracts/pages/ContractList.tsx) as a contract register focused on principal, interest, maturity, disbursement, and status.
2. Redesign [PaymentList.tsx](src/features/payments/pages/PaymentList.tsx) as a reconciliation workspace focused on transaction/payment allocation, channels, dates, and reconciliation state.
3. Redesign [ProductList.tsx](src/features/products/pages/ProductList.tsx), [BranchList.tsx](src/features/branches/pages/BranchList.tsx), and [UserList.tsx](src/features/users/pages/UserList.tsx) as purpose-specific administration workspaces with their existing CRUD, validation, and role restrictions.
4. Redesign [NotificationList.tsx](src/features/notifications/pages/NotificationList.tsx) as an actionable inbox and [AuditLogList.tsx](src/features/audit/pages/AuditLogList.tsx) as an audit timeline/register. Preserve read/unread behavior and export/filter behavior.

### Stage 5 — Motion, responsive behavior, and quality pass

1. Add purposeful transitions and interaction feedback using shared motion tokens; no decorative particle/gradient animation.
2. Verify desktop widths 1920/1440/1280, tablet 768, and mobile 390. On mobile, convert module navigation to a dismissible drawer, stack workspaces intentionally, and contain wide tables without page-level horizontal overflow.
3. Verify keyboard navigation, visible focus, dialog escape/focus behavior, labels, live errors, status text beyond color, reduced motion, and readable contrast.
4. Inspect real rendered routes, not only source. Use the existing local app at `http://localhost:3000/`, capture representative desktop/mobile views, run the Impeccable detector/audit, fix material issues in batches, and document the final design system.

## Critical files to modify

- [src/layouts/PrivateLayout.tsx](src/layouts/PrivateLayout.tsx)
- [src/components/layout/Header.tsx](src/components/layout/Header.tsx)
- [src/components/layout/Sidebar.tsx](src/components/layout/Sidebar.tsx) (repurpose/remove desktop sidebar behavior while preserving mobile navigation semantics)
- [src/index.css](src/index.css)
- `tailwind.config.js` if token integration needs it
- Shared components under [src/components/common/](src/components/common/)
- Feature pages under [src/features/](src/features/) listed in Stages 3–4
- [DESIGN.md](DESIGN.md), [PRODUCT.md](PRODUCT.md), and new docs under `docs/`

Do not modify [src/features/home/pages/HomePage.tsx](src/features/home/pages/HomePage.tsx) or the public `/` route unless a build/runtime issue makes a strictly unrelated correction necessary.

## Verification

For each stage:

- Run `npm run build`.
- Run the relevant route manually at `http://localhost:3000/` with the backend at `http://localhost:5071`.
- Confirm existing API requests, auth, permission hiding, CRUD, filters, pagination, exports, approval actions, simulations, and AI fallback labels still work.
- Run `npm run lint` and address new errors without weakening rules.
- Run the backend regression suite when approval/dashboard integrations are touched.
- Run responsive and accessibility checks at the target widths, including keyboard-only navigation and `prefers-reduced-motion`.
- Do not commit or push any changes unless explicitly requested.
