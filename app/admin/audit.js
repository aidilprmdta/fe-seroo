// AdminAuditScreen — Figma "Audit · pusat" HP & Tablet (audit log global Owner Pusat)
import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from "react-native";
import { createAdminApi } from "../../src/api/admin";
import { createApiRequestWrapper } from "../../src/api/api";
import { useAuth } from "../../src/auth/AuthContext";
import {
  AUDIT_MODULES,
  AUDIT_OUTCOMES,
  AUDIT_PERIODS,
  describeAction,
  formatAuditDay,
  formatAuditTime,
  isWithinAuditPeriod,
  metadataSummary,
  moduleLabel,
} from "../../src/audit/query";
import AppShell from "../../src/components/AppShell";
import Badge from "../../src/components/Badge";
import EmptyState from "../../src/components/EmptyState";
import FilterPill from "../../src/components/FilterPill";
import Notice from "../../src/components/Notice";
import StateCard from "../../src/components/StateCard";
import { colors, radii, spacing, typography } from "../../src/theme/tokens";

const PAGE_SIZE = 100;

function activityTag(log) {
  const day = formatAuditDay(log.createdAt);
  const module = moduleLabel(log.resourceType).toUpperCase();
  if (day === "HARI INI") return `${formatAuditTime(log.createdAt)} · ${module}`;
  return `${day} · ${module}`;
}

export default function AdminAuditScreen() {
  const { apiRequest } = useAuth();
  const { width } = useWindowDimensions();
  const isWide = width >= 768;

  const [logs, setLogs] = useState([]);
  const [actors, setActors] = useState([]);
  const [period, setPeriod] = useState("TODAY");
  const [module, setModule] = useState("");
  const [actorUserId, setActorUserId] = useState("");
  const [outcome, setOutcome] = useState("");
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState(null);

  const loadLogs = useCallback(async () => {
    try {
      const api = createAdminApi({
        request: createApiRequestWrapper(apiRequest),
      });
      const data = await api.listAuditLogs({ page: 1, pageSize: PAGE_SIZE });
      const nextLogs = data?.data?.auditLogs || [];
      setLogs(nextLogs);
      setActors((previous) => {
        const byId = new Map(previous.map((actor) => [actor.value, actor]));
        for (const log of nextLogs) {
          if (log.actor?.id) {
            byId.set(log.actor.id, {
              value: log.actor.id,
              label: log.actor.name,
            });
          }
        }
        return [...byId.values()].sort((a, b) => a.label.localeCompare(b.label));
      });
      setError(null);
    } catch (err) {
      setLogs([]);
      setError(err?.message || "Audit log gagal dimuat.");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [apiRequest]);

  useEffect(() => {
    let active = true;
    Promise.resolve().then(() => {
      if (active) loadLogs();
    });
    return () => {
      active = false;
    };
  }, [loadLogs]);

  const actorOptions = useMemo(
    () => [{ value: "", label: "Semua pengguna" }, ...actors],
    [actors],
  );

  // shortcut: periode/pengguna/status disaring di klien atas PAGE_SIZE baris
  // terakhir, karena `GET /audit-logs` hanya menerima resourceType/action.
  const rows = useMemo(
    () =>
      logs.filter(
        (log) =>
          isWithinAuditPeriod(log.createdAt, period) &&
          (!module || log.resourceType === module) &&
          (!actorUserId || log.actor?.id === actorUserId) &&
          (!outcome || (log.outcome || "SUCCESS") === outcome),
      ),
    [logs, period, module, actorUserId, outcome],
  );


  return (
    <AppShell
      navRole="ownerPusat"
      active="keamanan"
      roleLabel="OWNER PUSAT"
      title="Audit Log Pusat"
      subtitle={isWide ? "Ruang lingkup: seluruh outlet" : undefined}
      outletLabel="AKSES GLOBAL"
      scopeLabel="AKSES GLOBAL"
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={() => {
            setRefreshing(true);
            loadLogs();
          }}
        />
      }
    >
      {error ? <Notice message={error} type="error" /> : null}

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.filters}
      >
        <FilterPill
          label="Periode"
          options={AUDIT_PERIODS}
          value={period}
          onChange={setPeriod}
          active
        />
        <FilterPill
          label="Modul"
          options={AUDIT_MODULES}
          value={module}
          onChange={setModule}
        />
        <FilterPill
          label="Pengguna"
          options={actorOptions}
          value={actorUserId}
          onChange={setActorUserId}
        />
        {isWide ? (
          <FilterPill
            label="Status"
            options={AUDIT_OUTCOMES}
            value={outcome}
            onChange={setOutcome}
          />
        ) : null}
      </ScrollView>

      {isWide ? (
        <View style={styles.infoCard}>
          <Text style={styles.infoKicker}>RIWAYAT PERUBAHAN</Text>
          <Text style={styles.infoText}>
            Perubahan master data dan administrasi seluruh outlet.
          </Text>
        </View>
      ) : null}

      {loading ? (
        <StateCard
          title="Memuat data"
          tone="loading"
          description="Menyiapkan riwayat aktivitas seluruh outlet."
        />
      ) : error ? null : rows.length === 0 ? (
        <EmptyState
          title="Belum ada aktivitas"
          subtitle={
            logs.length > 0
              ? "Tidak ada aktivitas pada filter ini. Ganti periode atau modul."
              : "Audit log akan muncul setelah ada transaksi atau perubahan data."
          }
        />
      ) : (
        <View style={styles.list}>
          {rows.map((log) => {
            const summary = metadataSummary(log.metadata);
            return (
              <View key={log.id} style={styles.logCard}>
                <View style={styles.logHeader}>
                  <Text style={styles.logTag}>{activityTag(log)}</Text>
                  {log.outcome === "FAILURE" ? (
                    <Badge label="Gagal" variant="danger" size="sm" />
                  ) : null}
                </View>
                <Text style={styles.logTitle}>{describeAction(log.action)}</Text>
                <Text style={styles.logActor}>
                  {log.actor?.name || "Sistem"} · {moduleLabel(log.resourceType)}
                </Text>
                {summary ? <Text style={styles.logBody}>{summary}</Text> : null}
              </View>
            );
          })}
        </View>
      )}

      <Text style={styles.footer}>Akses global khusus Owner Pusat.</Text>
    </AppShell>
  );
}

