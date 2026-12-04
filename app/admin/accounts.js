import { useCallback, useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  useWindowDimensions,
} from "react-native";
import { useAuth } from "../../src/auth/AuthContext";
import Notice from "../../src/components/Notice";
import PrimaryButton from "../../src/components/PrimaryButton";
import AppShell from "../../src/components/AppShell";
import { createAdminAccountApi } from "../../src/accounts/api";
import { confirmAction } from "../../src/lib/confirm";
import { colors, spacing, typography, radii } from "../../src/theme/tokens";

const PAGE_SIZE = 50;
const ACCOUNT_ROLES = [
  { value: "OWNER_MITRA", label: "Owner Mitra" },
  { value: "MANAGER", label: "Manager" },
  { value: "CREW", label: "Crew" },
];

const ROLE_LABELS = {
  ADMIN_PUSAT: "Admin Pusat",
  OWNER_MITRA: "Owner Mitra",
  OWNER: "Owner",
  MANAGER: "Manager",
  CREW: "Crew",
};

function getAccountAccessLabel(account) {
  if (account.memberships.some((membership) => membership.role === "ADMIN_PUSAT")) {
    return "Admin Pusat · Semua outlet";
  }
  if (!account.memberships.length) {
    return "Belum memiliki outlet";
  }
  return account.memberships
    .map(
      (membership) =>
        `${ROLE_LABELS[membership.role] ?? membership.role} · ${membership.outlet.name}`,
    )
    .join("\n");
}

