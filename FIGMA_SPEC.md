# Figma source of truth — Listings (For Sale) — RealPro

Figma: https://www.figma.com/design/Vu2WcDVvlTCA8DF9nHCYnu/Spotlight-Listings-for-Teams?node-id=6408-58198
Node: 6408:58198 ("Listings_ForSale"), frame 1440x1794 (desktop)

## Layout (top to bottom)
1. Global header (Client) — full width, 72px tall
2. Below header: side nav (300px, fixed left) + main content area (flex-1)
3. Main content area: Content (page header + table card) then Global footer

## 1. Global header (Client)
- White bg, bottom border `border/accent` #d3cfca, height 72px, padding 16px 32px
- Left: "LogoRealtorPro" logo (Realtor.com PRO wordmark)
- Right: Avatar (Haven `Avatar`, size="sm", styleType="default", primaryIcon=IconUserFilled) — no notification bell in this screen

## 2. Side navigation (300px wide, bg `bg/alternate` #f2f0ef, padding 8px / 40px vertical)
Haven `SideNavigation` component with these items top to bottom:
- Dashboard (IconHome) — plain item
- Team (IconReferrals) — group w/ chevron (collapsible, collapsed)
- Leads (IconContact) — group w/ chevron (collapsed)
- Listings (IconListingStatusFilled) — **active/bold item, no chevron** (current page)
- Reporting (IconPerformance) — group w/ chevron (collapsed)
- Billing (IconMoneyStack) — group w/ chevron (collapsed)
- Marketing Studio (IconLoudspeaker) — group w/ chevron (collapsed)
- Bottom-pinned: "Nav item" (generic placeholder item, home icon) at the very bottom of the nav column

Active item ("Listings") uses SemiBold/bold weight text; all others Medium weight. Text color `text/base` #1a1816 throughout.

## 3. Page content (1076px content width inside 1140px column, 32px side padding)

### Page header row
- H1 "Listings" — Desktop/Heading Lg (32px/40px, SemiBold, letter-spacing -0.24px)
- Right-aligned: Primary button "Promote listings" with a bolt/zap icon before the label (Haven `Button` styleType primary, iconBefore=IconZap)

### Spotlight promotions banner (card, 1076px wide, border `border/base` #d3cfca, radius 14px)
- White bg, single row, centered content, padding 24px
- IconZap + "18 available Spotlight promotions" — Desktop/Heading Md (24px/28px, SemiBold, letter-spacing -0.24px)

### Listings table card (Table 2.0, border `border/base`, radius 14px, 1076px wide)

