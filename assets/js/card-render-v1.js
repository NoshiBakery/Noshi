"use strict";
/* =========================================================
   رسم «كرت رسالة» — المصدر الوحيد لشكل الكرت (90 × 53 مم).
   تستخدمه: card.html (معاينة العميلة)، Ribbon-ControlPanel.html
   (المعاينة والطباعة)، وWorker الشريط (صورة تيليجرام).
   أي تغيير في مكان أو مقاس هنا ينعكس على الثلاثة.
========================================================= */
(function initNoshiCard(global) {
  const ROOT = new URL("../../", document.currentScript.src).href;
  const WIDTH_MM = 90;
  const HEIGHT_MM = 53;
  const MAX_PT = 14;
  const MIN_PT = 8;
  const EMOJI_BASE =
    "https://cdn.jsdelivr.net/npm/emoji-datasource-apple@16.0.0/img/apple/64/";

  // المفاتيح نفسها المستخدمة في ribbon.html وRIBBON_FONTS داخل Worker الشريط.
  const FONTS = {
    Amiri: ["أميري (خط الكرت الأصلي)", "Amiri-Regular.ttf", "truetype"],
    Thmanyah: ["ثمانية", "thmanyahsans-Bold.woff2", "woff2"],
    DigitalMadina: ["المدينة الرقمية", "DigitalMadina-NON%20V1.ttf", "truetype"],
    MilanDisplay: ["ميلان", "Milan%20Display%20Black.otf", "opentype"],
    ZainSwashes: ["زين", "zainmobileswashes-VF.ttf", "truetype"],
    Hajeen: ["هجين", "Hajeen-Regular.ttf", "truetype"],
    ArslanWessam: ["أرسلان وسام", "4.ttf", "truetype"],
    ArefRuqaa: ["Aref Ruqaa", "aref-ruqaa-arabic-400-normal.woff", "woff"],
    DecoSpecial: ["DecoType Naskh Special", "decotype-naskh-special.ttf", "truetype"],
    BisbeeTrial: ["Bisbee", "alfont_com_Bisbee_Trial_Rg.ttf", "truetype"],
    DimaNaskh: ["Dima Naskh", "dima-naskh-arabic.ttf", "truetype"],
    KAHandNaskh: ["KA Hand Naskh", "ka-hand-naskh-mob-v2.ttf", "truetype"],
    PlaypenExtraLight: ["Playpen ExtraLight", "PlaypenSansArabic-ExtraLight.ttf", "truetype"],
    YearHandicrafts: ["The Year of Handicrafts", "TheYearofHandicrafts-Regular.otf", "opentype"],
    YearCamel: ["The Year of The Camel", "TheYearofTheCamel-Regular.otf", "opentype"],
  };
  const hasFont = (key) => Object.prototype.hasOwnProperty.call(FONTS, key);
  const fontKey = (key) => (hasFont(key) ? key : "Amiri");
  // أسماء عائلات خاصة حتى لا تتعارض مع @font-face في الصفحة المستضيفة.
  const fontFamily = (key) => `"NoshiCard-${fontKey(key)}", "NoshiCard-Amiri", Tahoma, serif`;

  const style = document.createElement("style");
  style.textContent =
    Object.entries(FONTS)
      .map(
        ([key, [, file, format]]) =>
          `@font-face{font-family:"NoshiCard-${key}";src:url("${ROOT}fonts/${file}") format("${format}");font-display:swap}`,
      )
      .join("") +
    `
.noshi-card, .noshi-card * { box-sizing: border-box; }
.noshi-card {
  position: relative; flex: none; direction: rtl;
  width: ${WIDTH_MM}mm; height: ${HEIGHT_MM}mm;
  padding: 5mm 7mm 6.5mm;
  display: flex; flex-direction: column;
  color: #392d2a; text-align: right; letter-spacing: normal;
  print-color-adjust: exact; -webkit-print-color-adjust: exact;
}
/* رسم الكرت المطبوع مسبقًا: للمعاينة فقط، ولا يُطبع فوق الكرت الحقيقي */
.noshi-card.with-art { background: #fff url("${ROOT}images/card-blank.svg") 0 0 / 100% 100% no-repeat; border-radius: .7mm; }
.noshi-card-label {
  flex: none; align-self: flex-start; margin-top: 6mm; transform: translateX(-.5mm);
  color: #8f4058; font: 12.5pt/1.4 "NoshiCard-Thmanyah", Tahoma, sans-serif;
}
.noshi-card-quote {
  position: absolute; left: 6.5mm; top: 12.2mm;
  color: #d9c5ba; font: 26pt/1 Georgia, serif;
}
.noshi-card-area { flex: 1 1 0; min-height: 0; display: flex; flex-direction: column; justify-content: center; }
.noshi-card-message { margin: 0; line-height: 1.6; white-space: pre-wrap; overflow-wrap: anywhere; }
.noshi-card-signature {
  flex: none; align-self: flex-end; max-width: 34mm; /* قبل القلب الأحمر المطبوع */
  margin-bottom: -.5mm; transform: translateX(1.5mm);
  display: flex; align-items: center; gap: 1.5mm;
  color: #8f4058; font: 10.5pt/1.4 "NoshiCard-Thmanyah", Tahoma, sans-serif;
}
.noshi-card-signature span { overflow-wrap: anywhere; }
.noshi-card-signature svg { width: 4mm; height: 4mm; flex: none; fill: currentColor; }
.noshi-card .noshi-card-emoji { width: 1em; height: 1em; object-fit: contain; display: inline-block; vertical-align: -.12em; margin: 0 .035em; }
.noshi-card-frame { position: relative; direction: ltr; }
.noshi-card-frame > .noshi-card { position: absolute; left: 0; top: 0; transform-origin: 0 0; box-shadow: 0 1mm 4mm rgba(107, 76, 52, .16); }
.noshi-card-measure { position: absolute; left: -9999px; top: 0; visibility: hidden; pointer-events: none; }
@media print { .noshi-card-measure { display: none !important; } }
`;
  document.head.appendChild(style);

  function appendText(el, text) {
    const parts =
      typeof Intl !== "undefined" && Intl.Segmenter
        ? [...new Intl.Segmenter(undefined, { granularity: "grapheme" }).segment(text)].map((x) => x.segment)
        : Array.from(text);
    let buffer = "";
    const flush = () => {
      // نص واحد متصل حتى تبقى الحروف العربية متشابكة
      if (buffer) el.appendChild(document.createTextNode(buffer));
      buffer = "";
    };
    parts.forEach((part) => {
      if (!/\p{Extended_Pictographic}|\p{Regional_Indicator}|[0-9#*]\uFE0F?\u20E3/u.test(part)) {
        buffer += part;
        return;
      }
      flush();
      const img = document.createElement("img");
      img.className = "noshi-card-emoji";
      img.alt = part;
      img.onerror = () => img.replaceWith(document.createTextNode(part));
      img.src =
        EMOJI_BASE +
        Array.from(part).map((c) => c.codePointAt(0).toString(16).padStart(4, "0")).join("-") +
        ".png";
      el.appendChild(img);
    });
    flush();
  }

  function node(tag, className, text) {
    const el = document.createElement(tag);
    if (className) el.className = className;
    if (text) appendText(el, text);
    return el;
  }

  function build(data, art) {
    const card = node("div", art ? "noshi-card with-art" : "noshi-card");
    // نص العميلة يظهر كما يُحفظ ويُطبع، دون تنسيق display-format.js
    card.setAttribute("data-noshi-display-skip", "");
    const label = node("div", "noshi-card-label", "رسالة من أجلك");
    if (data.label === false) {
      // نحجز مكان العبارة ما دامت علامة التنصيص ظاهرة
      if (data.quote === false) label.style.display = "none";
      else label.style.visibility = "hidden";
    }
    card.appendChild(label);
    if (data.quote !== false) card.appendChild(node("span", "noshi-card-quote", "”"));
    const area = node("div", "noshi-card-area");
    const message = node("p", "noshi-card-message", String(data.message || "").trim());
    message.style.fontFamily = fontFamily(data.font);
    area.appendChild(message);
    card.appendChild(area);
    const signature = node("div", "noshi-card-signature");
    signature.appendChild(node("span", "", String(data.sender || "").trim()));
    signature.insertAdjacentHTML(
      "beforeend",
      '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78Z"/></svg>',
    );
    card.appendChild(signature);
    return card;
  }

  // أكبر خط يناسب مساحة الرسالة. القياس بعنصر مخفي خارج الشاشة،
  // فتكون نتيجة المعاينة والطباعة واحدة مهما كان التصغير.
  function fit(data) {
    const host = node("div", "noshi-card-measure");
    const card = build(data, false);
    host.appendChild(card);
    document.body.appendChild(host);
    const message = card.querySelector(".noshi-card-message");
    const room = card.querySelector(".noshi-card-area").clientHeight;
    let pt = MAX_PT;
    let messageOk = false;
    for (; pt >= MIN_PT; pt -= 0.25) {
      message.style.fontSize = `${pt}pt`;
      if (message.offsetHeight <= room) {
        messageOk = true;
        break;
      }
    }
    const senderOk = card.querySelector(".noshi-card-signature").offsetHeight < 30;
    host.remove();
    return { pt: Math.max(pt, MIN_PT), messageOk, senderOk, ok: messageOk && senderOk };
  }

  // عنصر الكرت بالمقاس الحقيقي. art:true للمعاينة فقط.
  function create(data, { art = false } = {}) {
    const result = fit(data);
    const card = build(data, art);
    card.querySelector(".noshi-card-message").style.fontSize = `${result.pt}pt`;
    return { card, ...result };
  }

  // معاينة الكرت مع رسمه، بعرض الحاوية كاملًا
  function preview(host, data) {
    const result = create(data, { art: true });
    const frame = node("div", "noshi-card-frame");
    frame.appendChild(result.card);
    host.replaceChildren(frame);
    const scale = Math.max(0.1, host.clientWidth / result.card.offsetWidth);
    result.card.style.transform = `scale(${scale})`;
    frame.style.width = `${result.card.offsetWidth * scale}px`;
    frame.style.height = `${result.card.offsetHeight * scale}px`;
    return result;
  }

  function loadFonts(data) {
    const sample = `${data.message || ""}${data.sender || ""}رسالة من أجلك`;
    return Promise.all(
      [fontKey(data.font), "Amiri", "Thmanyah"].map((key) =>
        document.fonts.load(`16px "NoshiCard-${key}"`, sample).catch(() => []),
      ),
    );
  }

  function loadImages(root) {
    const pending = [...root.querySelectorAll("img")].filter((img) => !img.complete);
    const done = Promise.all(
      pending.map(
        (img) =>
          new Promise((resolve) => {
            img.addEventListener("load", resolve, { once: true });
            img.addEventListener("error", resolve, { once: true });
          }),
      ),
    );
    return Promise.race([done, new Promise((resolve) => setTimeout(resolve, 4000))]);
  }

  global.NoshiCard = Object.freeze({
    WIDTH_MM,
    HEIGHT_MM,
    MIN_PT,
    MAX_PT,
    FONTS: Object.freeze(Object.entries(FONTS).map(([key, [label]]) => Object.freeze({ key, label }))),
    fontFamily,
    fit,
    create,
    preview,
    loadFonts,
    loadImages,
  });
})(window);
