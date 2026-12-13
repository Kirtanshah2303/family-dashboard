(function () {
  "use strict";
  var $ = function (id) { return document.getElementById(id); };
  var data = null;

  function inr(n) { return n == null ? "—" : "₹" + Math.round(n).toLocaleString("en-IN"); }

  // GitHub Pages address is https://USER.github.io/REPO/ ; its upload page is github.com/USER/REPO/upload/main
  (function () {
    var m = location.hostname.match(/^([^.]+)\.github\.io$/i);
    var repo = location.pathname.split("/").filter(Boolean)[0];
    if (m && repo && repo !== "update.html") $("uploadLink").href = "https://github.com/" + m[1] + "/" + repo + "/upload/main";
    else if (m) $("uploadLink").href = "https://github.com/" + m[1] + "/" + m[1] + ".github.io/upload/main";
  })();

  function check() {
    var p1 = $("pw1").value, p2 = $("pw2").value;
    $("make").disabled = !(data && p1.length >= 10 && p1 === p2);
    var e = "";
    if (p1 && p1.length < 10) e = "The password needs at least 10 characters.";
    else if (p2 && p1 !== p2) e = "The two passwords don't match.";
    $("err").textContent = e;
  }

  $("file").addEventListener("change", function () {
    data = null; $("summary").textContent = "Reading…"; $("done").classList.add("hidden");
    var f = this.files[0];
    if (!f) { $("summary").textContent = ""; check(); return; }
    f.arrayBuffer().then(function (buf) {
      var wb = XLSX.read(buf, { type: "array", cellDates: true });
      data = FinanceExtract.extract(wb);
      $("summary").innerHTML = "";
      var lines = [
        "Bank balance: " + inr(data.bank.balance),
        "Net worth: " + inr(data.netWorth.net),
        "Goals found: " + data.goals.length,
        "Budget month: " + (data.budget.month || "—").slice(0, 7)
      ];
      var p = document.createElement("div");
      p.innerHTML = "<b>Read it.</b> Check these look right:";
      $("summary").appendChild(p);
      lines.forEach(function (l) { var d = document.createElement("div"); d.textContent = "• " + l; $("summary").appendChild(d); });
      check();
    }).catch(function (e) {
      $("summary").textContent = "";
      $("err").textContent = "Couldn't read that file. " + (e && e.message ? e.message : "");
      check();
    });
  });
  ["pw1", "pw2"].forEach(function (id) { $(id).addEventListener("input", check); });
  $("show").addEventListener("change", function () {
    var t = this.checked ? "text" : "password";
    $("pw1").type = t; $("pw2").type = t;
  });

  $("make").addEventListener("click", function () {
    var btn = this;
    btn.disabled = true; btn.textContent = "Locking…";
    FinanceCrypto.encryptJSON(data, $("pw1").value).then(function (text) {
      var blob = new Blob([text], { type: "application/octet-stream" });
      var a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = "data.enc";
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(function () { URL.revokeObjectURL(a.href); }, 5000);
      $("done").classList.remove("hidden");
    }).catch(function (e) {
      $("err").textContent = "Something went wrong: " + (e && e.message ? e.message : e);
    }).then(function () { btn.textContent = "Make data.enc"; check(); });
  });
})();
