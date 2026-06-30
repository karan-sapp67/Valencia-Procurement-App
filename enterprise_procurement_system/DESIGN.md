---
name: Enterprise Procurement System
colors:
  surface: '#f7f9fb'
  surface-dim: '#d8dadc'
  surface-bright: '#f7f9fb'
  surface-container-lowest: '#ffffff'
  surface-container-low: '#f2f4f6'
  surface-container: '#eceef0'
  surface-container-high: '#e6e8ea'
  surface-container-highest: '#e0e3e5'
  on-surface: '#191c1e'
  on-surface-variant: '#434655'
  inverse-surface: '#2d3133'
  inverse-on-surface: '#eff1f3'
  outline: '#737686'
  outline-variant: '#c3c6d7'
  surface-tint: '#0053db'
  primary: '#004ac6'
  on-primary: '#ffffff'
  primary-container: '#2563eb'
  on-primary-container: '#eeefff'
  inverse-primary: '#b4c5ff'
  secondary: '#515f74'
  on-secondary: '#ffffff'
  secondary-container: '#d5e3fc'
  on-secondary-container: '#57657a'
  tertiary: '#006242'
  on-tertiary: '#ffffff'
  tertiary-container: '#007d55'
  on-tertiary-container: '#bdffdb'
  error: '#ba1a1a'
  on-error: '#ffffff'
  error-container: '#ffdad6'
  on-error-container: '#93000a'
  primary-fixed: '#dbe1ff'
  primary-fixed-dim: '#b4c5ff'
  on-primary-fixed: '#00174b'
  on-primary-fixed-variant: '#003ea8'
  secondary-fixed: '#d5e3fc'
  secondary-fixed-dim: '#b9c7df'
  on-secondary-fixed: '#0d1c2e'
  on-secondary-fixed-variant: '#3a485b'
  tertiary-fixed: '#6ffbbe'
  tertiary-fixed-dim: '#4edea3'
  on-tertiary-fixed: '#002113'
  on-tertiary-fixed-variant: '#005236'
  background: '#f7f9fb'
  on-background: '#191c1e'
  surface-variant: '#e0e3e5'
typography:
  display-lg:
    fontFamily: Geist
    fontSize: 36px
    fontWeight: '700'
    lineHeight: 44px
    letterSpacing: -0.02em
  headline-md:
    fontFamily: Geist
    fontSize: 24px
    fontWeight: '600'
    lineHeight: 32px
    letterSpacing: -0.01em
  headline-sm:
    fontFamily: Geist
    fontSize: 18px
    fontWeight: '600'
    lineHeight: 28px
  body-lg:
    fontFamily: Geist
    fontSize: 16px
    fontWeight: '400'
    lineHeight: 24px
  body-md:
    fontFamily: Geist
    fontSize: 14px
    fontWeight: '400'
    lineHeight: 20px
  body-sm:
    fontFamily: Geist
    fontSize: 13px
    fontWeight: '400'
    lineHeight: 18px
  label-md:
    fontFamily: Geist
    fontSize: 12px
    fontWeight: '600'
    lineHeight: 16px
    letterSpacing: 0.05em
  label-sm:
    fontFamily: Geist
    fontSize: 11px
    fontWeight: '500'
    lineHeight: 14px
rounded:
  sm: 0.125rem
  DEFAULT: 0.25rem
  md: 0.375rem
  lg: 0.5rem
  xl: 0.75rem
  full: 9999px
spacing:
  base: 4px
  xs: 4px
  sm: 8px
  md: 16px
  lg: 24px
  xl: 32px
  gutter: 16px
  margin: 24px
---

## Brand & Style
The design system is engineered for high-stakes corporate procurement, where clarity, efficiency, and trust are paramount. The brand personality is **Professional, Systematic, and Precise**. It balances the density required for complex data management with a clean, airy aesthetic that reduces cognitive load for procurement officers and vendors alike.

