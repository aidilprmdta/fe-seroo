import assert from "node:assert/strict";
import test from "node:test";
import { printHtmlViaIframe } from "../src/lib/printReceipt.js";

function createFakeDocument() {
  const calls = { written: null, printed: 0, removed: 0, appended: 0 };
  const frame = {
    style: {},
    setAttribute() {},
    remove() {
      calls.removed += 1;
    },
    contentDocument: {
      open() {},
      write(html) {
        calls.written = html;
      },
      close() {},
    },
    contentWindow: {
      focus() {},
      print() {
        calls.printed += 1;
      },
    },
  };
  return {
    calls,
    frame,
    doc: {
      body: {
        appendChild(node) {
          assert.equal(node, frame);
          calls.appended += 1;
        },
      },
      createElement(tag) {
        assert.equal(tag, "iframe");
        return frame;
      },
    },
  };
}

test("printHtmlViaIframe menulis HTML struk ke iframe dan mencetak sekali", () => {
  const { calls, doc } = createFakeDocument();
  let scheduled = null;

  const done = printHtmlViaIframe("<html><body>Seroo</body></html>", {
    doc,
    scheduleRemoval: (fn) => {
      scheduled = fn;
    },
  });

  assert.equal(done, true);
  assert.equal(calls.appended, 1);
  assert.equal(calls.written, "<html><body>Seroo</body></html>");
  assert.equal(calls.printed, 1);
  assert.equal(calls.removed, 0, "iframe dibersihkan setelah dialog cetak");

  scheduled();
  assert.equal(calls.removed, 1);
});

test("printHtmlViaIframe tidak melakukan apa-apa tanpa document", () => {
  assert.equal(printHtmlViaIframe("<html></html>", { doc: null }), false);
});
