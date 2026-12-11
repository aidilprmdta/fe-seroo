// details.js — data turunan layar Profil (Figma 07 · Profil akun · Tablet).
export const ROLE_LABELS = {
  ADMIN_PUSAT: 'Admin Pusat',
  OWNER_MITRA: 'Owner Mitra',
  OWNER: 'Owner',
  MANAGER: 'Manager',
  CREW: 'Crew',
};

export const ROLE_NOTES = {
  ADMIN_PUSAT:
    'Akses global: katalog master, akun pengguna, outlet & membership, dan audit keamanan.',
  OWNER_MITRA:
    'Akses baca untuk outlet yang dimiliki: ringkasan, laporan keuangan, persediaan, waste, closing, dan aktivitas.',
  OWNER:
    'Akses baca untuk outlet yang dimiliki: ringkasan, laporan keuangan, persediaan, waste, closing, dan aktivitas.',
  MANAGER:
    'Operasional outlet aktif: POS, pembatalan, stok, pengeluaran, closing, verifikasi QRIS, dan approval.',
  CREW:
    'Operasional kasir di outlet aktif: POS, pesanan, verifikasi QRIS, waste, dan permintaan stok.',
};

export function roleLabel(role) {
  return ROLE_LABELS[role] || role || '-';
}

export function rolePermissionNote(role) {
  return ROLE_NOTES[role] || 'Akses mengikuti role dan outlet yang diotorisasi backend.';
}

export function profileInitials(name, fallback = 'SR') {
  const words = String(name || '')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (words.length === 0) return fallback;
  return words
    .slice(0, 2)
    .map((word) => word[0].toUpperCase())
    .join('');
}

export function buildProfileRows({ user, selection } = {}) {
  const activeOutletId = selection?.activeOutletId;
  const membership =
    (user?.memberships || []).find((entry) => entry.outletId === activeOutletId) ||
    (user?.memberships || [])[0] ||
    null;
  const role = membership?.role || selection?.activeRole;
  return [
    { key: 'outlet', label: 'Outlet aktif', value: membership?.outletName || '-' },
    { key: 'role', label: 'Role aktif', value: roleLabel(role) },
    { key: 'hakAkses', label: 'Hak akses', value: rolePermissionNote(role) },
    {
      key: 'membership',
      label: 'Membership',
      value: `${(user?.memberships || []).length} outlet`,
    },
    { key: 'name', label: 'Nama lengkap', value: user?.name || '-' },
    { key: 'email', label: 'Email akun', value: user?.email || '-' },
    { key: 'code', label: 'Kode outlet', value: membership?.outletCode || '-' },
    {
      key: 'password',
      label: 'Password',
      value: user?.mustChangePassword ? 'Wajib diganti' : 'Sesuai kebijakan',
    },
  ];
}