The style is **Modern Corporate**. It prioritizes functional elegance, utilizing a structured white-space strategy and a refined color palette to establish a clear information hierarchy. By avoiding unnecessary decorative elements, the focus remains entirely on the workflow and data integrity.

## Colors
The palette is rooted in a "Trust Blue" primary, supported by a slate gray that provides a sophisticated architectural framework. 

- **Primary (#2563EB):** Used for primary actions, active states, and key navigational highlights.
- **Secondary (#475569):** Used for secondary UI elements, icons, and metadata to provide contrast without competing with primary actions.
- **Tertiary/Success (#10B981):** A vibrant green reserved for "Approved" statuses, successful transactions, and positive growth indicators.
- **Surface & Backgrounds:** The interface utilizes a pure white (#FFFFFF) for main content areas to maximize legibility, with a soft off-white (#F8FAFC) for page backgrounds and subtle gray (#E2E8F0) for borders.

## Typography
This design system utilizes **Geist** for its technical precision and exceptional legibility in data-dense environments. The typeface’s mono-linear characteristics ensure that numerical data in tables remains easy to scan.

- **Headlines:** Used sparingly to define major page sections.
- **Body Text:** `body-md` (14px) is the workhorse for the platform, providing the ideal balance between density and readability.
- **Labels:** Uppercase labels with slight letter spacing are used for table headers and small captions to provide a distinct visual layer from interactive body text.

## Layout & Spacing
The layout follows a **12-column fluid grid** system optimized for desktop-first enterprise workflows. 

- **Density:** We utilize a 4px base unit. For data tables and forms, we prioritize a "Compact" vertical rhythm to ensure as much information is visible above the fold without sacrificing touch targets.
- **Grid:** On desktop, use 24px outer margins and 16px gutters. Elements should snap to column spans (e.g., Sidebars span 2-3 columns, Main content spans 9-10).
- **Reflow:** On mobile, the layout collapses to a single-column stack with 16px horizontal margins.

## Elevation & Depth
Depth is conveyed through **Tonal Layering** and **Subtle Ambient Shadows**. We avoid heavy drop shadows to maintain a clean, professional profile.

- **Level 0 (Background):** #F8FAFC. The canvas on which all elements sit.
- **Level 1 (Cards/Surface):** #FFFFFF with a 1px solid border (#E2E8F0). This is the default state for content containers.
- **Level 2 (Hover/Overlay):** A very soft shadow (0px 4px 12px rgba(15, 23, 42, 0.05)) is applied when a card is interactive or an element is raised.
- **Modals:** Use a centered backdrop blur (4px) with a Level 3 shadow (0px 10px 25px rgba(15, 23, 42, 0.1)).

## Shapes
The shape language is **Soft and Disciplined**. A consistent 4px (0.25rem) corner radius is applied to almost all components, including buttons, input fields, and cards. This provides a modern feel while maintaining the structural "grid-like" appearance expected of a professional tool.

Large containers like modals may use `rounded-lg` (8px) to soften their impact on the screen.

## Components
Consistent component behavior ensures a predictable user experience for power users.

- **Buttons:** Minimalist design with flat fills. Primary buttons use #2563EB with white text. Secondary buttons use a white fill with #E2E8F0 borders and #475569 text.
- **Data Tables:** The core of the platform. Use `body-sm` for row content. Row heights should be fixed at 48px for standard density. Use a subtle hover state (#F8FAFC) to help users track lines.
- **Status Chips:** Small, rounded-pill indicators. Use background tints (e.g., 10% opacity of the status color) with high-contrast text for maximum legibility.
- **Input Fields:** 1px solid #E2E8F0 border, 4px radius. Focus state uses a 2px #2563EB ring with 0px offset.
- **Cards:** White background, 1px border, no shadow unless being hovered. Used to group related procurement data (e.g., Supplier Details, Order Summary).
- **Breadcrumbs:** Essential for navigating deep procurement hierarchies (e.g., Home > RFPs > 2024 Logistics > Vendor B). Use `body-sm` in Secondary Slate.