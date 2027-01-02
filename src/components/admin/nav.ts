// The pages of the control center, in one place for the sidebar, the tab bar on phones and the page "more".
// 18px outline icons (stroke 1.6), Lucide-style.
export interface Entry { key: string; label: string; href: string; icon: string; /** what the page is for, shown under "more" */ about: string }

export const entries: Entry[] = [
  { key: 'overview', label: 'overview', href: '/admin', about: 'all products, releases', icon: '<rect x="3" y="3" width="7" height="9" rx="1"/><rect x="14" y="3" width="7" height="5" rx="1"/><rect x="14" y="12" width="7" height="9" rx="1"/><rect x="3" y="16" width="7" height="5" rx="1"/>' },
  { key: 'mochi', label: 'mochi games', href: '/admin/mochi', about: 'growth and usage', icon: '<path d="M4 9V3l5 3h6l5-3v6"/><path d="M4 9a8 8 0 1 0 16 0"/><path d="M9 12v.01M15 12v.01M12 15v1"/>' },
  { key: 'users', label: 'mochi users', href: '/admin/mochi/users', about: 'accounts and VIPs', icon: '<circle cx="9" cy="8" r="4"/><path d="M2 21a7 7 0 0 1 14 0"/><path d="M16 4.2a4 4 0 0 1 0 7.6M19 15.5a7 7 0 0 1 3 5.5"/>' },
  { key: 'digest', label: 'digest', href: '/admin/digest', about: 'daily summary', icon: '<path d="m12 3-1.9 5.8a2 2 0 0 1-1.3 1.3L3 12l5.8 1.9a2 2 0 0 1 1.3 1.3L12 21l1.9-5.8a2 2 0 0 1 1.3-1.3L21 12l-5.8-1.9a2 2 0 0 1-1.3-1.3z"/>' },
  { key: 'uptime', label: 'uptime', href: '/admin/uptime', about: 'is everything reachable', icon: '<polyline points="22 12 18 12 15 21 9 3 6 12 2 12"/>' },
  { key: 'ideation', label: 'ideation', href: '/admin/ideation', about: 'not built yet', icon: '<path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>' },
  { key: 'analytics', label: 'analytics', href: '/admin/analytics', about: 'not built yet', icon: '<path d="M3 3v18h18"/><path d="M18 17V9"/><path d="M13 17V5"/><path d="M8 17v-3"/>' },
  { key: 'marketing', label: 'marketing', href: '/admin/marketing', about: 'posts and articles', icon: '<path d="m3 11 18-5v12L3 14v-3z"/><path d="M11.6 16.8a3 3 0 1 1-5.8-1.6"/>' },
  { key: 'notes', label: 'notes', href: '/admin/notes', about: 'projects, ideas, personal', icon: '<path d="M15.5 3H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V8.5L15.5 3z"/><path d="M15 3v6h6"/>' },
  { key: 'access', label: 'access', href: '/admin/access', about: 'Face ID, open sessions', icon: '<circle cx="8" cy="15" r="5"/><path d="m11.5 11.5 9-9M17 6l3 3"/>' },
];

const TABS: Record<string, string> = { mochi: 'games', users: 'users', uptime: 'uptime' };
export const tabs = entries.filter((e) => e.key in TABS).map((e) => ({ ...e, label: TABS[e.key] }));
/** Everything that has no tab of its own. */
export const others = entries.filter((e) => !(e.key in TABS));

export const svg = (icon: string, size = 18) =>
  `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${icon}</svg>`;
