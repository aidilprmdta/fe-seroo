// Cetak HTML struk tanpa ikut mencetak halaman aplikasi.
// expo-print di web hanya memanggil window.print(), jadi HTML struk ditulis ke
// iframe tersembunyi dan iframe itulah yang dicetak.
export function printHtmlViaIframe(html, { doc, scheduleRemoval } = {}) {
  const target = doc ?? (typeof document !== "undefined" ? document : null);
  if (!target?.body) return false;

  const frame = target.createElement("iframe");
  frame.setAttribute("aria-hidden", "true");
  Object.assign(frame.style, {
    position: "fixed",
    right: "0",
    bottom: "0",
    width: "0",
    height: "0",
    border: "0",
  });
  target.body.appendChild(frame);

  const frameDoc = frame.contentDocument;
  frameDoc.open();
  frameDoc.write(html);
  frameDoc.close();
  frame.contentWindow.focus();
  frame.contentWindow.print();

  // Dialog cetak browser memblokir print(); jadwalkan pembersihan untuk browser
  // yang mengembalikan kontrol lebih dulu.
  (scheduleRemoval ?? setTimeout)(() => frame.remove(), 1000);
  return true;
}
