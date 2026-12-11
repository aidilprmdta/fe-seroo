// OD-20/21: melaporkan status app ke server (BACKGROUND/FOREGROUND) supaya
// retensi app-abandon 15 menit bisa ditegakkan di server, bukan hanya di UI.
// Kegagalan diabaikan; auto-lock lokal dan idle timeout tetap menjadi jaring kedua.
export async function reportSessionState(apiRequest, state) {
  if (state !== "BACKGROUND" && state !== "FOREGROUND") return null;
  try {
    await apiRequest("/auth/session-status", { method: "POST", body: { state } });
    return state;
  } catch {
    return null;
  }
}
