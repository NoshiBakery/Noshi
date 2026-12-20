"use strict";
/* =========================================================
   تصميم العبارات والكروت المرتبطة بطلب.
   تستخدمه: cart.html وeasy.html (شاشة نجاح الطلب)،
   design.html (الخطوات)، وribbon.html وcard.html (صفحتا التصميم).
   بدون رمز في الرابط لا يغيّر شيئًا في ribbon.html وcard.html.
========================================================= */
(function initNoshiDesign(global) {
  const API = "https://noshi-ribbon-api.mremadcraftplugins.workers.dev/api/design/";
  const WHATSAPP_NUMBER = "966576059229";
  const STORE = "noshi-design-orders-v1";
  const PRODUCTS = { p32: "ribbon", p34: "card" };
  const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

  /* ---------- النصوص ---------- */
  const FEMININE = ["الأولى", "الثانية", "الثالثة", "الرابعة", "الخامسة", "السادسة", "السابعة", "الثامنة", "التاسعة", "العاشرة"];
  const MASCULINE = ["الأول", "الثاني", "الثالث", "الرابع", "الخامس", "السادس", "السابع", "الثامن", "التاسع", "العاشر"];

  // «العبارة الأولى»، «الكرت الثاني»، وبعد العاشر «العبارة رقم 11»
  function nth(kind, n) {
    const name = kind === "card" ? "الكرت" : "العبارة";
    return `${name} ${(kind === "card" ? MASCULINE : FEMININE)[n - 1] || `رقم ${n}`}`;
  }
  // مفرد ومثنى وجمع: عبارة، عبارتين، 3 عبارات، 11 عبارة
  function count(kind, n) {
    const [one, two, many] = kind === "card" ? ["كرت", "كرتين", "كروت"] : ["عبارة", "عبارتين", "عبارات"];
    return n === 1 ? one : n === 2 ? two : n <= 10 ? `${n} ${many}` : `${n} ${one}`;
  }
  // state = { ribbon: {total, done}, card: {total, done} } وdone عدد
  const left = (state, kind) => Math.max(0, state[kind].total - state[kind].done);
  const pending = (state) => left(state, "ribbon") + left(state, "card");

  function leftText(state) {
    const r = left(state, "ribbon"), c = left(state, "card");
    if (r && c) return `${count("ribbon", r)} و${count("card", c)}`;
    if (r) return r === 1 && state.ribbon.total > 1 ? "عبارة وحدة" : count("ribbon", r);
    if (c === 1) return state.card.total > 1 ? "كرت واحد" : "الكرت";
    return count("card", c);
  }
  function startText(state) {
    const r = left(state, "ribbon"), c = left(state, "card");
    const parts = [r ? count("ribbon", r) : "", c ? count("card", c) : ""].filter(Boolean);
    return `باقي تصميم ${parts.join(" و")}`;
  }
  // العبارات أولًا ثم الكروت
  const nextKind = (state) => (left(state, "ribbon") ? "ribbon" : "card");
  function arrivedText(state) {
    const kind = state.card.done ? "card" : "ribbon";
    const card = kind === "card";
    const { total, done } = state[kind];
    const verb = card ? "وصلنا" : "وصلتنا";
    if (done < total) return `${verb} ${nth(kind, done)} ✅`;
    if (total === 1) return `${verb} ${card ? "الكرت" : "العبارة"} ✅`;
    if (total === 2) return `${verb} ${card ? "الكرتين" : "العبارتين"} ✅`;
    return `وصلتنا كل ${card ? "الكروت" : "العبارات"} ✅`;
  }
  function buttonText(state, kind, slot) {
    const name = state[kind].total === 1 ? (kind === "card" ? "الكرت" : "العبارة") : nth(kind, slot);
    return `${kind === "card" ? "💌" : "🎀"} صممي ${name}`;
  }

  /* ---------- الرابط الخاص ---------- */
  // الرمز بعد # حتى لا يُرسل للاستضافة ولا يظهر في Referer.
  const link = (page, token, extra = "") => `${new URL(page, document.baseURI).href}#t=${token}${extra}`;
  function tokenFromUrl() {
    const token = new URLSearchParams(location.hash.slice(1)).get("t") || "";
    return UUID.test(token) ? token : "";
  }
  function uuid() {
    if (global.crypto?.randomUUID) return global.crypto.randomUUID();
    if (!global.crypto?.getRandomValues) return "";
    const b = global.crypto.getRandomValues(new Uint8Array(16));
    b[6] = (b[6] & 15) | 64;
    b[8] = (b[8] & 63) | 128;
    return Array.from(b, (x) => x.toString(16).padStart(2, "0")).join("")
      .replace(/^(.{8})(.{4})(.{4})(.{4})/, "$1-$2-$3-$4-");
  }

  /* ---------- نسخة على الجهاز: تكفي لعرض رقم الطلب إن تعذر الاتصال ---------- */
  function readAll() {
    try { return JSON.parse(localStorage.getItem(STORE) || "{}") || {}; } catch (_) { return {}; }
  }
  function remember(token, number, state) {
    const all = readAll();
    all[token] = { number, ribbon: state.ribbon, card: state.card, saved: Date.now() };
    const keep = Object.entries(all).sort((a, b) => b[1].saved - a[1].saved).slice(0, 10);
    try { localStorage.setItem(STORE, JSON.stringify(Object.fromEntries(keep))); } catch (_) { /* غير ضروري */ }
  }
  const recall = (token) => readAll()[token] || null;

  // بعد اعتماد الطلب: items = [{productId, quantity}]. يرجع null إن لم يوجد ما يُصمم.
  function fromOrder(token, number, items) {
    const state = { ribbon: { total: 0, done: 0 }, card: { total: 0, done: 0 } };
    items.forEach((item) => {
      const kind = PRODUCTS[item.productId];
      if (kind) state[kind].total += Number(item.quantity) || 0;
    });
    if (!pending(state) || !UUID.test(token || "")) return null;
    const known = recall(token);
    if (known) return known; // إعادة محاولة لنفس الطلب
    remember(token, number, state);
    return { number, ...state };
  }

  /* ---------- الاتصال ---------- */
  async function request(path, options) {
    const response = await fetch(API + path, options);
    const data = await response.json().catch(() => null);
    if (!response.ok || !data?.success) {
      const error = new Error(data?.error || `HTTP_${response.status}`);
      error.status = response.status;
      error.code = data?.code || "";
      throw error;
    }
    return data;
  }
  async function load(token) {
    const data = await request(token);
    const counts = (kind) => ({ total: data[kind].total, done: data[kind].done.length });
    remember(token, data.order_number, { ribbon: counts("ribbon"), card: counts("card") });
    return data;
  }
  const repeat = (token, kind, slot, from) => request(`${token}/repeat`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ kind, slot, from }),
  });
  // أول خانة فارغة، حتى لو حذفت الإدارة تصميمًا من الوسط
  function nextSlot(part) {
    const used = new Set(part.done.map((d) => d.slot));
    for (let slot = 1; slot <= part.total; slot++) if (!used.has(slot)) return slot;
    return 0;
  }

  // الجوال: يفتح تطبيق واتساب مباشرة. الكمبيوتر: رابط wa.me لأن التطبيق قد لا يكون مثبتًا.
  function whatsAppLink(text) {
    const query = `text=${encodeURIComponent(text)}`;
    const mobile = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent) || (navigator.maxTouchPoints > 1 && /Mac/.test(navigator.platform));
    return mobile ? `whatsapp://send?phone=${WHATSAPP_NUMBER}&${query}` : `https://wa.me/${WHATSAPP_NUMBER}?${query}`;
  }

  function whatsAppUrl(number, token) {
    const lines = ["السلام عليكم 🧁", "لدي طلب من نوشي وأرغب بمتابعته.", "", `رقم الطلب: #${number}`];
    if (token) lines.push("", "رابط التصميم:", link("design.html", token));
    return whatsAppLink(lines.join("\n"));
  }

  /* ---------- وضع الطلب المرتبط داخل ribbon.html وcard.html ---------- */
  // يكبّر نصوص الصفحة فقط؛ لا يمس .ribbon-line ولا .noshi-card لأن حجمهما يُطبع.
  const STEP_CSS = `
    .noshi-linked .pill, .noshi-linked .intro p, .noshi-linked .progress, .noshi-linked .form-note { display: none !important; }
    .noshi-linked .topbar { min-height: 0; height: auto; }
    .noshi-linked .brand img { width: 52px; height: 52px; }
    .noshi-linked .intro { padding: 10px 8px 16px; }
    .noshi-linked .intro h1 { font-size: 26px; }
    .noshi-linked .intro h1 span { display: block; margin-top: 4px; font-size: 20px; }
    .noshi-linked .preview-panel { min-height: 0; }
    .noshi-linked .form-title { font-size: 24px; }
    .noshi-linked .section-label { font-size: 20px; }
    .noshi-linked .section-label .num { width: 34px; height: 34px; font-size: 18px; flex: none; }
    .noshi-linked .label, .noshi-linked .label small, .noshi-linked .rangehead, .noshi-linked .rangevalue,
    .noshi-linked .font-current small, .noshi-linked .font-label, .noshi-linked .kashida-title,
    .noshi-linked .kashida-text small, .noshi-linked .kashida-note, .noshi-linked .kashida-level,
    .noshi-linked .card-check, .noshi-linked .field-error, .noshi-linked .error-note,
    .noshi-linked .preview-title, .noshi-linked .live, .noshi-linked .preview-caption,
    .noshi-linked .footer { font-size: 18px; }
    .noshi-linked .label { flex-wrap: wrap; gap: 2px 10px; }
    .noshi-linked .input, .noshi-linked #line1, .noshi-linked #line2, .noshi-linked #sender, .noshi-linked #customerName { font-size: 20px; }
    .noshi-linked .input:not(textarea) { height: 60px; }
    .noshi-linked .input::placeholder { font-size: 18px; }
    .noshi-linked .kashida-level { height: 50px; }
    .noshi-linked .font-sample, .noshi-linked .font-current-preview { font-size: 21px; }
    .noshi-linked .designer > * { min-width: 0; }
    .noshi-linked .font-current-preview { white-space: pre-wrap; line-height: 1.6; text-align: right; }
    .noshi-linked .submit { min-height: 64px; font-size: 20px; }
    .noshi-later { display: block; margin-top: 14px; padding: 14px; text-align: center; color: #793a4f; font-size: 20px; font-weight: 700; text-underline-offset: 6px; }
  `;
  let step = null; // Promise<{order_token, design_slot}> داخل صفحة التصميم المرتبطة فقط
  let stepToken = "";

  const hub = () => location.replace(link("design.html", stepToken));

  // يُستدعى من صفحتي التصميم. بدون رمز يرجع مباشرة دون أي تغيير.
  function startStep(kind) {
    stepToken = tokenFromUrl();
    if (!stepToken) return;
    document.documentElement.classList.add("noshi-linked");
    document.head.insertAdjacentHTML("beforeend", `<style>${STEP_CSS}</style>`);
    const title = document.querySelector(".intro h1");
    const name = document.getElementById("customerName");
    title.textContent = "لحظة…";
    document.getElementById("submitBtn").textContent = "اعتماد التصميم وإرساله لنوشي";
    const later = document.createElement("a");
    later.className = "noshi-later";
    later.href = link("design.html", stepToken, "&later=1");
    later.textContent = "أصممها لاحقًا";
    document.getElementById("errorNote").after(later);

    step = load(stepToken).then((data) => {
      const part = data[kind];
      const slot = nextSlot(part);
      if (!slot) { hub(); throw new Error("NO_DESIGN_LEFT"); }
      const label = kind === "card" ? "💌 الكرت" : "🎀 العبارة";
      title.textContent = part.total === 1 ? label : `${label} ${slot} من ${part.total}`;
      const order = document.createElement("span");
      const number = document.createElement("bdi");
      number.dir = "ltr";
      number.textContent = `#${data.order_number}`;
      order.append("طلبك ", number);
      title.append(order);
      if (!name.value) name.value = data.customer_name;
      return { order_token: stepToken, design_slot: slot };
    });
    step.catch(hub); // صفحة الخطوات تشرح المشكلة وتعيد المحاولة
    // الرجوع للصفحة من ذاكرة المتصفح: الخانة قد تكون امتلأت
    global.addEventListener("pageshow", (event) => { if (event.persisted) location.reload(); });
  }
  // حقول تضاف إلى POST /api/orders بعد معرفة الخانة؛ فارغة خارج الوضع المرتبط
  const stepFields = async () => (step ? await step : {});
  // بعد الإرسال: ينتقل لصفحة الخطوات ويرجع true، أو false للصفحة العادية
  function finishStep() {
    if (!step) return false;
    hub();
    return true;
  }
  // الخانة مأخوذة أو الطلب ملغى أو الربط غير جاهز: صفحة الخطوات تعرض الوضع الصحيح
  const stepRejected = (status) => [404, 409, 503].includes(status) && finishStep();

  global.NoshiDesign = Object.freeze({
    nth, count, pending, leftText, startText, nextKind, arrivedText, buttonText,
    link, tokenFromUrl, uuid, recall, fromOrder, load, repeat, nextSlot, whatsAppUrl,
    startStep, stepFields, finishStep, stepRejected,
  });
})(window);
