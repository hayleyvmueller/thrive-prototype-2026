# CLAUDE.md — Client Web Prototype

---

## Project context

**Project:** Rebuild the "Listings" dashboard screen from the Realtor.com PRO "Spotlight Listings for Teams" Figma file, pixel-for-pixel, as a working React prototype.
**Designer:** Design org (Thrive Prototype 2026)
**Surface:** Client web
**Fidelity:** Presentation-ready — pixel-for-pixel exact recreation of an existing, finished Figma design. No placeholders, no approximations. Every color, spacing value, and component prop should match the source design as closely as the Haven/Daisy design system allows.
**Status:** In progress — kickoff complete, screen not yet built

---

## Requirements

### Feature: Listings dashboard (Spotlight Listings for Teams)
A "Listings" page in the Realtor.com PRO (RealPro) client dashboard where real estate teams view and manage their listings and Spotlight promotion status.

### Source design
- Figma file: "Spotlight Listings for Teams"
- File key: `Vu2WcDVvlTCA8DF9nHCYnu`
- Target node: `6408:58198`
- URL: https://www.figma.com/design/Vu2WcDVvlTCA8DF9nHCYnu/Spotlight-Listings-for-Teams?node-id=6408-58198
- This is the single screen to recreate exactly. Do not design new variations or reinterpret layout — match what's in the file.

### User and scenario
Real estate agents, brokers, and team leads on a real estate team, using the RealPro desktop dashboard to review their team's active listings, check Spotlight promotion status on each one, and decide which listings to promote next. This is a daily-use professional workflow tool, not a casual browsing surface.

### Key requirements
The screen includes, top to bottom:
- Global header
- Left side navigation with items: Dashboard, Team, Leads, Listings (active/current page), Reporting, Billing, Marketing Studio, Nav item
- Page title "Listings" with a "Promote listings" primary button
- A banner reading "18 available Spotlight promotions"
- A listings data table containing:
  - Search bar
  - Content switch/tabs: For sale / For rent / Sold
  - "Promotion status" filter dropdown
  - "Filters" button
  - Columns: checkbox (row select), Property, Agent, List date, Promotion status, Completeness, Search appearances, Views, and an action column
- Pagination controls below the table
- Global footer with legal links

### Out of scope
- No other screens in the "Spotlight Listings for Teams" file — this build covers only node `6408:58198`.
- Not specified whether the "Promote listings" button, filter dropdown, or row actions need functional back-end behavior versus visual/interactive-only states — treat as a working prototype (clickable, stateful UI) with mock data, not a connected backend.

### Open questions
- Exact option list for the "Promotion status" filter dropdown is not yet specified — will need to be read off the Figma file or reasonably inferred (e.g., Promoted, Not promoted, Expiring soon) when building.
- Contents/behavior of the "Filters" button (what filters it exposes) not yet specified.
- Exact mock data set (number of listings, agent names, dates, completeness values) for the table is not yet specified — will need realistic placeholder data unless the Figma file specifies exact values to match pixel-for-pixel.
- No Figma-reading MCP/tool is available in this environment (see Library gaps below) — exact colors, spacing, and copy should be pulled from the Figma file manually (e.g., inspect panel, exported specs, or screenshots) and provided to `prototype-builder` for true pixel accuracy.

---

## Prototype shell

This prototype uses the `client-web` shell. The shell provides:
- React + Panda CSS + TypeScript
- Panda CSS token system generated at build time (no `RdcUiThemeProvider` wrapper needed)
- `SideNavigation` chrome with standard client nav sections (Dashboard, Team, Leads, Listings)
- Top bar with account context and a `ShellFooter`

**Shell status:** Already provisioned into this project folder by `project-kickoff` — `src/Shell.tsx` is present and ready to run (`npm install && npm run dev`).

Start all work in `src/Shell.tsx` — replace the sample screen content with the Listings dashboard prototype and wire `activePage` to the "Listings" nav item so it shows as active. Keep the top bar, sidebar, and footer chrome in place. Add any new components (e.g., the listings table, the promotions banner) as sibling files in `src/` and import them into `Shell.tsx`.

---

## What I'm building

The "Listings" page shown in Figma node `6408:58198` of the "Spotlight Listings for Teams" file — a full dashboard screen (global header, left nav with Listings active, page title + "Promote listings" button, a "18 available Spotlight promotions" banner, a full listings data table with search/filter/tabs/columns as listed above, pagination, and global footer). The goal is an exact, pixel-for-pixel visual and structural match to the Figma design, built as working, interactive React code using Haven/Daisy components — not a static image or rough scaffold.

Match the Figma file exactly wherever a Haven/Daisy component supports it. Where the design differs from what's structurally possible with the existing component library, flag the discrepancy rather than silently deviating.

---

## Fidelity expectations

**Presentation-ready (pixel-for-pixel):** Everything should look and behave as close to the source Figma file as possible. Real Haven/Daisy components, real tokens (no hardcoded colors/spacing), realistic table data, all states handled (empty, loading, error, sort/filter active, pagination). Spacing, type, color, and component choice should match the Figma file's actual values — pull exact specs from the file (via Figma inspect panel, exported values, or screenshots) rather than approximating, since no Figma-reading tool is available directly in this environment.

---

## Quality checks

Before delivering any output, run the following checks and include results in your summary:

1. **Brand check** — run `brand-checker` on all output
2. **Accessibility check** — run `accessibility-checker` on all output
3. **Copy check** — run `copy-checker` with surface: `client-web`
4. **Experience consistency check** — run `experience-consistency-checker` with surface: `client-web`

If blockers are found, fix them before delivering. Surface warnings in the summary so I can decide what to address.

---

## Output format

For each deliverable, provide:
1. The working prototype code
2. A brief summary of decisions made (table structure, data hierarchy, nav patterns, and any place the build deviated from the Figma file and why)
3. Quality check results (all four checks)
4. Anything flagged that I should review
5. What's still rough or not yet handled

---

## Session notes

- This project was set up via `project-kickoff` on 2026-08-05. Surface, build type, and screen requirements were provided directly by the designer up front (no interview needed for those). Fidelity was inferred as "Presentation-ready / pixel-for-pixel" from the designer's stated goal — confirm or adjust if that's not quite right.
- There is no Figma MCP/import tool configured in this environment. When running `prototype-builder`, be ready to supply exact color/spacing/copy values pulled manually from the Figma file (node `6408:58198`, file key `Vu2WcDVvlTCA8DF9nHCYnu`) if true pixel accuracy is required beyond what's described above.
- Open questions to resolve before or during the build: exact "Promotion status" filter options, "Filters" button contents, and the specific mock data set for the table (see Requirements > Open questions above).
