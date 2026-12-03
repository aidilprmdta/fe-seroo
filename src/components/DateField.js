// DateField — input tanggal dengan kalender.
// Layar lain memakai Input manual "YYYY-MM-DD"; kalender ini murni JS (tanpa
// dependency native) supaya tetap jalan di web dan Expo Go.
import React, { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Icon from './Icon';
import Modal from './Modal';
import { colors, radii, spacing, typography } from '../theme/tokens';
import {
  MONTHS,
  WEEKDAYS,
  buildMonthCells,
  parseDateKey,
  toDateKey,
} from '../lib/calendar';

function todayKey() {
  const now = new Date();
  return toDateKey(now.getFullYear(), now.getMonth(), now.getDate());
}


export default function DateField({
  label,
  value,
  onChange,
  placeholder = 'Pilih tanggal',
  disabled = false,
}) {
  const [open, setOpen] = useState(false);
  const [cursor, setCursor] = useState(() => {
    const base = parseDateKey(value) ?? parseDateKey(todayKey());
    return { year: base.year, month: base.month };
  });

  const cells = useMemo(
    () => buildMonthCells(cursor.year, cursor.month),
    [cursor.year, cursor.month],
  );

  const shiftMonth = (delta) => {
    const next = new Date(cursor.year, cursor.month + delta, 1);
    setCursor({ year: next.getFullYear(), month: next.getMonth() });
  };

  const pick = (day) => {
    onChange(toDateKey(cursor.year, cursor.month, day));
    setOpen(false);
  };

  const openPicker = () => {
    const base = parseDateKey(value) ?? parseDateKey(todayKey());
    setCursor({ year: base.year, month: base.month });
    setOpen(true);
  };

  return (
    <View style={styles.container}>
      {label ? <Text style={styles.label}>{label}</Text> : null}
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={label ? `${label}: ${value || placeholder}` : undefined}
        disabled={disabled}
        onPress={openPicker}
        style={({ pressed }) => [
          styles.field,
          disabled && styles.fieldDisabled,
          pressed && styles.fieldPressed,
        ]}
      >
        <Text style={[styles.fieldText, !value && styles.fieldPlaceholder]}>
          {value || placeholder}
        </Text>
        <Icon name="calendar-outline" size={18} color={colors.light.textSecondary} />
      </Pressable>

      <Modal
        visible={open}
        onClose={() => setOpen(false)}
        title={label || 'Pilih tanggal'}
        subtitle={value ? `Terpilih: ${value}` : 'Belum ada tanggal terpilih.'}
      >
        <View style={styles.calendar}>
          <View style={styles.calendarHeader}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Bulan sebelumnya"
              onPress={() => shiftMonth(-1)}
              hitSlop={8}
              style={styles.navBtn}
            >
              <Text style={styles.navText}>‹</Text>
            </Pressable>
            <Text style={styles.calendarTitle}>
              {MONTHS[cursor.month]} {cursor.year}
            </Text>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Bulan berikutnya"
              onPress={() => shiftMonth(1)}
              hitSlop={8}
              style={styles.navBtn}
            >
              <Text style={styles.navText}>›</Text>
            </Pressable>
          </View>

          <View style={styles.weekRow}>
            {WEEKDAYS.map((day) => (
              <Text key={day} style={styles.weekday}>
                {day}
              </Text>
            ))}
          </View>

          <View style={styles.grid}>
            {cells.map((day, index) => {
              if (day === null) {
                return <View key={`empty-${index}`} style={styles.cell} />;
              }
              const key = toDateKey(cursor.year, cursor.month, day);
              const active = key === value;
              return (
                <Pressable
                  key={key}
                  accessibilityRole="button"
                  accessibilityState={{ selected: active }}
                  onPress={() => pick(day)}
                  style={[styles.cell, active && styles.cellActive]}
                >
                  <Text style={[styles.cellText, active && styles.cellTextActive]}>
                    {day}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>
      </Modal>
    </View>
  );
}


const styles = StyleSheet.create({
  container: { gap: spacing.xs },
  label: {
    ...typography.fontFamily.medium,
    ...typography.weights.semibold,
    fontSize: typography.sizes.sm,
    color: colors.light.textSecondary,
  },
  field: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
    height: 44,
    paddingHorizontal: spacing.md,
    borderWidth: 1,
    borderColor: colors.light.border,
    borderRadius: radii.md,
    backgroundColor: colors.light.surface,
  },
  fieldDisabled: { backgroundColor: colors.light.surfaceSecondary },
  fieldPressed: { opacity: 0.75 },
  fieldText: {
    ...typography.fontFamily.regular,
    fontSize: typography.sizes.base,
    color: colors.light.textPrimary,
  },
  fieldPlaceholder: { color: colors.light.textTertiary },
  calendar: { gap: spacing.sm },
  calendarHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  navBtn: {
    width: 36,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radii.sm,
    backgroundColor: colors.light.surfaceMuted,
  },
  navText: {
    fontSize: 20,
    lineHeight: 22,
    color: colors.light.textPrimary,
  },
  calendarTitle: {
    ...typography.fontFamily.semibold,
    ...typography.weights.semibold,
    fontSize: typography.sizes.base,
    color: colors.light.textPrimary,
  },
  weekRow: { flexDirection: 'row' },
  weekday: {
    flex: 1,
    textAlign: 'center',
    ...typography.fontFamily.medium,
    fontSize: typography.sizes.xs,
    color: colors.light.textSecondary,
    paddingVertical: spacing.xs,
  },
  grid: { flexDirection: 'row', flexWrap: 'wrap' },
  cell: {
    width: `${100 / 7}%`,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radii.sm,
  },
  cellActive: { backgroundColor: colors.light.primary },
  cellText: {
    ...typography.fontFamily.regular,
    fontSize: typography.sizes.base,
    color: colors.light.textPrimary,
  },
  cellTextActive: {
    ...typography.weights.semibold,
    color: colors.light.onPrimary,
  },
});
