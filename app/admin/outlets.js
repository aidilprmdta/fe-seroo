// AdminOutletsScreen — Admin Pusat: buat & kelola outlet + membership outlet
// Figma: 18 · Owner Pusat · Atur membership outlet · Tablet (158:541)
import React, { useState, useCallback, useEffect } from 'react';
import { View, Text, StyleSheet, RefreshControl, ActivityIndicator, TouchableOpacity } from 'react-native';
import Icon from '../../src/components/Icon';
import { createAdminApi } from '../../src/api/admin';
import { createOutletAccessApi } from '../../src/api/outlets';
import { createApiRequestWrapper } from '../../src/api/api';
import { useAuth } from '../../src/auth/AuthContext';
import { confirmAction } from '../../src/lib/confirm';
import { colors, spacing, typography, radii } from '../../src/theme/tokens';
import { useResponsive } from '../../src/theme/responsive';
import Card from '../../src/components/Card';
import Input from '../../src/components/Input';
import BaseButton from '../../src/components/BaseButton';
import Badge from '../../src/components/Badge';
import EmptyState from '../../src/components/EmptyState';
import AppShell from '../../src/components/AppShell';
import Notice from '../../src/components/Notice';
import Modal from '../../src/components/Modal';

const EMPTY_FORM = { code: '', name: '', address: '' };

