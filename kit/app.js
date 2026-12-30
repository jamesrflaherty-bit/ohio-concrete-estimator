/* The form for the fence, roof, septic and remodel estimators. The questions, prices and drawings come from
   that folder's trade.js (TRADE) and config.json; everything here is the same for every trade.
   Kept in step with the concrete estimator in ../index.html, which has its own copy. */
(function () {
  "use strict";
  var $app = document.getElementById("app"), T = TRADE, cfg = null;
  var LABELS = T.steps.map(function (s) { return s.name; }).concat("Contact");

  // Simple line icons (inline SVG, inherit text color).
  function svg(paths, extra) {
    return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"' + (extra || "") + ">" + paths + "</svg>";
  }
  var ICON = {
    check: svg('<path d="M5 12.5l4.2 4.2L19 7"/>', ' stroke-width="2.6"'),
    shield: svg('<path d="M12 3l7.5 3v5.5c0 4.6-3.2 8.4-7.5 9.5-4.3-1.1-7.5-4.9-7.5-9.5V6z"/><path d="M8.8 12.2l2.2 2.2 4.3-4.4"/>'),
    pin: svg('<path d="M12 21s-6.5-5.6-6.5-11a6.5 6.5 0 0 1 13 0c0 5.4-6.5 11-6.5 11z"/><circle cx="12" cy="10" r="2.4"/>'),
    handshake: svg('<path d="M8 12.5l2.6 2.6a1.6 1.6 0 0 0 2.3 0l4.6-4.6"/><circle cx="12" cy="12" r="9"/>'),
    phone: svg('<path d="M5 4h3.5l1.7 4.3-2.2 1.3a10.5 10.5 0 0 0 6.4 6.4l1.3-2.2L20 15.5V19a1.8 1.8 0 0 1-2 1.8A16 16 0 0 1 3.2 6 1.8 1.8 0 0 1 5 4z"/>'),
    camera: svg('<path d="M4 8h3l1.6-2.5h6.8L17 8h3a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1z"/><circle cx="12" cy="13" r="3.5"/>'),
    calendar: svg('<rect x="3.5" y="5" width="17" height="15.5" rx="2"/><path d="M3.5 10h17M8 3v4M16 3v4"/>'),
    info: svg('<circle cx="12" cy="12" r="9"/><path d="M12 11v5.500M12 7.500v.2"/>'),
    doc: svg('<path d="M7 3h7l4 4v14H7z"/><path d="M14 3v4h4M9.5 12h6M9.5 15.5h6"/>')
  };
  var embedded = window.parent !== window;
  if (embedded) document.documentElement.classList.add("embedded");
  DW.mount(T.patterns ? T.patterns() : "");

  var state = {
    step: 0,
    a: {}, // answers, by question id
    contact: { name: "", phone: "", email: "", address: "" },
    hp: "", smsConsent: false,
    photos: [], // { blob, name, url }
    errors: {}, sending: false, sendError: "", failures: 0,
    estimate: null, ref: "", leadText: "",
    visit: "idle" // idle | sending | done | error
  };

  // ---------- helpers ----------
  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; });
  }
  function telHref(p) { return "tel:" + String(p).replace(/[^\d+]/g, ""); }
  // Leads can go to a form service (lead.endpoint), a lead hub (lead.hubEndpoint), or both.
  function isLive() { var L = (cfg && cfg.lead) || {}; return !!(L.endpoint || L.hubEndpoint); }
  function digits(s) { return String(s || "").replace(/\D/g, ""); }
  function makeRef() {
    var a = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789", s = "";
    var r = new Uint32Array(6);
    (window.crypto || {}).getRandomValues ? crypto.getRandomValues(r) : r.forEach(function (_, i) { r[i] = Math.random() * 1e9; });
    for (var i = 0; i < 6; i++) s += a[r[i] % a.length];
    return T.ref + "-" + s;
  }
  function label() { return cfg.projectTypes[state.a.ptype].label; }

  function notifyParent(extra) {
    if (!embedded) return;
    var msg = { type: T.id + "-estimator", height: Math.ceil(document.body.getBoundingClientRect().height) };
    for (var k in extra || {}) msg[k] = extra[k];
    try { window.parent.postMessage(msg, "*"); } catch (e) {}
  }

  // ---------- config ----------
  function configUrl() {
    var name = new URLSearchParams(location.search).get("config");
    // Only same-folder JSON filenames, so the URL can't point the page at someone else's prices.
    return name && /^[\w.-]+\.json$/.test(name) ? name : "config.json";
  }

  function loadConfig() {
    var inline = document.getElementById("estimator-config");
    if (inline && inline.textContent.trim()) {
      try { return Promise.resolve(JSON.parse(inline.textContent)); } catch (e) { return Promise.reject(new Error("The inline config is not valid JSON: " + e.message)); }
    }
    var url = configUrl();
    return fetch(url, { cache: "no-cache" }).then(function (r) {
      if (!r.ok) throw new Error("Couldn't load " + url + " (HTTP " + r.status + ").");
      return r.text();
    }).then(function (t) {
      try { return JSON.parse(t); } catch (e) { throw new Error(url + " is not valid JSON: " + e.message + ". Check for a missing comma or quote."); }
    });
  }

  function applyBranding() {
    var b = cfg.branding || {}, root = document.documentElement.style;
    // config.json key -> CSS variable. Colors must be 6-digit hex; radius like "3px".
    var BRAND_VARS = { primary: "--primary", primaryDark: "--primary-dark", accent: "--accent", accentInk: "--accent-ink",
      background: "--bg", card: "--surface", text: "--text", muted: "--muted", line: "--line", selected: "--select-bg" };
    Object.keys(BRAND_VARS).forEach(function (k) {
      if (typeof b[k] === "string" && /^#[0-9a-fA-F]{6}$/.test(b[k])) root.setProperty(BRAND_VARS[k], b[k]);
    });
    if (typeof b.radius === "string" && /^\d{1,2}px$/.test(b.radius)) { root.setProperty("--radius", b.radius); root.setProperty("--radius-sm", b.radius); }
    var biz = cfg.business;
    document.title = T.title + " | " + biz.name;
    var phone = biz.phone || "(000) 000-0000"; // placeholder when config has no phone
    document.getElementById("top").innerHTML =
      '<a class="brand" href="' + esc(biz.website || "#") + '" target="_top" rel="noopener">' +
      (biz.logoUrl ? '<img src="' + esc(biz.logoUrl) + '" alt="' + (biz.logoWithName ? "" : esc(biz.name)) + '">' : "") +
      (biz.logoUrl && !biz.logoWithName ? "" : '<span class="name">' + esc(biz.name) + "</span>") +
      "</a>" +
      '<a class="hdr-cta" href="' + esc(telHref(phone)) + '" aria-label="' + esc(T.phoneLabel) + ': ' + esc(phone) + '">' + ICON.phone +
      '<span class="t"><small>' + esc(T.phoneLabel) + '</small><b>' + esc(phone) + "</b></span></a>";
    document.getElementById("foot").innerHTML =
      '<div class="fn">' + esc(biz.name) + "</div>" +
      "<div>" + esc((cfg.business.serviceLine || "")) + (biz.phone ? ". Call " + '<a href="' + esc(telHref(biz.phone)) + '">' + esc(biz.phone) + "</a>" : "") + "</div>" +
      (biz.licenseLine ? "<div>" + esc(biz.licenseLine) + "</div>" : "") +
      '<div class="fine">' + esc("Estimates are ballpark ranges, not final quotes.") + "</div>";
    if (!isLive()) {
      document.getElementById("banner").innerHTML = '<span class="demo-pill" title="Set lead.endpoint in config.json to go live">Demo mode. Requests are not sent.</span>';
    }
  }

  // ---------- rendering ----------
  function render(opts) {
    var focusId = opts && opts.keepFocus && document.activeElement ? document.activeElement.id : null;
    var last = T.steps.length;
    $app.innerHTML = '<div class="split" data-step="' + state.step + '">' + (state.step === 0 && !embedded ? hero() : "") /* the host page has its own headline */ +
      '<div class="pane">' + pane() + '</div><div class="card">' + (state.step <= last ? stepper() : "") +
      (state.step < last ? questions() : state.step === last ? stepContact() : stepResult()) + "</div></div>";
    if (focusId) {
      var el = document.getElementById(focusId);
      if (el) { el.focus(); if (el.setSelectionRange && el.type === "text") { try { el.setSelectionRange(el.value.length, el.value.length); } catch (e) {} } }
    }
    models();
    requestAnimationFrame(function () { notifyParent(); });
  }
  function models() {
    if (!T.model) return;
    DW.model("pane", $app.querySelector(".pane"), T.model(cfg, state.a, state.step), pick);
    if (state.a.ptype) DW.model("inline", document.getElementById("inline-draw"), T.model(cfg, state.a, state.step), pick);
  }
  /** A tap on part of the picture: the trade says which answer it changes. */
  function pick(k) {
    var c = T.pick && T.pick(cfg, state.a, k, state.step);
    if (!c) return;
    state.a[c[0]] = c[1]; KE.settle(T, cfg, state.a); delete state.errors[c[0]];
    render({ keepFocus: true });
  }
  function pane() {
    var d = T.draw(cfg, state.a, state.step);
    return '<div class="art">' + d.svg + '</div><p class="cap"><b>' + esc(d.title) + "</b><span>" + esc(d.text) + "</span>" + (d.facts && d.facts.length ? '<span class="facts">' + d.facts.map(function (x) { return "<i><strong>" + esc(x[0]) + "</strong> " + esc(x[1]) + "</i>"; }).join(" ") + "</span>" : "") + "</p>";
  }
  function inlineDraw() { return state.a.ptype ? T.draw(cfg, state.a, state.step).svg : ""; }
  // Keep the drawing in step with the size boxes without rebuilding the form (which would close the phone keyboard).
  function redraw() {
    var p = $app.querySelector(".pane"), i = document.getElementById("inline-draw");
    if (p) p.innerHTML = pane();
    if (i) i.innerHTML = inlineDraw();
    models();
  }

  function hero() {
    var icons = [ICON.shield, ICON.pin, ICON.handshake];
    return '<section class="hero"><h1>' + esc(T.heroTitle) + "</h1><p>" + esc(T.heroSub) + '</p><ul class="trust">' +
      (cfg.business.trust || []).map(function (t, i) { return "<li>" + (icons[i] || ICON.check) + esc(t) + "</li>"; }).join("") + "</ul></section>";
  }

  function stepper() {
    var i = state.step;
    return '<ol class="stepper" aria-label="Progress: step ' + (i + 1) + " of " + LABELS.length + '">' + LABELS.map(function (label, k) {
      var st = k < i ? "done" : k === i ? "current" : "todo";
      return '<li class="' + st + '"' + (k === i ? ' aria-current="step"' : "") + '><span class="dot">' + (k < i ? ICON.check : k + 1) + '</span><span class="lbl">' + esc(label) + "</span>" +
        (k < i ? '<span class="sr"> (done)</span>' : "") + "</li>";
    }).join("") + "</ol>";
  }

  function err(key) { return state.errors[key] ? '<div class="err" id="err-' + esc(key.replace(/\W/g, "-")) + '">' + esc(state.errors[key]) + "</div>" : ""; }
  function invalid(key) { return state.errors[key] ? ' aria-invalid="true"' : ""; }

  function radioCards(name, bind, options, current, cols) {
    return '<div class="grid ' + (cols || "") + '">' + options.map(function (o) {
      var id = name + "-" + o.value;
      return '<label class="opt" for="' + id + '"><input type="radio" id="' + id + '" name="' + name + '" value="' + esc(o.value) + '" data-bind="' + bind + '" data-rerender="1"' + (String(current) === String(o.value) ? " checked" : "") + '><span class="box' + (o.icon ? " has-ico" : "") + '">' + (o.icon ? '<span class="ico">' + o.icon + "</span>" : "") + '<span class="txt"><span class="t">' + esc(o.label) + (o.tag ? '<span class="tag">' + esc(o.tag) + "</span>" : "") + "</span>" + (o.desc ? '<span class="d">' + esc(o.desc) + "</span>" : "") + "</span></span></label>";
    }).join("") + "</div>";
  }

  function segmented(name, bind, options, current) {
    return '<div class="seg">' + options.map(function (o) {
      var id = name + "-" + o.value;
      return '<label class="opt" for="' + id + '"><input type="radio" id="' + id + '" name="' + name + '" value="' + esc(o.value) + '" data-bind="' + bind + '" data-rerender="1"' + (String(current) === String(o.value) ? " checked" : "") + '><span class="box"><span class="t">' + esc(o.label) + "</span></span></label>";
    }).join("") + "</div>";
  }

  function input(id, bind, label, value, attrs, suffix) {
    var field = '<input id="' + id + '" data-bind="' + bind + '" value="' + esc(value) + '"' + invalid(bind) + " " + (attrs || 'type="text"') + ">";
    return '<div class="field"><label for="' + id + '">' + label + "</label>" + (suffix ? '<div class="suffix">' + field + "<span>" + esc(suffix) + "</span></div>" : field) + err(bind) + "</div>";
  }

  // The Continue button looks disabled until the step is complete. It stays clickable,
  // so a tap still explains what's missing (better for screen readers than a dead button).
  function blocker() {
    var e = validate(state.step), k = Object.keys(e);
    return k.length ? e[k[0]] : "";
  }
  function nav(nextLabel, nextAction) {
    var why = state.sending ? "" : blocker();
    var showHint = why && !Object.keys(state.errors).length;
    return '<div class="nav">' +
      (state.step > 0 ? '<button type="button" class="btn btn-ghost" data-action="back">Back</button>' : "") +
      '<p class="nav-hint" id="nav-hint"' + (showHint ? "" : " hidden") + ">" + esc(why) + "</p>" +
      '<button type="button" class="btn btn-primary" id="next-btn" data-action="' + (nextAction || "next") + '" aria-describedby="nav-hint"' +
      (why ? ' aria-disabled="true"' : "") + (state.sending ? " disabled" : "") + ">" +
      (state.sending ? '<span class="spinner" aria-hidden="true"></span> Sending…' : esc(nextLabel || "Continue")) + "</button></div>";
  }
  function updateNav() {
    var b = document.getElementById("next-btn"), h = document.getElementById("nav-hint");
    if (!b || state.sending) return;
    var why = blocker();
    if (why) b.setAttribute("aria-disabled", "true"); else b.removeAttribute("aria-disabled");
    if (h) { h.textContent = why; h.hidden = !why || Object.keys(state.errors).length > 0; }
  }

  // ---------- questions ----------
  function questions() {
    var s = T.steps[state.step], h = "<h2>" + esc(s.title) + '</h2><p class="lead">' + esc(s.lead) + "</p>";
    var list = KE.fields(T, cfg, state.a, state.step);
    // Until a project is picked, the first question is the only one that means anything.
    if (state.step === 0 && !state.a.ptype) list = list.slice(0, 1);
    list.forEach(function (f) {
      var hint = f.hint ? ' <span class="hint">' + esc(typeof f.hint === "function" ? f.hint(cfg, state.a) : f.hint) + "</span>" : "";
      h += "<fieldset><legend" + (f.id === "ptype" ? ' class="sr"' : "") + ">" + esc(f.label) + hint + "</legend>";
      if (f.type === "nums") {
        h += '<div class="grid grid-2">' + f.items.map(function (i) { return input("q-" + i.id, i.id, esc(i.label), state.a[i.id], 'type="text" inputmode="decimal" autocomplete="off"' + (i.placeholder ? ' placeholder="' + esc(i.placeholder) + '"' : ""), i.suffix); }).join("") + "</div>";
        if (f.total) h += '<div class="total-area" id="total-area">' + esc(f.total(state.a, cfg)) + "</div>";
        h += err(f.id);
      } else if (f.type === "checks") {
        h += '<div class="grid">' + KE.options(f, cfg, state.a).map(function (o) {
          return '<label class="opt" for="q-' + o.value + '"><input type="checkbox" id="q-' + o.value + '" data-bind="' + o.value + '" data-rerender="1"' + (state.a[o.value] ? " checked" : "") + '><span class="box"><span class="t">' + esc(o.label) + '</span><span class="d">' + esc(o.desc || "") + "</span></span></label>";
        }).join("") + "</div>";
      } else {
        h += (f.type === "seg" ? segmented : radioCards)("q-" + f.id, f.id, KE.options(f, cfg, state.a), state.a[f.id], f.cols) + err(f.id);
      }
      if (f.drawAfter) h += '<div class="inline-draw" id="inline-draw">' + inlineDraw() + "</div>";
      h += "</fieldset>";
    });
    if (state.step === T.steps.length - 1) h += where();
    return h + nav();
  }
  function where() {
    return '<fieldset><legend>ZIP code</legend><input id="zip" aria-label="ZIP code" data-bind="zip" value="' + esc(state.a.zip) + '" type="text" inputmode="numeric" autocomplete="postal-code" maxlength="5"' + invalid("zip") + ' style="max-width:160px">' + err("zip") + '<div id="zip-msg">' + zipMsg() + "</div></fieldset>" +
      "<fieldset><legend>" + esc(T.whenLabel) + "</legend>" + radioCards("timeline", "timeline", [{ value: "asap", label: "As soon as possible" }, { value: "1_3_months", label: "In 1–3 months" }, { value: "researching", label: "Just researching prices" }], state.a.timeline) + err("timeline") + "</fieldset>";
  }

  function zipMsg() {
    if (!/^\d{5}$/.test(state.a.zip)) return "";
    return KE.inServiceArea(cfg, state.a.zip) ? '<div class="okmsg">✓ We serve your area.</div>' : '<div class="warn">' + esc(cfg.serviceArea.outsideMessage || "That ZIP may be outside our service area.") + "</div>";
  }

  // Step 4: contact + photos (price is shown only after this is sent)
  function stepContact() {
    var c = state.contact, L = cfg.lead || {};
    // Only the form service takes photos, so don't ask for them when leads go to the hub alone.
    var photosOn = L.allowPhotos && !(L.hubEndpoint && !L.endpoint);
    var h = "<h2>Where should we send your estimate?</h2><p class=\"lead\">Your price range appears on the next screen. We'll also send a copy to " + esc(cfg.business.name) + " so they can follow up.</p>";
    h += input("c-name", "contact.name", "Full name", c.name, 'type="text" autocomplete="name"');
    h += input("c-phone", "contact.phone", "Phone", c.phone, 'type="tel" autocomplete="tel" inputmode="tel"');
    h += input("c-email", "contact.email", "Email", c.email, 'type="email" autocomplete="email" inputmode="email"');
    h += input("c-address", "contact.address", "Address", c.address, 'type="text" autocomplete="street-address" placeholder="Street address, city"');
    if (photosOn) {
      var max = L.maxPhotos || 4;
      h += '<div class="field"><span class="label">Photos <span class="hint">(optional, up to ' + max + ")</span></span>";
      h += '<div class="photos">' + state.photos.map(function (p, i) { return '<div class="thumb"><img src="' + p.url + '" alt="Photo ' + (i + 1) + '"><button type="button" aria-label="Remove photo ' + (i + 1) + '" data-action="remove-photo" data-i="' + i + '"><span aria-hidden="true">×</span></button></div>'; }).join("") + "</div>";
      if (state.photos.length < max) {
        h += '<label class="upload" style="margin-top:8px"><input type="file" id="photo-input" accept="image/*" multiple>' + ICON.camera + 'Add photos</label>';
      }
      h += err("photos") + "</div>";
    }
    h += '<input class="hp" tabindex="-1" autocomplete="off" aria-hidden="true" id="hp" data-bind="hp" value="">';
    // Texting needs its own unticked box: agreeing to be contacted isn't consent to automated texts.
    if (L.hubEndpoint && L.smsConsentText) {
      h += '<label class="sms-ok" for="sms-ok"><input type="checkbox" id="sms-ok" data-bind="smsConsent"' + (state.smsConsent ? " checked" : "") + "><span>" + esc(L.smsConsentText) + "</span></label>";
    }
    h += '<p class="hint">' + esc(L.consentText || "") + "</p>";
    if (state.sendError) h += '<div class="warn" role="alert">' + esc(state.sendError) + "</div>";
    return h + nav("See my estimate", "submit");
  }

  function stepResult() {
    var e = state.estimate, biz = cfg.business, L = cfg.lead || {};
    var first = esc(state.contact.name.trim().split(/\s+/)[0] || "");
    var h = '<div class="range-card" role="group" aria-label="Your ballpark estimate"><div class="k">Your ballpark estimate</div><div class="v"><span>' + KE.money(e.low) + "</span> – <span>" + KE.money(e.high) + '</span></div><p class="s">' + esc(label()) + (e.size ? ", " + esc(e.size) : "") + "</p></div>";
    if (state.failures > 0 && !state.leadSent) {
      h += '<div class="warn" style="margin-top:14px">We couldn\'t send your request automatically. Please call <a href="' + esc(telHref(biz.phone)) + '">' + esc(biz.phone) + "</a> and mention reference " + esc(state.ref) + ".</div>";
    } else {
      h += '<div class="confirm">' + ICON.check + "<span>Thanks" + (first ? ", " + first : "") + "! " + esc(biz.name) + " has your request and will reach out soon.</span></div>";
    }
    if (e.outsideArea) h += '<div class="warn">' + esc(cfg.serviceArea.outsideMessage || "") + "</div>";

    h += '<div class="cta-box"><h3>' + esc(T.cta.title) + "</h3><p>" + esc(T.cta.text) + '</p><div class="stack">';
    if (state.visit === "done") h += '<div class="confirm" style="margin:0">' + ICON.check + "<span>Request sent. We'll call you within one business day to set a time.</span></div>";
    else if (L.bookingUrl) h += '<a class="btn btn-accent" href="' + esc(L.bookingUrl) + '" target="_blank" rel="noopener">' + ICON.calendar + esc(T.cta.button) + "</a>";
    else {
      h += '<button type="button" class="btn btn-accent" data-action="visit"' + (state.visit === "sending" ? " disabled" : "") + ">" + (state.visit === "sending" ? "Sending…" : ICON.calendar + esc(T.cta.button)) + "</button>";
      if (state.visit === "error") h += '<div class="err">Couldn\'t send that. Please call us instead.</div>';
    }
    h += '<a class="btn btn-ghost" href="' + esc(telHref(biz.phone)) + '">' + ICON.phone + "Call " + esc(biz.phone) + "</a></div></div>";

    h += DW.tiers(cfg, e, KE.money);
    h += '<div class="factors"><h3>What affects your price</h3><ul>' + T.factors.map(function (f) { return "<li>" + ICON.info + "<span><b>" + esc(f[0]) + ".</b> " + esc(f[1]) + "</span></li>"; }).join("") + "</ul></div>";
    h += '<details class="breakdown" open><summary>How we got this range</summary><table class="lines"><tbody>';
    e.lines.forEach(function (l) { h += "<tr><td>" + esc(l.label) + (l.detail ? '<span class="detail">' + esc(l.detail) + "</span>" : "") + "</td><td>" + (l.amount > 0.5 ? "≈ " + KE.money(l.amount) : "Included") + "</td></tr>"; });
    h += '<tr class="total"><td>Estimated range</td><td>' + KE.money(e.low) + " – " + KE.money(e.high) + "</td></tr></tbody></table>";
    if (e.notes.length) h += '<div style="margin-top:12px">' + e.notes.map(function (n) { return '<p class="note">' + esc(n) + "</p>"; }).join("") + "</div>";
    h += '</details><p class="disclaimer"><strong>This is an estimate only, not a quote or contract.</strong> ' + esc(T.disclaimer) + "</p>";
    h += '<p class="ref">Reference ' + esc(state.ref) + '. <button type="button" class="linkbtn" data-action="restart">Start a new estimate</button></p>';
    if (!isLive() && state.leadText) h += '<details class="demo"><summary>Demo mode: see the email ' + esc(biz.name) + " would receive</summary><pre>" + esc(state.leadText) + "</pre></details>";
    return h;
  }

  // ---------- validation ----------
  function validate(step) {
    if (step < T.steps.length) {
      var e = KE.check(T, cfg, state.a, step);
      if (step === 0 && !state.a.ptype) return { ptype: e.ptype };
      if (step === T.steps.length - 1) {
        if (!/^\d{5}$/.test(state.a.zip)) e.zip = "Enter a 5-digit ZIP code.";
        if (!state.a.timeline) e.timeline = "Pick one.";
      }
      return e;
    }
    var x = {}, c = state.contact;
    if (c.name.trim().length < 2) x["contact.name"] = "Enter your name.";
    if (digits(c.phone).replace(/^1(?=\d{10}$)/, "").length !== 10) x["contact.phone"] = "Enter a 10-digit phone number.";
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(c.email.trim())) x["contact.email"] = "Enter a valid email.";
    if (c.address.trim().length < 5) x["contact.address"] = "Enter the address.";
    return x;
  }

  function go(step) {
    state.step = step;
    state.errors = {};
    render();
    window.scrollTo(0, 0);
    notifyParent({ scrollToTop: true });
    var h = $app.querySelector("h1, h2");
    if (h) { h.setAttribute("tabindex", "-1"); h.focus({ preventScroll: true }); }
  }

  function next() {
    var e = validate(state.step);
    state.errors = e;
    if (Object.keys(e).length) {
      render();
      var bad = $app.querySelector('[aria-invalid="true"], .err');
      if (bad) { bad.scrollIntoView({ block: "center", behavior: "smooth" }); if (bad.focus) bad.focus({ preventScroll: true }); }
      return;
    }
    go(state.step + 1);
  }

  // ---------- sending ----------
  function pageUrl() {
    // Only origin + path: never pass along query strings, which can carry tracking or personal data.
    try { var u = new URL(document.referrer || location.href); return u.origin + u.pathname; } catch (e) { return ""; }
  }

  function post(fields, withPhotos, kind, est) {
    var L = cfg.lead || {};
    if (!isLive()) return new Promise(function (res) { setTimeout(function () { res(true); }, 500); }); // demo mode
    var hub = L.hubEndpoint ? postHub(kind, est) : null;
    if (!L.endpoint) return hub;
    var form = postForm(fields, withPhotos);
    if (!hub) return form;
    // Both are set: the homeowner is told it worked if either one got the lead.
    return Promise.all([form, hub]).then(function (r) { return r[0] || r[1]; });
  }

  // Same lead as JSON to the lead hub (dashboard, instant text to the owner, follow-ups).
  // Photos are not sent here; they only go to the form service.
  function postHub(kind, est) {
    var L = cfg.lead, c = state.contact;
    var body = {
      kind: kind,
      contact: { name: c.name.trim().slice(0, 120), email: c.email.trim(), phone: c.phone, address: c.address.trim().slice(0, 200), zip: state.a.zip },
      smsConsent: !!(state.smsConsent && L.smsConsentText),
      smsConsentText: state.smsConsent ? L.smsConsentText || "" : "",
      estimate: {
        ref: state.ref, project: label(), low: est.low, high: est.high, summary: state.leadText.slice(0, 8000),
        timeline: KE.TIMELINE[state.a.timeline] || "",
        outsideServiceArea: !!est.outsideArea
      },
      pageUrl: pageUrl(),
      website: state.hp
    };
    var ctl = "AbortController" in window ? new AbortController() : null;
    var timer = ctl ? setTimeout(function () { ctl.abort(); }, 15000) : null;
    return fetch(L.hubEndpoint, { method: "POST", body: JSON.stringify(body), headers: { "Content-Type": "application/json" }, signal: ctl ? ctl.signal : undefined })
      .then(function (r) { if (timer) clearTimeout(timer); return r.ok; })
      .catch(function () { if (timer) clearTimeout(timer); return false; });
  }

  function postForm(fields, withPhotos) {
    var L = cfg.lead;
    var fd = new FormData();
    Object.keys(fields).forEach(function (k) { fd.append(k, fields[k]); });
    if (withPhotos) state.photos.forEach(function (p, i) { fd.append("photo" + (i + 1), p.blob, p.name); });
    var ctl = "AbortController" in window ? new AbortController() : null;
    var timer = ctl ? setTimeout(function () { ctl.abort(); }, 30000) : null;
    return fetch(L.endpoint, { method: "POST", body: fd, headers: { Accept: "application/json" }, signal: ctl ? ctl.signal : undefined })
      .then(function (r) { if (timer) clearTimeout(timer); return r.ok; })
      .catch(function () { if (timer) clearTimeout(timer); return false; });
  }

  function submit() {
    var e = validate(T.steps.length);
    state.errors = e;
    if (Object.keys(e).length) { render(); return; }
    if (state.hp) { state.estimate = KE.estimate(T, cfg, state.a); go(T.steps.length + 1); return; } // bot: show nothing useful, send nothing
    var est = KE.estimate(T, cfg, state.a);
    state.ref = state.ref || makeRef();
    var c = state.contact;
    var text = KE.leadText(T, cfg, state.a, est, c, {
      ref: state.ref, when: new Date().toLocaleString("en-US"), page: pageUrl(), photos: state.photos.length
    });
    state.leadText = text;
    state.sending = true;
    state.sendError = "";
    render();
    var L = cfg.lead || {};
    post({
      _subject: (L.subjectPrefix || "New estimate request") + ": " + label() + ", " + KE.money(est.low) + "-" + KE.money(est.high) + " (" + c.name + ")",
      name: c.name, email: c.email, phone: c.phone, address: c.address, zip: state.a.zip,
      project: label(), estimate_range: KE.money(est.low) + " - " + KE.money(est.high),
      reference: state.ref, outside_service_area: est.outsideArea ? "YES" : "no",
      message: text, _gotcha: ""
    }, !!L.allowPhotos, "estimate", est).then(function (ok) {
      state.sending = false;
      if (ok) {
        state.leadSent = true;
        state.estimate = est;
        go(T.steps.length + 1);
      } else {
        state.failures++;
        if (state.failures >= 2) { state.estimate = est; go(T.steps.length + 1); return; } // don't strand the homeowner
        state.sendError = "We couldn't send that. Check your connection and tap the button again.";
        render();
      }
    });
  }

  function requestVisit() {
    state.visit = "sending";
    render();
    var c = state.contact;
    post({
      _subject: "Visit requested: " + c.name + " (" + state.ref + ")",
      name: c.name, email: c.email, phone: c.phone, address: c.address, reference: state.ref,
      message: c.name + " asked for a visit.\nPhone: " + c.phone + "\nAddress: " + c.address + "\nReference: " + state.ref + " (see the earlier estimate email for details)",
      _gotcha: ""
    }, false, "visit", state.estimate).then(function (ok) { state.visit = ok ? "done" : "error"; render(); });
  }

  // ---------- photos ----------
  function shrink(file) {
    // Phone photos are often 4-8 MB; resize to keep uploads fast and under form-service limits.
    return new Promise(function (resolve) {
      var img = new Image(), url = URL.createObjectURL(file);
      img.onload = function () {
        var max = 1600, s = Math.min(1, max / Math.max(img.width, img.height));
        var cv = document.createElement("canvas");
        cv.width = Math.round(img.width * s); cv.height = Math.round(img.height * s);
        cv.getContext("2d").drawImage(img, 0, 0, cv.width, cv.height);
        cv.toBlob(function (b) {
          URL.revokeObjectURL(url);
          resolve(b ? { blob: b, name: file.name.replace(/\.\w+$/, "") + ".jpg" } : { blob: file, name: file.name });
        }, "image/jpeg", 0.82);
      };
      img.onerror = function () { URL.revokeObjectURL(url); resolve({ blob: file, name: file.name }); };
      img.src = url;
    });
  }

  function addPhotos(files) {
    var max = (cfg.lead && cfg.lead.maxPhotos) || 4;
    var list = Array.prototype.slice.call(files).filter(function (f) { return /^image\//.test(f.type) || /\.(heic|heif)$/i.test(f.name); });
    list = list.slice(0, Math.max(0, max - state.photos.length));
    Promise.all(list.map(shrink)).then(function (out) {
      out.forEach(function (p) {
        if (p.blob.size > 10 * 1024 * 1024) { state.errors.photos = "One photo was too large (over 10 MB) and was skipped."; return; }
        p.url = URL.createObjectURL(p.blob);
        state.photos.push(p);
      });
      render();
    });
  }

  // ---------- events ----------
  function onInput(ev) {
    var el = ev.target, bind = el.getAttribute("data-bind");
    if (!bind) return;
    var v = el.type === "checkbox" ? el.checked : el.value;
    if (bind === "hp" || bind === "smsConsent") state[bind] = v;
    else if (bind.indexOf("contact.") === 0) state.contact[bind.slice(8)] = v;
    else { state.a[bind] = v; KE.settle(T, cfg, state.a); }
    delete state.errors[bind];
    if (el.getAttribute("data-rerender")) { render({ keepFocus: true }); return; }
    // Live bits that don't need a full re-render (keeps the keyboard open on phones).
    if (state.step < T.steps.length) {
      KE.fields(T, cfg, state.a, state.step).forEach(function (f) { var t = document.getElementById("total-area"); if (f.total && t) t.textContent = f.total(state.a, cfg); });
      if (bind === "zip") document.getElementById("zip-msg").innerHTML = zipMsg(); else redraw();
    }
    updateNav();
  }

  function onClick(ev) {
    var b = ev.target.closest("[data-action]");
    if (!b) return;
    var a = b.getAttribute("data-action"), i = Number(b.getAttribute("data-i"));
    if (a === "next") next();
    else if (a === "back") go(state.step - 1);
    else if (a === "submit") submit();
    else if (a === "visit") requestVisit();
    else if (a === "restart") { state.estimate = null; state.ref = ""; state.leadSent = false; state.failures = 0; state.visit = "idle"; state.photos = []; go(0); }
    else if (a === "remove-photo") { URL.revokeObjectURL(state.photos[i].url); state.photos.splice(i, 1); render(); }
  }

  $app.addEventListener("input", function (ev) {
    if (ev.target.type === "radio" || ev.target.type === "checkbox") return; // handled on "change"
    onInput(ev);
  });
  $app.addEventListener("change", function (ev) {
    if (ev.target.id === "photo-input") { addPhotos(ev.target.files); ev.target.value = ""; return; }
    if (ev.target.type === "radio" || ev.target.type === "checkbox") onInput(ev);
  });
  $app.addEventListener("click", onClick);
  $app.addEventListener("keydown", function (ev) {
    // Enter in a text field moves forward instead of doing nothing.
    if (ev.key === "Enter" && ev.target.tagName === "INPUT" && /text|tel|email|number/.test(ev.target.type)) {
      ev.preventDefault();
      if (state.step === T.steps.length) submit(); else if (state.step < T.steps.length) next();
    }
  });
  if (embedded && "ResizeObserver" in window) new ResizeObserver(function () { notifyParent(); }).observe(document.body);

  // ---------- boot ----------
  loadConfig().then(function (c) {
    var problems = KE.validateConfig(T, c);
    if (problems.length) throw new Error("config.json has problems:<ul><li>" + problems.map(esc).join("</li><li>") + "</li></ul>");
    cfg = c;
    state.a = KE.defaults(T, cfg);
    // The summary below the form is built from config.json. Hide it inside other sites
    // and when a different contractor's file is loaded, where it would be wrong.
    var about = document.getElementById("about");
    if (about && (embedded || configUrl() !== "config.json")) about.remove();
    applyBranding();
    render();
  }).catch(function (e) {
    var fileHint = location.protocol === "file:" ? "<p>You opened this file directly from your computer, so the browser blocked it from reading <code>config.json</code>. Run a local web server in this folder (for example <code>npx serve</code> or <code>python3 -m http.server</code>) and open the address it prints.</p>" : "";
    $app.innerHTML = '<div class="config-error"><strong>The estimator couldn\'t start.</strong><p>' + (String(e.message).indexOf("<ul>") > -1 ? e.message : esc(e.message)) + "</p>" + fileHint + "</div>";
    notifyParent();
  });
})();