export default function AdminAccountsScreen() {
  const { user, apiRequest } = useAuth();
  const { width } = useWindowDimensions();
  const isWide = width >= 768;
  const api = useMemo(
    () => createAdminAccountApi({ request: apiRequest }),
    [apiRequest],
  );

  const [accounts, setAccounts] = useState([]);
  const [outlets, setOutlets] = useState([]);
  const [hasNextPage, setHasNextPage] = useState(false);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [updatingAccountId, setUpdatingAccountId] = useState(null);
  const [resettingAccountId, setResettingAccountId] = useState(null);
  const [error, setError] = useState(null);
  const [success, setSuccess] = useState(null);
  const [temporaryPassword, setTemporaryPassword] = useState(null);
  const [resetAccountName, setResetAccountName] = useState("");

  const [showCreateForm, setShowCreateForm] = useState(false);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [role, setRole] = useState("CREW");
  const [outletId, setOutletId] = useState("");
  const [saving, setSaving] = useState(false);

  const [editTarget, setEditTarget] = useState(null);
  const [editName, setEditName] = useState("");
  const [editEmail, setEditEmail] = useState("");
  const [editMemberships, setEditMemberships] = useState([]);
  const [newOutletId, setNewOutletId] = useState("");
  const [newOutletRole, setNewOutletRole] = useState("CREW");
  const [editSaving, setEditSaving] = useState(false);
  const [editError, setEditError] = useState(null);

  const loadInitial = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [accountData, outletData] = await Promise.all([
        api.getAccounts(1, PAGE_SIZE),
        api.getOutlets(),
      ]);
      setAccounts(accountData.accounts);
      setHasNextPage(accountData.hasNextPage);
      setPage(1);
      setOutlets(outletData.outlets.filter((outlet) => outlet.isActive !== false));
      setOutletId((current) =>
        outletData.outlets.some((outlet) => outlet.id === current && outlet.isActive !== false)
          ? current
          : outletData.outlets.find((outlet) => outlet.isActive !== false)?.id ?? "",
      );
    } catch (loadError) {
      setError(loadError.message || "Gagal memuat data akun.");
    } finally {
      setLoading(false);
    }
  }, [api]);

  useEffect(() => {
    loadInitial();
  }, [loadInitial]);

  const loadMore = async () => {
    if (!hasNextPage || loadingMore) return;
    setLoadingMore(true);
    setError(null);
    try {
      const nextPage = page + 1;
      const result = await api.getAccounts(nextPage, PAGE_SIZE);
      setAccounts((current) => [...current, ...result.accounts]);
      setPage(nextPage);
      setHasNextPage(result.hasNextPage);
    } catch (loadError) {
      setError(loadError.message || "Gagal memuat halaman akun berikutnya.");
    } finally {
      setLoadingMore(false);
    }
  };

  const closeCreateForm = () => {
    setShowCreateForm(false);
    setPassword("");
    setShowPassword(false);
  };

  const handleCreateAccount = async () => {
    setError(null);
    setSuccess(null);
    if (!name.trim() || !email.trim() || !outletId) {
      setError("Nama, email, dan outlet wajib diisi.");
      return;
    }
    if (password.length < 12) {
      setError("Password awal harus terdiri dari minimal 12 karakter.");
      return;
    }

    setSaving(true);
    try {
      await api.createAccount({
        name: name.trim(),
        email: email.trim(),
        password,
        role,
        outletId,
      });
      closeCreateForm();
      setName("");
      setEmail("");
      setSuccess("Akun berhasil dibuat dan ditetapkan ke outlet.");
      await loadInitial();
    } catch (createError) {
      setError(createError.message || "Gagal membuat akun.");
    } finally {
      setSaving(false);
    }
  };

  const updateAccountStatus = async (account, isActive) => {
    setUpdatingAccountId(account.id);
    setError(null);
    setSuccess(null);
    try {
      const result = await api.setAccountActive(account.id, isActive);
      setAccounts((current) =>
        current.map((item) =>
          item.id === account.id ? result.account : item,
        ),
      );
      setSuccess(
        `Akun ${account.name} berhasil ${isActive ? "diaktifkan" : "dinonaktifkan"}.`,
      );
    } catch (updateError) {
      setError(updateError.message || "Gagal mengubah status akun.");
    } finally {
      setUpdatingAccountId(null);
    }
  };

  const confirmStatusChange = async (account) => {
    const nextStatus = !account.isActive;
    const ok = await confirmAction({
      title: nextStatus ? "Aktifkan akun?" : "Nonaktifkan akun?",
      message: nextStatus
        ? `Akun ${account.name} dapat login kembali.`
        : `Akun ${account.name} akan kehilangan akses dan seluruh session aktifnya dicabut.`,
      confirmLabel: nextStatus ? "Aktifkan" : "Nonaktifkan",
      destructive: !nextStatus,
    });
    if (ok) updateAccountStatus(account, nextStatus);
  };

  const handleResetPassword = async (account) => {
    setResettingAccountId(account.id);
    setError(null);
    setSuccess(null);
    try {
      const result = await api.resetPassword(account.id);
      setResetAccountName(account.name);
      setTemporaryPassword(result.temporaryPassword);
      setSuccess(`Password ${account.name} berhasil direset.`);
    } catch (resetError) {
      setError(resetError.message || "Gagal mereset password.");
    } finally {
      setResettingAccountId(null);
    }
  };

  const confirmPasswordReset = async (account) => {
    const ok = await confirmAction({
      title: "Reset password akun?",
      message: `Password sementara untuk ${account.name} akan dibuat. Semua sesi aktif akun ini akan dicabut.`,
      confirmLabel: "Reset Password",
      destructive: true,
    });
    if (ok) handleResetPassword(account);
  };

  const dismissTemporaryPassword = () => {
    setTemporaryPassword(null);
    setResetAccountName("");
  };

  const beginCreate = () => {
    setError(null);
    setSuccess(null);
    setShowCreateForm(true);
  };

  const beginEdit = (account) => {
    setError(null);
    setSuccess(null);
    setEditError(null);
    const mappedMemberships = (account.memberships ?? []).map((m) => ({
      outletId: m.outlet.id,
      outletName: m.outlet.name,
      outletCode: m.outlet.code,
      role: m.role,
    }));
    const assignedIds = new Set(mappedMemberships.map((m) => m.outletId));
    const firstAvailable = outlets.find((o) => !assignedIds.has(o.id))?.id ?? "";
    setEditTarget(account);
    setEditName(account.name);
    setEditEmail(account.email);
    setEditMemberships(mappedMemberships);
    setNewOutletId(firstAvailable);
    setNewOutletRole("CREW");
  };

  const closeEditForm = () => {
    setEditTarget(null);
    setEditError(null);
  };

  const handleChangeEditRole = (targetOutletId, nextRole) => {
    setEditMemberships((current) =>
      current.map((m) =>
        m.outletId === targetOutletId ? { ...m, role: nextRole } : m,
      ),
    );
  };

  const handleRemoveEditOutlet = (targetOutletId) => {
    setEditMemberships((current) => {
      if (current.length <= 1) return current;
      const next = current.filter((m) => m.outletId !== targetOutletId);
      const assignedIds = new Set(next.map((m) => m.outletId));
      if (!newOutletId || assignedIds.has(newOutletId)) {
        setNewOutletId(outlets.find((o) => !assignedIds.has(o.id))?.id ?? "");
      }
      return next;
    });
  };

  const handleAddEditOutlet = () => {
    setEditError(null);
    if (!newOutletId) return;
    const outlet = outlets.find((o) => o.id === newOutletId);
    if (!outlet) return;
    setEditMemberships((current) => {
      if (current.some((m) => m.outletId === outlet.id)) return current;
      const next = [
        ...current,
        {
          outletId: outlet.id,
          outletName: outlet.name,
          outletCode: outlet.code,
          role: newOutletRole,
        },
      ];
      const assignedIds = new Set(next.map((m) => m.outletId));
      setNewOutletId(outlets.find((o) => !assignedIds.has(o.id))?.id ?? "");
      return next;
    });
  };

  const handleSaveEdit = async () => {
    if (!editTarget) return;
    setEditError(null);
    setSuccess(null);
    if (!editName.trim() || !editEmail.trim()) {
      setEditError("Nama dan email wajib diisi.");
      return;
    }

    const isTargetAdmin = editTarget.memberships.some(
      (m) => m.role === "ADMIN_PUSAT",
    );
    if (!isTargetAdmin && editMemberships.length === 0) {
      setEditError("Akun harus memiliki minimal satu outlet.");
      return;
    }

    const payload = {
      name: editName.trim(),
      email: editEmail.trim().toLowerCase(),
      ...(isTargetAdmin
        ? {}
        : {
            memberships: editMemberships.map((m) => ({
              outletId: m.outletId,
              role: m.role,
            })),
          }),
    };

    setEditSaving(true);
    try {
      const result = await api.updateAccount(editTarget.id, payload);
      setAccounts((current) =>
        current.map((item) =>
          item.id === editTarget.id ? result.account : item,
        ),
      );
      closeEditForm();
      setSuccess(`Akun ${result.account.name} berhasil diperbarui.`);
    } catch (updateError) {
      setEditError(updateError.message || "Gagal memperbarui akun.");
    } finally {
      setEditSaving(false);
    }
  };

  const canCreate = outlets.length > 0;

  return (
    <AppShell
      navRole="ownerPusat"
      active="akun"
      title="Manajemen Akun"
      subtitle="Buat dan kelola akses akun untuk outlet."
      roleLabel="OWNER PUSAT"
      outletLabel="AKSES GLOBAL"
      scopeLabel="AKSES GLOBAL"
    >
      <View style={styles.container}>
        <View style={styles.toolbar}>
          <Text style={styles.sectionTitle}>Daftar Akun</Text>
          <PrimaryButton
            label="+ Tambah Akun"
            disabled={!canCreate}
            onPress={beginCreate}
          />
        </View>

        {!canCreate && !loading ? (
          <Notice
            type="error"
            message="Belum ada outlet aktif. Aktifkan outlet sebelum membuat akun."
          />
        ) : null}
        {error ? <Notice type="error" message={error} /> : null}
        {success ? <Notice type="info" message={success} /> : null}

        {loading ? (
          <View style={styles.loading}>
            <ActivityIndicator size="large" color={colors.primary} />
            <Text style={styles.helper}>Memuat data akun...</Text>
          </View>
        ) : accounts.length === 0 ? (
          <View style={styles.emptyCard}>
            <Text style={styles.cardTitle}>Belum ada akun</Text>
            <Text style={styles.helper}>
              Tambahkan Owner Mitra, Manager, atau Crew untuk outlet aktif.
            </Text>
          </View>
        ) : (
          <View style={isWide ? styles.accountGrid : styles.accountColumn}>
            {accounts.map((account) => {
              const isAdmin = account.memberships.some(
                (membership) => membership.role === "ADMIN_PUSAT",
              );
              const canResetPassword =
                !isAdmin &&
                account.memberships.length > 0 &&
                account.memberships.every((membership) =>
                  ACCOUNT_ROLES.some((option) => option.value === membership.role),
                );
              const isSelf = account.id === user?.id;
              const statusDisabled =
                updatingAccountId === account.id ||
                (account.isActive && (isAdmin || isSelf));

              return (
                <View key={account.id} style={styles.accountCard}>
                  <View style={styles.accountHeading}>
                    <View style={styles.accountDetails}>
                      <Text style={styles.cardTitle}>{account.name}</Text>
                      <Text style={styles.email}>{account.email}</Text>
                    </View>
                    <View
                      style={[
                        styles.statusBadge,
                        account.isActive
                          ? styles.statusActive
                          : styles.statusInactive,
                      ]}
                    >
                      <Text style={styles.statusText}>
                        {account.isActive ? "Aktif" : "Nonaktif"}
                      </Text>
                    </View>
                  </View>

                  <Text style={styles.accessLabel}>Role · Outlet</Text>
                  <Text style={styles.accessValue}>
                    {getAccountAccessLabel(account)}
                  </Text>
                  {isSelf ? (
                    <Text style={styles.helper}>Akun yang sedang digunakan</Text>
                  ) : null}
                  {isAdmin && account.isActive ? (
                    <Text style={styles.helper}>
                      Akun Admin Pusat tidak dapat dinonaktifkan dari halaman ini.
                    </Text>
                  ) : null}
                  <PrimaryButton
                    label="Edit Akun"
                    secondary
                    onPress={() => beginEdit(account)}
                  />
                  <PrimaryButton
                    label={account.isActive ? "Nonaktifkan akun" : "Aktifkan akun"}
                    secondary={account.isActive}
                    disabled={statusDisabled}
                    loading={updatingAccountId === account.id}
                    onPress={() => confirmStatusChange(account)}
                  />
                  {canResetPassword && !isSelf ? (
                    <PrimaryButton
                      label="Reset Password"
                      secondary
                      disabled={resettingAccountId !== null}
                      loading={resettingAccountId === account.id}
                      onPress={() => confirmPasswordReset(account)}
                    />
                  ) : null}
                </View>
              );
            })}
          </View>
        )}

        {hasNextPage ? (
          <View style={styles.loadMore}>
            <PrimaryButton
              label="Muat akun berikutnya"
              secondary
              loading={loadingMore}
              disabled={loadingMore}
              onPress={loadMore}
            />
          </View>
        ) : null}
      </View>

      <Modal
        visible={showCreateForm}
        transparent
        animationType="slide"
        onRequestClose={closeCreateForm}
      >
        <View style={styles.modalBackdrop}>
          <View style={[styles.modalCard, isWide && styles.modalCardWide]}>
            <ScrollView
              style={styles.modalScroll}
              keyboardShouldPersistTaps="handled"
              contentContainerStyle={styles.form}
            >
              <Text style={styles.title}>Tambah Akun</Text>
              <Text style={styles.helper}>
                Akun dibuat untuk satu outlet. Password tidak dikirim otomatis;
                sampaikan secara terpisah melalui kanal yang aman.
              </Text>

              <View style={isWide ? styles.formRow : styles.formColumn}>
                <View style={[styles.field, styles.fieldGrow]}>
                  <Text style={styles.fieldLabel}>Nama</Text>
                  <TextInput
                    accessibilityLabel="Nama akun"
                    style={styles.input}
                    value={name}
                    onChangeText={setName}
                    autoCapitalize="words"
                    maxLength={120}
                    placeholder="Nama lengkap"
                  />
                </View>
                <View style={[styles.field, styles.fieldGrow]}>
                  <Text style={styles.fieldLabel}>Email</Text>
                  <TextInput
                    accessibilityLabel="Email akun"
                    style={styles.input}
                    value={email}
                    onChangeText={setEmail}
                    autoCapitalize="none"
                    autoCorrect={false}
                    keyboardType="email-address"
                    maxLength={254}
                    placeholder="nama@contoh.com"
                  />
                </View>
              </View>

              <View style={styles.field}>
                <Text style={styles.fieldLabel}>Password awal</Text>
                <View style={styles.passwordRow}>
                  <TextInput
                    accessibilityLabel="Password awal akun"
                    style={[styles.input, styles.passwordInput]}
                    value={password}
                    onChangeText={setPassword}
                    secureTextEntry={!showPassword}
                    autoCapitalize="none"
                    maxLength={128}
                    placeholder="Minimal 12 karakter"
                  />
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={
                      showPassword ? "Sembunyikan password" : "Tampilkan password"
                    }
                    onPress={() => setShowPassword((current) => !current)}
                    style={styles.passwordToggle}
                  >
                    <Text style={styles.passwordToggleText}>
                      {showPassword ? "Sembunyikan" : "Tampilkan"}
                    </Text>
                  </Pressable>
                </View>
              </View>

              <View style={styles.field}>
                <Text style={styles.fieldLabel}>Role</Text>
                <View style={styles.optionList}>
                  {ACCOUNT_ROLES.map((option) => (
                    <Pressable
                      key={option.value}
                      accessibilityRole="button"
                      accessibilityState={{ selected: role === option.value }}
                      onPress={() => setRole(option.value)}
                      style={[
                        styles.optionButton,
                        role === option.value && styles.optionSelected,
                      ]}
                    >
                      <Text
                        style={[
                          styles.optionText,
                          role === option.value && styles.optionTextSelected,
                        ]}
                      >
                        {option.label}
                      </Text>
                    </Pressable>
                  ))}
                </View>
              </View>

              <View style={styles.field}>
                <Text style={styles.fieldLabel}>Outlet</Text>
                <View style={styles.optionList}>
                  {outlets.map((outlet) => (
                    <Pressable
                      key={outlet.id}
                      accessibilityRole="button"
                      accessibilityState={{ selected: outletId === outlet.id }}
                      onPress={() => setOutletId(outlet.id)}
                      style={[
                        styles.optionButton,
                        outletId === outlet.id && styles.optionSelected,
                      ]}
                    >
                      <Text
                        style={[
                          styles.optionText,
                          outletId === outlet.id && styles.optionTextSelected,
                        ]}
                      >
                        {outlet.name} · {outlet.code}
                      </Text>
                    </Pressable>
                  ))}
                </View>
              </View>

              {error ? <Notice type="error" message={error} /> : null}
              <View style={styles.formActions}>
                <PrimaryButton
                  label="Batal"
                  secondary
                  disabled={saving}
                  onPress={closeCreateForm}
                />
                <PrimaryButton
                  label="Buat Akun"
                  loading={saving}
                  disabled={saving || !canCreate}
                  onPress={handleCreateAccount}
                />
              </View>
            </ScrollView>
          </View>
        </View>
      </Modal>
      <Modal
        visible={editTarget !== null}
        transparent
        animationType="slide"
        onRequestClose={closeEditForm}
      >
        <View style={styles.modalBackdrop}>
          <View style={[styles.modalCard, isWide && styles.modalCardWide]}>
            <ScrollView
              style={styles.modalScroll}
              keyboardShouldPersistTaps="handled"
              contentContainerStyle={styles.form}
            >
              <Text style={styles.title}>Edit Akun</Text>
              <Text style={styles.helper}>
                Perbarui nama, email, atau kelola akses outlet dan role akun ini.
              </Text>

              <View style={isWide ? styles.formRow : styles.formColumn}>
                <View style={[styles.field, styles.fieldGrow]}>
                  <Text style={styles.fieldLabel}>Nama</Text>
                  <TextInput
                    accessibilityLabel="Edit nama akun"
                    style={styles.input}
                    value={editName}
                    onChangeText={setEditName}
                    autoCapitalize="words"
                    maxLength={120}
                    placeholder="Nama lengkap"
                  />
                </View>
                <View style={[styles.field, styles.fieldGrow]}>
                  <Text style={styles.fieldLabel}>Email</Text>
                  <TextInput
                    accessibilityLabel="Edit email akun"
                    style={styles.input}
                    value={editEmail}
                    onChangeText={setEditEmail}
                    autoCapitalize="none"
                    autoCorrect={false}
                    keyboardType="email-address"
                    maxLength={254}
                    placeholder="nama@contoh.com"
                  />
                </View>
              </View>

              {editTarget?.memberships?.some((m) => m.role === "ADMIN_PUSAT") ? (
                <Text style={styles.helper}>
                  Role Admin Pusat memiliki akses global ke semua outlet.
                </Text>
              ) : (
                <>
                  <View style={styles.field}>
                    <Text style={styles.fieldLabel}>Outlet & Role Terdaftar</Text>
                    <View style={styles.optionList}>
                      {editMemberships.map((m) => (
                        <View key={m.outletId} style={styles.membershipCard}>
                          <View style={styles.membershipHeader}>
                            <Text style={styles.membershipOutlet}>
                              {m.outletName} · {m.outletCode}
                            </Text>
                            {editMemberships.length > 1 ? (
                              <Pressable
                                onPress={() => handleRemoveEditOutlet(m.outletId)}
                                style={styles.removeChip}
                              >
                                <Text style={styles.removeChipText}>Hapus</Text>
                              </Pressable>
                            ) : null}
                          </View>
                          <View style={styles.roleChipRow}>
                            {ACCOUNT_ROLES.map((option) => (
                              <Pressable
                                key={option.value}
                                onPress={() => handleChangeEditRole(m.outletId, option.value)}
                                style={[
                                  styles.roleChip,
                                  m.role === option.value && styles.optionSelected,
                                ]}
                              >
                                <Text
                                  style={[
                                    styles.roleChipText,
                                    m.role === option.value && styles.optionTextSelected,
                                  ]}
                                >
                                  {option.label}
                                </Text>
                              </Pressable>
                            ))}
                          </View>
                        </View>
                      ))}
                    </View>
                  </View>

                  {outlets.some(
                    (o) => !editMemberships.some((m) => m.outletId === o.id),
                  ) ? (
                    <View style={styles.addOutletBox}>
                      <Text style={styles.fieldLabel}>+ Tambah Outlet</Text>
                      <View style={styles.optionList}>
                        {outlets
                          .filter(
                            (o) => !editMemberships.some((m) => m.outletId === o.id),
                          )
                          .map((outlet) => (
                            <Pressable
                              key={outlet.id}
                              onPress={() => setNewOutletId(outlet.id)}
                              style={[
                                styles.optionButton,
                                newOutletId === outlet.id && styles.optionSelected,
                              ]}
                            >
                              <Text
                                style={[
                                  styles.optionText,
                                  newOutletId === outlet.id && styles.optionTextSelected,
                                ]}
                              >
                                {outlet.name} · {outlet.code}
                              </Text>
                            </Pressable>
                          ))}
                      </View>
                      <View style={styles.roleChipRow}>
                        {ACCOUNT_ROLES.map((option) => (
                          <Pressable
                            key={option.value}
                            onPress={() => setNewOutletRole(option.value)}
                            style={[
                              styles.roleChip,
                              newOutletRole === option.value && styles.optionSelected,
                            ]}
                          >
                            <Text
                              style={[
                                styles.roleChipText,
                                newOutletRole === option.value && styles.optionTextSelected,
                              ]}
                            >
                              {option.label}
                            </Text>
                          </Pressable>
                        ))}
                      </View>
                      <PrimaryButton
                        label="Tambahkan ke Outlet"
                        secondary
                        disabled={!newOutletId}
                        onPress={handleAddEditOutlet}
                      />
                    </View>
                  ) : null}
                </>
              )}

              {editError ? <Notice type="error" message={editError} /> : null}
              <View style={styles.formActions}>
                <PrimaryButton
                  label="Batal"
                  secondary
                  disabled={editSaving}
                  onPress={closeEditForm}
                />
                <PrimaryButton
                  label="Simpan Perubahan"
                  loading={editSaving}
                  disabled={editSaving}
                  onPress={handleSaveEdit}
                />
              </View>
            </ScrollView>
          </View>
        </View>
      </Modal>

      <Modal
        visible={temporaryPassword !== null}
        transparent
        animationType="fade"
        onRequestClose={dismissTemporaryPassword}
      >
        <View style={styles.modalBackdrop}>
          <View style={[styles.modalCard, styles.temporaryPasswordCard]}>
            <Text style={styles.title}>Password sementara</Text>
            <Text style={styles.helper}>
              Password untuk {resetAccountName} hanya ditampilkan kali ini.
              Sampaikan secara langsung melalui kanal yang aman.
            </Text>
            <Text selectable style={styles.temporaryPassword}>
              {temporaryPassword}
            </Text>
            <PrimaryButton
              label="Selesai"
              onPress={dismissTemporaryPassword}
            />
          </View>
        </View>
      </Modal>
    </AppShell>
  );
}

