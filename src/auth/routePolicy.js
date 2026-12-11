export const ROUTES = {
  login: "/auth/login",
  profile: "/profile",
  selectOutlet: "/select-outlet",
  accessPending: "/access-pending",
  crew: "/crew",
  crewPos: "/crew/pos",
  crewOrders: "/crew/orders",
  crewShopeeFood: "/crew/shopee-food",
  crewReceiptPreview: "/crew/receipt-preview",
  crewQrisVerify: "/crew/qris-verify",
  crewTransactionDetail: "/crew/transaction-detail",
  crewCancelRequest: "/crew/cancel-request",
  manager: "/manager/dashboard",
  managerTransactions: "/manager/transactions",
  managerCashDifference: "/manager/cash-difference",
  managerAudit: "/manager/audit",
  managerAvailability: "/manager/availability",
  owner: "/owner/dashboard",
  adminCatalog: "/admin/catalog",
  adminAccounts: "/admin/accounts",
  adminAudit: "/admin/audit",
  adminDashboard: "/admin/dashboard",
  adminOutlets: "/admin/outlets",
  adminRecipes: "/admin/recipes",
  adminIngredients: "/admin/ingredients",
  adminAccountCreated: "/admin/account-created",
  notifications: "/notifications",
  inventory: "/inventory",
  waste: "/waste",
  wasteDetail: "/waste-detail",
  inventoryDetail: "/inventory-detail",
  lossReports: "/loss-reports",
  stockRequests: "/stock-requests",
  stockRequestDetail: "/stock-request-detail",
  handover: "/handover",
  expenses: "/expenses",
  expenseResult: "/expense-result",
  reports: "/reports",
  reportExport: "/report-export",
  cashFlow: "/cash-flow",
  closings: "/closings",
  closingResult: "/closing-result",
  forgotPassword: "/auth/bantuan-reset-password",
  changePassword: "/auth/ganti-password",
  cooldown: "/auth/cooldown",
  helpFaq: "/help-faq",
  outletMembers: "/owner/outlet-members",
};

const ROLE_ROUTES = {
  ADMIN_PUSAT: ROUTES.adminCatalog,
  OWNER_MITRA: ROUTES.owner,
  OWNER: ROUTES.owner,
  MANAGER: ROUTES.manager,
  CREW: ROUTES.crew,
};

function isValidMembership(membership) {
  return (
    membership &&
    typeof membership.outletId === "string" &&
    ROLE_ROUTES[membership.role]
  );
}

export function getInitialOutletContext(memberships) {
  if (!Array.isArray(memberships) || memberships.length === 0) {
    return { activeOutletId: null, activeRole: null };
  }

  if (memberships.length === 1 && isValidMembership(memberships[0])) {
    return {
      activeOutletId: memberships[0].outletId,
      activeRole: memberships[0].role,
    };
  }

  return { activeOutletId: null, activeRole: null };
}

export function resolveLandingRoute(memberships, context) {
  if (!Array.isArray(memberships) || memberships.length === 0) {
    return ROUTES.accessPending;
  }

  if (memberships.length === 1) {
    return isValidMembership(memberships[0])
      ? ROLE_ROUTES[memberships[0].role]
      : ROUTES.accessPending;
  }

  const selected = memberships.find(
    (membership) =>
      membership.outletId === context?.activeOutletId &&
      membership.role === context?.activeRole,
  );
  return selected ? ROLE_ROUTES[selected.role] : ROUTES.selectOutlet;
}

export function getSelectedMembership(memberships, outletId) {
  if (!Array.isArray(memberships)) {
    return null;
  }
  return (
    memberships.find(
      (membership) =>
        isValidMembership(membership) && membership.outletId === outletId,
    ) ?? null
  );
}

// Nama outlet untuk ditampilkan di UI. Id (cuid) hanya untuk request, bukan label.
export function getOutletLabel(user, outletId, fallback = "Outlet") {
  const membership = getSelectedMembership(user?.memberships, outletId);
  return membership?.outletName || fallback;
}

