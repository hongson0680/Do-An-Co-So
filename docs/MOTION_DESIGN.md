# QLTD Bank motion design

## Motion language

Motion explains a state change or preserves spatial context. It must never delay a banking operation or decorate an idle screen.

## Tokens

- Immediate feedback: 120–160ms.
- Local disclosure: 180–240ms.
- Drawer/modal: 220–320ms.
- Route transition: 220–280ms.
- Data/chart entrance: 400–600ms.
- Easing: ease-out arrival, faster exit.

## Applied patterns

- Header menus: short fade/translate reveal.
- Module drawer: translate from the edge with backdrop fade.
- Route content: single subtle page enter.
- Tables: background/focus transition only; no row movement.
- Loading: geometry-preserving skeletons or inline progress.
- Modal: fade + small translate/scale; preserve Escape and focus restoration.

## Accessibility

All non-essential animation stops under `prefers-reduced-motion: reduce`. State changes remain immediate and visible. No parallax, animated gradients, particles or infinite decorative loops.
