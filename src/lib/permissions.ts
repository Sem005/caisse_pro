export type UserRole = 'CASHIER' | 'MANAGER' | 'OWNER' | 'ADMIN' | 'cashier' | 'vendeur' | 'manager' | 'owner' | 'admin' | string | null;

export function normalizeRole(role: UserRole): 'CASHIER' | 'MANAGER' | 'OWNER' {
  if (!role) return 'CASHIER';
  const r = role.toLowerCase().trim();
  if (r === 'cashier' || r === 'vendeur') return 'CASHIER';
  if (r === 'owner' || r === 'admin') return 'OWNER';
  if (r === 'manager' || r === 'inventory_manager' || r === 'analyst') return 'MANAGER';
  return 'CASHIER';
}

export function isCashier(role: UserRole): boolean {
  return normalizeRole(role) === 'CASHIER';
}

export function isManagerOrOwner(role: UserRole): boolean {
  const norm = normalizeRole(role);
  return norm === 'MANAGER' || norm === 'OWNER';
}

export function canManageStock(role: UserRole): boolean {
  return isManagerOrOwner(role);
}

export function canModifyPrices(role: UserRole): boolean {
  return isManagerOrOwner(role);
}

export function canViewCostsAndMargins(role: UserRole): boolean {
  return isManagerOrOwner(role);
}

export function canManageTeam(role: UserRole): boolean {
  return isManagerOrOwner(role);
}

export function canViewDashboard(role: UserRole): boolean {
  return isManagerOrOwner(role);
}

export function canViewExpenses(role: UserRole): boolean {
  return isManagerOrOwner(role);
}

export function canViewCredits(role: UserRole): boolean {
  return isManagerOrOwner(role);
}
