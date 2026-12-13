/* Password encryption for the dashboard data.
   AES-256-GCM, key made from the password with PBKDF2-SHA256 (600,000 rounds).
   Runs in the browser (and in Node 20+ for testing). Nothing leaves the device. */
(function (root) {
  "use strict";
  var ITER = 600000;
  var subtle = root.crypto.subtle;
  var enc = new TextEncoder(), dec = new TextDecoder();

  function b64(buf) {
    var s = "", a = new Uint8Array(buf);
    for (var i = 0; i < a.length; i += 0x8000) s += String.fromCharCode.apply(null, a.subarray(i, i + 0x8000));
    return btoa(s);
  }
  function unb64(s) {
    var bin = atob(s), a = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) a[i] = bin.charCodeAt(i);
    return a;
  }
  function deriveKey(password, salt, iter) {
    return subtle.importKey("raw", enc.encode(password), "PBKDF2", false, ["deriveKey"]).then(function (base) {
      return subtle.deriveKey({ name: "PBKDF2", salt: salt, iterations: iter, hash: "SHA-256" },
        base, { name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"]);
    });
  }

  function encryptJSON(obj, password) {
    var salt = root.crypto.getRandomValues(new Uint8Array(16));
    var iv = root.crypto.getRandomValues(new Uint8Array(12));
    return deriveKey(password, salt, ITER).then(function (key) {
      return subtle.encrypt({ name: "AES-GCM", iv: iv }, key, enc.encode(JSON.stringify(obj)));
    }).then(function (ct) {
      return JSON.stringify({ v: 1, alg: "AES-256-GCM", kdf: "PBKDF2-SHA256", iter: ITER, salt: b64(salt), iv: b64(iv), data: b64(ct) });
    });
  }

  // rejects with Error("wrong-password") if the password does not open it
  function decryptJSON(text, password) {
    var box = JSON.parse(text);
    return deriveKey(password, unb64(box.salt), box.iter).then(function (key) {
      return subtle.decrypt({ name: "AES-GCM", iv: unb64(box.iv) }, key, unb64(box.data));
    }).then(function (pt) {
      return JSON.parse(dec.decode(pt));
    }, function () { throw new Error("wrong-password"); });
  }

  var api = { encryptJSON: encryptJSON, decryptJSON: decryptJSON };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.FinanceCrypto = api;
})(typeof globalThis !== "undefined" ? globalThis : this);
