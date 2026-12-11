import "expo-splash-screen";
import * as SplashScreen from "expo-splash-screen";
import { useCallback, useEffect, useRef } from "react";
import { Stack } from "expo-router";
import { View, StyleSheet } from "react-native";
import { useSerooFonts } from "../src/theme/fonts";
import { colors } from "../src/theme/tokens";
import { AuthProvider, useAuth } from "../src/auth/AuthContext";
import AutoLockGate from "../src/auth/AutoLockGate";
import SplashIntro from "../src/components/SplashIntro";
import {
  isAllowedRoute,
  resolveLandingRoute,
  ROUTES,
} from "../src/auth/routePolicy";

SplashScreen.preventAutoHideAsync();
SplashScreen.setOptions({ fade: true, duration: 300 });

function GuardedStack() {
  const { status, user, selection } = useAuth();
  const memberships = user?.memberships ?? [];
  const landingRoute = resolveLandingRoute(memberships, selection);
  const authenticated = status === "authenticated";
  const passwordChangeRequired = user?.mustChangePassword === true;

  return (
    <AutoLockGate>
      <Stack screenOptions={{ headerShown: false }}>
      <Stack.Screen name="index" />
      <Stack.Screen name="auth/ganti-password" />

      <Stack.Protected
        guard={status === "anonymous" || status === "error"}
        redirectTo="/"
      >
        <Stack.Screen name="auth/login" />
        <Stack.Screen name="auth/bantuan-reset-password" />
        <Stack.Screen name="auth/cooldown" />
      </Stack.Protected>

      <Stack.Protected
        guard={authenticated}
        redirectTo="/"
      >
        <Stack.Screen name="profile" />
        <Stack.Screen name="help-faq" />
        <Stack.Screen name="notifications" />

        <Stack.Protected
          guard={!passwordChangeRequired}
          redirectTo={ROUTES.profile}
        >
          <Stack.Protected
            guard={isAllowedRoute(ROUTES.selectOutlet, memberships, selection)}
            redirectTo={landingRoute}
          >
            <Stack.Screen name="select-outlet" />
          </Stack.Protected>

          <Stack.Protected
            guard={isAllowedRoute(
              ROUTES.accessPending,
              memberships,
              selection,
            )}
            redirectTo={landingRoute}
          >
            <Stack.Screen name="access-pending" />
          </Stack.Protected>

          <Stack.Protected
            guard={isAllowedRoute(ROUTES.crew, memberships, selection)}
            redirectTo={landingRoute}
          >
            <Stack.Screen name="crew" />
            <Stack.Screen name="crew/pos" />
            <Stack.Screen name="crew/orders" />
            <Stack.Screen name="crew/qris-verify" />
            <Stack.Screen name="crew/receipt-preview" />
            <Stack.Screen name="crew/transaction-detail" />
            <Stack.Screen name="crew/cancel-request" />
          </Stack.Protected>

          <Stack.Protected
            guard={isAllowedRoute(ROUTES.inventory, memberships, selection)}
            redirectTo={landingRoute}
          >
            <Stack.Screen name="inventory" />
          </Stack.Protected>

          <Stack.Protected
            guard={isAllowedRoute(ROUTES.inventoryDetail, memberships, selection)}
            redirectTo={landingRoute}
          >
            <Stack.Screen name="inventory-detail" />
          </Stack.Protected>

          <Stack.Protected
            guard={isAllowedRoute(ROUTES.waste, memberships, selection)}
            redirectTo={landingRoute}
          >
            <Stack.Screen name="waste" />
          </Stack.Protected>

          <Stack.Protected
            guard={isAllowedRoute(ROUTES.wasteDetail, memberships, selection)}
            redirectTo={landingRoute}
          >
            <Stack.Screen name="waste-detail" />
          </Stack.Protected>

          <Stack.Protected
            guard={isAllowedRoute(
              ROUTES.stockRequests,
              memberships,
              selection,
            )}
            redirectTo={landingRoute}
          >
            <Stack.Screen name="stock-requests" />
            <Stack.Screen name="stock-request-detail" />
            <Stack.Screen name="handover" />
          </Stack.Protected>

          <Stack.Protected
            guard={isAllowedRoute(
              ROUTES.adminCatalog,
              memberships,
              selection,
            )}
            redirectTo={landingRoute}
          >
            <Stack.Screen name="admin/catalog" />
          </Stack.Protected>

          <Stack.Protected
            guard={isAllowedRoute(
              ROUTES.adminDashboard,
              memberships,
              selection,
            )}
            redirectTo={landingRoute}
          >
            <Stack.Screen name="admin/dashboard" />
            <Stack.Screen name="admin/accounts" />
            <Stack.Screen name="admin/audit" />
            <Stack.Screen name="admin/outlets" />
            <Stack.Screen name="admin/recipes" />
            <Stack.Screen name="admin/ingredients" />
            <Stack.Screen name="admin/account-created" />
          </Stack.Protected>

          <Stack.Protected
            guard={isAllowedRoute(ROUTES.manager, memberships, selection)}
            redirectTo={landingRoute}
          >
            <Stack.Screen name="manager/dashboard" />
            <Stack.Screen name="manager/transactions" />
            <Stack.Screen name="manager/cash-difference" />
          </Stack.Protected>

          {/* Audit & ketersediaan juga dibuka untuk Owner Mitra, jadi guard-nya sendiri. */}
          <Stack.Protected
            guard={isAllowedRoute(ROUTES.managerAudit, memberships, selection)}
            redirectTo={landingRoute}
          >
            <Stack.Screen name="manager/audit" />
          </Stack.Protected>

          <Stack.Protected
            guard={isAllowedRoute(ROUTES.managerAvailability, memberships, selection)}
            redirectTo={landingRoute}
          >
            <Stack.Screen name="manager/availability" />
          </Stack.Protected>

          <Stack.Protected
            guard={isAllowedRoute(ROUTES.owner, memberships, selection)}
            redirectTo={landingRoute}
          >
            <Stack.Screen name="owner/dashboard" />
          </Stack.Protected>

          <Stack.Protected
            guard={isAllowedRoute(ROUTES.expenses, memberships, selection)}
            redirectTo={landingRoute}
          >
            <Stack.Screen name="expenses" />
            <Stack.Screen name="expense-result" />
          </Stack.Protected>

          <Stack.Protected
            guard={isAllowedRoute(ROUTES.reports, memberships, selection)}
            redirectTo={landingRoute}
          >
            <Stack.Screen name="reports" />
            <Stack.Screen name="owner/outlet-members" />
          </Stack.Protected>

          <Stack.Protected
            guard={isAllowedRoute(ROUTES.reportExport, memberships, selection)}
            redirectTo={landingRoute}
          >
            <Stack.Screen name="report-export" />
          </Stack.Protected>

          <Stack.Protected
            guard={isAllowedRoute(ROUTES.cashFlow, memberships, selection)}
            redirectTo={landingRoute}
          >
            <Stack.Screen name="cash-flow" />
          </Stack.Protected>

          <Stack.Protected
            guard={isAllowedRoute(ROUTES.closings, memberships, selection)}
            redirectTo={landingRoute}
          >
            <Stack.Screen name="closings" />
            <Stack.Screen name="closing-result" />
          </Stack.Protected>
        </Stack.Protected>
      </Stack.Protected>
      </Stack>
    </AutoLockGate>
  );
}

export default function RootLayout() {
  const [fontsLoaded, fontError] = useSerooFonts();
  const appReady = Boolean(fontsLoaded || fontError);
  const layoutReady = useRef(false);
  const hideNativeSplash = useCallback(() => {
    if (!appReady || layoutReady.current) return;
    layoutReady.current = true;
    SplashScreen.hideAsync();
  }, [appReady]);

  useEffect(() => {
    hideNativeSplash();
  }, [hideNativeSplash]);

  return (
    <View
      style={{ flex: 1, backgroundColor: colors.light.background }}
      onLayout={() => {
        if (appReady) hideNativeSplash();
      }}
    >
      {appReady ? (
        <AuthProvider>
          <GuardedStack />
        </AuthProvider>
      ) : <View style={StyleSheet.absoluteFill} />}
      {appReady ? <SplashIntro onFinish={hideNativeSplash} /> : null}
    </View>
  );
}