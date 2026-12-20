export const departments: Record<
  string,
  { tabs: string[]; actions: string[] }
> = {
  FINANCE: {
    tabs: ["Revenue", "Commerce", "Overview"],
    actions: [
      "collectAMC",
      "approveTransfer",
      "rejectTransfer",
      "confirmSale",
      "rejectSale",
      "record",
    ],
  },
  VERIFICATION: {
    tabs: ["Approvals"],
    actions: ["verify", "reject", "publish", "hide"],
  },
  SUPPORT: {
    tabs: ["Support", "Bookings"],
    actions: ["message", "resolve", "moderate", "cancel", "reassign"],
  },
  CITY_MANAGER: { tabs: ["Coverage"], actions: ["area", "announce"] },
  MARKETING: { tabs: ["Commerce"], actions: ["stopAd"] },
};
export const full = (role: string) =>
  role === "ADMIN" || role === "SUPER_ADMIN";
export const staffRole = (role: string) =>
  full(role) || Object.hasOwn(departments, role);
export const allowed = (role: string, tab: string) =>
  full(role) || !!departments[role]?.tabs.includes(tab);
export const permit = (role: string, action: string) =>
  !staffRole(role) ||
  full(role) ||
  ["read", "enablePush", "disablePush", "consent"].includes(action) ||
  departments[role].actions.includes(action);