export default function AdminOutletsScreen() {
  const r = useResponsive();
  const { user, apiRequest } = useAuth();
  const [outlets, setOutlets] = useState([]);
  const [form, setForm] = useState(EMPTY_FORM);
  const [modalVisible, setModalVisible] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);
  // Figma 18: satu outlet dipilih, lalu akun ditetapkan beserta role-nya.
  const [memberOutlet, setMemberOutlet] = useState(null);
  const [members, setMembers] = useState([]);
  const [accounts, setAccounts] = useState([]);
  const [memberLoading, setMemberLoading] = useState(false);
  const [memberSaving, setMemberSaving] = useState(false);
  const [memberError, setMemberError] = useState(null);
  const [memberForm, setMemberForm] = useState({ userId: '', role: 'CREW' });
  // Figma 134:1292: pencarian outlet di layar HP.
  const [search, setSearch] = useState('');

  const loadOutlets = useCallback(async () => {
    try {
      const api = createAdminApi({ request: createApiRequestWrapper(apiRequest) });
      const data = await api.listOutlets({ includeInactive: 'true' });
      setOutlets(data?.data?.outlets || []);
      setError(null);
    } catch (err) {
      setError(err?.message || 'Gagal memuat outlet.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    // Pola rumah: hindari setState langsung di body effect.
    Promise.resolve().then(() => {
      if (active) loadOutlets();
    });
    return () => {
      active = false;
    };
  }, [loadOutlets]);

  const handleSave = async () => {
    if (!form.code.trim() || !form.name.trim()) {
      setError('Kode dan nama outlet wajib diisi.');
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const api = createAdminApi({ request: createApiRequestWrapper(apiRequest) });
      await api.createOutlet({
        code: form.code.trim().toUpperCase(),
        name: form.name.trim(),
        address: form.address.trim() || null,
      });
      setModalVisible(false);
      setForm(EMPTY_FORM);
      await loadOutlets();
    } catch (err) {
      setError(err?.message || 'Gagal menambah outlet.');
    } finally {
      setSaving(false);
    }
  };

  const openMembers = useCallback(
    async (outlet) => {
      setMemberOutlet(outlet);
      setMembers([]);
      setAccounts([]);
      setMemberForm({ userId: '', role: 'CREW' });
      setMemberError(null);
      setMemberLoading(true);
      try {
        const request = createApiRequestWrapper(apiRequest);
        const access = createOutletAccessApi({ request });
        const admin = createAdminApi({ request });
        const [memberData, accountData] = await Promise.all([
          access.getMembers(outlet.id),
          admin.listAccounts({ pageSize: 200 }),
        ]);
        setMembers(memberData?.data?.members || []);
        setAccounts(
          (accountData?.data?.accounts || []).filter((account) => account.isActive !== false),
        );
      } catch (err) {
        setMemberError(err?.message || 'Membership outlet gagal dimuat.');
      } finally {
        setMemberLoading(false);
      }
    },
    [apiRequest],
  );

  const reloadMembers = useCallback(async () => {
    if (!memberOutlet) return;
    const access = createOutletAccessApi({ request: createApiRequestWrapper(apiRequest) });
    const data = await access.getMembers(memberOutlet.id);
    setMembers(data?.data?.members || []);
  }, [memberOutlet, apiRequest]);

  const handleAssign = useCallback(async () => {
    if (!memberOutlet) return;
    if (!memberForm.userId) {
      setMemberError('Pilih akun pengguna terlebih dahulu.');
      return;
    }
    setMemberError(null);
    setMemberSaving(true);
    try {
      const access = createOutletAccessApi({ request: createApiRequestWrapper(apiRequest) });
      await access.assignMember(memberOutlet.id, {
        userId: memberForm.userId,
        role: memberForm.role,
      });
      setMemberForm({ userId: '', role: memberForm.role });
      await reloadMembers();
    } catch (err) {
      setMemberError(err?.message || 'Membership gagal disimpan.');
    } finally {
      setMemberSaving(false);
    }
  }, [memberOutlet, memberForm, apiRequest, reloadMembers]);

  const handleRevoke = useCallback(
    async (member) => {
      if (!memberOutlet) return;
      const ok = await confirmAction({
        title: 'Cabut akses akun?',
        message: `${member.name} tidak lagi memiliki akses ke ${memberOutlet.name}.`,
        confirmLabel: 'Cabut akses',
        destructive: true,
      });
      if (!ok) return;
      setMemberError(null);
      try {
        const access = createOutletAccessApi({ request: createApiRequestWrapper(apiRequest) });
        await access.removeMember(memberOutlet.id, member.userId);
        await reloadMembers();
      } catch (err) {
        setMemberError(err?.message || 'Akses gagal dicabut.');
      }
    },
    [memberOutlet, apiRequest, reloadMembers],
  );

  const handleToggle = async (outlet) => {
    try {
      const api = createAdminApi({ request: createApiRequestWrapper(apiRequest) });
      await api.updateOutlet(outlet.id, { isActive: !outlet.isActive });
      await loadOutlets();
    } catch (err) {
      setError(err?.message || 'Gagal mengubah status outlet.');
    }
  };

  const openCreate = () => {
    setForm(EMPTY_FORM);
    setError(null);
    setModalVisible(true);
  };

  const activeCount = outlets.filter((outlet) => outlet.isActive).length;
  // Figma 134:1292: KPI Membership dan outlet yang belum punya anggota aktif.
  const membershipTotal = outlets.reduce(
    (total, outlet) => total + (outlet.membershipCount ?? 0),
    0,
  );
  const unassignedCount = outlets.filter(
    (outlet) => (outlet.membershipCount ?? 0) === 0,
  ).length;
  const keyword = search.trim().toLowerCase();
  const visibleOutlets = keyword
    ? outlets.filter((outlet) =>
        `${outlet.name} ${outlet.code}`.toLowerCase().includes(keyword),
      )
    : outlets;

  return (
    <AppShell
      navRole="ownerPusat"
      active="outlet"
      title="Manajemen outlet"
      subtitle="Kelola data outlet dan hubungan akun dengan outlet."
      roleLabel="OWNER PUSAT"
      outletLabel="AKSES GLOBAL"
      scopeLabel="AKSES GLOBAL"
      refreshControl={<RefreshControl refreshing={loading} onRefresh={loadOutlets} />}
      contentStyle={[styles.container, { padding: r.padding, gap: r.gap }]}
    >
      <>
        {error && <Notice message={error} type="error" />}

        {r.isPhone ? (
          <>
            {/* Figma 134:1292: ringkasan status + pencarian outlet. */}
            <View style={styles.kpiRow}>
              {[
                { label: 'Outlet aktif', value: activeCount },
                { label: 'Outlet nonaktif', value: outlets.length - activeCount },
                { label: 'Membership', value: membershipTotal },
                { label: 'Perlu ditinjau', value: unassignedCount },
              ].map((item) => (
                <View key={item.label} style={styles.kpiCard}>
                  <Text style={styles.kpiLabel}>{item.label}</Text>
                  <Text style={styles.kpiValue}>{item.value}</Text>
                </View>
              ))}
            </View>
            <Text style={styles.helper}>
              Perlu ditinjau: outlet yang belum punya anggota aktif.
            </Text>
            <Input
              label="Cari outlet"
              value={search}
              onChangeText={setSearch}
              placeholder="Nama atau kode outlet"
            />
          </>
        ) : (
          <BaseButton label="Tambah Outlet" onPress={openCreate} fullWidth size="lg" />
        )}

        {loading ? (
          <View style={styles.loading}>
            <ActivityIndicator size="large" color={colors.light.primary} />
          </View>
        ) : error ? null : outlets.length === 0 ? (
          <EmptyState icon={<Icon name="storefront-outline" size={40} />} title="Belum ada outlet" subtitle="Tambahkan outlet pertama lewat tombol di bawah." />
        ) : r.isPhone ? (
          <View style={styles.listCard}>
            <Text style={styles.listTitle}>Daftar outlet</Text>
            <Text style={styles.hint}>
              Owner Mitra, Manager, dan Crew terhubung melalui membership.
            </Text>
            <View style={styles.listHead}>
              <Text style={[styles.headCell, styles.colName]}>Nama outlet</Text>
              <Text style={[styles.headCell, styles.colInfo]}>Rincian outlet</Text>
              <Text style={[styles.headCell, styles.colAction]}>Aksi</Text>
            </View>
            {visibleOutlets.length === 0 ? (
              <Text style={styles.hint}>Tidak ada outlet yang cocok dengan pencarian.</Text>
            ) : (
              visibleOutlets.map((outlet) => (
                <View key={outlet.id} style={styles.listRow}>
                  <Text style={[styles.outletName, styles.colName]} numberOfLines={1}>
                    {outlet.name}
                  </Text>
                  <Text style={[styles.listMeta, styles.colInfo]} numberOfLines={2}>
                    Kode: {outlet.code} · Status: {outlet.isActive ? 'Aktif' : 'Nonaktif'}
                  </Text>
                  <View style={styles.colAction}>
                    <TouchableOpacity
                      onPress={() => openMembers(outlet)}
                      accessibilityRole="button"
                      accessibilityLabel={`Detail outlet ${outlet.name}`}
                    >
                      <Text style={styles.toggleText}>Detail</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      onPress={() => handleToggle(outlet)}
                      accessibilityRole="button"
                      accessibilityLabel={
                        outlet.isActive
                          ? `Nonaktifkan outlet ${outlet.name}`
                          : `Aktifkan outlet ${outlet.name}`
                      }
                    >
                      <Text style={styles.actionLink}>
                        {outlet.isActive ? 'NONAKTIFKAN' : 'AKTIFKAN'}
                      </Text>
                    </TouchableOpacity>
                  </View>
                </View>
              ))
            )}
          </View>
        ) : (
          outlets.map((outlet) => (
            <Card key={outlet.id} style={styles.outletCard}>
              <View style={styles.rowBetween}>
                <Text style={styles.outletName}>{outlet.name}</Text>
                <Badge
                  label={outlet.isActive ? 'Aktif' : 'Nonaktif'}
                  variant={outlet.isActive ? 'success' : 'danger'}
                />
              </View>
              <Text style={styles.outletCode}>Kode: {outlet.code}</Text>
              {outlet.address ? <Text style={styles.outletAddress}>{outlet.address}</Text> : null}
              <TouchableOpacity onPress={() => handleToggle(outlet)} style={styles.toggle}>
                <Text style={styles.toggleText}>
                  {outlet.isActive ? 'Nonaktifkan outlet' : 'Aktifkan kembali'}
                </Text>
              </TouchableOpacity>
              <TouchableOpacity onPress={() => openMembers(outlet)} style={styles.toggle}>
                <Text style={styles.toggleText}>Kelola membership</Text>
              </TouchableOpacity>
            </Card>
          ))
        )}

        {r.isPhone ? (
          <BaseButton label="Tambah outlet" onPress={openCreate} fullWidth size="lg" />
        ) : null}
      </>

      <Modal
        visible={modalVisible}
        onClose={() => setModalVisible(false)}
        title="Tambah outlet"
        subtitle="Daftarkan outlet baru dan simpan informasi operasionalnya."
        footer={
          <BaseButton
            label={saving ? 'Menyimpan…' : 'Simpan outlet'}
            onPress={handleSave}
            loading={saving}
            disabled={saving}
            fullWidth
            size="lg"
          />
        }
      >
        <Input label="Kode outlet" value={form.code} onChangeText={(v) => setForm({ ...form, code: v })} placeholder="RUMBI-01" />
        <Text style={styles.hint}>Kode harus unik, hanya huruf, angka, tanda -, dan _.</Text>
        <Input label="Nama outlet" value={form.name} onChangeText={(v) => setForm({ ...form, name: v })} placeholder="Outlet Jalan Sekolah" />
        <Text style={styles.hint}>Gunakan nama yang konsisten.</Text>
        <Input label="Alamat outlet" value={form.address} onChangeText={(v) => setForm({ ...form, address: v })} placeholder="Jalan Sekolah, Rumbai, Pekanbaru" />
        <Text style={styles.hint}>Alamat digunakan untuk identifikasi outlet.</Text>
        <View style={styles.hintBox}>
          <Text style={styles.hint}>
            Setelah outlet dibuat, atur Owner Mitra, Manager, dan Crew melalui Membership Outlet.
          </Text>
        </View>
      </Modal>

      <Modal
        visible={Boolean(memberOutlet)}
        onClose={() => setMemberOutlet(null)}
        title="Atur membership outlet"
        subtitle={
          memberOutlet
            ? `${memberOutlet.name} · tetapkan akun, role, dan akses outlet`
            : ''
        }
        footer={
          <View style={styles.footerRow}>
            <View style={styles.footerSecondary}>
              <BaseButton
                label="Batal"
                onPress={() => setMemberOutlet(null)}
                variant="secondary"
                size="md"
              />
            </View>
            <View style={styles.footerPrimary}>
              <BaseButton
                label="Simpan membership"
                onPress={handleAssign}
                loading={memberSaving}
                size="md"
              />
            </View>
          </View>
        }
      >
        <View style={styles.memberContent}>
          {memberError && <Notice message={memberError} type="error" />}
          {memberLoading ? (
            <ActivityIndicator size="small" color={colors.light.primary} />
          ) : null}

          <Text style={styles.sectionLabel}>Penetapan akses</Text>

          <Text style={styles.fieldLabel}>Pengguna</Text>
          <Text style={styles.hint}>
            Akun dibuat lebih dahulu melalui Manajemen akun.
          </Text>
          <View style={styles.chipRow}>
            {accounts.map((account) => {
              const selected = memberForm.userId === account.id;
              return (
                <TouchableOpacity
                  key={account.id}
                  style={[styles.chip, selected && styles.chipActive]}
                  onPress={() => setMemberForm({ ...memberForm, userId: account.id })}
                  accessibilityRole="button"
                  accessibilityLabel={`Pilih akun ${account.name}`}
                >
                  <Text
                    style={[styles.chipText, selected && styles.chipTextActive]}
                    numberOfLines={1}
                  >
                    {account.name}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
          {accounts.length === 0 && !memberLoading ? (
            <Text style={styles.hint}>Belum ada akun aktif untuk ditetapkan.</Text>
          ) : null}

          <Text style={styles.fieldLabel}>Role</Text>
          <View style={styles.chipRow}>
            {['CREW', 'MANAGER', 'OWNER_MITRA'].map((roleOption) => {
              const selected = memberForm.role === roleOption;
              return (
                <TouchableOpacity
                  key={roleOption}
                  style={[styles.chip, selected && styles.chipActive]}
                  onPress={() => setMemberForm({ ...memberForm, role: roleOption })}
                  accessibilityRole="button"
                  accessibilityLabel={`Pilih role ${roleOption}`}
                >
                  <Text style={[styles.chipText, selected && styles.chipTextActive]}>
                    {roleOption === 'OWNER_MITRA' ? 'Owner Mitra' : roleOption === 'MANAGER' ? 'Manager' : 'Crew'}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
          <Text style={styles.hint}>Role menentukan hak akses akun di outlet ini.</Text>

          <Text style={styles.fieldLabel}>Status membership</Text>
          <View>
            <Badge label="AKTIF" variant="success" />
          </View>

          <View style={styles.divider} />
          <Text style={styles.sectionLabel}>Anggota outlet</Text>
          {members.length === 0 && !memberLoading ? (
            <Text style={styles.hint}>Belum ada akun yang ditetapkan ke outlet ini.</Text>
          ) : (
            members.map((member) => (
              <View key={member.membershipId} style={styles.memberRow}>
                <View style={styles.memberInfo}>
                  <Text style={styles.memberName} numberOfLines={1}>{member.name}</Text>
                  <Text style={styles.memberEmail} numberOfLines={1}>{member.email}</Text>
                </View>
                <Badge
                  label={member.role === 'OWNER_MITRA' ? 'Owner Mitra' : member.role}
                  variant="default"
                  size="sm"
                />
                {member.userId !== user?.id ? (
                  <TouchableOpacity
                    onPress={() => handleRevoke(member)}
                    accessibilityRole="button"
                    accessibilityLabel={`Cabut akses ${member.name}`}
                  >
                    <Text style={styles.revokeText}>Cabut</Text>
                  </TouchableOpacity>
                ) : null}
              </View>
            ))
          )}

          <Text style={styles.hint}>
            Aturan akses: Owner Pusat seluruh outlet · Owner Mitra outlet miliknya · Manager outlet
            penugasan · Crew outlet tempat bertugas.
          </Text>
        </View>
      </Modal>
    </AppShell>
  );
}

const styles = StyleSheet.create({
  container: { padding: spacing.lg, gap: spacing.md },
  header: { gap: spacing.sm },
  title: {
    ...typography.fontFamily.medium,
    ...typography.weights.semibold,
    color: colors.light.textPrimary,
  },
  subtitle: {
    ...typography.fontFamily.regular,
    fontSize: typography.sizes.base,
    color: colors.light.textSecondary,
  },
  loading: { padding: spacing.xl, alignItems: 'center' },
  icon: { fontSize: 40 },
  outletCard: { gap: spacing.xs },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: spacing.sm },
  outletName: {
    ...typography.fontFamily.medium,
    ...typography.weights.semibold,
    fontSize: typography.sizes.lg,
    color: colors.light.textPrimary,
    flex: 1,
  },
  outletCode: {
    ...typography.fontFamily.regular,
    fontSize: typography.sizes.sm,
    color: colors.light.textSecondary,
  },
  outletAddress: {
    ...typography.fontFamily.regular,
    fontSize: typography.sizes.sm,
    color: colors.light.textSecondary,
  },
  // Figma 134:1292 (HP): KPI status, kartu daftar, dan baris outlet.
  kpiRow: { flexDirection: 'row', gap: spacing.sm, flexWrap: 'wrap' },
  kpiCard: {
    flex: 1,
    minWidth: 150,
    gap: 4,
    padding: spacing.md,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: colors.light.border,
    backgroundColor: colors.light.surface,
  },
  kpiLabel: {
    ...typography.fontFamily.semibold,
    fontWeight: typography.weights.semibold,
    fontSize: 11,
    color: colors.light.textPrimary,
  },
  kpiValue: {
    ...typography.fontFamily.bold,
    fontWeight: typography.weights.bold,
    fontSize: 17,
    color: colors.light.textPrimary,
  },
  helper: {
    ...typography.fontFamily.regular,
    fontSize: typography.sizes.sm,
    color: colors.light.textSecondary,
  },
  listCard: {
    gap: spacing.sm,
    padding: spacing.md,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: colors.light.border,
    backgroundColor: colors.light.surface,
  },
  listTitle: {
    ...typography.fontFamily.semibold,
    fontWeight: typography.weights.semibold,
    fontSize: 15,
    color: colors.light.textPrimary,
  },
  listHead: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingVertical: 8,
    paddingHorizontal: 10,
    borderRadius: 7,
    backgroundColor: colors.light.surfaceMuted,
  },
  headCell: {
    ...typography.fontFamily.semibold,
    fontWeight: typography.weights.semibold,
    fontSize: 9,
    color: colors.light.textSecondary,
  },
  listRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingVertical: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.light.divider,
  },
  listMeta: {
    ...typography.fontFamily.regular,
    fontSize: 10,
    color: colors.light.textSecondary,
  },
  colName: { flex: 9 },
  colInfo: { flex: 11 },
  colAction: { flex: 6, alignItems: 'flex-end', gap: 2 },
  actionLink: {
    ...typography.fontFamily.semibold,
    fontWeight: typography.weights.semibold,
    fontSize: 8,
    color: colors.light.textSecondary,
  },
  toggle: { paddingVertical: spacing.sm, borderRadius: radii.sm, alignItems: 'flex-start' },
  toggleText: {
    ...typography.fontFamily.medium,
    ...typography.weights.semibold,
    fontSize: typography.sizes.sm,
    color: colors.light.primary,
  },
  // Figma 18 · Atur membership outlet: form penetapan akses + daftar anggota.
  memberContent: { gap: spacing.sm },
  sectionLabel: {
    ...typography.fontFamily.semibold,
    fontWeight: typography.weights.semibold,
    fontSize: typography.sizes.base,
    color: colors.light.textPrimary,
  },
  fieldLabel: {
    ...typography.fontFamily.medium,
    fontWeight: typography.weights.semibold,
    fontSize: typography.sizes.sm,
    color: colors.light.textSecondary,
  },
  hint: {
    ...typography.fontFamily.regular,
    fontSize: 11,
    lineHeight: 16,
    color: colors.light.textSecondary,
  },
  // Figma 158:309: catatan aturan setelah outlet dibuat.
  hintBox: {
    padding: spacing.md,
    borderRadius: 9,
    backgroundColor: colors.light.surfaceMuted,
  },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  chip: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.light.border,
    backgroundColor: colors.light.surface,
  },
  chipActive: { backgroundColor: colors.light.primary, borderColor: colors.light.primary },
  chipText: {
    ...typography.fontFamily.medium,
    fontWeight: typography.weights.semibold,
    fontSize: typography.sizes.sm,
    color: colors.light.textSecondary,
  },
  chipTextActive: { color: colors.light.onPrimary },
  divider: { height: 1, backgroundColor: colors.light.border },
  memberRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingVertical: spacing.sm,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.light.divider,
  },
  memberInfo: { flex: 1 },
  memberName: {
    ...typography.fontFamily.medium,
    fontWeight: typography.weights.semibold,
    fontSize: typography.sizes.sm,
    color: colors.light.textPrimary,
  },
  memberEmail: {
    ...typography.fontFamily.regular,
    fontSize: 11,
    color: colors.light.textSecondary,
  },
  revokeText: {
    ...typography.fontFamily.semibold,
    fontWeight: typography.weights.semibold,
    fontSize: typography.sizes.sm,
    color: colors.light.danger,
  },
  footerRow: { flexDirection: 'row', gap: spacing.md },
  footerSecondary: { width: 140 },
  footerPrimary: { flex: 1 },
});
