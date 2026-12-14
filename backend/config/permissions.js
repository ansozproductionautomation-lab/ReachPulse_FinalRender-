// One place that defines which pages exist and which API areas belong to which page.
// Admins can open everything. Agents only get the pages an admin switched on.

const PAGES = [
  'inbox',
  'dashboard',
  'templates',
  'contacts',
  'yourtemplates',
  'automation',
  'shopify-customers',
  'billing',
];

// What a new agent gets until the admin changes it.
const DEFAULT_PERMISSIONS = ['inbox', 'dashboard'];

// API areas that are locked to specific pages. Each rule lets a user in if they have ANY
// of the listed pages. Areas not listed here only need a login (they are shared by
// several pages), so tighten this list as you map more endpoints to pages.
const API_RULES = [
  { test: /^\/billing(\/|$)/, any: ['billing'] },
  { test: /^\/shopify-customers(\/|$)/, any: ['shopify-customers'] },
  { test: /^\/automation(\/|$)/, any: ['automation', 'inbox'] }, // Inbox uses bot pause/resume
];

const effectivePermissions = (user) =>
  user?.role === 'admin' ? [...PAGES] : (user?.permissions ?? DEFAULT_PERMISSIONS);

const cleanPermissions = (value) =>
  Array.isArray(value) ? [...new Set(value.filter((key) => PAGES.includes(key)))] : null;

module.exports = { PAGES, DEFAULT_PERMISSIONS, API_RULES, effectivePermissions, cleanPermissions };