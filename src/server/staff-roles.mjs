export const staffRoles = new Set(['owner', 'manager', 'cashier', 'operator']);

const rolePermissions = {
  owner: new Set([
    'orders:read', 'orders:edit', 'orders:cancel', 'reservations:review',
    'proofs:read', 'payments:review', 'orders:accept', 'orders:progress',
    'staff:manage', 'audit:read',
  ]),
  manager: new Set([
    'orders:read', 'orders:edit', 'orders:cancel', 'reservations:review',
    'proofs:read', 'payments:review', 'orders:accept', 'orders:progress',
    'audit:read',
  ]),
  cashier: new Set(['orders:read', 'proofs:read', 'payments:review']),
  operator: new Set(['orders:read', 'orders:progress']),
};

export function permissionsForRole(role) {
  return rolePermissions[role] ?? new Set();
}

export function hasStaffPermission(role, permission) {
  return permissionsForRole(role).has(permission);
}

export function publicPermissionsForRole(role) {
  return [...permissionsForRole(role)].sort();
}

export const actionPermission = Object.freeze({
  availability: 'reservations:review',
  verify: 'payments:review',
  'reject-proof': 'payments:review',
  accept: 'orders:accept',
  prepare: 'orders:progress',
  ready: 'orders:progress',
  complete: 'orders:progress',
  edit: 'orders:edit',
  cancel: 'orders:cancel',
});
