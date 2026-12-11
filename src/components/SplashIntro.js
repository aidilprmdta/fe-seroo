import React, { useEffect, useState } from 'react';
import { Animated, Easing, Image, Platform, StyleSheet, Text } from 'react-native';
import { colors, typography } from '../theme/tokens';

export default function SplashIntro({ onFinish }) {
  const [visible, setVisible] = useState(true);
  const [opacity] = useState(() => new Animated.Value(0));
  const [scale] = useState(() => new Animated.Value(0.94));
  const [backgroundOpacity] = useState(() => new Animated.Value(0));
  const useNativeDriver = Platform.OS !== 'web';

  useEffect(() => {
    const entrance = Animated.parallel([
      Animated.timing(opacity, { toValue: 1, duration: 650, easing: Easing.out(Easing.cubic), useNativeDriver }),
      Animated.spring(scale, { toValue: 1, friction: 8, tension: 48, useNativeDriver }),
      Animated.timing(backgroundOpacity, { toValue: 1, duration: 900, easing: Easing.out(Easing.quad), useNativeDriver }),
    ]);
    entrance.start();
    const exitTimer = setTimeout(() => {
      Animated.timing(opacity, { toValue: 0, duration: 420, easing: Easing.in(Easing.quad), useNativeDriver })
        .start(({ finished }) => {
          if (!finished) return;
          setVisible(false);
          onFinish?.();
        });
    }, 1900);
    return () => {
      clearTimeout(exitTimer);
      entrance.stop();
      opacity.stopAnimation();
      scale.stopAnimation();
      backgroundOpacity.stopAnimation();
    };
  }, [backgroundOpacity, opacity, onFinish, scale, useNativeDriver]);

  if (!visible) return null;

  return (
    <Animated.View pointerEvents="none" style={[styles.overlay, { opacity: backgroundOpacity }]}>
      <Image source={require('../../assets/seroo-splash-bg.svg')} style={styles.topField} />
      <Image source={require('../../assets/seroo-splash-bg-bottom.svg')} style={styles.bottomField} />
      <Animated.View style={[styles.wordmarkWrap, { opacity, transform: [{ scale }] }]}>
        <Image source={require('../../assets/seroo-splash-wordmark.png')} style={styles.wordmark} resizeMode="contain" accessibilityLabel="Seroo" />
      </Animated.View>
      <Text style={styles.footer}>POINT OF SALE  ·  INVENTORY  ·  CASH FLOW</Text>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  overlay: { ...StyleSheet.absoluteFillObject, zIndex: 9999, overflow: 'hidden', backgroundColor: colors.light.maroon, alignItems: 'center', justifyContent: 'center' },
  topField: { position: 'absolute', width: 310, height: 310, right: -175, top: -165 },
  bottomField: { position: 'absolute', width: 300, height: 300, left: -175, bottom: -121 },
  wordmarkWrap: { width: '62%', maxWidth: 360, minWidth: 220, aspectRatio: 550 / 189 },
  wordmark: { width: '100%', height: '100%' },
  footer: { position: 'absolute', bottom: '8.77%', width: '87.18%', textAlign: 'center', fontFamily: typography.fontFamily.medium, fontSize: 11, letterSpacing: 1.8, color: colors.light.goldLight, opacity: 0.85 },
});
