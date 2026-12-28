# 0005 OpenVue as the UI component library

- Status: accepted
- Date: 2026-12-27

## context

The frontend needs tables, dialogs, forms, menus, toasts and a theme that switches between light and dark and between accent colours per user. The code Tripmaker is built from already solves this with OpenVue and a set of tokens, shared classes and style rules.

## decision

Tripmaker uses OpenVue 1 with its themes package, auto-imported per component, and keeps the styling rules: component tokens in `themePresets.ts`, shared classes in `main.scss` and `_openvue.scss`, spacing and colour tokens enforced by stylelint, no styling of OpenVue's internal classes in components, and no utility-CSS framework. The default accent is the `road` palette, the green of a road sign (`#17705f`), on a neutral surface, and the fonts ship with the app: Inter for text on machines without Segoe UI, Anta for the wordmark.

## consequences

Pages are built from ready components without extra design work, and the platform pages stay comparable with their origin. The four theme presets ship in the entry chunk, which makes it larger than Vite's default warning limit. The map is the one large area OpenVue does not cover; it is drawn by MapLibre GL JS behind a small module of its own.
