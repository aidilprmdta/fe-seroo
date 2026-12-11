// Font resmi Seroo: Figtree untuk seluruh teks (UI, judul, wordmark).
// Menggunakan fallback jika font belum ter-load agar aplikasi tidak macet/stuck di loading screen.
let useExpoFonts = null;
let Figtree_400Regular = null;
let Figtree_500Medium = null;
let Figtree_600SemiBold = null;
let Figtree_700Bold = null;
let Figtree_700Bold_Italic = null;

try {
  useExpoFonts = require('expo-font').useFonts;
  // Impor per berat font, bukan index paket: index menarik seluruh varian TTF ke bundle.
  Figtree_400Regular = require('@expo-google-fonts/figtree/400Regular').Figtree_400Regular;
  Figtree_500Medium = require('@expo-google-fonts/figtree/500Medium').Figtree_500Medium;
  Figtree_600SemiBold = require('@expo-google-fonts/figtree/600SemiBold').Figtree_600SemiBold;
  Figtree_700Bold = require('@expo-google-fonts/figtree/700Bold').Figtree_700Bold;
  Figtree_700Bold_Italic =
    require('@expo-google-fonts/figtree/700Bold_Italic').Figtree_700Bold_Italic;
} catch {
  // Font packages optional / fallback ke system font
}

export const FONT = {
  regular: 'Figtree_400Regular',
  medium: 'Figtree_500Medium',
  semibold: 'Figtree_600SemiBold',
  bold: 'Figtree_700Bold',
  display: 'Figtree_700Bold',
  displayItalic: 'Figtree_700Bold_Italic',
};

const FONT_MAP = {
  [FONT.regular]: Figtree_400Regular,
  [FONT.medium]: Figtree_500Medium,
  [FONT.semibold]: Figtree_600SemiBold,
  [FONT.bold]: Figtree_700Bold,
  [FONT.display]: Figtree_700Bold,
  [FONT.displayItalic]: Figtree_700Bold_Italic,
};

// Hook dipilih sekali di module scope: paket font atau expo-font tidak selalu ada,
// dan memilih di dalam render membuat urutan hook berubah (melanggar rules-of-hooks).
const useFonts =
  typeof useExpoFonts === 'function' && Figtree_400Regular && Figtree_700Bold
    ? useExpoFonts
    : () => [true, null];

export function useSerooFonts() {
  return useFonts(FONT_MAP);
}