const styles = StyleSheet.create({
  container: {
    width: "100%",
    maxWidth: 1120,
    alignSelf: "center",
    gap: spacing.md,
  },
  title: {
    ...typography.fontFamily.display,
    color: colors.light.textPrimary,
    fontSize: 18,
  },
  toolbar: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
    alignItems: "center",
    gap: spacing.sm,
  },
  sectionTitle: {
    ...typography.fontFamily.display,
    color: colors.light.textPrimary,
    fontSize: 18,
  },
  loading: {
    minHeight: 180,
    alignItems: "center",
    justifyContent: "center",
    gap: spacing.sm,
  },
  helper: {
    color: colors.textSecondary,
    fontSize: 14,
    lineHeight: 20,
  },
  emptyCard: {
    backgroundColor: colors.light.surface,
    borderWidth: 1,
    borderColor: colors.light.border,
    borderRadius: radii.lg,
    padding: spacing.lg,
    gap: spacing.xs,
  },
  accountGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: spacing.md,
  },
  accountColumn: {
    flexDirection: "column",
    gap: spacing.md,
  },
  accountCard: {
    flex: 1,
    minWidth: 320,
    backgroundColor: colors.light.surface,
    borderWidth: 1,
    borderColor: colors.light.border,
    borderRadius: radii.lg,
    padding: spacing.lg,
    gap: spacing.sm,
  },
  accountHeading: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
    gap: spacing.sm,
  },
  accountDetails: {
    flex: 1,
    gap: spacing.xs,
  },
  cardTitle: {
    color: colors.textPrimary,
    fontSize: 18,
    fontWeight: "700",
  },
  email: {
    color: colors.textSecondary,
    fontSize: 14,
  },
  statusBadge: {
    minHeight: 32,
    paddingHorizontal: spacing.sm,
    justifyContent: "center",
    borderRadius: 8,
  },
  statusActive: {
    backgroundColor: colors.infoSurface,
  },
  statusInactive: {
    backgroundColor: colors.dangerSurface,
  },
  statusText: {
    color: colors.textPrimary,
    fontSize: 13,
    fontWeight: "700",
  },
  accessLabel: {
    color: colors.textSecondary,
    fontSize: 13,
    fontWeight: "600",
  },
  accessValue: {
    color: colors.textPrimary,
    fontSize: 15,
    lineHeight: 22,
  },
  loadMore: {
    alignItems: "center",
  },
  modalBackdrop: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    padding: spacing.md,
    backgroundColor: colors.light.overlay,
  },
  modalCard: {
    width: "100%",
    maxHeight: "92%",
    backgroundColor: colors.background,
    borderRadius: 16,
    padding: spacing.md,
    overflow: "hidden",
  },
  modalScroll: {
    flexGrow: 0,
  },
  modalCardWide: {
    maxWidth: 720,
  },
  temporaryPasswordCard: {
    maxWidth: 600,
    gap: spacing.md,
  },
  temporaryPassword: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 9,
    backgroundColor: colors.surfaceMuted,
    color: colors.textPrimary,
    padding: spacing.md,
    fontSize: 20,
    fontWeight: "700",
    letterSpacing: 0.6,
  },
  form: {
    gap: spacing.md,
    paddingBottom: spacing.sm,
  },
  formRow: {
    flexDirection: "row",
    gap: spacing.md,
  },
  formColumn: {
    gap: spacing.md,
  },
  field: {
    gap: spacing.xs,
  },
  // flex hanya untuk field di dalam formRow; pada kolom auto-height flex:1 membuat isi meluber
  fieldGrow: {
    flex: 1,
  },
  fieldLabel: {
    color: colors.textPrimary,
    fontSize: 14,
    fontWeight: "700",
  },
  input: {
    minHeight: 52,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 10,
    paddingHorizontal: spacing.md,
    color: colors.textPrimary,
    backgroundColor: colors.surface,
    fontSize: 16,
  },
  passwordRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.xs,
  },
  passwordInput: {
    flex: 1,
  },
  passwordToggle: {
    minHeight: 48,
    justifyContent: "center",
    paddingHorizontal: spacing.sm,
  },
  passwordToggleText: {
    color: colors.primary,
    fontSize: 14,
    fontWeight: "700",
  },
  optionList: {
    gap: spacing.xs,
  },
  optionButton: {
    minHeight: 48,
    justifyContent: "center",
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 10,
    paddingHorizontal: spacing.md,
    backgroundColor: colors.surface,
  },
  optionSelected: {
    borderColor: colors.primary,
    backgroundColor: colors.surfaceMuted,
  },
  optionText: {
    color: colors.textPrimary,
    fontSize: 15,
  },
  optionTextSelected: {
    fontWeight: "700",
  },
  formActions: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "flex-end",
    gap: spacing.sm,
  },
  membershipCard: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 10,
    padding: spacing.sm,
    backgroundColor: colors.surface,
    gap: spacing.xs,
  },
  membershipHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: spacing.sm,
  },
  membershipOutlet: {
    color: colors.textPrimary,
    fontSize: 14,
    fontWeight: "700",
    flex: 1,
  },
  removeChip: {
    paddingHorizontal: spacing.sm,
    paddingVertical: 4,
    borderRadius: 6,
    backgroundColor: colors.dangerSurface,
  },
  removeChipText: {
    color: colors.textPrimary,
    fontSize: 12,
    fontWeight: "700",
  },
  roleChipRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: spacing.xs,
  },
  roleChip: {
    paddingHorizontal: spacing.sm,
    paddingVertical: 6,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.background,
  },
  roleChipText: {
    color: colors.textPrimary,
    fontSize: 13,
  },
  addOutletBox: {
    borderTopWidth: 1,
    borderTopColor: colors.border,
    paddingTop: spacing.md,
    gap: spacing.sm,
  },
});
