// profile-details.test.js — unit test data turunan layar Profil.
import assert from 'node:assert/strict';
import test from 'node:test';
import {
  roleLabel,
  rolePermissionNote,
  profileInitials,
  buildProfileRows,
} from '../src/profile/details.js';

const user = {
  name: 'Aidil Permada',
  email: 'aidil@seroo.local',
  mustChangePassword: false,
  memberships: [
    { outletId: 'outlet-a', outletName: 'Seroo Rumbai (Pilot)', outletCode: 'SR-RUMBAI', role: 'OWNER_MITRA' },
    { outletId: 'outlet-b', outletName: 'Seroo Panam (Testing Fixture)', outletCode: 'SR-PANAM', role: 'OWNER_MITRA' },
  ],
};

test('profileInitials mengambil maksimal dua huruf awal', () => {
  assert.equal(profileInitials('Aidil Permada'), 'AP');
  assert.equal(profileInitials('  crew   rumbai  '), 'CR');
  assert.equal(profileInitials('Aidil Permada Sakti'), 'AP');
  assert.equal(profileInitials(''), 'SR');
  assert.equal(profileInitials(null, 'XX'), 'XX');
});

test('roleLabel dan rolePermissionNote memetakan role', () => {
  assert.equal(roleLabel('OWNER_MITRA'), 'Owner Mitra');
  assert.equal(roleLabel('CREW'), 'Crew');
  assert.equal(roleLabel('UNKNOWN'), 'UNKNOWN');
  assert.match(rolePermissionNote('OWNER_MITRA'), /Akses baca/);
  assert.match(rolePermissionNote('MANAGER'), /Operasional outlet aktif/);
  assert.match(rolePermissionNote('X'), /otorisasi backend/);
});

test('buildProfileRows memakai outlet aktif dan status password', () => {
  const rows = buildProfileRows({ user, selection: { activeOutletId: 'outlet-b', activeRole: 'OWNER_MITRA' } });
  const byKey = Object.fromEntries(rows.map((row) => [row.key, row.value]));
  assert.equal(rows.length, 8);
  assert.equal(byKey.outlet, 'Seroo Panam (Testing Fixture)');
  assert.equal(byKey.role, 'Owner Mitra');
  assert.match(byKey.hakAkses, /Akses baca/);
  assert.equal(byKey.membership, '2 outlet');
  assert.equal(byKey.name, 'Aidil Permada');
  assert.equal(byKey.email, 'aidil@seroo.local');
  assert.equal(byKey.code, 'SR-PANAM');
  assert.equal(byKey.password, 'Sesuai kebijakan');

  const mustChange = buildProfileRows({
    user: { ...user, mustChangePassword: true },
    selection: { activeOutletId: 'unknown', activeRole: 'MANAGER' },
  });
  const values = Object.fromEntries(mustChange.map((row) => [row.key, row.value]));
  // Fallback ke membership pertama saat outlet aktif tidak ada di daftar.
  assert.equal(values.outlet, 'Seroo Rumbai (Pilot)');
  assert.equal(values.password, 'Wajib diganti');

  const empty = buildProfileRows();
  assert.equal(empty[0].value, '-');
  assert.equal(empty[3].value, '0 outlet');
});
