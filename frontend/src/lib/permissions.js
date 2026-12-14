// The pages an admin can switch on or off for each team member.
// Keep the keys in sync with backend/config/permissions.js.
export const PAGES = [
  { key: "inbox", label: "Inbox", path: "/inbox" },
  { key: "dashboard", label: "Dashboard", path: "/dashboard" },
  { key: "templates", label: "Template Library", path: "/templates" },
  { key: "contacts", label: "Define Contacts", path: "/contacts" },
  { key: "yourtemplates", label: "Your Template", path: "/yourtemplates" },
  { key: "automation", label: "Automation", path: "/automation" },
  { key: "shopify-customers", label: "Shopify Customers", path: "/shopify-customers" },
  { key: "billing", label: "Billing", path: "/billing" },
];

// What a new agent gets until the admin changes it.
export const DEFAULT_PERMISSIONS = ["inbox", "dashboard"];

export const canAccess = (user, key) =>
  Boolean(user) && (user.role === "admin" || (user.permissions || []).includes(key));

export const firstAllowedPath = (user) =>
  PAGES.find((page) => canAccess(user, page.key))?.path || null;