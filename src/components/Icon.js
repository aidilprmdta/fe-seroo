// Icon — pembungkus Ionicons (@expo/vector-icons) agar ukuran/warna konsisten
// dan ikon dekoratif tidak dibacakan screen reader dua kali.
import React from 'react';
import { Ionicons } from '@expo/vector-icons';
import { colors } from '../theme/tokens';

export default function Icon({ name, size = 18, color = colors.light.textSecondary, style }) {
  return (
    <Ionicons
      name={name}
      size={size}
      color={color}
      style={style}
      accessibilityElementsHidden
      importantForAccessibility="no"
    />
  );
}
