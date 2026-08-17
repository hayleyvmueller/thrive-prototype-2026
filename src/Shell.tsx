import React, { useState } from 'react'
import {
  SideNavigation,
  SideNavigationItem,
  SideNavigationGroup,
  Avatar,
  Link,
} from '@rdc-npm/rdc-ui-v4'
import {
  IconHome,
  IconReferrals,
  IconContact,
  IconListingStatusFilled,
  IconPerformance,
  IconMoneyStack,
  IconLoudspeaker,
} from '@rdc-npm/rdc-ui-v4/illustrations'
import { LogoRealtorProDefault } from '@rdc-npm/rdc-ui-v4/illustrations'
import { css } from 'styled-system/css'
import { hstack, vstack } from 'styled-system/patterns'
import ListingsScreen from './ListingsScreen'
import type { ListingRow, SoldRow } from './ListingsScreen'
import ListingDetailScreen from './ListingDetailScreen'
import { FastForwardControl } from './FastForwardControl'
import { PromoteListingsScreen } from './PromoteListingsScreen'
import { PromotionToast } from './PromotionToast'

// ─── Navigation model ──────────────────────────────────────────────────────────
// Top-level items and expandable groups for the client-web sidebar. Matches the
// "Listings_ForSale" Figma frame (node 6408:58198): Dashboard, Team, Leads,
// Listings (active, no chevron), Reporting, Billing, Marketing Studio.

const HEADER_HEIGHT = '72px'
const SIDEBAR_WIDTH = '300px'

// ─── Footer ─────────────────────────────────────────────────────────────────────
// Matches FIGMA_SPEC.md's "Global footer" section exactly: three link rows plus
// legal copy, white bg, 64px/32px padding.

const FOOTER_PRIMARY = ['About us', 'Media room']
const FOOTER_SECONDARY = ['Ad Choices', 'Privacy / Website terms of use', 'Do not sell my personal information']

function ShellFooter() {
  return (
    <footer
      className={vstack({
        alignItems: 'flex-start',
        gap: '500',
        bg: 'bg.base',
        px: '700',
        py: '1100',
      })}
    >
      <div className={hstack({ gap: '600', flexWrap: 'wrap' })}>
        {FOOTER_PRIMARY.map(l => (
          <Link key={l} href="#" size="inline" className={css({ textStyle: 'bodyMd', fontWeight: 'medium' })}>
            {l}
          </Link>
        ))}
      </div>
      <div className={hstack({ gap: '600', flexWrap: 'wrap' })}>
        {FOOTER_SECONDARY.map(l => (
          <Link key={l} href="#" size="inline" className={css({ textStyle: 'bodySm' })}>
            {l}
          </Link>
        ))}
      </div>
      <p className={css({ textStyle: 'legal', color: 'text.alternate', maxW: '960px' })}>
        © 1995-2024{' '}
        <Link href="https://nar.realtor" size="inline" className={css({ textStyle: 'legal', color: 'text.base', fontWeight: 'bold' })}>
          National Association of REALTORS®
        </Link>{' '}
        and{' '}
        <Link href="https://move.com" size="inline" className={css({ textStyle: 'legal', color: 'text.base', fontWeight: 'bold' })}>
          Move, Inc.
        </Link>{' '}
        All rights reserved. Realtor.com® is the official site of the National Association of
        REALTORS® and is operated by Move, Inc., a subsidiary of News Corp.
      </p>
    </footer>
  )
}

// ─── Shell ────────────────────────────────────────────────────────────────────

