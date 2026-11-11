export type NavIconName =
  | "dashboard"
  | "quotes"
  | "jobs"
  | "invoices"
  | "contacts"
  | "calendar"
  | "inventory"
  | "schedule"
  | "timeClock"
  | "catalogue"
  | "admin";

export type NavItem = {
  href: string;
  label: string;
  icon: NavIconName;
};

export const mainNavItems: readonly NavItem[] = [
  { href: "/dashboard", label: "Dashboard", icon: "dashboard" },
  { href: "/quotes", label: "Quotes", icon: "quotes" },
  { href: "/jobs", label: "Jobs", icon: "jobs" },
  { href: "/invoices", label: "Invoices", icon: "invoices" },
  { href: "/contacts", label: "Contacts", icon: "contacts" },
  { href: "/calendar", label: "Calendar", icon: "calendar" },
  { href: "/inventory", label: "Inventory", icon: "inventory" },
  { href: "/schedule", label: "Schedule", icon: "schedule" },
  { href: "/schedule/time-clock", label: "Time Clock", icon: "timeClock" },
];

export const settingsNavItems: readonly NavItem[] = [
  { href: "/catalogue", label: "Catalogue", icon: "catalogue" },
  { href: "/admin", label: "Admin", icon: "admin" },
];

const allNavHrefs = [...mainNavItems, ...settingsNavItems].map((item) => item.href);

export function isNavItemActive(pathname: string, href: string) {
  if (pathname === href) {
    return true;
  }
  if (href === "/dashboard") {
    return false;
  }
  const hasMoreSpecificItem = allNavHrefs.some((other) => other !== href && other.startsWith(`${href}/`));
  if (hasMoreSpecificItem) {
    return false;
  }
  return pathname.startsWith(`${href}/`);
}
