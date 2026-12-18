# Frontend design system

Use the MUI theme for shared behaviour and `theme/surfaces.ts` for neutral surfaces. Keep brand and semantic colours in `theme/colors.ts`.

- Canvas: warm ivory. Cards and forms: white. Section backgrounds: `surfaces.subtle`.
- Primary actions: blue. Gold: restrained highlights, not body text on white.
- Use `text.primary`, `text.secondary` and `divider` instead of local neutral colours.
- Use theme typography with semantic heading elements. Tamil text needs generous line height; avoid small body text and fixed-height text boxes.
- Use the 8px spacing scale, consistent page gutters and responsive layouts. Keep checkout content calm and admin tables compact.
- Use shared button, input, dialog, alert and table styles. Local overrides should reflect a specific layout need.
- Book lists use `BookGrid` and `BookGridSkeleton`; their column widths match.
- Preserve visible keyboard focus, meaningful labels, error/retry states and reduced-motion support.
- Background decoration must remain subtle and must not reduce text contrast.

The global theme applies to customer, authentication and admin screens. Existing page-specific content and workflows remain independent of these visual tokens.
