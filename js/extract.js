/* Reads the finance planner workbook (already-calculated values) and returns
   the small set of numbers the dashboard shows. Works in the browser and in Node.
   Everything is found by its label text, so moving rows around in the workbook
   does not break it. */
(function (root) {
  "use strict";

  function grid(wb, name) {
    var ws = wb.Sheets[name];
    if (!ws) throw new Error('The workbook has no "' + name + '" sheet. Is this the finance planner file?');
    return (root.XLSX_LIB || root.XLSX).utils.sheet_to_json(ws, { header: 1, raw: true, defval: null, blankrows: true });
  }
  function norm(v) { return v == null ? "" : String(v).trim().toLowerCase(); }
  function num(v) { return typeof v === "number" && isFinite(v) ? v : (v == null || v === "" ? null : (isFinite(+v) ? +v : null)); }
  function iso(v) {
    if (v instanceof Date && !isNaN(v)) {
      // SheetJS gives local-midnight dates; keep the calendar day
      var d = new Date(v.getTime() + 12 * 3600 * 1000);
      return d.getUTCFullYear() + "-" + String(d.getUTCMonth() + 1).padStart(2, "0") + "-" + String(d.getUTCDate()).padStart(2, "0");
    }
    return null;
  }
  // first row index whose cell in column `col` starts with `label`
  function rowOf(g, col, label, exact) {
    var l = norm(label);
    for (var r = 0; r < g.length; r++) {
      if (!g[r]) continue;
      var c = norm(g[r][col]);
      if (exact ? c === l : c.indexOf(l) === 0) return r;
    }
    return -1;
  }
  // value beside the first matching label that actually has a value
  function val(g, col, label, valCol, exact) {
    var l = norm(label);
    for (var r = 0; r < g.length; r++) {
      if (!g[r]) continue;
      var c = norm(g[r][col]);
      if ((exact ? c === l : c.indexOf(l) === 0) && g[r][valCol] != null && g[r][valCol] !== "") return g[r][valCol];
    }
    return null;
  }

  function extract(wb) {
    var A = 0, B = 1, C = 2, D = 3;
    var out = { version: 1, generated: new Date().toISOString() };

    // ---------- Dashboard sheet: health checks ----------
    var dash = grid(wb, "Dashboard");
    out.asOfText = (dash[2] && dash[2][0]) || "";
    var health = [], section = null;
    var start = rowOf(dash, A, "Metric");
    for (var r = start + 1; r < dash.length; r++) {
      var row = dash[r] || [];
      var label = row[A];
      if (!label) continue;
      if (norm(label) === "your goals") break;
      if (row[B] == null && row[C] == null && row[D] == null) { section = String(label); continue; }
      health.push({ section: section, metric: String(label), value: row[B], benchmark: row[C], status: row[D] == null ? "" : String(row[D]) });
    }
    out.health = health;
    function h(label) {
      for (var i = 0; i < health.length; i++) if (norm(health[i].metric).indexOf(norm(label)) === 0) return health[i];
      return null;
    }
    function hv(label) { var x = h(label); return x ? num(x.value) : null; }

    // ---------- Profile ----------
    var prof = grid(wb, "Profile");
    out.person = {
      name: val(prof, B, "Name", C) || "",
      age: num(val(prof, B, "Current age", C)),
      retireAge: num(val(prof, B, "Planned retirement age", C)),
      lastUntil: num(val(prof, B, "Plan money to last until age", C))
    };

    // ---------- Bank Tally ----------
    var bt = grid(wb, "Bank Tally");
    out.bank = {
      balance: num(val(bt, B, "BANK BALANCE NOW", C)),
      upTo: iso(val(bt, B, "Up to your last entry", C)),
      opening: num(val(bt, B, "Opening balance", C)),
      openingDate: iso(val(bt, B, "...at the END of this date", C)),
      salaryIn: num(val(bt, B, "+ Salary credited", C)),
      otherIn: num(val(bt, B, "+ Other income", C)),
      spending: num(val(bt, B, "- Spending", C)),
      invested: num(val(bt, B, "- Invested", C)),
      otherSpend: num(val(bt, B, "- Other expenses", C)),
      transfersIn: num(val(bt, B, "+ Transfers in", C)),
      transfersOut: num(val(bt, B, "- Transfers out", C))
    };
    var months = [];
    var mh = rowOf(bt, B, "Month");
    if (mh >= 0) {
      for (var r2 = mh + 1; r2 < bt.length; r2++) {
        var m = bt[r2] || [];
        var md = iso(m[B]);
        if (!md) break;
        months.push({
          month: md.slice(0, 7), opening: num(m[2]), salary: num(m[3]), otherIncome: num(m[4]),
          needs: num(m[5]), wants: num(m[6]), invested: num(m[7]), otherSpend: num(m[8]),
          transfers: num(m[9]), closing: num(m[10])
        });
      }
    }
    // keep months up to the latest of: last entry, budget month, today
    var now = new Date(), cut = now.getFullYear() + "-" + String(now.getMonth() + 1).padStart(2, "0");
    if (out.bank.upTo && out.bank.upTo.slice(0, 7) > cut) cut = out.bank.upTo.slice(0, 7);
    out.months = months.filter(function (m) { return m.month <= cut; });

    // ---------- Budget ----------
    var bu = grid(wb, "Budget");
    var budget = { month: iso(val(bu, B, "Month to review", C)), income: num(val(bu, A, "Total income", C)), rows: [] };
    var bh = rowOf(bu, A, "Category");
    for (var r3 = bh + 1; bh >= 0 && r3 < bu.length; r3++) {
      var b = bu[r3] || [];
      if (norm(b[A]).indexOf("total outflow") === 0) {
        budget.totalBudget = num(b[C]); budget.totalActual = num(b[D]); break;
      }
      if (!b[A]) continue;
      budget.rows.push({ category: String(b[A]), type: b[B] ? String(b[B]) : "", budget: num(b[C]) || 0, actual: num(b[D]) || 0 });
    }
    var split = [];
    var sh = rowOf(bu, 7, "Type");
    for (var r4 = sh + 1; sh >= 0 && r4 < sh + 4; r4++) {
      var s = bu[r4] || [];
      if (!s[7]) continue;
      split.push({ type: String(s[7]), budget: num(s[8]), actual: num(s[9]), guideline: num(s[12]), status: s[13] ? String(s[13]) : "" });
    }
    budget.split = split;
    out.budget = budget;

    // ---------- Goals ----------
    var go = grid(wb, "Goals");
    var gh = rowOf(go, A, "Goal");
    var hdr = go[gh] || [];
    function gcol(name) { for (var i = 0; i < hdr.length; i++) if (norm(hdr[i]).indexOf(norm(name)) === 0) return i; return -1; }
    var gc = {
      pri: gcol("Priority"), cost: gcol("Cost in today"), years: gcol("Years away"), fut: gcol("Future cost"),
      saved: gcol("Saved so far"), grows: gcol("Saved grows to"), sipNow: gcol("SIP running now"),
      inst: gcol("Suggested instrument"), status: gcol("Status"), fromSip: gcol("From current SIP"), newSip: gcol("New SIP to start")
    };
    var goals = [];
    for (var r5 = gh + 1; gh >= 0 && r5 < go.length; r5++) {
      var g = go[r5] || [];
      if (norm(g[A]) === "total") break;
      if (!g[A]) continue;
      goals.push({
        name: String(g[A]), priority: g[gc.pri] || "", costToday: num(g[gc.cost]), years: num(g[gc.years]),
        futureCost: num(g[gc.fut]), saved: num(g[gc.saved]) || 0, savedGrowsTo: num(g[gc.grows]) || 0,
        sipNow: (num(g[gc.sipNow]) || 0) + (num(g[gc.fromSip]) || 0), newSip: num(g[gc.newSip]) || 0,
        keepIn: g[gc.inst] || "", status: g[gc.status] || ""
      });
    }
    out.goals = goals;

    // ---------- Emergency fund ----------
    var em = grid(wb, "Emergency & Insurance");
    out.emergency = {
      target: num(val(em, A, "Target emergency fund", B)),
      have: num(val(em, A, "Emergency money available", B)),
      monthsCovered: num(val(em, A, "Months covered", B)),
      monthsTargeted: num(val(em, A, "Months of cover targeted", B)),
      gap: num(val(em, A, "Gap to target", B)),
      leftover: num(val(em, A, "Monthly leftover added", B)),
      monthsToTarget: val(em, A, "Months to reach target", B),
      status: val(em, A, "Status", B) || ""
    };

    // ---------- Net worth ----------
    var nw = grid(wb, "Net Worth");
    var hist = [];
    var hh = rowOf(nw, 4, "Month");
    for (var r6 = hh + 1; hh >= 0 && r6 < nw.length; r6++) {
      var n = nw[r6] || [];
      var nd = iso(n[4]);
      if (!nd || num(n[5]) == null || norm(n[7]) === "sample") continue;
      hist.push({ month: nd.slice(0, 7), value: num(n[5]), note: n[7] ? String(n[7]) : "" });
    }
    var assets = [];
    var ah = rowOf(nw, A, "Asset");
    for (var r7 = ah + 1; ah >= 0 && r7 < nw.length; r7++) {
      var a = nw[r7] || [];
      if (norm(a[A]).indexOf("total assets") === 0) break;
      if (a[A] && num(a[C])) assets.push({ name: String(a[A]), value: num(a[C]) });
    }
    out.netWorth = {
      net: num(val(nw, A, "NET WORTH", C, true)),
      assets: num(val(nw, A, "Total assets", C)),
      liabilities: num(val(nw, A, "Total liabilities", C)),
      investable: num(val(nw, A, "Investable net worth", C)),
      breakdown: assets,
      history: hist
    };

    // ---------- Retirement (today's money) ----------
    var rp = h("Retirement corpus projected (today");
    out.retirement = {
      neededToday: hv("Retirement corpus needed (today"),
      projectedToday: hv("Retirement corpus projected (today"),
      status: rp ? rp.status : "",
      lastsUntil: h("Money lasts until age") ? h("Money lasts until age").value : null,
      extraSip: hv("Extra retirement SIP needed")
    };

    // ---------- Cash flow ----------
    out.cashflow = {
      income: hv("Monthly income"),
      plannedSpend: hv("Planned spending"),
      actualSpend: hv("Actual spending this month"),
      savingsRate: hv("Savings rate"),
      leftover: hv("Left over after spending"),
      sips: hv("Monthly SIPs")
    };

    // ---------- My Plan sentences ----------
    var mp = grid(wb, "My Plan");
    var plan = [], last = null;
    for (var r8 = 3; r8 < mp.length; r8++) {
      var p = mp[r8] || [];
      var t = p[2];
      if (!t) continue;
      t = String(t);
      if (norm(t).indexOf("estimates use") === 0) break;
      if (p[1]) { last = { title: String(p[1]), text: [t] }; plan.push(last); }
      else if (last) last.text.push(t);
    }
    out.plan = plan;

    // sanity: an unsaved/uncalculated workbook has no values
    if (out.netWorth.net == null && out.bank.balance == null) {
      throw new Error("The file has no calculated numbers. Open it in Excel, save it once, then try again.");
    }
    return out;
  }

  var api = { extract: extract };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.FinanceExtract = api;
})(typeof globalThis !== "undefined" ? globalThis : this);
