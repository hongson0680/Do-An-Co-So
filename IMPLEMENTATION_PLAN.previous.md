# Implementation Plan: Premium Banking Shell + Dashboard

## Context

The current React/Vite application has a functional role-aware shell and API-backed Dashboard, but its visual language is still close to a generic Tailwind admin template: repeated white cards, light gray surfaces, default blue accents, dense ungrouped navigation, and limited state/motion treatment. The product goal is a polished, visibly invested banking operations experience without changing product truth, route behavior, APIs, RBAC, or Vietnamese terminology.

The first implementation will replace the incumbent visual world for the shared application shell and Dashboard only. Other feature pages will continue to work inside the new shell and can be migrated in later passes.

## Confirmed visual direction

- **Mode:** Operate; precision and scanability outrank decoration.
- **World:** Ledger / institutional banking: deep ink-navy navigation and structural accents, warm paper-white work surfaces, restrained blue for primary actions, muted teal for positive financial movement, and amber only for attention/risk.
- **Palette:** semantic tokens rather than ad-hoc utility colors. Foundation: ink `#0F172A`, navy `#1E3A8A`, paper `#F8FAFC`, surface `#FFFFFF`, slate text `#334155`, muted `#64748B`, border `#E2E8F0`, teal `#0F766E`, amber `#A16207`, danger `#B91C1C`.
- **Typography:** IBM Plex Sans for Vietnamese-friendly, financial/operational tone; tabular numerals for currency and KPI values. Keep body text readable and avoid ornamental display typography.
- **Composition:** structured grid with one strong overview region, fewer but more meaningful surfaces, grouped navigation, clear section headers, and deliberate whitespace. Avoid equal-weight card mosaics.
- **Surfaces:** mostly flat paper/surface layers, thin borders, restrained elevation reserved for overlays and priority surfaces; avoid universal rounded-xl + shadow-sm repetition.
- **Iconography:** existing Lucide family, consistent 1.75–2px visual weight, semantic labels for icon-only controls.
- **Motion:** shared tokens for shell open/close, route/content reveal, modal entry, loading skeletons, and data refresh. Use transform/opacity, short durations, interruption-safe transitions, and reduced-motion fallback. No decorative animation wall.
- **Anti-patterns to remove:** generic KPI-card mosaic, arbitrary multi-color accents, gradient-heavy login/dashboard styling, uppercase table chrome, invisible keyboard focus, hover-only data discovery, and fake percentage comparisons.

## Implementation steps

1. **Establish tokens and global foundations**
   - Update `src/index.css` and `tailwind.config.js` with semantic color, typography, surface, radius, shadow, spacing, focus-ring, and motion tokens.
   - Load IBM Plex Sans with a resilient fallback and `font-display: swap` behavior.
   - Add global `:focus-visible` treatment and `prefers-reduced-motion` rules without removing native keyboard access.
   - Preserve existing utility compatibility while migrating touched surfaces to tokens.

2. **Rebuild the application shell**
   - Update `src/layouts/PrivateLayout.tsx`, `src/components/layout/Sidebar.tsx`, and `src/components/layout/Header.tsx`.
   - Group navigation into workflow sections while retaining existing permission filtering and paths.
   - Make the sidebar a true responsive drawer on small screens, with backdrop, close behavior, focus-safe controls, and no content obstruction.
   - Add active-route handling for nested paths, clearer current-location semantics, compact mode behavior, and accessible labels.
   - Add a calm header hierarchy with page context, notification control, and user menu states.

3. **Harden shared primitives used by shell/Dashboard**
   - Update `src/components/common/Button.tsx`, `Input.tsx`, `Select.tsx`, `Table.tsx`, `Modal.tsx`, `Loading.tsx`, `Skeleton.tsx`, `EmptyState.tsx`, and `StatusBadge.tsx`.
   - Normalize sizes, focus/disabled/pressed states, border/radius/shadow usage, and Vietnamese labels.
   - Ensure icon-only actions have accessible names, modal close/focus behavior is safe, and table overflow is deliberate.
   - Add reusable loading/error/empty presentation rather than page-specific one-off treatments.

4. **Redesign Dashboard as the flagship screen**
   - Refactor `src/features/dashboard/pages/Dashboard.tsx` while preserving the existing four API requests and data types from `src/api/dashboard.api.ts`.
   - Introduce a page header with update context and export action.
   - Recompose the content around overall portfolio understanding: primary portfolio overview, KPI band with meaningful captions, status distribution, 12-month disbursement trend, operational alerts, and borrower table.
   - Make data states explicit: initial loading skeleton, partial/failed load with retry, empty data guidance, and real zero values.
   - Add accessible chart summaries/value labels so essential information does not depend on hover or color.
   - Use tabular figures and consistent currency/date formatting.

5. **Add purposeful motion and responsive behavior**
   - Keep animation in shared classes/tokens, not scattered arbitrary transitions.
   - Animate shell drawer and content state changes only where spatial continuity helps.
   - Respect reduced motion by removing movement while retaining state visibility.
   - Verify layout at 375px, 768px, 1024px, and 1440px; ensure wide tables remain usable without page-level horizontal scroll.

6. **Record the direction**
   - Create/update `DESIGN.md` after the implementation direction is reflected in code, documenting tokens, typography, navigation composition, surfaces, status semantics, and motion rules. Do not use it as a substitute for implementation.

## Critical files

- `src/index.css`
- `tailwind.config.js`
- `src/layouts/PrivateLayout.tsx`
- `src/components/layout/Sidebar.tsx`
- `src/components/layout/Header.tsx`
- `src/components/common/Button.tsx`
- `src/components/common/Table.tsx`
- `src/components/common/Modal.tsx`
- `src/components/common/Loading.tsx`
- `src/components/common/Skeleton.tsx`
- `src/components/common/EmptyState.tsx`
- `src/components/common/StatusBadge.tsx`
- `src/features/dashboard/pages/Dashboard.tsx`
- `src/api/dashboard.api.ts` (read-only contract reference unless typing gaps are found)

## Verification

- Run `npm run build` and `npm run lint`.
- Start the Vite app and inspect login, shell, Dashboard, user menu, sidebar open/close, export menu, and modal states.
- Capture/inspect Dashboard and shell at 375px, 768px, 1024px, and 1440px.
- Test keyboard-only navigation, visible focus, Escape/backdrop dismissal, and icon-control accessible names.
- Test `prefers-reduced-motion` and confirm no essential state is conveyed by color alone.
- Verify existing protected routes, permission-filtered navigation, API data rendering, error retry, empty states, and export action remain functional.
- Do not alter the unrelated existing backend modifications or generated/untracked tool files.