const NAV_ROLE_BY_ROLE = {
  ADMIN_PUSAT: "ownerPusat",
  OWNER_MITRA: "ownerMitra",
  OWNER: "ownerMitra",
  CREW: "crew",
  MANAGER: "manager",
};

// Sidebar/nav harus ikut role aktif; asumsi "selain owner = manager"
// membuat Crew melihat menu Manager.
export function navRoleForRole(role) {
  return NAV_ROLE_BY_ROLE[role] ?? "manager";
}

export const PAYMENT_METHOD_LABELS = {
  CASH: "Cash",
  QRIS: "QRIS",
  SPLIT: "Split (Cash + QRIS)",
  SHOPEEFOOD_IN_APP: "ShopeeFood In-App",
  SHOPEEFOOD_COD: "ShopeeFood COD",
};

export function paymentMethodLabel(method) {
  return PAYMENT_METHOD_LABELS[method] || String(method || "-").replaceAll("_", " ");
}

export function isAllowedRoute(pathname, memberships, context) {
  if (pathname === ROUTES.login) {
    return false;
  }
  if (
    pathname === ROUTES.profile ||
    pathname === ROUTES.changePassword ||
    pathname === ROUTES.helpFaq ||
    pathname === ROUTES.notifications
  ) {
    return true;
  }
  if (pathname === ROUTES.forgotPassword || pathname === ROUTES.cooldown) {
    return true;
  }

  const landingRoute = resolveLandingRoute(memberships, context);
  if (pathname === ROUTES.selectOutlet) {
    return Array.isArray(memberships) &&
      memberships.filter(isValidMembership).length > 1;
  }
  if (pathname === ROUTES.accessPending) {
    return landingRoute === ROUTES.accessPending;
  }
  if (pathname === ROUTES.crewPos) {
    return landingRoute === ROUTES.crew;
  }
  if (pathname === ROUTES.crewShopeeFood) {
    const membership = getSelectedMembership(
      memberships,
      context?.activeOutletId,
    );
    return (
      (membership?.role === "CREW" ||
        membership?.role === "MANAGER") &&
      membership.role === context?.activeRole
    );
  }
  if (pathname === ROUTES.crewOrders) {
    const membership = getSelectedMembership(
      memberships,
      context?.activeOutletId,
    );
    return (
      (membership?.role === "CREW" || membership?.role === "MANAGER") &&
      membership.role === context?.activeRole
    );
  }

  const crewScreenRoutes = [
    ROUTES.crewQrisVerify,
    ROUTES.crewReceiptPreview,
    ROUTES.crewTransactionDetail,
    ROUTES.crewCancelRequest,
  ];
  if (crewScreenRoutes.includes(pathname)) {
    const membership = getSelectedMembership(
      memberships,
      context?.activeOutletId,
    );
    return (
      membership?.role === "CREW" && membership.role === context?.activeRole
    );
  }
  if (pathname === ROUTES.waste || pathname === ROUTES.wasteDetail) {
    const membership = getSelectedMembership(
      memberships,
      context?.activeOutletId,
    );
    return (
      (membership?.role === "CREW" ||
        membership?.role === "MANAGER" ||
        membership?.role === "OWNER_MITRA" ||
        membership?.role === "ADMIN_PUSAT") &&
      membership.role === context?.activeRole
    );
  }
  if (pathname === ROUTES.inventory || pathname === ROUTES.inventoryDetail) {
    const membership = getSelectedMembership(
      memberships,
      context?.activeOutletId,
    );
    return (
      (membership?.role === "CREW" ||
        membership?.role === "MANAGER" ||
        membership?.role === "OWNER" ||
        membership?.role === "OWNER_MITRA" ||
        membership?.role === "ADMIN_PUSAT") &&
      membership.role === context?.activeRole
    );
  }
  if (pathname === ROUTES.lossReports) {
    const membership = getSelectedMembership(
      memberships,
      context?.activeOutletId,
    );
    return (
      (membership?.role === "CREW" || membership?.role === "MANAGER") &&
      membership.role === context?.activeRole
    );
  }
  if (pathname === ROUTES.stockRequests || pathname === ROUTES.stockRequestDetail || pathname === ROUTES.handover) {
    const membership = getSelectedMembership(
      memberships,
      context?.activeOutletId,
    );
    return (
      (membership?.role === "CREW" || membership?.role === "MANAGER") &&
      membership.role === context?.activeRole
    );
  }
  if (pathname === ROUTES.adminCatalog) {
    // Master menu: Admin Pusat (produk global) atau Owner Mitra (menu outletnya).
    const membership = getSelectedMembership(
      memberships,
      context?.activeOutletId,
    );
    return (
      (membership?.role === "ADMIN_PUSAT" ||
        membership?.role === "OWNER_MITRA" ||
        membership?.role === "OWNER") &&
      membership.role === context?.activeRole
    );
  }
  if (
    pathname === ROUTES.adminAccounts ||
    pathname === ROUTES.adminAccountCreated ||
    pathname === ROUTES.adminAudit ||
    pathname === ROUTES.adminDashboard ||
    pathname === ROUTES.adminOutlets ||
    pathname === ROUTES.adminRecipes ||
    pathname === ROUTES.adminIngredients
  ) {
    const membership =
      getSelectedMembership(memberships, context?.activeOutletId) ||
      memberships.find((m) => m.role === "ADMIN_PUSAT");
    return membership?.role === "ADMIN_PUSAT";
  }
  if (
    pathname === ROUTES.expenses ||
    pathname === ROUTES.expenseResult ||
    pathname === ROUTES.reports ||
    pathname === ROUTES.reportExport ||
    pathname === ROUTES.closings ||
    pathname === ROUTES.closingResult ||
    pathname === ROUTES.outletMembers
  ) {
    const membership = getSelectedMembership(
      memberships,
      context?.activeOutletId,
    );
    return (
      (membership?.role === "MANAGER" ||
        membership?.role === "OWNER" ||
        membership?.role === "OWNER_MITRA" ||
        membership?.role === "ADMIN_PUSAT") &&
      membership.role === context?.activeRole
    );
  }

  if (pathname === ROUTES.cashFlow) {
    // Backend cash-flow hanya mengizinkan Manager/Owner (tanpa Admin Pusat).
    const membership = getSelectedMembership(
      memberships,
      context?.activeOutletId,
    );
    return (
      (membership?.role === "MANAGER" ||
        membership?.role === "OWNER" ||
        membership?.role === "OWNER_MITRA") &&
      membership.role === context?.activeRole
    );
  }

  if (pathname === ROUTES.managerTransactions) {
    const membership = getSelectedMembership(
      memberships,
      context?.activeOutletId,
    );
    return (
      membership?.role === "MANAGER" && membership.role === context?.activeRole
    );
  }

  if (pathname === ROUTES.managerCashDifference) {
    const membership = getSelectedMembership(
      memberships,
      context?.activeOutletId,
    );
    return (
      membership?.role === "MANAGER" && membership.role === context?.activeRole
    );
  }

  if (pathname === ROUTES.managerAudit) {
    const membership = getSelectedMembership(
      memberships,
      context?.activeOutletId,
    );
    return (
      (membership?.role === "MANAGER" ||
        membership?.role === "OWNER" ||
        membership?.role === "OWNER_MITRA") &&
      membership.role === context?.activeRole
    );
  }

  if (pathname === ROUTES.managerAvailability) {
    const membership = getSelectedMembership(
      memberships,
      context?.activeOutletId,
    );
    return (
      (membership?.role === "MANAGER" ||
        membership?.role === "OWNER" ||
        membership?.role === "OWNER_MITRA" ||
        membership?.role === "ADMIN_PUSAT") &&
      membership.role === context?.activeRole
    );
  }

  return pathname === landingRoute;
}
