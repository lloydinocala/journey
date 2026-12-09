// Marketing-HVAC · module entry point
// Self-contained: exports its own routes and nav category so App.jsx / Layout.jsx stay thin.
import MarketingCommand from './MarketingCommand'
import MarketingQueue from './MarketingQueue'
import MarketingChannels from './MarketingChannels'
import MarketingReviews from './MarketingReviews'
import EmailSequences from './EmailSequences'
import MediaLibrary from './MediaLibrary'
import MarketingAutopilot from './MarketingAutopilot'
import Prospecting from './Prospecting'

// Each entry rendered in App.jsx as <Route path element={<Component profile={profile} />} />
export const MARKETING_ROUTES = [
  { path: '/marketing', Component: MarketingCommand },
  { path: '/marketing/autopilot', Component: MarketingAutopilot },
  { path: '/marketing/media', Component: MediaLibrary },
  { path: '/marketing/queue', Component: MarketingQueue },
  { path: '/marketing/channels', Component: MarketingChannels },
  { path: '/marketing/reviews', Component: MarketingReviews },
  { path: '/marketing/sequences', Component: EmailSequences },
  { path: '/marketing/prospecting', Component: Prospecting }, // Journey Platform only (super admins)
]

// Sidebar category (Layout.jsx). Shown to office roles (not techs).
export const MARKETING_NAV = {
  key: 'marketing',
  label: 'Marketing Center',
  items: [
    { label: 'Marketing Center', path: '/marketing' },
    { label: 'Quincy Autopilot', path: '/marketing/autopilot' },
    { label: 'Media Library', path: '/marketing/media' },
    { label: 'Approval Queue', path: '/marketing/queue' },
    { label: 'Channels & Assets', path: '/marketing/channels' },
    { label: 'Reviews', path: '/marketing/reviews' },
    { label: 'Email Sequences', path: '/marketing/sequences' },
  ],
}