**Row 1 — Results + search + view switch:**
- "246 total listings" (14px medium) + "Data provided by MLS" (12px regular, `interactive/subtle-default` #726a60) stacked left
- Search input: Haven-Pro `Autocomplete` combobox, placeholder "Search for a listing" (searches across all tabs)
- Right: `ContentSwitch` size="lg" with items: "For sale" (selected), "For rent", "Sold"
- Divider below (1px, `border/base`)

**Row 2 — Filter row (white bg, padding 16px 24px, flex gap 8px):**
- `SelectDropdown` — label "Promotion status" (215px wide)
- `FilterButton` size="sm" — label "Filters" with filter/sliders icon (opens filter drawer)

**Row 3 — Table title row (padding 24px, top 24px/bottom 16px):**
- "246 total listings" / "Data provided by MLS" (same results counter, repeated per Table 2.0 pattern)

**Table — 7 visible columns, 10 rows, 96px row height, 40px header height, header bg `background/secondary` #f2f0ef, header text 12px medium, cell border-bottom `border/accent` #d3cfca:**

| # | Column | Width | Content pattern |
|---|--------|-------|------------------|
| 1 | Property | 275px | 56px rounded thumbnail + underlined address line 1 (link to listing) + city/state/zip (underlined) + price (14px, `text/alternate` #726a60) |
| 2 | Agent | 143px | Underlined agent name (link to agent detail page), 14px medium |
| 3 | List date | 143px, sortable (IconSortDownSm) | Date "MM/DD/YY" (14px medium) + "N days ago" (14px regular, secondary color) |
| 4 | Promotion status | 162px | Client-specific cell: either a "Promote" link/button + "never promoted" caption, OR "Action needed" + info tooltip icon, OR "Promoted" (bold) + "N days ago" caption, OR "Unavailable" + info icon, OR (last row) "Promoted" status + "Add media" tertiary button |
| 5 | Search appearances | 150px, sortable (IconSortSm) | Bold count (14px) + green "Tag" with trend-up icon showing "5%" |
| 6 | Views | 41px col shown / component full width, sortable (IconSortSm) | Same pattern as Search appearances: count + green trend tag "5%" |
| 7 | Completeness | 162px, has info icon | `StatusBadge` (Success/Warning/Error/Neutral colored dot + %) |
| (hidden) | — | — | An 8th column (checkbox/actions) exists in Figma but is marked hidden — omit from build |

**Row data (in order, row 1–10):**
1. 456 Maple Drive, Dallas, TX 75201, $2,450,000 — Angelica Garza — 02/02/25 (3 days ago) — Action needed ⓘ — 1243 (+5%) — 1243 (+5%) — 90% complete (success)
2. 5678 Broadway Ln, Austin, TX 78730, $1,200,000 — Sophia Wang — 01/08/25 (6 days ago) — Action needed ⓘ — 892 (+5%) — 892 (+5%) — 30% complete (error)
3. 12345 Sunnyhill Way, Austin, TX 78730, $1,595,000 — William LaClare — 07/17/24 (8 days ago) — Promote / never promoted — 2105 (+5%) — 2105 (+5%) — 50% complete (warning)
4. 456 Oak Avenue, Austin, TX 78730, $1,595,000 — Jose Carlos Z. — 07/17/24 (8 days ago) — Action needed ⓘ — 467 (+5%) — 467 (+5%) — 92% complete (success)
5. 1001 Northwest Way, Austin, TX 78730, $780,000 — Mary MacGre... — 01/18/25 (17 days ago) — Promoted / 4 days ago — 534 (+5%) — 534 (+5%) — 72% complete (success)
6. 98765 Sawtelle Blvd, Austin, TX 78730, $1,595,000 — Beverly Smith — 01/18/25 (17 days ago) — Unavailable ⓘ — 1678 (+5%) — 1678 (+5%) — (no badge / "--")
7. 1234 Mockingbird..., Austin, TX 78730, $1,595,000 — Bobby Martinez — 01/16/25 (19 days ago) — Action needed ⓘ — 3201 (+5%) — 3201 (+5%) — 32% complete (error)
8. 5678 Elm Street, Austin, TX 78730, $1,595,000 — Sophia Wang — 01/08/25 (27 days ago) — Promoted / 8 days ago — 756 (+5%) — 756 (+5%) — 96% complete (success)
9. 123 Maple Ave..., Austin, TX 78730, $1,595,000 — William LaClare — 01/08/25 (27 days ago) — Promoted status + "Add media" button — 8042 (+5%) — 8042 (+5%) — 89% complete (success)

(Note: row 6's completeness shows "--" with no badge in the reference screenshot; rows use 10 total but only 9 distinct data rows were captured — repeat/pad pattern as needed to fill 10 rows, reuse row 3's data for row 10 if a 10th is needed.)

**Pagination row:** Haven-Pro `Pagination` component — "Previous" link (disabled/greyed, first page) — numbered pages 1 (active/filled) 2 3 4 5 ... 32 — "Next" link with arrow-right icon.

## Global footer (white bg, padding 64px 32px)
- Row 1: "About us", "Media room" (16px medium, underlined links)
- Row 2: "Ad Choices", "Privacy / Website terms of use", "Do not sell my personal information" (14px regular, underlined links)
- Row 3 (legal, 11px, `text/secondary` #726a60): "© 1995-2024 **National Association of REALTORS®** and **Move, Inc.** All rights reserved. Realtor.com® is the official site of the National Association of REALTORS® and is operated by Move, Inc., a subsidiary of News Corp." (the two bolded names are underlined links to nar.realtor and move.com respectively, in `text/base` #1a1816)

## Design tokens (key values, use Panda CSS token equivalents — do not hardcode hex where a token exists)
- text/base, Color/Text/Primary: #1a1816
- text/alternate, Color/Text/Secondary, Interactive/Subtle-default: #726a60
- border/base, Color/Border/Accent, border/accent: #d3cfca
- bg/base, Background/Primary, Interactive/Secondary-default: #ffffff
- bg/alternate, Background/Secondary, Color/Background/Secondary: #f2f0ef
- bg/inverse, Interactive/Primary-default: #1a1816
- Status/Success: #2a7e3b · Status/Error/status-error: #d92228/#ce2c31 · Status/Warning: #ffd600
- Data/Categorical/Green-subtle: #daf1db (used by the "+5%" trend tags)
- Border radius: card/table = 14px (Size/Border radius uses 8/12/40/9999 scale elsewhere)
- Spacing scale (px): 2, 4, 8, 12, 16, 24, 32, 40, 64
- Type: font family "Galano Grotesque Alt" (display + body); Heading Lg = 32/40 SemiBold -0.24 letter-spacing; Heading Md = 24/28 SemiBold -0.24; Body Md = 16/24 Medium; Body Sm = 14/20 Medium/Regular; Caption = 12/16

## Components to use (Haven `@rdc-npm/rdc-ui-v4` unless noted `-pro` from `@moveinc/rdc-ui-pro`)
Avatar, SideNavigation (+ SideNavigationItem/Group), Button (primary + tertiary), IconZap, SelectDropdown, FilterButton, Autocomplete (rdc-ui-pro), ContentSwitch (+ ContentSwitchItem), IconSortDownSm, IconSortSm, IconInfoSm, Tag (green subtle, iconBefore IconTrendsUp), StatusBadge (rdc-ui-pro), Pagination (rdc-ui-pro), Link.

## Known gaps / things to double check in the live app vs. this spec
- Row 6 completeness cell: reference screenshot shows no % and no badge (shows "--"), confirm rendering.
- The "Views" column data in Figma's raw component instances is identical to "Search appearances" (likely an un-updated duplicate/placeholder in the design file) — the visible screenshot column was cut off before confirming true Views numbers. Use the same numbers unless real values are visibly different in a follow-up screenshot check.
- An 8th table column exists in the Figma tree but is marked `hidden` — do not build it.
