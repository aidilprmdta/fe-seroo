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
import { useRouter } from "expo-router";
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

// Aturan aksi per akun dipakai dua tata letak (grid tablet & daftar HP), jadi
// diletakkan di satu fungsi supaya keduanya tidak menyimpang.
function describeAccount(account, { currentUserId, updatingAccountId } = {}) {
  const isAdmin = account.memberships.some((membership) => membership.role === "ADMIN_PUSAT");
  const canResetPassword =
    !isAdmin &&
    account.memberships.length > 0 &&
    account.memberships.every((membership) =>
      ACCOUNT_ROLES.some((option) => option.value === membership.role),
    );
  const isSelf = account.id === currentUserId;
  const statusDisabled =
    updatingAccountId === account.id || (account.isActive && (isAdmin || isSelf));
  return { isAdmin, canResetPassword, isSelf, statusDisabled };
}

export default function AdminAccountsScreen() {
  const router = useRouter();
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
  const [showTemporaryPassword, setShowTemporaryPassword] = useState(false);
  const [resetAccountName, setResetAccountName] = useState("");
  const [resetTarget, setResetTarget] = useState(null);
  const [resetReason, setResetReason] = useState("");
  const [resetReasonError, setResetReasonError] = useState(null);

  const [showCreateForm, setShowCreateForm] = useState(false);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [role, setRole] = useState("CREW");
  const [outletId, setOutletId] = useState("");
  const [saving, setSaving] = useState(false);
  // Figma 134:1389: kesalahan wajib baru tampil setelah percobaan simpan.
  const [submitAttempted, setSubmitAttempted] = useState(false);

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
    let active = true;
    Promise.resolve().then(() => {
      if (active) loadInitial();
    });
    return () => {
      active = false;
    };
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
    setSubmitAttempted(false);
  };

  const handleCreateAccount = async () => {
    setError(null);
    setSuccess(null);
    if (!name.trim() || !email.trim() || !outletId || password.length < 12) {
      setSubmitAttempted(true);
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
      const createdEmail = email.trim();
      const createdRole = role;
      closeCreateForm();
      setName("");
      setEmail("");
      await loadInitial();
      // Figma 29 · Akun berhasil dibuat: konfirmasi di layar khusus, bukan Notice.
      router.replace({
        pathname: "/admin/account-created",
        params: {
          email: createdEmail,
          role: createdRole,
          outlet: outlets.find((item) => item.id === outletId)?.name || outletId,
        },
      });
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

  // Figma 80:163: reset password wajib menyertakan alasan yang masuk ke audit log.
  const openPasswordReset = (account) => {
    setError(null);
    setSuccess(null);
    setResetTarget(account);
    setResetReason("");
    setResetReasonError(null);
  };

  const closePasswordReset = () => {
    setResetTarget(null);
    setResetReason("");
    setResetReasonError(null);
  };

  const handleResetPassword = async () => {
    if (!resetTarget) return;
    const reason = resetReason.trim();
    if (reason.length < 4) {
      setResetReasonError("Alasan wajib diisi minimal 4 karakter.");
      return;
    }

    const account = resetTarget;
    setResettingAccountId(account.id);
    setError(null);
    setSuccess(null);
    try {
      const result = await api.resetPassword(account.id, reason);
      setResetAccountName(account.name);
      setShowTemporaryPassword(false);
      setTemporaryPassword(result.temporaryPassword);
      setSuccess(`Password ${account.name} berhasil direset.`);
      closePasswordReset();
    } catch (resetError) {
      setResetReasonError(resetError.message || "Gagal mereset password.");
    } finally {
      setResettingAccountId(null);
    }
  };

  const dismissTemporaryPassword = () => {
    setTemporaryPassword(null);
    setShowTemporaryPassword(false);
    setResetAccountName("");
  };

  const beginCreate = () => {
    setError(null);
    setSuccess(null);
    setSubmitAttempted(false);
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

  // Figma 134:1389: pesan kesalahan per field + catatan di bawah tombol.
  const fieldErrors = submitAttempted
    ? {
        name: name.trim() ? null : "Nama lengkap wajib diisi.",
        email: email.trim() ? null : "Email wajib diisi.",
        password:
          password.length >= 12
            ? null
            : "Password awal harus terdiri dari minimal 12 karakter.",
        outlet: outletId ? null : "Outlet wajib dipilih.",
      }
    : {};
  const hasFieldErrors = Object.values(fieldErrors).some(Boolean);

  return (
    <AppShell
      navRole="ownerPusat"
      active="akun"
      title="Manajemen akun"
      subtitle="Buat dan atur akun. Tidak ada pendaftaran mandiri."
      roleLabel="OWNER PUSAT"
      outletLabel="AKSES GLOBAL"
      scopeLabel="AKSES GLOBAL"
    >
      <View style={styles.container}>
        {isWide ? (
          <View style={styles.toolbar}>
            <Text style={styles.sectionTitle}>Daftar Akun</Text>
            <PrimaryButton
              label="+ Tambah Akun"
              disabled={!canCreate}
              onPress={beginCreate}
            />
          </View>
        ) : (
          <>
            {/* Figma 26:1108: kartu jumlah akun + tombol tambah selebar layar. */}
            <View style={styles.summaryCard}>
              <View style={styles.summaryBody}>
                <Text style={styles.summaryTitle}>Akun pengguna</Text>
                <Text style={styles.helper}>Filter role dan status tersedia</Text>
              </View>
              <View style={styles.countPill}>
                <Text style={styles.countPillText}>{accounts.length} AKUN</Text>
              </View>
            </View>
            <PrimaryButton
              label="+ Tambah akun"
              disabled={!canCreate}
              onPress={beginCreate}
            />
          </>
        )}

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
        ) : isWide ? (
          <View style={styles.accountGrid}>
            {accounts.map((account) => {
              const { isAdmin, canResetPassword, isSelf, statusDisabled } = describeAccount(
                account,
                { currentUserId: user?.id, updatingAccountId },
              );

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
                      onPress={() => openPasswordReset(account)}
                    />
                  ) : null}
                </View>
              );
            })}
          </View>
        ) : (
          <View style={styles.listCard}>
            <Text style={styles.listTitle}>Daftar pengguna</Text>
            {accounts.map((account) => {
              const { canResetPassword, isSelf, statusDisabled } = describeAccount(account, {
                currentUserId: user?.id,
                updatingAccountId,
              });
              return (
                <View key={account.id} style={styles.listRow}>
                  <Pressable
                    style={styles.listRowInfo}
                    onPress={() => beginEdit(account)}
                    accessibilityRole="button"
                    accessibilityLabel={`Edit akun ${account.name}`}
                  >
                    <Text style={styles.listName} numberOfLines={1}>{account.name}</Text>
                    <Text style={styles.listMeta} numberOfLines={2}>
                      {getAccountAccessLabel(account).replace(/\n/g, " · ")}
                    </Text>
                  </Pressable>
                  <View style={styles.listRowActions}>
                    <View
                      style={[
                        styles.statusBadge,
                        account.isActive ? styles.statusActive : styles.statusInactive,
                      ]}
                    >
                      <Text style={styles.statusText}>
                        {account.isActive ? "AKTIF" : "NONAKTIF"}
                      </Text>
                    </View>
                    {canResetPassword && !isSelf ? (
                      <Pressable
                        onPress={() => openPasswordReset(account)}
                        disabled={resettingAccountId !== null}
                        accessibilityRole="button"
                        accessibilityLabel={`Reset password ${account.name}`}
                      >
                        <Text style={styles.rowLink}>
                          {resettingAccountId === account.id ? "…" : "RESET"}
                        </Text>
                      </Pressable>
                    ) : null}
                    <Pressable
                      onPress={() => confirmStatusChange(account)}
                      disabled={statusDisabled}
                      accessibilityRole="button"
                      accessibilityLabel={
                        account.isActive
                          ? `Nonaktifkan akun ${account.name}`
                          : `Aktifkan akun ${account.name}`
                      }
                    >
                      <Text style={[styles.rowLink, statusDisabled && styles.rowLinkDisabled]}>
                        {updatingAccountId === account.id
                          ? "…"
                          : account.isActive
                            ? "NONAKTIFKAN"
                            : "AKTIFKAN"}
                      </Text>
                    </Pressable>
                  </View>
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
              <Text style={styles.title}>Tambah akun pengguna</Text>
              <Text style={styles.helper}>
                Tentukan role dan outlet yang boleh diakses sebelum menyimpan akun.
              </Text>

              <View style={isWide ? styles.formRow : styles.formColumn}>
                <View style={[styles.field, styles.fieldGrow]}>
                  <Text style={styles.fieldLabel}>Nama lengkap</Text>
                  <TextInput
                    accessibilityLabel="Nama akun"
                    style={[styles.input, fieldErrors.name && styles.inputInvalid]}
                    value={name}
                    onChangeText={setName}
                    autoCapitalize="words"
                    maxLength={120}
                    placeholder="Masukkan nama pengguna"
                  />
                  {fieldErrors.name ? (
                    <Text style={styles.fieldHintError}>{fieldErrors.name}</Text>
                  ) : null}
                </View>
                <View style={[styles.field, styles.fieldGrow]}>
                  <Text style={styles.fieldLabel}>Email</Text>
                  <TextInput
                    accessibilityLabel="Email akun"
                    style={[styles.input, fieldErrors.email && styles.inputInvalid]}
                    value={email}
                    onChangeText={setEmail}
                    autoCapitalize="none"
                    autoCorrect={false}
                    keyboardType="email-address"
                    maxLength={254}
                    placeholder="Masukkan email pengguna"
                  />
                  {fieldErrors.email ? (
                    <Text style={styles.fieldHintError}>{fieldErrors.email}</Text>
                  ) : (
                    // Figma 134:1389: helper field email.
                    <Text style={styles.fieldHint}>
                      Gunakan alamat email yang unik.
                    </Text>
                  )}
                </View>
              </View>

              <View style={styles.field}>
                <Text style={styles.fieldLabel}>Password awal</Text>
                <View style={styles.passwordRow}>
                  <TextInput
                    accessibilityLabel="Password awal akun"
                    style={[
                      styles.input,
                      styles.passwordInput,
                      fieldErrors.password && styles.inputInvalid,
                    ]}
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
                {fieldErrors.password ? (
                  <Text style={styles.fieldHintError}>{fieldErrors.password}</Text>
                ) : (
                  <Text style={styles.fieldHint}>
                    Sampaikan password secara terpisah melalui kanal yang aman.
                  </Text>
                )}
              </View>

              <View style={styles.field}>
                <Text style={styles.fieldLabel}>Role pengguna</Text>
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
                <Text style={styles.fieldLabel}>Outlet yang ditugaskan</Text>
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
                {fieldErrors.outlet ? (
                  <Text style={styles.fieldHintError}>{fieldErrors.outlet}</Text>
                ) : (
                  <Text style={styles.fieldHint}>
                    Akun hanya dapat mengakses outlet yang dipilih.
                  </Text>
                )}
              </View>

              <View style={styles.noteBox}>
                <Text style={styles.helper}>
                  Manager, Owner Mitra, dan Crew tidak membuat akun sendiri.
                </Text>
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
                  label="Buat akun"
                  loading={saving}
                  disabled={saving || !canCreate || hasFieldErrors}
                  onPress={handleCreateAccount}
                />
              </View>
              {hasFieldErrors ? (
                <Text style={styles.validationNote}>
                  Perbaiki kolom wajib sebelum membuat akun.
                </Text>
              ) : null}
            </ScrollView>
          </View>
        </View>
      </Modal>
      <Modal
        visible={resetTarget !== null}
        transparent
        animationType="fade"
        onRequestClose={closePasswordReset}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <View style={styles.form}>
              <Text style={styles.title}>Reset password akun</Text>
              <Text style={styles.helper}>
                Password sementara untuk {resetTarget?.name} akan dibuat dan semua
                sesi aktif akun ini dicabut.
              </Text>
              <View style={styles.field}>
                <Text style={styles.fieldLabel}>Alasan reset (wajib)</Text>
                <TextInput
                  accessibilityLabel="Alasan reset password"
                  style={[styles.input, styles.resetReasonInput]}
                  value={resetReason}
                  onChangeText={setResetReason}
                  placeholder="Contoh: karyawan lupa password"
                  maxLength={500}
                  multiline
                  numberOfLines={3}
                />
                {resetReasonError ? (
                  <Text style={styles.fieldHintError}>{resetReasonError}</Text>
                ) : (
                  <Text style={styles.fieldHint}>
                    Alasan tersimpan di audit log. Bagian dari kontrol reset password.
                  </Text>
                )}
              </View>
              <View style={styles.formActions}>
                <PrimaryButton
                  label="Batal"
                  secondary
                  onPress={closePasswordReset}
                />
                <PrimaryButton
                  label="Reset password"
                  loading={resettingAccountId === resetTarget?.id}
                  disabled={resettingAccountId !== null}
                  onPress={handleResetPassword}
                />
              </View>
            </View>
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
            <Text style={styles.title}>Password sementara siap</Text>
            <Text style={styles.helper}>
              Reset berhasil dicatat. Sampaikan password sementara untuk {resetAccountName} melalui
              kanal internal yang terverifikasi.
            </Text>

            <Text style={styles.credentialLabel}>PASSWORD SEMENTARA</Text>
            <View style={styles.credentialField}>
              <Text selectable={showTemporaryPassword} style={styles.temporaryPassword}>
                {showTemporaryPassword ? temporaryPassword : "•".repeat(12)}
              </Text>
            </View>
            <Text style={styles.credentialNote}>
              Password sementara hanya ditampilkan satu kali. Pastikan kredensial disalin sebelum
              menutup layar.
            </Text>

            <View style={styles.credentialCard}>
              <Text style={styles.cardTitle}>Wajib diganti saat login berikutnya</Text>
              <Text style={styles.helper}>
                Password sementara bukan password permanen. Pengguna harus membuat password baru
                sebelum masuk ke fitur aplikasi.
              </Text>
            </View>

            {showTemporaryPassword ? null : (
              <PrimaryButton
                label="Tampilkan password sementara"
                onPress={() => setShowTemporaryPassword(true)}
              />
            )}
            <PrimaryButton
              label="Selesai"
              secondary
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
  // Figma 26:1108 (HP): ringkasan jumlah akun + daftar pengguna satu kartu.
  summaryCard: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: spacing.sm,
    backgroundColor: colors.light.surface,
    borderWidth: 1,
    borderColor: colors.light.border,
    borderRadius: radii.lg,
    padding: spacing.md,
  },
  summaryBody: { flex: 1, gap: spacing.xs },
  summaryTitle: {
    color: colors.textPrimary,
    fontSize: 14,
    fontWeight: "700",
  },
  countPill: {
    height: 25,
    paddingHorizontal: 12,
    borderRadius: 13,
    backgroundColor: colors.light.surfaceMuted,
    alignItems: "center",
    justifyContent: "center",
  },
  countPillText: {
    color: colors.light.maroon,
    fontSize: 10,
    fontWeight: "700",
  },
  listCard: {
    backgroundColor: colors.light.surface,
    borderWidth: 1,
    borderColor: colors.light.border,
    borderRadius: radii.lg,
    padding: spacing.md,
  },
  listTitle: {
    color: colors.textPrimary,
    fontSize: 15,
    fontWeight: "700",
    marginBottom: spacing.xs,
  },
  listRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    paddingVertical: spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: colors.light.divider,
  },
  listRowInfo: { flex: 1, gap: 2 },
  listName: {
    color: colors.textPrimary,
    fontSize: 13,
    fontWeight: "700",
  },
  listMeta: {
    color: colors.textSecondary,
    fontSize: 11,
  },
  listRowActions: { alignItems: "flex-end", gap: 2 },
  rowLink: {
    color: colors.light.primary,
    fontSize: 9,
    fontWeight: "700",
  },
  rowLinkDisabled: { color: colors.textTertiary },
  accountGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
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
    color: colors.textPrimary,
    fontSize: 18,
    fontWeight: "700",
    letterSpacing: 0.6,
    textAlign: "center",
  },
  // Figma 80:192: label, field, dan catatan kredensial sekali tampil.
  credentialLabel: {
    color: colors.textSecondary,
    fontSize: 10,
    fontWeight: "700",
  },
  credentialField: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 9,
    backgroundColor: colors.surfaceMuted,
    padding: spacing.md,
  },
  credentialNote: {
    color: colors.textSecondary,
    fontSize: 10,
    lineHeight: 15,
  },
  credentialCard: {
    gap: spacing.xs,
    padding: spacing.md,
    borderRadius: 9,
    backgroundColor: colors.light.surfaceMuted,
  },
  // Figma 26:1157: hint field & catatan aturan pembuatan akun.
  fieldHint: {
    color: colors.textSecondary,
    fontSize: 10,
    lineHeight: 15,
    marginTop: 4,
  },
  // Figma 134:1389: helper berubah jadi pesan kesalahan merah saat field tidak valid.
  fieldHintError: {
    color: colors.danger,
    fontSize: 10,
    lineHeight: 15,
    marginTop: 4,
  },
  validationNote: {
    color: colors.danger,
    fontSize: 10,
    lineHeight: 15,
  },
  noteBox: {
    padding: spacing.md,
    borderRadius: 9,
    backgroundColor: colors.light.surfaceMuted,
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
  inputInvalid: {
    borderColor: colors.danger,
  },
  // Area teks alasan reset password (multiline).
  resetReasonInput: {
    minHeight: 88,
    paddingVertical: spacing.sm,
    textAlignVertical: "top",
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
