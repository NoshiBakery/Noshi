"use strict";
/* الكاشيدة لصفحة الكرت (card.html): نسخة حرفية من دوال ribbon.html.
   أي تعديل على مواضع المد يُطبّق في الملفين معًا. */
(function initNoshiKashida(global) {
  const KASHIDA = "\u0640";
  const KASHIDA_LEVELS = { 1: 1, 2: 2, 3: 3 };
  // حروف تتصل من الجهتين (يمكن المد بعدها)
  const DUAL_JOINING = new Set("بتثجحخسشصضطظعغفقكلمنهيئىپچگڤکی");
  // حروف تتصل بما قبلها فقط
  const RIGHT_JOINING = new Set("اأإآٱدذرزوؤةژ");
  const ALEFS = new Set("اأإآٱ");
  const SEEN_SAD = new Set("سشصض");
  const BAA_LIKE = new Set("بتثنيئپ");
  const ARABIC_MARK = /[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06DC\u06DF-\u06E8\u06EA-\u06ED]/;

  function kashidaJoins(ch) {
    return DUAL_JOINING.has(ch) || RIGHT_JOINING.has(ch);
  }

  // أفضل موضع للمد داخل كلمة واحدة: يعاد رقم الحرف الذي يأتي المد بعده، أو -1
  function bestKashidaSlot(letters) {
    const n = letters.length;
    if (n < 3) return -1;
    const word = letters.join("");
    if (word.includes("لله")) return -1; // لفظ الجلالة لا يُمد
    let best = -1;
    let bestRank = 99;
    for (let i = 0; i < n - 1; i++) {
      const cur = letters[i];
      const next = letters[i + 1];
      if (!DUAL_JOINING.has(cur) || !kashidaJoins(next)) continue;
      if (cur === "ل" && ALEFS.has(next)) continue; // لا تكسر «لا»
      if (i === 1 && letters[0] === "ا" && cur === "ل") continue; // لا مد بعد «ال» التعريف
      const isLast = i + 1 === n - 1;
      let rank;
      if (SEEN_SAD.has(cur)) rank = 1; // سـ صـ: المد التقليدي الأجمل
      else if (isLast && "ةه".includes(next)) rank = 2;
      else if (isLast && "دذ".includes(next)) rank = 2;
      else if (isLast && ("اطظلك".includes(next) || ALEFS.has(next))) rank = 3;
      else if (BAA_LIKE.has(next) && i + 2 === n - 1 && "رزيى".includes(letters[n - 1])) rank = 4;
      else if ("رز".includes(next)) rank = 4; // قبل الراء: مبـروك
      else if (isLast && "وعغقف".includes(next)) rank = 5;
      else if (isLast) rank = 6;
      else rank = 7;
      // عند التساوي نفضّل الموضع الأقرب لنهاية الكلمة
      if (rank <= bestRank) {
        bestRank = rank;
        best = i;
      }
    }
    return best;
  }

  // يمد كلمة واحدة (مع الحفاظ على الحركات بعد حروفها)
  function kashidaWord(word, length) {
    if (word.includes(KASHIDA)) return word; // العميلة مدّت بنفسها
    // نمد الجزء العربي فقط، ونترك علامات الترقيم والإيموجي الملاصقة كما هي
    const match = /^([^\u0621-\u064A\u0671-\u06D3]*)([\u0621-\u065F\u0670-\u06D3\u06D6-\u06ED]+)([^\u0621-\u064A\u0671-\u06D3]*)$/u.exec(word);
    if (!match) return word;
    return match[1] + kashidaCore(match[2], length) + match[3];
  }

  function kashidaCore(word, length) {
    const units = [];
    for (const ch of word) {
      if (ARABIC_MARK.test(ch) && units.length) units[units.length - 1] += ch;
      else units.push(ch);
    }
    const letters = units.map((u) => u[0]);
    if (!letters.every((ch) => DUAL_JOINING.has(ch) || RIGHT_JOINING.has(ch) || ch === "ء")) {
      return word;
    }
    const slot = bestKashidaSlot(letters);
    if (slot < 0) return word;
    units[slot] += KASHIDA.repeat(length);
    return units.join("");
  }

  function kashidaText(text, length) {
    return text.split(/(\s+)/).map((part) => (/^\s+$/.test(part) || !part ? part : kashidaWord(part, length))).join("");
  }

  // يطبّق المستوى، وإن تجاوز النص حد السطر يقلّل المد حتى يناسب الحد
  function applyKashida(text, level, maxLength) {
    if (!text) return { text, reduced: false };
    const wanted = KASHIDA_LEVELS[level] || 1;
    for (let length = wanted; length >= 1; length--) {
      const result = kashidaText(text, length);
      if (result.length <= maxLength) return { text: result, reduced: length !== wanted };
    }
    // حتى المد الخفيف طويل: نمد الكلمات من البداية ما دام النص داخل الحد
    const parts = text.split(/(\s+)/);
    let current = text;
    for (let i = 0; i < parts.length; i++) {
      if (!parts[i] || /^\s+$/.test(parts[i])) continue;
      const candidateParts = parts.slice();
      candidateParts[i] = kashidaWord(parts[i], 1);
      const candidate = candidateParts.join("");
      if (candidate.length <= maxLength) {
        parts[i] = candidateParts[i];
        current = candidate;
      }
    }
    return { text: current, reduced: true };
  }

  // خطوط يرسم فيها حرف المد بعرض صفر
  const UNSUPPORTED_FONTS = new Set(["ArefRuqaa"]);
  global.NoshiKashida = Object.freeze({ applyKashida, UNSUPPORTED_FONTS });
})(window);
