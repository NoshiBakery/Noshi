"use strict";

(function initCatalog() {
  const products = window.NOSHI_PRODUCTS || [];
  const cart = window.NoshiCart;
  const offers = window.NoshiOffers;
  const options = window.NoshiProductOptions;
  if (!cart) return;

  cart.importFromUrl();

  const grid = document.getElementById("productsGrid");
  const showMoreButton = document.getElementById("showMoreBtn");
  const showMoreWrapper = document.getElementById("showMoreWrapper");
  const cartLink = document.querySelector(".floating-cart");
  const modal = document.getElementById("productModal");
  const modalImage = document.getElementById("modalImage");
  const modalTitle = document.getElementById("modalTitle");
  const modalDescription = document.getElementById("modalDescription");
  const modalPrice = document.getElementById("modalPrice");
  const modalSizeWrap = document.getElementById("modalSizeWrap");
  const modalSize = document.getElementById("modalSize");
  const modalVariants = document.getElementById("modalVariants");
  const modalVariantOptions = document.getElementById("modalVariantOptions");
  const modalFlour = document.getElementById("modalFlour");
  const modalFlourOptions = document.getElementById("modalFlourOptions");
  const modalSugar = document.getElementById("modalSugar");
  const modalSugarOptions = document.getElementById("modalSugarOptions");
  const modalClose = document.getElementById("modalClose");
  const modalAddButton = document.getElementById("modalAddToCart");
  const toast = document.getElementById("toastMessage");

  let expanded = true;
  let activeProductId = null;
  let lastTrigger = null;
  let activeVariantId = "";
  let activeFlourId = "";
  let activeSugarId = "";
  let toastTimer = null;

  function englishDigits(value) {
    return String(value ?? "")
      .replace(/[٠-٩]/g, (digit) => String("٠١٢٣٤٥٦٧٨٩".indexOf(digit)))
      .replace(/[۰-۹]/g, (digit) => String("۰۱۲۳۴۵۶۷۸۹".indexOf(digit)));
  }

  function number(value) {
    return Number(value || 0).toLocaleString("en-US", { maximumFractionDigits: 2 });
  }

  function money(value) {
    return `${number(value)} ريال`;
  }

  function pricingFor(product, variantId = "") {
    const variant = Array.isArray(product?.variants) ? product.variants.find((item) => item.id === variantId) : null;
    return offers?.pricingFor(product, variantId) || {
      originalPrice: Number(variant?.price ?? product?.price ?? 0),
      finalPrice: Number(variant?.price ?? product?.price ?? 0), percent: 0, hasOffer: false,
    };
  }

  function priceMarkup(product, variantId = "") {
    // When only one flour type is sold, display its surcharge in the advertised price.
    const cfg = options.config(product);
    const singleExtra = cfg.choices.length === 1 ? options.extraPrice(product, cfg.choices[0]) : 0;
    const withExtra = pricing => {
      const original = options.round(pricing.originalPrice + singleExtra);
      const final = options.round(original * (1 - pricing.percent / 100));
      return {originalPrice:original,finalPrice:final,hasOffer:pricing.percent>0 && final<original,percent:pricing.percent};
    };
    if (Array.isArray(product?.variants) && product.variants.length && !variantId) {
      const prices = product.variants.map((variant) => withExtra(pricingFor(product, variant.id)));
      const lowest = prices.reduce((best, item) => item.finalPrice < best.finalPrice ? item : best, prices[0]);
      const prefix = `<span class="price-from">يبدأ من</span>`;
      if (!lowest.hasOffer) return `${prefix}<span class="current-product-price">${money(lowest.finalPrice)}</span>`;
      return `${prefix}<span class="current-product-price sale">${money(lowest.finalPrice)}</span><span class="original-product-price">${money(lowest.originalPrice)}</span>`;
    }
    const pricing = withExtra(pricingFor(product, variantId));
    if (!pricing.hasOffer) return `<span class="current-product-price">${money(pricing.finalPrice)}</span>`;
    return `<span class="current-product-price sale">${money(pricing.finalPrice)}</span><span class="original-product-price">${money(pricing.originalPrice)}</span><span class="catalog-offer-chip">خصم ${number(pricing.percent)}%</span>`;
  }

  function imageSrcset(path) {
    return `${path.replace(/\.webp$/i, "-480.webp")} 480w, ${path} 960w`;
  }

  function productById(id) {
    return products.find((product) => product.id === id) || null;
  }

  function showToast(message) {
    if (!toast) return;
    toast.textContent = message;
    toast.classList.add("visible");
    window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(() => toast.classList.remove("visible"), 1700);
  }

  function updateCartUI() {
    const count = cart.count();
    document.querySelectorAll("[data-cart-count]").forEach((badge) => {
      badge.textContent = number(count);
      badge.hidden = count === 0;
    });
    if (cartLink) cartLink.href = cart.cartUrl(cart.pageSource());

    if (!cart.needsUrl()) return;
    // Keep the current catalog URL carrying the latest snapshot too.
    // This prevents losing the cart when the files are previewed directly without a web server.
    try {
      const filename = window.location.pathname.split("/").pop() || "index.html";
      const hash = window.location.hash || "";
      history.replaceState(null, "", `${filename}?cart=${cart.encode(cart.read())}${hash}`);
    } catch (_) {
      // Some embedded browsers may block history changes; storage and the cart link still work.
    }
  }

  function bumpCart() {
    if (!cartLink) return;
    cartLink.classList.remove("cart-bump");
    void cartLink.offsetWidth;
    cartLink.classList.add("cart-bump");
    window.setTimeout(() => cartLink.classList.remove("cart-bump"), 900);
  }

  function animateIntoCart(product, source) {
    if (!cartLink || !source || window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      bumpCart();
      return;
    }

    const sourceRect = source.getBoundingClientRect();
    const targetRect = cartLink.getBoundingClientRect();
    if (!sourceRect.width || !targetRect.width) {
      bumpCart();
      return;
    }

    const size = Math.max(58, Math.min(82, sourceRect.width * 0.55));
    const flyer = document.createElement("div");
    flyer.className = "noshi-cart-flyer";
    flyer.setAttribute("aria-hidden", "true");
    flyer.style.width = `${size}px`;
    flyer.style.height = `${size}px`;
    flyer.style.left = `${sourceRect.left + sourceRect.width / 2 - size / 2}px`;
    flyer.style.top = `${sourceRect.top + sourceRect.height / 2 - size / 2}px`;

    const flyerImage = document.createElement("img");
    flyerImage.src = product.image;
    flyerImage.alt = "";
    const quantityBadge = document.createElement("span");
    quantityBadge.textContent = "+1";
    flyer.append(flyerImage, quantityBadge);
    document.body.appendChild(flyer);

    const dx = targetRect.left + targetRect.width / 2 - (sourceRect.left + sourceRect.width / 2);
    const dy = targetRect.top + targetRect.height / 2 - (sourceRect.top + sourceRect.height / 2);
    const animation = flyer.animate(
      [
        { transform: "translate3d(0,0,0) scale(.82)", opacity: 0, offset: 0 },
        { transform: "translate3d(0,-14px,0) scale(1.08)", opacity: 1, offset: 0.16 },
        { transform: `translate3d(${dx * 0.38}px, ${dy * 0.24 - 74}px, 0) scale(1)`, opacity: 1, offset: 0.48 },
        { transform: `translate3d(${dx * 0.78}px, ${dy * 0.68 - 34}px, 0) scale(.72)`, opacity: 1, offset: 0.78 },
        { transform: `translate3d(${dx}px, ${dy}px, 0) scale(.18)`, opacity: 0.25, offset: 1 },
      ],
      { duration: 1250, easing: "cubic-bezier(.22,.75,.2,1)", fill: "forwards" },
    );

    let finished = false;
    const finish = () => {
      if (finished) return;
      finished = true;
      flyer.remove();
      bumpCart();
    };
    animation.addEventListener("finish", finish, { once: true });
    animation.addEventListener("cancel", finish, { once: true });
    window.setTimeout(finish, 1450);
  }

  function addProduct(productId, source, button, variantId = "", flourId = "", sugarId = "") {
    const product = productById(productId);
    if (!product) return;
    const hasVariants = Array.isArray(product.variants) && product.variants.length;
    const cfg = options.config(product);
    if ((hasVariants && !variantId) ||
        (cfg.choices.length === 1 && options.extraPrice(product,cfg.choices[0]) > 0 && !flourId) ||
        (cfg.choices.length > 1 && !flourId) || (cfg.sugarRequired && !sugarId)) {
      openProduct(productId, button || source);
      return;
    }
    if (cfg.choices.length === 1 && !flourId) flourId = cfg.choices[0];
    if (!options.validSelection(product, flourId, sugarId)) return;
    cart.add(product.id, 1, variantId, flourId, sugarId);
    animateIntoCart(product, source);
    if (source === modalImage && activeProductId === product.id) closeProduct();
    updateCartUI();
    showToast(`تمت إضافة ${product.name} للسلة`);

    const label = button?.querySelector("span:last-child") || button;
    const original = label?.textContent;
    button?.classList.add("added");
    if (label) label.textContent = "تمت الإضافة ✓";
    window.setTimeout(() => {
      button?.classList.remove("added");
      if (label && original) label.textContent = original;
    }, 1050);
  }

  function updateChoiceState(product) {
    const cfg = options.config(product);
    const hasVariants = Array.isArray(product.variants) && product.variants.length;
    if (modalAddButton) modalAddButton.disabled =
      (hasVariants && !activeVariantId) || !options.validSelection(product, activeFlourId, activeSugarId);
    const price = pricingFor(product, activeVariantId);
    const extra = options.extraPrice(product, activeFlourId);
    if (modalPrice) {
      if (hasVariants && !activeVariantId) modalPrice.innerHTML = priceMarkup(product);
      else {
        const original = options.round(price.originalPrice + extra);
        const final = options.round(original * (1 - price.percent / 100));
        // نفس شكل الكرت: الجديد ثم القديم مشطوب. #modalPrice عنصر flex، فالنص «(بدل …)» كان يتفرق قطع.
        modalPrice.innerHTML = final !== original
          ? `<span class="current-product-price sale">${money(final)}</span><span class="original-product-price">${money(original)}</span>`
          : `<span class="current-product-price">${money(final)}</span>`;
      }
    }
    modalFlourOptions?.querySelectorAll("button").forEach(button =>
      button.classList.toggle("selected", button.dataset.flourId === activeFlourId));
    modalSugarOptions?.querySelectorAll("button").forEach(button =>
      button.classList.toggle("selected", button.dataset.sugarId === activeSugarId));
  }

  // صور الأحجام: كل صورة طبقة ثابتة فوق الصورة الأساسية، والتبديل يغيّر وضوحها فقط.
  // لا تبديل للصور ولا مؤقتات، فالضغط السريع لا يعلّق ولا يُظهر صورة حجم خاطئ.
  function sizeTag(text) {
    const media = modalImage.parentElement;
    let tag = media.querySelector(".dialog-size-tag");
    if (!tag) {
      tag = document.createElement("span");
      tag.className = "dialog-size-tag";
      media.appendChild(tag);
    }
    if (text) tag.textContent = `الحجم ${text}`;
    tag.classList.toggle("show", Boolean(text));
  }
  function buildSizeLayers(product) {
    const media = modalImage.parentElement;
    media.querySelectorAll(".dialog-size-layer").forEach((layer) => layer.remove());
    sizeTag("");
    (product.variants || []).forEach((variant) => {
      if (!variant.image || variant.image === product.image) return;
      const layer = new Image();
      layer.className = "dialog-size-layer";
      layer.alt = "";
      layer.decoding = "async";
      layer.dataset.variantId = variant.id;
      layer.srcset = imageSrcset(variant.image);
      layer.sizes = modalImage.getAttribute("sizes") || "100vw";
      layer.src = variant.image;
      media.insertBefore(layer, modalImage.nextSibling);
    });
  }
  function showSizeImage(product, variant) {
    modalImage.parentElement.querySelectorAll(".dialog-size-layer").forEach((layer) =>
      layer.classList.toggle("on", layer.dataset.variantId === variant.id));
    sizeTag(product.variants.some((item) => item.image) ? variant.name : "");
  }

  function openProduct(productId, trigger) {
    const product = productById(productId);
    if (!product || !modal) return;
    activeProductId = product.id;
    lastTrigger = trigger;
    buildSizeLayers(product);
    modalImage.src = product.image;
    modalImage.srcset = imageSrcset(product.image);
    modalImage.alt = `صورة ${product.name}`;
    modalTitle.textContent = product.name;
    modalDescription.textContent = product.description || "";
    activeVariantId = "";
    activeFlourId = options.defaults(product).flourId;
    activeSugarId = "";
    const cfg = options.config(product);
    modal.classList.toggle("has-product-options", Boolean(cfg.choices.length || cfg.sugarRequired));
    if (modalFlour) modalFlour.hidden = !cfg.choices.length;
    if (modalSugar) modalSugar.hidden = !cfg.sugarRequired;
    modalFlourOptions?.replaceChildren();
    modalSugarOptions?.replaceChildren();
    cfg.choices.forEach(id => {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "noshi-option-button";
      button.dataset.flourId = id;

      const title = document.createElement("span");
      title.className = "noshi-option-title";
      title.textContent = options.flourLabel(product, id);
      button.append(title);

      const extra = options.extraPrice(product, id);
      const priceLabel = document.createElement("span");
      priceLabel.className = extra ? "noshi-option-extra" : "noshi-option-free";
      priceLabel.textContent = extra ? `+${money(extra)}` : "مجانًا";
      button.append(priceLabel);

      if (product.recommendedOptions?.flour?.includes(id)) {
        const badge = document.createElement("span");
        badge.className = "noshi-option-recommended";
        badge.textContent = "موصى به";
        button.append(badge);
      }

      button.addEventListener("click", () => { activeFlourId = id; updateChoiceState(product); });
      modalFlourOptions?.appendChild(button);
    });
    if (cfg.sugarRequired) ["balanced","reduced"].forEach(id => {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "noshi-option-button";
      button.dataset.sugarId = id;

      const title = document.createElement("span");
      title.className = "noshi-option-title";
      title.textContent = options.sugarLabel(id);
      button.append(title);

      const freeLabel = document.createElement("span");
      freeLabel.className = "noshi-option-free";
      freeLabel.textContent = "مجانًا";
      button.append(freeLabel);

      if (product.recommendedOptions?.sugar?.includes(id)) {
        const badge = document.createElement("span");
        badge.className = "noshi-option-recommended";
        badge.textContent = "موصى به";
        button.append(badge);
      }

      button.addEventListener("click", () => { activeSugarId = id; updateChoiceState(product); });
      modalSugarOptions?.appendChild(button);
    });
    const pricing = pricingFor(product);
    modalPrice.innerHTML = priceMarkup(product);
    const modalBadge = document.getElementById("modalBadge");
    if (modalBadge) modalBadge.textContent = "منتج مميز";
    const hasVariants = Array.isArray(product.variants) && product.variants.length > 0;
    if (modalVariants) modalVariants.hidden = !hasVariants;
    if (modalVariantOptions) {
      modalVariantOptions.replaceChildren();
      product.variants?.forEach((variant) => {
        const button = document.createElement("button");
        button.type = "button";
        button.className = "dialog-variant-button";
        button.dataset.variantId = variant.id;
        button.innerHTML = `<span>${variant.name}</span><strong>${priceMarkup(product, variant.id)}</strong>`;
        button.addEventListener("click", () => {
          activeVariantId = variant.id;
          modalVariantOptions.querySelectorAll(".dialog-variant-button").forEach((item) => item.classList.toggle("selected", item === button));
          modalPrice.innerHTML = priceMarkup(product, variant.id);
          // بعض الأحجام لها صورة خاصة لأن شكلها يختلف (مثل ماتيلدا الكبيرة).
          showSizeImage(product, variant);
          const selectedPricing = pricingFor(product, variant.id);
          if (modalBadge) modalBadge.textContent = selectedPricing.hasOffer ? `خصم ${number(selectedPricing.percent)}%` : "منتج مميز";
          updateChoiceState(product);
        });
        modalVariantOptions.appendChild(button);
      });
    }
    updateChoiceState(product);
    const hasSize = !hasVariants && Boolean(product.showSize && product.size);
    modalSizeWrap.hidden = !hasSize;
    modalSize.textContent = hasSize ? englishDigits(product.size) : "";
    document.body.classList.add("modal-open");
    if (typeof modal.showModal === "function") modal.showModal();
    else modal.setAttribute("open", "");
  }

  function closeProduct() {
    if (!modal) return;
    if (typeof modal.close === "function" && modal.open) modal.close();
    else modal.removeAttribute("open");
    document.body.classList.remove("modal-open");
    lastTrigger?.focus?.();
  }

  function renderProducts() {
    if (!grid) return;
    const visible = expanded ? products : products.slice(0, 6);
    grid.replaceChildren();

    visible.forEach((product, index) => {
      const card = document.createElement("article");
      card.className = "product-card";

      const details = document.createElement("button");
      details.type = "button";
      details.className = "product-details-trigger";
      details.setAttribute("aria-label", `عرض تفاصيل ${product.name}`);

      const media = document.createElement("span");
      media.className = "product-media";
      const image = document.createElement("img");
      image.src = product.image;
      image.srcset = imageSrcset(product.image);
      image.sizes = "(max-width: 520px) calc((100vw - 48px) / 2), (max-width: 900px) 210px, 280px";
      image.width = 480;
      image.height = 480;
      image.alt = `صورة ${product.name}`;
      image.loading = index < 6 ? "eager" : "lazy";
      image.decoding = "async";
      media.appendChild(image);

      const pricing = pricingFor(product);
      const variantOffer = Array.isArray(product.variants) && product.variants.some((variant) => pricingFor(product, variant.id).hasOffer);
      if (pricing.hasOffer || variantOffer) {
        const offerBadge = document.createElement("span");
        offerBadge.className = "product-badge product-offer-badge";
        offerBadge.textContent = variantOffer && !pricing.hasOffer ? "عرض" : `خصم ${number(pricing.percent)}%`;
        media.appendChild(offerBadge);
      } else if (index < 6) {
        const badge = document.createElement("span");
        badge.className = "product-badge";
        badge.textContent = "من الأكثر طلبًا";
        media.appendChild(badge);
      }

      const body = document.createElement("span");
      body.className = "product-body";
      const title = document.createElement("span");
      title.className = "product-title";
      title.textContent = product.name;
      const description = document.createElement("span");
      description.className = "product-description";
      description.textContent = product.description || "";
      const meta = document.createElement("span");
      meta.className = "product-meta";
      const price = document.createElement("span");
      price.className = "product-price product-price-stack";
      price.innerHTML = priceMarkup(product);
      meta.appendChild(price);
      const available = options.config(product).choices;
      if (available.length === 1) {
        const typeTag = document.createElement("span");
        typeTag.className = "noshi-product-kind";
        typeTag.textContent = options.flourLabel(product,available[0]) + " فقط";
        meta.appendChild(typeTag);
      }
      if (product.showSize && product.size) {
        const size = document.createElement("span");
        size.className = "product-size";
        size.textContent = englishDigits(product.size);
        meta.appendChild(size);
      }
      const action = document.createElement("span");
      action.className = "product-action";
      action.textContent = "عرض التفاصيل";
      body.append(title, description, meta, action);
      details.append(media, body);
      details.addEventListener("click", () => openProduct(product.id, details));

      const add = document.createElement("button");
      add.type = "button";
      add.className = "product-add-btn";
      add.textContent = "إضافة للسلة";
      add.addEventListener("click", () => addProduct(product.id, image, add));

      card.append(details, add);
      grid.appendChild(card);
    });

    if (showMoreWrapper) showMoreWrapper.hidden = expanded || products.length <= 6;
  }

  showMoreButton?.addEventListener("click", () => {
    expanded = true;
    renderProducts();
  });
  modalClose?.addEventListener("click", closeProduct);
  modal?.addEventListener("click", (event) => {
    if (event.target === modal) closeProduct();
  });
  modal?.addEventListener("cancel", (event) => {
    event.preventDefault();
    closeProduct();
  });
  modalAddButton?.addEventListener("click", () => {
    if (activeProductId) addProduct(activeProductId, modalImage, modalAddButton, activeVariantId, activeFlourId, activeSugarId);
  });
  window.addEventListener("noshi:cart-change", updateCartUI);
  window.addEventListener("storage", updateCartUI);
  // زر الرجوع يعيد الصفحة من الذاكرة، فنحدّث عدد السلة.
  window.addEventListener("pageshow", (event) => { if (event.persisted) updateCartUI(); });

  renderProducts();
  updateCartUI();

  // Site interactions kept independent from shopping logic.
  const menuToggle = document.querySelector(".menu-toggle");
  const navLinks = document.getElementById("navLinks");
  menuToggle?.addEventListener("click", () => {
    menuToggle.classList.toggle("active");
    navLinks?.classList.toggle("open");
  });
  navLinks?.querySelectorAll("a, button").forEach((link) => {
    link.addEventListener("click", () => {
      menuToggle?.classList.remove("active");
      navLinks?.classList.remove("open");
    });
  });

  document.querySelectorAll(".faq-item").forEach((item) => {
    item.querySelector(".faq-question")?.addEventListener("click", () => {
      const wasOpen = item.classList.contains("active");
      document.querySelectorAll(".faq-item").forEach((faq) => faq.classList.remove("active"));
      if (!wasOpen) item.classList.add("active");
    });
  });

  const scrollTopButton = document.getElementById("scrollTopBtn");
  window.addEventListener("scroll", () => scrollTopButton?.classList.toggle("visible", window.scrollY > 300), { passive: true });
  scrollTopButton?.addEventListener("click", () => window.scrollTo({ top: 0, behavior: "smooth" }));

  const revealSections = Array.from(document.querySelectorAll(".fade-in-section"));
  const revealAll = () => {
    revealSections.forEach((section) => section.classList.add("is-visible"));
    document.documentElement.classList.remove("noshi-reveal-pending");
  };
  try {
    if (!("IntersectionObserver" in window)) {
      revealAll();
    } else {
      const observer = new IntersectionObserver((entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) entry.target.classList.add("is-visible");
        });
      }, { threshold: 0 }); // Tall mobile sections may never reach 8% intersection.
      revealSections.forEach((section) => observer.observe(section));
      document.documentElement.classList.add("noshi-reveal-observing");

      // If a mobile WebView drops an observer callback, recover visible sections.
      let revealRescueTimer = null;
      const rescueVisibleSections = () => {
        revealRescueTimer = null;
        revealSections.forEach((section) => {
          if (section.classList.contains("is-visible")) return;
          const rect = section.getBoundingClientRect();
          if (rect.bottom > 0 && rect.top < window.innerHeight) section.classList.add("is-visible");
        });
      };
      const scheduleRevealRescue = () => {
        if (revealRescueTimer !== null) return;
        revealRescueTimer = window.setTimeout(rescueVisibleSections, 1800);
      };
      window.addEventListener("scroll", scheduleRevealRescue, { passive: true });
      window.addEventListener("pageshow", scheduleRevealRescue);
      scheduleRevealRescue();
    }
  } catch (_) {
    revealAll(); // Observer setup must never leave tappable, invisible products.
  }

  const year = document.getElementById("year");
  if (year) year.textContent = String(new Date().getFullYear());
})();
