// FilterPill — pill filter 34px yang membuka modal pilihan.
// Figma: baris filter "Audit · manager/mitra/pusat" (HP 3 pill, tablet 4 pill).
import React, { useState } from 'react';
import { Pressable, Text, StyleSheet } from 'react-native';
import Modal from './Modal';
import { colors, spacing, typography, radii } from '../theme/tokens';

export default function FilterPill({
  label,
  options,
  value,
  onChange,
  active = false,
}) {
  const [open, setOpen] = useState(false);
  const current = options.find((option) => option.value === value) ?? options[0];

  return (
    <>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${label}: ${current.label}. Ketuk untuk mengganti.`}
        onPress={() => setOpen(true)}
        style={[styles.pill, active && styles.pillActive]}
      >
        <Text
          style={[styles.pillText, active && styles.pillTextActive]}
          numberOfLines={1}
        >
          {current.label}
        </Text>
      </Pressable>
      <Modal
        visible={open}
        onClose={() => setOpen(false)}
        title={label}
        subtitle={`Filter ${label.toLowerCase()} yang ditampilkan.`}
      >
        {options.map((option) => {
          const selected = option.value === value;
          return (
            <Pressable
              key={`${label}-${option.value}`}
              accessibilityRole="button"
              accessibilityState={{ selected }}
              onPress={() => {
                onChange(option.value);
                setOpen(false);
              }}
              style={[styles.option, selected && styles.optionActive]}
            >
              <Text style={[styles.optionText, selected && styles.optionTextActive]}>
                {option.label}
              </Text>
            </Pressable>
          );
        })}
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  pill: {
    height: 34,
    paddingHorizontal: spacing.lg,
    justifyContent: 'center',
    borderRadius: 17,
    borderWidth: 1,
    borderColor: colors.light.border,
    backgroundColor: colors.light.surface,
  },
  pillActive: {
    backgroundColor: colors.light.primary,
    borderColor: colors.light.primary,
  },
  pillText: {
    ...typography.fontFamily.semibold,
    fontWeight: typography.weights.semibold,
    fontSize: 11,
    color: colors.light.textSecondary,
  },
  pillTextActive: { color: colors.light.onPrimary },
  option: {
    minHeight: 44,
    paddingHorizontal: spacing.md,
    justifyContent: 'center',
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.light.border,
    backgroundColor: colors.light.surface,
  },
  optionActive: {
    borderColor: colors.light.primary,
    backgroundColor: colors.light.surfaceMuted,
  },
  optionText: {
    ...typography.fontFamily.medium,
    fontSize: typography.sizes.base,
    color: colors.light.textPrimary,
  },
  optionTextActive: {
    color: colors.light.primary,
    fontWeight: typography.weights.semibold,
  },
});