const styles = StyleSheet.create({
  filters: { flexDirection: "row", gap: spacing.sm, paddingVertical: 2 },
  infoCard: {
    padding: spacing.md,
    gap: spacing.xs,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.light.border,
    backgroundColor: colors.light.surface,
  },
  infoKicker: {
    ...typography.fontFamily.semibold,
    fontWeight: typography.weights.semibold,
    fontSize: typography.sizes.xs,
    color: colors.light.textSecondary,
    textTransform: "uppercase",
  },
  infoText: {
    ...typography.fontFamily.semibold,
    fontWeight: typography.weights.semibold,
    fontSize: typography.sizes.base,
    color: colors.light.textPrimary,
  },
  list: { gap: spacing.sm },
  logCard: {
    padding: spacing.md,
    gap: 4,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.light.border,
    backgroundColor: colors.light.surface,
  },
  logHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: spacing.sm,
  },
  logTag: {
    ...typography.fontFamily.bold,
    fontWeight: typography.weights.bold,
    fontSize: typography.sizes.xs,
    color: colors.light.maroon,
  },
  logTitle: {
    ...typography.fontFamily.semibold,
    fontWeight: typography.weights.semibold,
    fontSize: typography.sizes.base,
    color: colors.light.textPrimary,
  },
  logActor: {
    ...typography.fontFamily.semibold,
    fontWeight: typography.weights.semibold,
    fontSize: typography.sizes.xs,
    color: colors.light.maroon,
  },
  logBody: {
    ...typography.fontFamily.regular,
    fontSize: typography.sizes.xs,
    color: colors.light.textSecondary,
  },
  footer: {
    ...typography.fontFamily.regular,
    fontSize: typography.sizes.xs,
    color: colors.light.textSecondary,
    textAlign: "center",
    marginTop: spacing.lg,
  },
});
