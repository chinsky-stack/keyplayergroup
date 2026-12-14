/* Visitor tracking for keyplayergroup.com
   Load in <head> (no defer), on every page.

   HOW TO SWITCH A TOOL ON: paste its ID below and publish. A blank ID means that tool never loads.
   Every tool runs only after the visitor turns its category on in Privacy preferences (optional categories start off):
     analytics  -> Google Analytics 4, Microsoft Clarity, Vercel Web Analytics
     marketing  -> Google Ads, LinkedIn Insight Tag, Meta Pixel, Microsoft Advertising (UET)
   Global Privacy Control keeps marketing off. Nothing typed into a form is ever sent to these tools. */
(function () {
  "use strict";
  var CONFIG = {
    ga4: "",                 /* Google Analytics 4 measurement ID, e.g. G-XXXXXXXXXX */
    googleAds: "",           /* Google Ads tag ID, e.g. AW-123456789 */
    googleAdsLabels: {       /* Google Ads conversion labels (from each conversion action's tag) */
      lead: "", call: "", whatsapp: ""
    },
    linkedin: "",            /* LinkedIn Insight Tag partner ID, digits only */
    linkedinConversions: {   /* LinkedIn conversion IDs (Campaign Manager > Conversions), digits only */
      lead: "", whatsapp: "", email: ""
    },
    metaPixel: "",           /* Meta (Facebook / Instagram) Pixel ID, digits only */
    clarity: "",             /* Microsoft Clarity project ID */
    msUet: "",               /* Microsoft Advertising (Bing) UET tag ID, digits only */
    vercelAnalytics: false   /* true once Web Analytics is turned on in the Vercel project */
  };

  var TOOLS = [
    { key: "ga4", cat: "analytics", name: "Google Analytics" },
    { key: "clarity", cat: "analytics", name: "Microsoft Clarity" },
    { key: "vercelAnalytics", cat: "analytics", name: "Vercel Web Analytics" },
    { key: "googleAds", cat: "marketing", name: "Google Ads" },
    { key: "linkedin", cat: "marketing", name: "LinkedIn Insight Tag" },
    { key: "metaPixel", cat: "marketing", name: "Meta Pixel (Facebook and Instagram)" },
    { key: "msUet", cat: "marketing", name: "Microsoft Advertising" }
  ];
  /* Names of the tools switched on, by category, for the cookie settings panel. */
  var TOOLS_ON = window.KPGTrackingTools = { analytics: [], marketing: [] };
  TOOLS.forEach(function (t) { if (CONFIG[t.key]) TOOLS_ON[t.cat].push(t.name); });

  /* Browser cookies these tools set, deleted when their category is turned off. */
  var COOKIES = {
    analytics: [/^_ga/, /^_gid$/, /^_gat/, /^_clck$/, /^_clsk$/, /^CLID$/, /^MUID$/],
    marketing: [/^li_/, /^lidc$/, /^bcookie$/, /^_gcl_/, /^_fbp$/, /^_fbc$/, /^_ttp$/, /^_tt_/, /^ttcsid/, /^_uetsid$/, /^_uetvid$/, /^_uetmsclkid$/]
  };
  var loaded = {}, granted = { analytics: false, marketing: false };
  var w = window, d = document;

  function addScript(src, attrs) {
    var s = d.createElement("script"); s.async = true; s.src = src;
    if (attrs) Object.keys(attrs).forEach(function (k) { s.setAttribute(k, attrs[k]); });
    (d.head || d.documentElement).appendChild(s);
  }

  /* ---------- Google (Analytics 4 + Ads) with Consent Mode v2 ---------- */
  w.dataLayer = w.dataLayer || [];
  function gtag() { w.dataLayer.push(arguments); }
  w.gtag = w.gtag || gtag;
  var hasGoogle = !!(CONFIG.ga4 || CONFIG.googleAds);
  if (hasGoogle) {
    gtag("consent", "default", { ad_storage: "denied", ad_user_data: "denied", ad_personalization: "denied", analytics_storage: "denied", functionality_storage: "granted", security_storage: "granted", wait_for_update: 500 });
    gtag("set", "ads_data_redaction", true);
    gtag("set", "url_passthrough", false);
  }
  function google() {
    var a = granted.analytics, m = granted.marketing;
    if (!hasGoogle) return;
    gtag("consent", "update", { analytics_storage: a ? "granted" : "denied", ad_storage: m ? "granted" : "denied", ad_user_data: m ? "granted" : "denied", ad_personalization: m ? "granted" : "denied" });
    if (loaded.google || !((a && CONFIG.ga4) || (m && CONFIG.googleAds))) return;
    loaded.google = true;
    gtag("js", new Date());
    addScript("https://www.googletagmanager.com/gtag/js?id=" + encodeURIComponent(CONFIG.ga4 || CONFIG.googleAds));
    if (CONFIG.ga4) gtag("config", CONFIG.ga4, { allow_google_signals: m, allow_ad_personalization_signals: m });
    if (CONFIG.googleAds) gtag("config", CONFIG.googleAds);
  }

  /* ---------- Microsoft Clarity (heatmaps and session replay; form typing is masked) ---------- */
  function clarity() {
    if (!CONFIG.clarity || !granted.analytics || loaded.clarity) return;
    loaded.clarity = true;
    w.clarity = w.clarity || function () { (w.clarity.q = w.clarity.q || []).push(arguments); };
    addScript("https://www.clarity.ms/tag/" + encodeURIComponent(CONFIG.clarity));
    w.clarity("consentv2", { ad_Storage: granted.marketing ? "granted" : "denied", analytics_Storage: "granted" });
  }

  /* ---------- Vercel Web Analytics (no cookies) ---------- */
  function vercel() {
    if (!CONFIG.vercelAnalytics || !granted.analytics || loaded.vercel) return;
    loaded.vercel = true;
    w.va = w.va || function () { (w.vaq = w.vaq || []).push(arguments); };
    addScript("/_vercel/insights/script.js", { defer: "" });
  }

  /* ---------- Meta Pixel ---------- */
  function meta() {
    if (!CONFIG.metaPixel || !granted.marketing || loaded.meta) return;
    loaded.meta = true;
    if (!w.fbq) {
      var n = w.fbq = function () { n.callMethod ? n.callMethod.apply(n, arguments) : n.queue.push(arguments); };
      if (!w._fbq) w._fbq = n;
      n.push = n; n.loaded = true; n.version = "2.0"; n.queue = [];
      addScript("https://connect.facebook.net/en_US/fbevents.js");
    }
    w.fbq("set", "autoConfig", false, CONFIG.metaPixel);   /* no automatic form or button scraping */
    w.fbq("init", CONFIG.metaPixel);
    w.fbq("track", "PageView");
    var page = pageName();
    if (page) w.fbq("track", "ViewContent", { content_name: page, content_category: "Government contracting" });
  }

  /* ---------- LinkedIn Insight Tag ---------- */
  function linkedin() {
    if (!CONFIG.linkedin || !granted.marketing || loaded.linkedin) return;
    loaded.linkedin = true;
    w._linkedin_partner_id = CONFIG.linkedin;
    w._linkedin_data_partner_ids = w._linkedin_data_partner_ids || [];
    w._linkedin_data_partner_ids.push(CONFIG.linkedin);
    w.lintrk = w.lintrk || function (a, b) { w.lintrk.q.push([a, b]); }; w.lintrk.q = w.lintrk.q || [];
    addScript("https://snap.licdn.com/li.lms-analytics/insight.min.js");
  }

  /* ---------- Microsoft Advertising UET ---------- */
  function uet() {
    if (!CONFIG.msUet || !granted.marketing || loaded.uet) return;
    loaded.uet = true;
    w.uetq = w.uetq || [];
    w.uetq.push("consent", "default", { ad_storage: "granted" });
    var s = d.createElement("script"); s.async = true; s.src = "https://bat.bing.com/bat.js";
    s.onload = function () {
      try { var o = { ti: CONFIG.msUet, enableAutoSpaTracking: true }; o.q = w.uetq; w.uetq = new w.UET(o); w.uetq.push("pageLoad"); } catch (e) {}
    };
    (d.head || d.documentElement).appendChild(s);
  }

  function pageName() {
    var p = location.pathname.replace(/\.html$/, "").replace(/\/$/, "") || "/";
    return { "/": "Home", "/feedback": "Contact form", "/legal": "" }[p] || "";
  }

  /* ---------- Conversion events (no personal details are sent) ---------- */
  var EVENTS = {
    lead:     { ga: "generate_lead", meta: "Lead", ads: "lead", uet: "submit_lead_form", li: "lead" },
    phone:    { ga: "phone_click", meta: "Contact", ads: "call", uet: "contact", li: "" },
    whatsapp: { ga: "whatsapp_click", meta: "Contact", ads: "whatsapp", uet: "contact", li: "whatsapp" },
    email:    { ga: "email_click", meta: "Contact", ads: "", uet: "contact", li: "email" },
    verify:   { ga: "verify_click", meta: "", ads: "", uet: "", li: "" }
  };
  var lastFire = {};
  function fire(kind, params) {
    var e = EVENTS[kind]; if (!e) return;
    var now = Date.now(); if (lastFire[kind] && now - lastFire[kind] < 2000) return; lastFire[kind] = now;
    params = params || {};
    var p = { page: location.pathname }; Object.keys(params).forEach(function (k) { p[k] = String(params[k]).slice(0, 80); });
    if (granted.analytics && CONFIG.ga4) gtag("event", e.ga, p);
    if (!granted.marketing) return;
    if (CONFIG.googleAds && e.ads && CONFIG.googleAdsLabels[e.ads]) gtag("event", "conversion", { send_to: CONFIG.googleAds + "/" + CONFIG.googleAdsLabels[e.ads] });
    if (loaded.meta && e.meta) w.fbq("track", e.meta, { content_name: p.form || kind });
    if (loaded.uet && e.uet && w.uetq) w.uetq.push("event", e.uet, { event_label: p.form || kind });
    if (loaded.linkedin && e.li && CONFIG.linkedinConversions[e.li]) w.lintrk("track", { conversion_id: +CONFIG.linkedinConversions[e.li] });
    if (w.clarity && loaded.clarity) w.clarity("event", e.ga);
  }
  window.KPGTrack = { event: fire };

  /* Taps on WhatsApp, phone and email links. */
  d.addEventListener("click", function (ev) {
    var a = ev.target.closest && ev.target.closest("a[href]"); if (!a) return;
    var h = a.getAttribute("href") || "";
    if (/^tel:/i.test(h)) fire("phone", { link: a.textContent.trim() || "phone" });
    else if (/^mailto:/i.test(h)) fire("email", { link: "email" });
    else if (/(wa\.me|api\.whatsapp\.com|whatsapp:)/i.test(h)) fire("whatsapp", { link: a.getAttribute("aria-label") || "whatsapp" });
    else if (/(sam\.gov|search\.certifications\.sba\.gov|dsbs\.sba\.gov|veterans\.certify\.sba\.gov|myfloridamarketplace)/i.test(h)) fire("verify", { link: a.hostname });
  }, true);
  var openFn = w.open;
  w.open = function (url) {
    try { if (/(wa\.me|api\.whatsapp\.com)/i.test(String(url))) fire("whatsapp", { link: "button" }); else if (/^mailto:/i.test(String(url))) fire("email", { link: "button" }); } catch (e) {}
    return openFn.apply(this, arguments);
  };

  /* The feedback form: counted when it is delivered. Nothing typed in it is sent to these tools. */
  var origFetch = w.fetch;
  if (origFetch) w.fetch = function (input, init) {
    var url = typeof input === "string" ? input : (input && input.url) || "", path = "";
    try { path = new URL(url, location.href).pathname; } catch (e) {}
    var post = init && String(init.method || "").toUpperCase() === "POST";
    var p = origFetch.apply(this, arguments);
    if (post && path === "/api/feedback") p.then(function (r) { if (r.ok) fire("lead", { form: "feedback" }); }).catch(function () {});
    return p;
  };

  /* ---------- Consent ---------- */
  function clearCookies(cat) {
    var names = d.cookie.split(";").map(function (c) { return c.split("=")[0].trim(); });
    var host = location.hostname, parts = host.split("."), domains = ["", host, "." + host];
    if (parts.length > 2) domains.push("." + parts.slice(-2).join("."));
    names.forEach(function (n) {
      if (!COOKIES[cat].some(function (re) { return re.test(n); })) return;
      domains.forEach(function (dm) { d.cookie = n + "=; Max-Age=0; path=/" + (dm ? "; domain=" + dm : ""); });
    });
  }
  function onConsent(s) {
    var was = { analytics: granted.analytics, marketing: granted.marketing };
    granted.analytics = !!s.analytics; granted.marketing = !!s.marketing;
    if (!granted.analytics) clearCookies("analytics");
    if (!granted.marketing) clearCookies("marketing");
    if (loaded.meta && was.marketing && !granted.marketing) w.fbq("consent", "revoke");
    if (loaded.uet && was.marketing && !granted.marketing && w.uetq) w.uetq.push("consent", "update", { ad_storage: "denied" });
    /* A tool that already ran cannot be unloaded, so reload when its category is turned off. */
    var off = (was.analytics && !granted.analytics && (loaded.clarity || loaded.vercel || (loaded.google && CONFIG.ga4))) ||
              (was.marketing && !granted.marketing && (loaded.meta || loaded.linkedin || loaded.uet || (loaded.google && CONFIG.googleAds)));
    if (off) { setTimeout(function () { location.reload(); }, 50); return; }
    google(); clarity(); vercel(); linkedin(); meta(); uet();
  }
  var KEY = "kpg_privacy_preferences_v2", dnt = function (v) { return v === "1" || v === 1 || v === "yes"; },
    gpc = navigator.globalPrivacyControl === true || dnt(navigator.doNotTrack) || dnt(w.doNotTrack);
  function saved() {
    try { var p = JSON.parse(localStorage.getItem(KEY)); if (p && p.version === 2) return p; } catch (e) {}
    return {};
  }
  function state(p) { return { analytics: !!p.analytics, marketing: !!p.marketing && !gpc }; }
  onConsent(state(saved()));
  w.addEventListener("kpg:privacy-preferences", function (e) { onConsent(state(e.detail || {})); });

})();