export default function Shell() {
  // "Listings" is the current page for this build (Figma node 6408:58198).
  const [activePage] = useState('listings')
  const [teamOpen, setTeamOpen] = useState(false)
  const [leadsOpen, setLeadsOpen] = useState(false)
  const [reportingOpen, setReportingOpen] = useState(false)
  const [billingOpen, setBillingOpen] = useState(false)
  const [marketingOpen, setMarketingOpen] = useState(false)
  // Prototype routing: null = the listings table, a row = that listing's detail page.
  // A For sale/For rent row and a Sold row both land on the same detail
  // screen, which branches on which shape it got.
  const [selectedListing, setSelectedListing] = useState<ListingRow | SoldRow | null>(null)
  // The bulk-promote takeover reached from the Listings header's "Promote
  // listings" button — a full-screen route with no side nav, so it's tracked
  // separately from `selectedListing` rather than reusing that slot.
  const [showPromoteListings, setShowPromoteListings] = useState(false)
  const [multiToastOpen, setMultiToastOpen] = useState(false)

  // Shared by the sidebar's Listings item and the detail page's back/breadcrumb,
  // so both routes home land in the same place, scrolled to the top.
  const goToListings = () => {
    setSelectedListing(null)
    setShowPromoteListings(false)
    window.scrollTo(0, 0)
  }

  return (
    <div className={css({ minW: '1024px', minH: '100vh', bg: 'bg.base' })}>

      {/* ── Fixed top bar — Global header (Client), 72px tall ── */}
      <header
        style={{ position: 'fixed', top: 0, left: 0, right: 0, height: HEADER_HEIGHT }}
        className={css({
          bg: 'bg.base', borderBottomWidth: '100', borderBottomStyle: 'solid', borderColor: 'border.base',
          display: 'flex', alignItems: 'center', justifyContent: 'space-between',
          px: '700', zIndex: 'navbar.fixed',
        })}
      >
        <Link href="#" aria-label="realtor.com PRO home" underline="none" className={css({ display: 'flex', alignItems: 'center' })}>
          <LogoRealtorProDefault className={css({ h: '24px', w: 'auto', display: 'block' })} />
        </Link>
        <Avatar size="sm" imgAlt="Account" />
      </header>

      {/* ── Fixed left sidebar — 300px wide. Hidden during the full-screen
          "Promote listings" takeover, which per Figma keeps only the global
          header. ── */}
      {!showPromoteListings && (
      <aside
        style={{ position: 'fixed', top: HEADER_HEIGHT, left: 0, bottom: 0, width: SIDEBAR_WIDTH }}
        className={css({
          bg: 'bg.alternate', borderRightWidth: '100', borderRightStyle: 'solid', borderColor: 'border.base',
          overflowY: 'auto', zIndex: 'navbar.default',
          py: '800',
        })}
      >
        <SideNavigation aria-label="Client web navigation">
          <SideNavigationItem
            id="dashboard"
            topLevel
            linkText="Dashboard"
            startIcon={<IconHome />}
            active={activePage === 'dashboard'}
          />

          <SideNavigationGroup
            id="team-group"
            show={teamOpen}
            itemProps={{
              id: 'team',
              topLevel: true,
              isParent: true,
              linkText: 'Team',
              startIcon: <IconReferrals />,
              show: teamOpen,
              listId: 'team-group',
              onLinkClick: () => setTeamOpen(o => !o),
              onArrowClick: () => setTeamOpen(o => !o),
            }}
          >
            <SideNavigationItem id="team.agents" linkText="Agents" />
            <SideNavigationItem id="team.staff" linkText="Staff" />
          </SideNavigationGroup>

          <SideNavigationGroup
            id="leads-group"
            show={leadsOpen}
            itemProps={{
              id: 'leads',
              topLevel: true,
              isParent: true,
              linkText: 'Leads',
              startIcon: <IconContact />,
              show: leadsOpen,
              listId: 'leads-group',
              onLinkClick: () => setLeadsOpen(o => !o),
              onArrowClick: () => setLeadsOpen(o => !o),
            }}
          >
            <SideNavigationItem id="leads.all" linkText="All leads" />
          </SideNavigationGroup>

          {/* Listings — active/bold, current page, no chevron (plain item, not a group) */}
          <SideNavigationItem
            id="listings"
            topLevel
            linkText="Listings"
            startIcon={<IconListingStatusFilled />}
            active
            onLinkClick={goToListings}
          />

          <SideNavigationGroup
            id="reporting-group"
            show={reportingOpen}
            itemProps={{
              id: 'reporting',
              topLevel: true,
              isParent: true,
              linkText: 'Reporting',
              startIcon: <IconPerformance />,
              show: reportingOpen,
              listId: 'reporting-group',
              onLinkClick: () => setReportingOpen(o => !o),
              onArrowClick: () => setReportingOpen(o => !o),
            }}
          >
            <SideNavigationItem id="reporting.overview" linkText="Overview" />
          </SideNavigationGroup>

          <SideNavigationGroup
            id="billing-group"
            show={billingOpen}
            itemProps={{
              id: 'billing',
              topLevel: true,
              isParent: true,
              linkText: 'Billing',
              startIcon: <IconMoneyStack />,
              show: billingOpen,
              listId: 'billing-group',
              onLinkClick: () => setBillingOpen(o => !o),
              onArrowClick: () => setBillingOpen(o => !o),
            }}
          >
            <SideNavigationItem id="billing.invoices" linkText="Invoices" />
          </SideNavigationGroup>

          <SideNavigationGroup
            id="marketing-group"
            show={marketingOpen}
            itemProps={{
              id: 'marketing',
              topLevel: true,
              isParent: true,
              linkText: 'Marketing Studio',
              startIcon: <IconLoudspeaker />,
              show: marketingOpen,
              listId: 'marketing-group',
              onLinkClick: () => setMarketingOpen(o => !o),
              onArrowClick: () => setMarketingOpen(o => !o),
            }}
          >
            <SideNavigationItem id="marketing.campaigns" linkText="Campaigns" />
          </SideNavigationGroup>
        </SideNavigation>
      </aside>
      )}

      {/* ── Main content ── */}
      <div style={{ marginLeft: showPromoteListings ? 0 : SIDEBAR_WIDTH, marginTop: HEADER_HEIGHT }}>
        <main className={css({ px: '700', py: '700', display: 'flex', justifyContent: 'center' })}>
          {showPromoteListings && (
            <PromoteListingsScreen
              onCancel={() => setShowPromoteListings(false)}
              onLaunch={() => {
                setShowPromoteListings(false)
                setMultiToastOpen(true)
              }}
            />
          )}
          {!showPromoteListings && selectedListing && (
            <ListingDetailScreen listing={selectedListing} onBack={goToListings} />
          )}
          {/*
            Always mounted, just hidden — rather than swapped out — while a
            detail page or the promote takeover is showing. Unmounting would
            reset every piece of local filter state (tab, search, promotion
            status checkboxes, "Filters" panel, sort) the moment someone drills
            into a listing, so returning to "All listings" would silently lose
            whatever they'd set up. `hidden` (not a `display: none` className)
            also drops it out of the accessibility tree and tab order, so a
            keyboard or screen-reader user on the detail page can't tab into
            the invisible table behind it.
          */}
          <div hidden={showPromoteListings || !!selectedListing}>
            <ListingsScreen
              onSelectListing={setSelectedListing}
              onSelectSoldListing={setSelectedListing}
              onPromoteListings={() => setShowPromoteListings(true)}
            />
          </div>
        </main>
        <ShellFooter />
      </div>

      <FastForwardControl />
      <PromotionToast show={multiToastOpen} onClose={() => setMultiToastOpen(false)} />
    </div>
  )
}
