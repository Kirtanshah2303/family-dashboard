/* Dashboard: unlocks data.enc with the password and draws the page. */
(function () {
  "use strict";
  var KEY = "fin-dash-pw";
  var $ = function (id) { return document.getElementById(id); };
  var encrypted = null;

  // ---------- formatting ----------
  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function inr(n) {
    if (n == null || isNaN(n)) return "—";
    var s = Math.round(Math.abs(n)).toLocaleString("en-IN");
    return (n < 0 ? "−₹" : "₹") + s;
  }
  function short(n) {
    if (n == null || isNaN(n)) return "—";
    var a = Math.abs(n), sign = n < 0 ? "−" : "";
    if (a >= 1e7) return sign + "₹" + (a / 1e7).toFixed(2).replace(/\.?0+$/, "") + " crore";
    if (a >= 1e5) return sign + "₹" + (a / 1e5).toFixed(1).replace(/\.0$/, "") + " lakh";
    return inr(n);
  }
  function pct(x) { return x == null || isNaN(x) ? "—" : Math.round(x * 100) + "%"; }
  var MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  function monthName(ym) { if (!ym) return ""; var p = ym.split("-"); return MON[+p[1] - 1] + " " + p[0]; }
  function dateName(iso) { if (!iso) return ""; var p = iso.split("-"); return +p[2] + " " + MON[+p[1] - 1] + " " + p[0]; }
  function clamp(x) { return Math.max(0, Math.min(1, x || 0)); }

  function status(s) {
    s = String(s || "").trim();
    if (!s || s === "—") return { cls: "neutral", label: "", detail: "" };
    var m = s.match(/^(OK|Watch|Action)\s*[:(]?\s*(.*?)\)?$/i);
    if (!m) return { cls: "neutral", label: s, detail: "" };
    var kind = m[1].toLowerCase();
    var map = { ok: ["good", "✓ Good"], watch: ["warn", "! Keep an eye"], action: ["bad", "! Needs action"] };
    return { cls: map[kind][0], label: map[kind][1], detail: m[2] || "" };
  }
  function pill(s) {
    var st = typeof s === "string" ? status(s) : s;
    if (!st.label) return "";
    return '<span class="pill ' + st.cls + '">' + esc(st.label) + "</span>";
  }
  function bar(frac, cls) {
    return '<div class="bar" role="img" aria-label="' + pct(frac) + '"><span class="' + (cls || "") + '" style="width:' + (clamp(frac) * 100).toFixed(1) + '%"></span></div>';
  }
  function card(id, title, sub, body, right) {
    return '<section class="card" id="' + id + '"><div class="head"><div><h2>' + esc(title) + "</h2>" +
      (sub ? '<div class="sub">' + sub + "</div>" : "") + "</div>" + (right || "") + "</div>" + body + "</section>";
  }

  // ---------- sections ----------
  function secBank(d) {
    var b = d.bank;
    return '<section class="card hero" id="bank"><div class="label">Money in the bank now</div>' +
      '<div class="big num">' + inr(b.balance) + "</div>" +
      '<div class="note">Up to the last entry on ' + esc(dateName(b.upTo)) + ".</div>" + alerts(d) + "</section>";
  }

  function alerts(d) {
    var n = { bad: 0, warn: 0, good: 0 };
    (d.health || []).forEach(function (h) { var c = status(h.status).cls; if (n[c] != null) n[c]++; });
    if (!n.bad && !n.warn && !n.good) return "";
    return '<div class="alerts"><a href="#health">' +
      (n.bad ? '<span class="pill bad">' + n.bad + " need action</span> " : "") +
      (n.warn ? '<span class="pill warn">' + n.warn + " to watch</span> " : "") +
      (n.good ? '<span class="pill good">' + n.good + " good</span>" : "") + "</a></div>";
  }

  function secMonth(d) {
    var ms = d.months || [];
    if (!ms.length) return "";
    var bm = d.budget && d.budget.month ? d.budget.month.slice(0, 7) : null;
    var cur = ms.filter(function (m) { return m.month === bm; })[0] || ms[ms.length - 1];
    var inn = (cur.salary || 0) + (cur.otherIncome || 0);
    var out = (cur.needs || 0) + (cur.wants || 0) + (cur.otherSpend || 0);
    var net = (cur.closing || 0) - (cur.opening || 0);
    var since = d.bank.openingDate && d.bank.openingDate.slice(0, 7) === cur.month ? " (counting from " + esc(dateName(d.bank.openingDate)) + ")" : "";
    var tiles = '<div class="tiles four">' +
      tile("Came in", inr(inn)) + tile("Spent", inr(out)) + tile("Invested", inr(cur.invested)) +
      tile("Change in bank", (net > 0 ? "+" : "") + inr(net)) + "</div>";
    var rows = ms.slice().reverse().map(function (m) {
      return "<tr><td>" + monthName(m.month) + '</td><td class="num">' + inr(m.opening) + '</td><td class="num">' +
        inr((m.salary || 0) + (m.otherIncome || 0)) + '</td><td class="num">' + inr((m.needs || 0) + (m.wants || 0) + (m.otherSpend || 0)) +
        '</td><td class="num">' + inr(m.invested) + '</td><td class="num">' + inr(m.closing) + "</td></tr>";
    }).join("");
    var table = '<details><summary>See every month</summary><div class="scroll-x"><table><thead><tr><th>Month</th><th>Start</th><th>In</th><th>Spent</th><th>Invested</th><th>End</th></tr></thead><tbody>' +
      rows + "</tbody></table></div></details>";
    return card("month", "This month: " + monthName(cur.month), "Money through your bank account" + since + ".", tiles + table);
  }
  function tile(k, v) { return '<div class="tile"><div class="k">' + esc(k) + '</div><div class="v num">' + v + "</div></div>"; }

  function secBudget(d) {
    var bu = d.budget;
    if (!bu || !bu.rows.length) return "";
    var groups = {}, order = [];
    bu.rows.forEach(function (r) {
      if (!r.budget && !r.actual) return;
      if (!groups[r.type]) { groups[r.type] = []; order.push(r.type); }
      groups[r.type].push(r);
    });
    var planned = 0, spent = 0;
    bu.rows.forEach(function (r) { if (r.type !== "Savings") { planned += r.budget; spent += r.actual; } });
    var gtitle = { Needs: "Needs (must pay)", Wants: "Wants (nice to have)", Savings: "Saving and investing" };
    var body = '<p style="margin:0 0 4px">Spent <b class="num">' + inr(spent) + '</b> of <b class="num">' + inr(planned) +
      "</b> planned for needs and wants. " + (spent > planned
        ? '<span class="over">Over by ' + inr(spent - planned) + ".</span>"
        : '<span class="under">' + inr(planned - spent) + " still free.</span>") + "</p>";
    order.forEach(function (t) {
      body += '<div class="group-title">' + esc(gtitle[t] || t) + "</div>";
      var idle = t === "Savings" ? [] : groups[t].filter(function (r) { return !r.actual; });
      groups[t].filter(function (r) { return t === "Savings" || r.actual; }).forEach(function (r) {
        var over = r.actual > r.budget;
        var frac = r.budget ? r.actual / r.budget : (r.actual ? 1 : 0);
        var note;
        if (t === "Savings") note = r.actual >= r.budget ? '<span class="under">Done</span>' : inr(r.budget - r.actual) + " still to put in";
        else note = over ? '<span class="over">Over by ' + inr(r.actual - r.budget) + "</span>" : inr(r.budget - r.actual) + " left";
        body += '<div class="row"><div class="line"><span class="name">' + esc(r.category) + '</span><span class="num">' +
          inr(r.actual) + ' <span class="meta">of ' + inr(r.budget) + "</span></span></div>" +
          bar(frac, over && t !== "Savings" ? "bad" : (t === "Savings" ? "good" : "")) + '<div class="meta">' + note + "</div></div>";
      });
      if (idle.length) {
        body += '<details><summary>' + idle.length + " more with nothing spent yet (" + inr(idle.reduce(function (s, r) { return s + r.budget; }, 0)) + " planned)</summary>" +
          idle.map(function (r) {
            return '<div class="row"><div class="line"><span>' + esc(r.category) + '</span><span class="num meta">' + inr(r.budget) + " planned</span></div></div>";
          }).join("") + "</details>";
      }
    });
    body += '<p class="meta" style="margin-top:10px">Spending comes from the phone app entries for this month.</p>';
    return card("budget", "Budget vs actual", esc(monthName(bu.month && bu.month.slice(0, 7))), body);
  }

  function secGoals(d) {
    var gs = d.goals || [];
    if (!gs.length) return "";
    var year = new Date().getFullYear();
    var totalNew = gs.reduce(function (s, g) { return s + (g.newSip || 0); }, 0);
    var body = gs.map(function (g) {
      var frac = g.futureCost ? g.saved / g.futureCost : 0;
      var todo = g.newSip > 0.5
        ? "<b>To do:</b> start a new SIP of <b class=\"num\">" + inr(g.newSip) + "</b> a month" + (g.keepIn ? ", in " + esc(g.keepIn) : "") + "."
        : "<b>No new SIP needed.</b>" + (g.keepIn ? " Keep it in " + esc(g.keepIn) + "." : "");
      if (g.sipNow > 0.5) todo += " Already putting in " + inr(g.sipNow) + " a month.";
      return '<div class="goal"><div class="line" style="display:flex;justify-content:space-between;gap:8px;align-items:baseline;flex-wrap:wrap"><span class="name" style="font-weight:600">' +
        esc(g.name) + "</span>" + pill(g.status) + "</div>" +
        '<div class="meta">' + short(g.costToday) + " in today's money · needed by " + (g.years != null ? (year + Math.round(g.years)) : "?") +
        " (" + short(g.futureCost) + " then)</div>" +
        bar(frac, "good") + '<div class="meta">Saved so far: ' + inr(g.saved) + " (" + pct(frac) + ")</div>" +
        '<div class="todo">' + todo + "</div></div>";
    }).join("");
    var sub = totalNew > 0.5 ? "New SIPs needed in total: <b class=\"num\">" + inr(totalNew) + "</b> a month." : "All goals are covered by current SIPs.";
    return card("goals", "Goals", sub, body);
  }

  function secEmergency(d) {
    var e = d.emergency;
    if (!e || e.target == null) return "";
    var frac = e.target ? e.have / e.target : 0;
    var done = e.have >= e.target;
    var body = '<div class="line" style="display:flex;justify-content:space-between"><b class="num">' + inr(e.have) +
      '</b><span class="meta num">goal ' + inr(e.target) + "</span></div>" + bar(frac, done ? "good" : (frac < 0.5 ? "bad" : "warn")) +
      '<p style="margin:6px 0 0">Covers <b>' + (e.monthsCovered != null ? e.monthsCovered.toFixed(1) : "—") + " months</b> of essentials (goal: " +
      esc(e.monthsTargeted) + " months). " +
      (done ? "Target reached: invest the monthly leftover now."
        : "Still " + short(e.gap) + " to go. Your leftover of " + inr(e.leftover) + " a month gets you there in about " + esc(e.monthsToTarget) + " months.") + "</p>";
    return card("emergency", "Emergency fund", "Cash kept aside for a job loss or hospital bill.", body, pill(e.status));
  }

  function secNetWorth(d) {
    var n = d.netWorth;
    if (!n || n.net == null) return "";
    var max = n.breakdown.reduce(function (m, a) { return Math.max(m, a.value); }, 0) || 1;
    var body = '<div class="big num" style="font-size:32px;font-weight:700">' + short(n.net) + "</div>" +
      '<p class="meta" style="margin:2px 0 8px">You own ' + short(n.assets) + " and owe " + short(n.liabilities) + ".</p>" +
      n.breakdown.map(function (a) {
        return '<div class="row"><div class="line"><span>' + esc(a.name) + '</span><span class="num">' + short(a.value) + "</span></div>" + bar(a.value / max) + "</div>";
      }).join("");
    if (n.history && n.history.length > 1) {
      body += '<details><summary>Net worth month by month</summary><table><thead><tr><th>Month</th><th>Net worth</th><th>Change</th></tr></thead><tbody>' +
        n.history.map(function (h, i) {
          var ch = i ? h.value - n.history[i - 1].value : null;
          return "<tr><td>" + monthName(h.month) + '</td><td class="num">' + short(h.value) + '</td><td class="num">' + (ch == null ? "" : (ch >= 0 ? "+" : "") + short(ch)) + "</td></tr>";
        }).join("") + "</tbody></table></details>";
    }
    return card("networth", "Net worth", "Everything owned minus loans.", body);
  }

  function secRetire(d) {
    var r = d.retirement, p = d.person || {};
    if (!r || r.neededToday == null) return "";
    var max = Math.max(r.neededToday || 0, r.projectedToday || 0) || 1;
    var ahead = r.projectedToday >= r.neededToday;
    var body =
      '<div class="row"><div class="line"><span>Needed by ' + esc(p.retireAge || "retirement") + '</span><b class="num">' + short(r.neededToday) + "</b></div>" + bar(r.neededToday / max, "") + "</div>" +
      '<div class="row"><div class="line"><span>On course to have</span><b class="num">' + short(r.projectedToday) + "</b></div>" + bar(r.projectedToday / max, ahead ? "good" : "bad") + "</div>" +
      '<p style="margin:8px 0 0">' + (ahead ? "On track. " : "Behind plan. ") +
      (r.extraSip > 0.5 ? "Invest " + inr(r.extraSip) + " more a month to catch up. " : "") +
      "Money lasts until age: <b>" + esc(r.lastsUntil) + "</b>.</p>" +
      '<p class="meta" style="margin:4px 0 0">Shown in today\'s money, so ₹1 crore here buys what ₹1 crore buys today.</p>';
    return card("retire", "Retirement", "Retire at " + esc(p.retireAge || "?") + ", in today's money.", body, pill(r.status));
  }

  function secPlan(d) {
    if (!d.plan || !d.plan.length) return "";
    var body = d.plan.map(function (p) {
      return '<div class="plan-item"><h3>' + esc(p.title) + "</h3>" + p.text.map(function (t) { return "<p>" + esc(t) + "</p>"; }).join("") + "</div>";
    }).join("");
    return card("plan", "What to do next", "The plan, in plain words.", body);
  }

  function fmtMetric(h) {
    var v = h.value, m = h.metric.toLowerCase();
    if (typeof v !== "number") return esc(v);
    if (/months/.test(m)) return v.toFixed(1) + " months";
    if (/rate|share|-to-|equity share/.test(m)) return pct(v);
    return short(v);
  }
  function secHealth(d) {
    var hs = (d.health || []).filter(function (h) { return status(h.status).label; });
    if (!hs.length) return "";
    var body = hs.map(function (h) {
      var st = status(h.status);
      return '<div class="row"><div class="line"><span class="name">' + esc(h.metric.replace(/\s*\(.*?\)\s*$/, "")) + '</span><span class="num">' + fmtMetric(h) + "</span></div>" +
        '<div class="line" style="display:flex;justify-content:space-between;gap:8px;margin-top:4px;flex-wrap:wrap">' + pill(st) +
        '<span class="meta">' + esc(st.detail) + (h.benchmark && h.benchmark !== "0" && st.cls !== "good" ? (st.detail ? " · " : "") + "aim: " + esc(h.benchmark) : "") + "</span></div></div>";
    }).join("");
    return card("health", "Health check", "Quick traffic lights from the planner.", body);
  }

  function render(d) {
    var name = d.person && d.person.name ? d.person.name + "'s money" : "Money at a glance";
    document.title = name;
    var html =
      '<header class="top"><div><h1>' + esc(name) + '</h1><div class="sub">' + esc(d.asOfText || "") +
      "</div></div><button id=\"lockBtn\" type=\"button\">Lock</button></header>" +
      '<nav class="jump"><a href="#month">This month</a><a href="#budget">Budget</a><a href="#goals">Goals</a><a href="#emergency">Emergency</a><a href="#networth">Net worth</a><a href="#retire">Retirement</a><a href="#plan">To do</a><a href="#health">Health</a></nav>' +
      secBank(d) + secMonth(d) + secBudget(d) + secGoals(d) + secEmergency(d) + secNetWorth(d) + secRetire(d) + secPlan(d) + secHealth(d) +
      '<p class="foot">Updated ' + esc(new Date(d.generated).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" })) +
      ". Read-only: change numbers in the Excel file.</p>";
    var app = $("app");
    app.innerHTML = html;
    $("lock").classList.add("hidden");
    app.classList.remove("hidden");
    $("lockBtn").addEventListener("click", function () {
      try { localStorage.removeItem(KEY); sessionStorage.removeItem(KEY); } catch (e) {}
      location.reload();
    });
  }

  // ---------- unlock ----------
  function load() {
    if (encrypted) return Promise.resolve(encrypted);
    return fetch("data.enc?t=" + Date.now(), { cache: "no-store" }).then(function (r) {
      if (!r.ok) throw new Error("no-data");
      return r.text();
    }).then(function (t) { encrypted = t; return t; });
  }
  function tryOpen(pw, remember) {
    return load().then(function (t) { return FinanceCrypto.decryptJSON(t, pw); }).then(function (data) {
      try {
        if (remember) localStorage.setItem(KEY, pw);
        sessionStorage.setItem(KEY, pw);
      } catch (e) {}
      render(data);
    });
  }
  function showError(e) {
    var msg = e && e.message === "wrong-password" ? "That password didn't work. Try again."
      : e && e.message === "no-data" ? "No data has been uploaded yet."
      : "Couldn't open the data. Check your internet and try again.";
    $("err").textContent = msg;
  }

  $("lockForm").addEventListener("submit", function (ev) {
    ev.preventDefault();
    var btn = $("openBtn");
    btn.disabled = true; btn.textContent = "Opening…"; $("err").textContent = "";
    tryOpen($("pw").value, $("remember").checked).catch(showError).then(function () {
      btn.disabled = false; btn.textContent = "Open";
    });
  });

  var saved = null;
  try { saved = sessionStorage.getItem(KEY) || localStorage.getItem(KEY); } catch (e) {}
  if (saved) {
    tryOpen(saved, !!localStorage.getItem(KEY)).catch(function (e) {
      try { localStorage.removeItem(KEY); sessionStorage.removeItem(KEY); } catch (x) {}
      if (e && e.message !== "wrong-password") showError(e);
    });
  }
})();
