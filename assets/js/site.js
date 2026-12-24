/*
 * H.R. Legal Associate — site behaviour
 * -------------------------------------
 * Vanilla JavaScript. No build step, no dependencies.
 *
 * Everything here is progressive enhancement. Every page is readable,
 * navigable and complete with JavaScript switched off; this file adds
 * the menus, the reveal animations and the configuration values.
 *
 * Load order (see the <head> of every page):
 *   src/data/images.js -> site-config.js -> image-data.js -> site.js
 */

(function () {
  "use strict";

  var config = window.siteConfig || {};
  var images = window.imageData || {};

  /* Base path for the current page — "" at the root, "../" one folder
     down, and so on. Declared per page on <html data-base="...">, which
     is what keeps every reference working from a file:// URL. */
  var BASE = document.documentElement.getAttribute("data-base") || "";

  var FOCUSABLE =
    'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]),' +
    ' textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

  /* ---------------------------------------------------------------
     Helpers
     --------------------------------------------------------------- */

  function $(selector, scope) {
    return (scope || document).querySelector(selector);
  }

  function $$(selector, scope) {
    return Array.prototype.slice.call((scope || document).querySelectorAll(selector));
  }

  function prefersReducedMotion() {
    return (
      window.matchMedia &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    );
  }

  /* A configuration value is unresolved while it is still {{LIKE_THIS}}. */
  function isPlaceholder(value) {
    return (
      typeof value !== "string" ||
      value === "" ||
      /^\{\{[A-Z0-9_]+\}\}$/.test(value.trim())
    );
  }

  function resolvePath(rootRelativePath) {
    if (!rootRelativePath) return "";
    if (/^([a-z]+:)?\/\//i.test(rootRelativePath)) return rootRelativePath;
    return BASE + rootRelativePath;
  }

  function digitsOnly(value) {
    return String(value).replace(/[^\d+]/g, "");
  }

  /* Keeps Tab inside an open drawer or dialog. */
  function trapFocus(container, event) {
    var items = $$(FOCUSABLE, container).filter(function (el) {
      return el.offsetParent !== null || el === document.activeElement;
    });
    if (!items.length) return;

    var first = items[0];
    var last = items[items.length - 1];

    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  }

  var scrollLocks = 0;

  function lockScroll(locked) {
    scrollLocks = Math.max(0, scrollLocks + (locked ? 1 : -1));
    document.body.classList.toggle("is-locked", scrollLocks > 0);
  }

  /* ---------------------------------------------------------------
     Configuration values
     ---------------------------------------------------------------
     Markup asks for a value with data-config="phone" and, where it is a
     link, data-config-role. While a value is a placeholder the element
     shows a neutral label and any link is left inert rather than
     pointing at a broken target.                                      */

  /* Write text without destroying markup. An element such as the Call
     button holds an icon and a label, so assigning textContent to it
     would wipe both out; those elements either name a [data-config-slot]
     child to receive the text, or get the value as a title instead. */
  function writeConfigText(element, text) {
    var slot = $("[data-config-slot]", element);
    if (slot) {
      slot.textContent = text;
      return true;
    }
    if (element.children.length === 0) {
      element.textContent = text;
      return true;
    }
    element.setAttribute("title", text);
    return false;
  }

  function applyConfigValue(element) {
    var key = element.getAttribute("data-config");
    var role = element.getAttribute("data-config-role") || "text";
    var value = config[key];

    if (isPlaceholder(value)) {
      element.classList.add("is-pending");
      element.setAttribute("data-config-state", "pending");

      var label = element.getAttribute("data-pending-label");
      if (label) writeConfigText(element, label);

      if (element.tagName === "A") {
        element.removeAttribute("href");
        element.setAttribute("role", "link");
        element.setAttribute("aria-disabled", "true");
      }
      return;
    }

    element.classList.remove("is-pending");
    element.removeAttribute("aria-disabled");
    element.setAttribute("data-config-state", "ready");

    /* The address, set over its own lines where the layout allows it. */
    if (role === "lines") {
      var lines = config[key + "Lines"];
      writeConfigLines(element, lines && lines.length ? lines : [value]);
      return;
    }

    if (element.tagName === "A") {
      if (role === "tel") {
        element.setAttribute("href", "tel:" + digitsOnly(value));
      } else if (role === "email") {
        element.setAttribute("href", "mailto:" + value);
      } else if (role === "whatsapp") {
        element.setAttribute("href", "https://wa.me/" + digitsOnly(value).replace(/^\+/, ""));
        element.setAttribute("rel", "noopener noreferrer");
        element.setAttribute("target", "_blank");
      } else if (role === "url") {
        element.setAttribute("href", value);
        element.setAttribute("rel", "noopener noreferrer");
        element.setAttribute("target", "_blank");
      }
    }

    if (element.getAttribute("data-config-text") !== "keep") {
      /* The href wants the number in one form and a reader wants it in
         another: tel: takes "+918318772717", a person reads
         "+91 83187 72717". Where the config carries a display form for a
         key, that is what gets written; the link still uses the raw
         value. */
      var display = config[key + "Display"];
      writeConfigText(element, isPlaceholder(display) ? value : display);
    } else {
      element.removeAttribute("title");
    }
  }

  /* Writes a multi-line value as text nodes separated by <br>, for the
     address where there is room to set it over three lines. Built from
     nodes rather than innerHTML so nothing in the config is ever parsed
     as markup. */
  function writeConfigLines(element, lines) {
    while (element.firstChild) element.removeChild(element.firstChild);
    lines.forEach(function (line, index) {
      if (index) element.appendChild(document.createElement("br"));
      element.appendChild(document.createTextNode(line));
    });
  }

  function initConfig() {
    $$("[data-config]").forEach(applyConfigValue);

    $$("[data-firm-name]").forEach(function (element) {
      element.textContent = config.firmName || "H.R. Legal Associate";
    });

    $$("[data-year]").forEach(function (element) {
      element.textContent = String(new Date().getFullYear());
    });
  }

  /* ---------------------------------------------------------------
     Images
     ---------------------------------------------------------------
     Markup already carries a real src, so images load without waiting
     for JavaScript and the hero still counts for LCP. This pass only
     (a) re-syncs the src if src/data/images.js has been edited without
     the pages being regenerated, and (b) handles failures: advocate
     photographs fall back to the silhouette, remote photographs leave a
     neutral block rather than a broken-image icon.                    */

  function lookupImage(reference) {
    var parts = String(reference).split(".");
    var node = images;
    for (var i = 0; i < parts.length; i += 1) {
      if (!node || typeof node !== "object") return null;
      node = node[parts[i]];
    }
    return node && node.src ? node : null;
  }

  function handleImageFailure(img, record) {
    var fallback = record.fallback ? resolvePath(record.fallback) : null;

    if (fallback && img.getAttribute("src") !== fallback) {
      img.classList.add("is-placeholder");
      img.src = fallback;
      return;
    }

    /* No fallback artwork: let the neutral wrapper stand in. */
    var media = img.closest(".media");
    if (media) media.classList.add("is-failed");
  }

  function initImages() {
    $$("img[data-image]").forEach(function (img) {
      var record = lookupImage(img.getAttribute("data-image"));
      if (!record) return;

      var wanted = resolvePath(record.src);

      img.addEventListener("error", function onError() {
        img.removeEventListener("error", onError);
        handleImageFailure(img, record);
      });

      img.addEventListener("load", function () {
        var media = img.closest(".media");
        if (media) media.classList.remove("is-failed");
        if (record.fallback && img.getAttribute("src") !== resolvePath(record.fallback)) {
          img.classList.remove("is-placeholder");
        }
      });

      if (!img.getAttribute("alt")) img.setAttribute("alt", record.alt || "");
      if (record.width && !img.getAttribute("width")) img.setAttribute("width", record.width);
      if (record.height && !img.getAttribute("height")) img.setAttribute("height", record.height);

      /* Attempt the record's real image whenever the markup points
         elsewhere. Advocate pages ship the silhouette as their src, so
         this line is what makes the photograph appear the moment the
         firm supplies the file — and while the file is absent, the
         error handler above falls straight back to the silhouette. */
      if (img.getAttribute("src") !== wanted) {
        img.src = wanted;
      }

      /* An image that already failed before this script ran. */
      if (img.complete && img.naturalWidth === 0) {
        handleImageFailure(img, record);
      }
    });
  }

  /* ---------------------------------------------------------------
     Header — compact after scrolling
     --------------------------------------------------------------- */

  function initHeader() {
    var header = $("[data-header]");
    if (!header) return;

    var threshold = 24;
    var ticking = false;

    function update() {
      header.classList.toggle("is-scrolled", window.scrollY > threshold);
      ticking = false;
    }

    window.addEventListener(
      "scroll",
      function () {
        if (ticking) return;
        ticking = true;
        window.requestAnimationFrame(update);
      },
      { passive: true }
    );

    update();
  }

  /* ---------------------------------------------------------------
     Current page marker
     --------------------------------------------------------------- */

  function initActiveNav() {
    var path = window.location.pathname.replace(/index\.html?$/i, "");
    var segments = path.split("/").filter(Boolean);
    var current = segments.length ? segments[segments.length - 1] : "";

    $$("[data-nav]").forEach(function (link) {
      var key = link.getAttribute("data-nav");
      var match = key === "home" ? current === "" : current === key;
      if (match) {
        link.setAttribute("aria-current", "page");
      } else {
        link.removeAttribute("aria-current");
      }
    });
  }

  /* ---------------------------------------------------------------
     Desktop dropdown and mega menu
     --------------------------------------------------------------- */

  function initMenus() {
    var triggers = $$("[data-menu-trigger]");
    if (!triggers.length) return;

    /* Long enough that the panel does not vanish when the cursor slips off
       an edge on the way to a link inside it. */
    var CLOSE_DELAY = 420;

    function panelFor(trigger) {
      return document.getElementById(trigger.getAttribute("aria-controls"));
    }

    function setOpen(trigger, open) {
      var panel = panelFor(trigger);
      if (!panel) return;
      trigger.setAttribute("aria-expanded", open ? "true" : "false");
      panel.hidden = !open;
    }

    function closeAll(except) {
      triggers.forEach(function (trigger) {
        if (trigger !== except) setOpen(trigger, false);
      });
    }

    triggers.forEach(function (trigger) {
      var item = trigger.closest(".nav__item");
      var panel = panelFor(trigger);
      if (!panel) return;

      /* Hovering already opened the panel, so the click that follows
         must not read as "toggle" and shut it again. */
      var openedByHover = false;

      setOpen(trigger, false);

      trigger.addEventListener("click", function () {
        if (openedByHover) {
          openedByHover = false;
          return;
        }
        var open = trigger.getAttribute("aria-expanded") === "true";
        closeAll(trigger);
        setOpen(trigger, !open);
      });

      /* A mouse opens the panel by pointing at it; no click needed.
         The old gate was a (hover: hover) media query, which a tablet
         reports as false even with a mouse attached, so on those devices
         hover never worked and the menu could only be clicked open. Asking
         the pointer what it is answers the actual question, and it answers
         it per event, so a mouse plugged in after load works too. Touch and
         pen are left to the click handler above. */
      var closeTimer = null;

      if (item) {
        item.addEventListener("pointerenter", function (event) {
          if (event.pointerType !== "mouse") return;
          window.clearTimeout(closeTimer);
          if (trigger.getAttribute("aria-expanded") !== "true") {
            closeAll(trigger);
            setOpen(trigger, true);
            openedByHover = true;
          }
        });

        /* The panel sits inside the item, so this fires only once the
           cursor has left the trigger and the panel both. */
        item.addEventListener("pointerleave", function (event) {
          if (event.pointerType !== "mouse") return;
          window.clearTimeout(closeTimer);
          closeTimer = window.setTimeout(function () {
            setOpen(trigger, false);
            openedByHover = false;
          }, CLOSE_DELAY);
        });
      }

      /* Close when focus leaves the item entirely. */
      if (item) {
        item.addEventListener("focusout", function (event) {
          if (!item.contains(event.relatedTarget)) setOpen(trigger, false);
        });
      }
    });

    document.addEventListener("keydown", function (event) {
      if (event.key !== "Escape") return;
      var open = triggers.filter(function (t) {
        return t.getAttribute("aria-expanded") === "true";
      });
      if (!open.length) return;
      closeAll();
      open[0].focus();
    });

    document.addEventListener("click", function (event) {
      if (event.target.closest(".nav__item")) return;
      closeAll();
    });
  }

  /* ---------------------------------------------------------------
     Mobile navigation drawer
     --------------------------------------------------------------- */

  function initMobileNav() {
    var toggle = $("[data-drawer-toggle]");
    var drawer = $("[data-drawer]");
    if (!toggle || !drawer) return;

    var closeBtn = $("[data-drawer-close]", drawer);
    var backdrop = $("[data-drawer-backdrop]");
    var lastFocused = null;

    function setOpen(open) {
      toggle.setAttribute("aria-expanded", open ? "true" : "false");
      drawer.hidden = !open;
      if (backdrop) backdrop.hidden = !open;

      /* Let the element paint hidden before transitioning it in. */
      window.requestAnimationFrame(function () {
        drawer.classList.toggle("is-open", open);
        if (backdrop) backdrop.classList.toggle("is-open", open);
      });

      lockScroll(open);

      if (open) {
        lastFocused = document.activeElement;
        (closeBtn || drawer).focus();
      } else if (lastFocused) {
        lastFocused.focus();
        lastFocused = null;
      }
    }

    toggle.addEventListener("click", function () {
      setOpen(toggle.getAttribute("aria-expanded") !== "true");
    });

    if (closeBtn) closeBtn.addEventListener("click", function () { setOpen(false); });
    if (backdrop) backdrop.addEventListener("click", function () { setOpen(false); });

    drawer.addEventListener("keydown", function (event) {
      if (event.key === "Escape") {
        setOpen(false);
      } else if (event.key === "Tab") {
        trapFocus(drawer, event);
      }
    });

    /* Collapsible groups inside the drawer. */
    $$("[data-drawer-sub]", drawer).forEach(function (trigger) {
      var panel = document.getElementById(trigger.getAttribute("aria-controls"));
      if (!panel) return;
      panel.hidden = true;
      trigger.setAttribute("aria-expanded", "false");
      trigger.addEventListener("click", function () {
        var open = trigger.getAttribute("aria-expanded") === "true";
        trigger.setAttribute("aria-expanded", open ? "false" : "true");
        panel.hidden = open;
      });
    });

    /* Reset when the viewport grows past the mobile breakpoint. */
    var wide = window.matchMedia("(min-width: 75.0625em)");
    var onChange = function (event) {
      if (event.matches && toggle.getAttribute("aria-expanded") === "true") {
        setOpen(false);
      }
    };
    if (typeof wide.addEventListener === "function") wide.addEventListener("change", onChange);
    else if (typeof wide.addListener === "function") wide.addListener(onChange);

    setOpen(false);
  }

  /* ---------------------------------------------------------------
     Accordion
     ---------------------------------------------------------------
     Panels are open in the markup so they are readable without
     JavaScript; this collapses them and wires the triggers.          */

  function initAccordions() {
    $$("[data-accordion]").forEach(function (accordion) {
      var single = accordion.getAttribute("data-accordion") === "single";
      var triggers = $$("[data-accordion-trigger]", accordion);

      triggers.forEach(function (trigger) {
        var panel = document.getElementById(trigger.getAttribute("aria-controls"));
        if (!panel) return;

        var startOpen = trigger.getAttribute("data-accordion-open") === "true";
        trigger.setAttribute("aria-expanded", startOpen ? "true" : "false");
        panel.classList.toggle("is-open", startOpen);

        trigger.addEventListener("click", function () {
          var open = trigger.getAttribute("aria-expanded") === "true";

          if (single && !open) {
            triggers.forEach(function (other) {
              if (other === trigger) return;
              var otherPanel = document.getElementById(other.getAttribute("aria-controls"));
              other.setAttribute("aria-expanded", "false");
              if (otherPanel) otherPanel.classList.remove("is-open");
            });
          }

          trigger.setAttribute("aria-expanded", open ? "false" : "true");
          panel.classList.toggle("is-open", !open);
        });
      });
    });
  }

  /* ---------------------------------------------------------------
     Reveal on scroll
     ---------------------------------------------------------------
     The hidden state comes from `.js-reveal` on <html>, which is only
     added when IntersectionObserver is available and reduced motion is
     not requested. If either is untrue, nothing is ever hidden.       */

  function initReveal() {
    var items = $$("[data-reveal]");
    if (!items.length) return;

    if (!("IntersectionObserver" in window) || prefersReducedMotion()) return;

    document.documentElement.classList.add("js-reveal");

    /* Stagger siblings within a group, capped so a long list never
       leaves the last card waiting. */
    $$("[data-reveal-group]").forEach(function (group) {
      var step = parseInt(group.getAttribute("data-reveal-step"), 10) || 90;
      var max = parseInt(group.getAttribute("data-reveal-max"), 10) || 360;
      $$("[data-reveal]", group).forEach(function (child, index) {
        child.style.setProperty("--reveal-delay", Math.min(index * step, max) + "ms");
      });
    });

    var observer = new IntersectionObserver(
      function (entries) {
        entries.forEach(function (entry) {
          if (!entry.isIntersecting) return;
          entry.target.classList.add("is-revealed");
          observer.unobserve(entry.target);
        });
      },
      { rootMargin: "0px 0px -8% 0px", threshold: 0.08 }
    );

    items.forEach(function (item) {
      observer.observe(item);
    });

    /* Safety net: anything still hidden after load gets shown, so a
       mis-observed element can never leave content invisible. */
    window.addEventListener("load", function () {
      window.setTimeout(function () {
        items.forEach(function (item) {
          var box = item.getBoundingClientRect();
          if (box.top < window.innerHeight && !item.classList.contains("is-revealed")) {
            item.classList.add("is-revealed");
          }
        });
      }, 200);
    });
  }

  /* ---------------------------------------------------------------
     Back to top
     --------------------------------------------------------------- */

  /* --------------------------------------------------------------------
     Mobile contact bar
     --------------------------------------------------------------------
     A bar fixed to the bottom of the screen on phones: Call Now on the
     left, with a pulsing green light for "Available 24/7", and Free
     Consultation on the right, which opens WhatsApp.

     It is added here rather than written into each page because many
     pages are hand-committed and never regenerated; every page loads this
     script, so every page gets the same bar. The stylesheet shows it only
     at phone widths, and pads the bottom of the page by the bar's height
     so the footer can still be scrolled clear of it.

     The numbers come from site-config.js, the same source as every other
     call and WhatsApp link, and the hrefs are tel: and wa.me, so the
     analytics click tracking already counts both. If either number is not
     yet published the bar is not added at all, rather than showing a
     button that goes nowhere. */

  var WHATSAPP_GREETING = "Hello, I would like a free consultation.";

  var MOBILE_CTA_ICONS = {
    phone: '<path d="M6.6 3h3l1.5 4-2 1.4a12 12 0 0 0 5.5 5.5l1.4-2 4 1.5v3a2 2 0 0 1-2.2 2A16.8 16.8 0 0 1 4.6 5.2 2 2 0 0 1 6.6 3Z"/>',
    chat: '<path d="M20.5 12a8 8 0 0 1-11.6 7.1L4 20.5l1.4-4.9A8 8 0 1 1 20.5 12Z"/>'
  };

  function mobileCtaIcon(name) {
    return '<svg class="mobile-cta__icon" width="20" height="20" viewBox="0 0 24 24" fill="none"' +
      ' stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"' +
      ' aria-hidden="true" focusable="false">' + MOBILE_CTA_ICONS[name] + "</svg>";
  }

  function initMobileCta() {
    if ($("[data-mobile-cta]")) return;
    if (isPlaceholder(config.phone) || isPlaceholder(config.whatsapp)) return;

    var bar = document.createElement("div");
    bar.className = "mobile-cta";
    bar.setAttribute("data-mobile-cta", "");
    bar.setAttribute("role", "region");
    bar.setAttribute("aria-label", "Call or message the firm");

    var whatsapp = "https://wa.me/" + digitsOnly(config.whatsapp).replace(/^\+/, "") +
      "?text=" + encodeURIComponent(WHATSAPP_GREETING);

    bar.innerHTML =
      '<a class="mobile-cta__btn mobile-cta__btn--call" href="tel:' + digitsOnly(config.phone) + '">' +
        mobileCtaIcon("phone") +
        '<span class="mobile-cta__text">' +
          '<span class="mobile-cta__label">Call Now</span> ' +
          '<span class="mobile-cta__sub"><span class="mobile-cta__live" aria-hidden="true"></span>Available 24/7</span>' +
        "</span>" +
      "</a>" +
      '<a class="mobile-cta__btn mobile-cta__btn--whatsapp" href="' + whatsapp + '"' +
        ' target="_blank" rel="noopener noreferrer">' +
        mobileCtaIcon("chat") +
        '<span class="mobile-cta__text">' +
          '<span class="mobile-cta__label">Free Consultation</span> ' +
          '<span class="mobile-cta__sub">on WhatsApp</span>' +
        "</span>" +
      "</a>";

    document.body.appendChild(bar);
    document.documentElement.classList.add("has-mobile-cta");
  }

  function initBackToTop() {
    var button = $("[data-to-top]");
    if (!button) return;

    var ticking = false;

    function update() {
      button.classList.toggle("is-visible", window.scrollY > 640);
      ticking = false;
    }

    window.addEventListener(
      "scroll",
      function () {
        if (ticking) return;
        ticking = true;
        window.requestAnimationFrame(update);
      },
      { passive: true }
    );

    button.addEventListener("click", function () {
      window.scrollTo({
        top: 0,
        behavior: prefersReducedMotion() ? "auto" : "smooth"
      });
      var main = $("#main");
      if (main) {
        main.setAttribute("tabindex", "-1");
        main.focus({ preventScroll: true });
      }
    });

    update();
  }

  /* ---------------------------------------------------------------
     Retired disclaimer acknowledgement
     ---------------------------------------------------------------
     The site used to open with a disclaimer dialog and remember its
     acceptance under this key in local storage. The dialog has been
     removed, and the privacy policy now says the site stores nothing in
     the browser, so returning visitors' old entry is cleared once.    */

  function clearRetiredStorage() {
    try {
      window.localStorage.removeItem("hrla.disclaimer.accepted");
    } catch (error) {
      /* Storage refused (file://, private mode): nothing to clear. */
    }
  }

  /* ---------------------------------------------------------------
     Structured data
     ---------------------------------------------------------------
     The JSON-LD ships with the same {{PLACEHOLDERS}} as the markup.
     Resolved values are substituted; anything still unresolved is
     removed, so search engines are never told that a placeholder is a
     telephone number.                                                 */

  var PLACEHOLDER_KEYS = {
    PHONE_NUMBER: "phone",
    WHATSAPP_NUMBER: "whatsapp",
    EMAIL_ADDRESS: "email",
    OFFICE_ADDRESS: "address",
    /* PostalAddress keeps locality, region and postal code in their own
       fields, so streetAddress carries only the premises and street. */
    STREET_ADDRESS: "streetAddress",
    POSTAL_CODE: "postalCode",
    GOOGLE_MAPS_URL: "googleMapsUrl"
  };

  function resolveNode(node) {
    var touched = false;

    Object.keys(node).forEach(function (key) {
      var value = node[key];

      if (typeof value === "string") {
        var match = value.match(/^\{\{([A-Z0-9_]+)\}\}$/);
        if (!match) return;

        var resolved = config[PLACEHOLDER_KEYS[match[1]]];
        touched = true;

        if (isPlaceholder(resolved)) {
          /* Deleting from an array would leave a hole, so blank it. */
          if (Array.isArray(node)) node[key] = "";
          else delete node[key];
        } else {
          node[key] = resolved;
        }
      } else if (value && typeof value === "object") {
        if (resolveNode(value)) touched = true;
      }
    });

    return touched;
  }

  function initStructuredData() {
    $$('script[type="application/ld+json"][data-config-json]').forEach(function (node) {
      var data;
      try {
        data = JSON.parse(node.textContent);
      } catch (error) {
        return;
      }
      if (resolveNode(data)) {
        node.textContent = JSON.stringify(data, null, 2);
      }
    });
  }

  /* ---------------------------------------------------------------
     Enquiry form
     --------------------------------------------------------------- */

  function initForms() {
    $$("form[data-form]").forEach(function (form) {
      var notice = $("[data-form-notice]", form);

      if (!isPlaceholder(config.formEndpoint)) {
        form.setAttribute("action", config.formEndpoint);
        form.removeAttribute("data-form-state");
        if (notice) notice.hidden = true;
        return;
      }

      form.setAttribute("data-form-state", "pending");
      $$("input, textarea, select, button", form).forEach(function (field) {
        field.disabled = true;
      });
      if (notice) notice.hidden = false;

      form.addEventListener("submit", function (event) {
        event.preventDefault();
      });
    });

    initFormRedirect();
  }

  /* After an enquiry is sent, take the visitor to /thank-you/ on this
     site instead of Formspree's own page. Google Ads counts a visit to
     that page as a lead, so the visitor is moved there only once Formspree
     has confirmed the enquiry arrived.

     The form keeps its ordinary action, so without JavaScript it posts to
     Formspree exactly as before. With JavaScript it is sent in the
     background; if that fails for any reason (network, a Formspree
     error, a check it wants the visitor to complete), the form is then
     submitted the ordinary way, so an enquiry is never lost. The browser's
     own validation still runs first: this only sees a submit that the
     required fields and the consent box have already allowed. */
  function initFormRedirect() {
    if (!window.fetch || !window.FormData) return;

    $$('form[action*="formspree.io/f/"]').forEach(function (form) {
      form.addEventListener("submit", function (event) {
        if (form.getAttribute("data-form-state") === "pending") return;
        event.preventDefault();
        if (form.hasAttribute("data-sending")) return;

        var button = $('[type="submit"]', form);
        var label = button ? button.textContent : "";
        form.setAttribute("data-sending", "");
        form.setAttribute("aria-busy", "true");
        if (button) {
          button.disabled = true;
          button.textContent = "Sending\u2026";
        }

        function fallBack() {
          form.removeAttribute("data-sending");
          form.removeAttribute("aria-busy");
          if (button) {
            button.disabled = false;
            button.textContent = label;
          }
          /* Native submit: does not fire this listener again. */
          HTMLFormElement.prototype.submit.call(form);
        }

        window.fetch(form.getAttribute("action"), {
          method: "POST",
          body: new FormData(form),
          headers: { Accept: "application/json" }
        }).then(function (response) {
          if (!response.ok) throw new Error("Formspree " + response.status);
          window.location.assign(resolvePath("thank-you/index.html"));
        }).catch(fallBack);
      });
    });
  }

  /* ---------------------------------------------------------------
     Analytics events
     ---------------------------------------------------------------
     Page views are sent by the tag in the head without any help from
     here. This adds the things a visitor does that a page view cannot
     show: reaching for the telephone, WhatsApp or email, opening the
     Google profile or directions, and starting or sending the enquiry
     form.

     One delegated listener on the document, rather than a listener per
     link. The contact links are written by initConfig after this runs and
     several of them are inside menus and panels, so binding to the
     elements themselves would miss whatever did not exist yet.

     Everything here is best-effort. If the tag was never emitted, or the
     remote script could not be reached — which is always the case when
     the site is opened from the filesystem — send() does nothing and the
     click proceeds exactly as it would otherwise. Measurement must never
     be the reason a telephone link fails to work.                       */

  function initAnalytics() {
    function send(name, params) {
      if (typeof window.gtag !== "function") return;
      try {
        window.gtag("event", name, params || {});
      } catch (err) {
        /* Never let measurement break the interaction it is measuring. */
      }
    }

    /* Which link was clicked, if any. Uses closest so a click on the icon
       or the label inside a button still reports the link itself. */
    function linkFrom(target) {
      return target && target.closest ? target.closest("a[href]") : null;
    }

    function describe(link) {
      var label = (link.textContent || "").replace(/\s+/g, " ").trim();
      return {
        link_url: link.getAttribute("href") || "",
        link_text: label.slice(0, 100),
        page_path: location.pathname
      };
    }

    document.addEventListener("click", function (event) {
      var link = linkFrom(event.target);
      if (!link) return;

      var href = link.getAttribute("href") || "";
      var key = link.getAttribute("data-config") || "";
      var info = describe(link);

      if (href.indexOf("tel:") === 0) {
        info.method = "phone";
        send("contact_click", info);
        send("phone_click", info);
      } else if (/^https?:\/\/(?:www\.)?wa\.me\//i.test(href) || key === "whatsapp") {
        info.method = "whatsapp";
        send("contact_click", info);
        send("whatsapp_click", info);
      } else if (href.indexOf("mailto:") === 0) {
        info.method = "email";
        send("contact_click", info);
        send("email_click", info);
      } else if (key === "googleProfileUrl") {
        send("google_profile_click", info);
      } else if (key === "googleMapsUrl") {
        send("directions_click", info);
      }
    }, true);

    /* The enquiry form. form_start fires once, the first time the visitor
       types into or chooses anything in it, which is the "did anyone begin
       filling this in" number. generate_lead fires when it is actually
       submitted — that is a submit listener rather than a click one, so a
       press that the browser rejects for a missing required field is not
       counted as a lead. */
    $$("form").forEach(function (form) {
      if (form.getAttribute("data-form") === "enquiry" && form.hasAttribute("data-form-state")) return;

      var started = false;
      var name = form.className.indexOf("enquiry__form") > -1 ? "enquiry" : "form";

      form.addEventListener("input", function () {
        if (started) return;
        started = true;
        send("form_start", { form_name: name, page_path: location.pathname });
      });

      form.addEventListener("submit", function () {
        send("generate_lead", { form_name: name, page_path: location.pathname });
        send("form_submit", { form_name: name, page_path: location.pathname });
      });
    });
  }

  /* ---------------------------------------------------------------
     Guide category filter
     ---------------------------------------------------------------
     Progressive enhancement over a list that is already complete in the
     markup. Without JavaScript the filter bar is not displayed (CSS
     gates it on `.js`) and every guide stays visible and crawlable, so
     nothing here is load-bearing for reading the page.

     A card revealed by the filter is marked revealed explicitly: while
     it is hidden its bounding box is zero, so neither the observer nor
     the safety net in initReveal would ever bring it back.            */

  function initReviewStream() {
    var root = document.querySelector("[data-review-stream]");
    if (!root) return;
    var track = root.querySelector("[data-review-track]");
    var group = root.querySelector("[data-review-group]");
    var viewport = root.querySelector(".review-stream__viewport");
    var button = root.querySelector("[data-review-pause]");
    var motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    var paused = false;
    function refresh() {
      track.querySelectorAll("[data-review-copy]").forEach(function (copy) { copy.remove(); });
      root.removeAttribute("data-animated");
      button.hidden = true;
      if (motion.matches || group.children.length < 2) return;
      var distance = group.getBoundingClientRect().width + parseFloat(getComputedStyle(track).columnGap || 0);
      if (!distance) return;
      var copies = Math.ceil(viewport.clientWidth / distance);
      for (var i = 0; i < copies; i++) {
        var copy = group.cloneNode(true);
        copy.removeAttribute("data-review-group");
        copy.setAttribute("data-review-copy", "");
        copy.setAttribute("aria-hidden", "true");
        copy.inert = true;
        copy.querySelectorAll("a,button,[tabindex]").forEach(function (link) { link.setAttribute("tabindex", "-1"); });
        track.appendChild(copy);
      }
      root.style.setProperty("--review-distance", distance + "px");
      root.style.setProperty("--review-duration", Math.max(24, distance / 28) + "s");
      root.setAttribute("data-animated", "true");
      button.hidden = false;
    }
    button.addEventListener("click", function () {
      paused = !paused;
      root.setAttribute("data-paused", String(paused));
      button.setAttribute("aria-pressed", String(paused));
      button.textContent = paused ? "Resume scrolling" : "Pause scrolling";
    });
    function visibility() { root.setAttribute("data-inactive", String(document.hidden)); }
    document.addEventListener("visibilitychange", visibility);
    if (motion.addEventListener) motion.addEventListener("change", refresh);
    else motion.addListener(refresh);
    if (window.ResizeObserver) new ResizeObserver(refresh).observe(viewport);
    else window.addEventListener("resize", refresh);
    visibility();
    refresh();
  }

  function initGuideFilters() {
    var bar = $("[data-guide-filters]");
    if (!bar) return;

    var buttons = $$("[data-guide-filter]", bar);
    var cards = $$("[data-guide-card]");
    var count = $("[data-guide-count]", bar);
    var empty = $("[data-guide-empty]");
    if (!buttons.length || !cards.length) return;

    var valid = {};
    buttons.forEach(function (b) {
      valid[b.getAttribute("data-guide-filter")] = true;
    });

    function apply(value, updateHash) {
      var shown = 0;

      cards.forEach(function (card) {
        var cats = (card.getAttribute("data-guide-categories") || "").split(/\s+/);
        var match = value === "all" || cats.indexOf(value) !== -1;
        card.hidden = !match;
        if (match) {
          shown += 1;
          card.classList.add("is-revealed");
        }
      });

      buttons.forEach(function (b) {
        var on = b.getAttribute("data-guide-filter") === value;
        b.classList.toggle("is-active", on);
        b.setAttribute("aria-pressed", on ? "true" : "false");
      });

      if (count) {
        count.textContent =
          value === "all"
            ? "Showing all " + cards.length + " guides."
            : "Showing " + shown + " of " + cards.length + " guides.";
      }
      if (empty) empty.hidden = shown !== 0;

      if (updateHash && window.history && window.history.replaceState) {
        window.history.replaceState(
          null,
          "",
          value === "all"
            ? window.location.pathname + window.location.search
            : "#" + value
        );
      }
    }

    buttons.forEach(function (b) {
      b.addEventListener("click", function () {
        apply(b.getAttribute("data-guide-filter"), true);
      });
    });

    function fromHash() {
      var value = (window.location.hash || "").replace("#", "");
      return valid[value] && value !== "all" ? value : "all";
    }

    /* A category chip on an article links here with #property, so the
       index opens on that category rather than ignoring it. The same
       link followed from this page changes only the fragment, which does
       not reload anything, so the change is listened for as well. */
    apply(fromHash(), false);
    window.addEventListener("hashchange", function () {
      apply(fromHash(), false);
    });
  }

  /* ---------------------------------------------------------------
     Start
     --------------------------------------------------------------- */

  function init() {
    document.documentElement.classList.remove("no-js");
    document.documentElement.classList.add("js");

    if (!prefersReducedMotion()) {
      document.documentElement.classList.add("has-smooth-scroll");
    }

    initConfig();
    initImages();
    initHeader();
    initActiveNav();
    initMenus();
    initMobileNav();
    initAccordions();
    initReveal();
    initMobileCta();
    initBackToTop();
    clearRetiredStorage();
    initStructuredData();
    initForms();
    initAnalytics();
    initGuideFilters();
    initReviewStream();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
