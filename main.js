const themeManager = {
  storageKey: "user-color-scheme",
  query: window.matchMedia("(prefers-color-scheme: dark)"),
  normalize(preference) {
    return preference === "light" || preference === "dark"
      ? preference
      : "system";
  },
  getStoredPreference() {
    try {
      return this.normalize(window.localStorage.getItem(this.storageKey));
    } catch {
      return "system";
    }
  },
  getResolvedTheme(preference) {
    return preference === "system"
      ? this.query.matches
        ? "dark"
        : "light"
      : preference;
  },
  applyTheme(preference) {
    const normalizedPreference = this.normalize(preference);
    const resolvedTheme = this.getResolvedTheme(normalizedPreference);
    const root = document.documentElement;

    root.setAttribute("data-theme-preference", normalizedPreference);
    root.setAttribute("data-site-theme", resolvedTheme);
    this.syncControls(normalizedPreference);
  },
  persistPreference(preference) {
    const normalizedPreference = this.normalize(preference);

    try {
      if (normalizedPreference === "system") {
        window.localStorage.removeItem(this.storageKey);
      } else {
        window.localStorage.setItem(this.storageKey, normalizedPreference);
      }
    } catch {
      return;
    }
  },
  setPreference(preference) {
    const normalizedPreference = this.normalize(preference);
    this.persistPreference(normalizedPreference);
    this.applyTheme(normalizedPreference);
  },
  order: ["system", "light", "dark"],
  names: { system: "System", light: "Light", dark: "Dark" },
  nextPreference(preference) {
    return this.order[(this.order.indexOf(preference) + 1) % this.order.length];
  },
  // The icon and word follow html[data-theme-preference] in CSS; only the
  // spoken label needs JS.
  syncControls(preference) {
    const next = this.nextPreference(preference);
    document.querySelectorAll("[data-theme-toggle]").forEach((toggle) => {
      toggle.setAttribute(
        "aria-label",
        `Theme: ${this.names[preference]}. Switch to ${this.names[next]}.`,
      );
    });
  },
  bindControls() {
    document.querySelectorAll("[data-theme-toggle]").forEach((toggle) => {
      if (toggle.dataset.themeBound === "true") return;

      toggle.addEventListener("click", () => {
        // The page's attribute is what is on screen, even where storage
        // is blocked and nothing persists.
        const current = this.normalize(
          document.documentElement.getAttribute("data-theme-preference"),
        );
        this.setPreference(this.nextPreference(current));
      });
      toggle.dataset.themeBound = "true";
      // After first paint, so a page never animates into its saved theme.
      requestAnimationFrame(() =>
        requestAnimationFrame(() => toggle.setAttribute("data-animate", "")),
      );
    });
  },
  handleSystemChange() {
    if (this.getStoredPreference() === "system") {
      this.applyTheme("system");
    }
  },
  init() {
    this.applyTheme(this.getStoredPreference());
    this.bindControls();
    this.query.addEventListener("change", () => this.handleSystemChange());
  },
};

// Observer for Related Posts

function toggleElement(el) {
  el = document.querySelector(el);

  let isToggleAble =
    !el.hasAttribute("show") && !sessionStorage.getItem(el.className);

  if (isToggleAble) {
    el.toggleAttribute("show");
  }
}

function setObserver() {
  const relatedPostWrapper = document.querySelectorAll(".related-posts")[0];
  const observer = new IntersectionObserver(function (entries) {
    const [entry] = entries;

    if (entry.isIntersecting) {
      toggleElement(".hello");
    }
  });

  if (relatedPostWrapper !== undefined) observer.observe(relatedPostWrapper);
}

// Page Visibility API
const _carbonOptimize = {
  isRefreshAble: function () {
    return !(
      typeof document.addEventListener === "undefined" ||
      this.browserSupport().hidden === undefined
    );
  },
  browserSupport: function () {
    let hidden;
    let visibilityChange;
    if (typeof document.hidden !== "undefined") {
      // Opera 12.10 and Firefox 18 and later support
      hidden = "hidden";
      visibilityChange = "visibilitychange";
    } else if (typeof document.msHidden !== "undefined") {
      hidden = "msHidden";
      visibilityChange = "msvisibilitychange";
    } else if (typeof document.webkitHidden !== "undefined") {
      hidden = "webkitHidden";
      visibilityChange = "webkitvisibilitychange";
    }
    return {
      hidden: hidden,
      visibilityChange: visibilityChange,
    };
  },
  handleVisibilityChange: function () {
    const isElementInViewport = function (el) {
      let element = document.querySelector(el);
      let bounding = element.getBoundingClientRect();
      let isVisible;

      if (
        bounding.top >= 0 &&
        bounding.left >= 0 &&
        bounding.right <= window.innerWidth &&
        bounding.bottom <= window.innerHeight
      ) {
        isVisible = true;
      } else {
        isVisible = false;
      }
      return isVisible;
    };

    if (!document.hidden) {
      if (
        typeof _carbonads !== "undefined" &&
        isElementInViewport("#carbonads")
      ) {
        _carbonads.refresh();
      }
    }
  },
  init: function () {
    if (this.isRefreshAble()) {
      document.addEventListener(
        this.browserSupport().visibilityChange,
        this.handleVisibilityChange,
        false,
      );
    }
  },
};

function loadInits() {
  themeManager.init();
  _carbonOptimize.init();
  setObserver();
  initPostToc();
  initCodeCopy();
  initArchiveTimeline();
  initPortrait();
  initFooterScene();
}

document.addEventListener("DOMContentLoaded", loadInits);

function syncPostToc() {
  const toc = document.querySelector(".post-toc");
  if (!toc) return;

  if (window.innerWidth >= 980) {
    toc.setAttribute("open", "");
  } else {
    toc.removeAttribute("open");
  }
}

function initPostToc() {
  const toc = document.querySelector(".post-toc");
  if (!toc) return;

  syncPostToc();
  window.addEventListener("resize", syncPostToc, { passive: true });
  setupTocSpy(toc);
  setupTocInteractions(toc);
}

function setActiveTocLink(toc, id) {
  const links = toc.querySelectorAll(".toc a");
  links.forEach((link) => {
    const isActive = link.getAttribute("href") === `#${id}`;
    link.classList.toggle("active", isActive);
    if (isActive) {
      link.setAttribute("aria-current", "true");
    } else {
      link.removeAttribute("aria-current");
    }
  });
}

function setupTocSpy(toc) {
  const headings = Array.from(
    document.querySelectorAll(".post-body h2[id], .post-body h3[id]"),
  );
  if (headings.length === 0) return;

  let activeId = headings[0].id;
  setActiveTocLink(toc, activeId);

  const observer = new IntersectionObserver(
    (entries) => {
      const visible = entries
        .filter((entry) => entry.isIntersecting)
        .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)[0];

      if (visible && visible.target.id && visible.target.id !== activeId) {
        activeId = visible.target.id;
        setActiveTocLink(toc, activeId);
      }
    },
    {
      rootMargin: "-18% 0px -70% 0px",
      threshold: [0, 1],
    },
  );

  headings.forEach((heading) => observer.observe(heading));
}

function setupTocInteractions(toc) {
  const links = toc.querySelectorAll(".toc a");
  if (links.length === 0) return;

  links.forEach((link) => {
    link.addEventListener("click", () => {
      if (window.innerWidth < 980) {
        toc.removeAttribute("open");
      }
    });
  });
}

function initCodeCopy() {
  const blocks = document.querySelectorAll(".post-body pre, .prose-page pre");
  if (blocks.length === 0 || !navigator.clipboard) return;

  blocks.forEach((block) => {
    if (block.querySelector(".code-copy")) return;

    const button = document.createElement("button");
    button.type = "button";
    button.className = "code-copy";
    button.textContent = "Copy";
    button.setAttribute("aria-label", "Copy code to clipboard");

    const status = document.createElement("span");
    status.className = "sr-only";
    status.setAttribute("aria-live", "polite");
    status.setAttribute("aria-atomic", "true");
    button.append(status);

    button.addEventListener("click", async () => {
      const code = block.querySelector("code");
      const text = (code ? code.innerText : block.innerText).replace(/\n$/, "");
      try {
        await navigator.clipboard.writeText(text);
        button.textContent = "Copied";
        button.dataset.copied = "true";
        button.append(status);
        status.textContent = "Code copied to clipboard";
        window.setTimeout(() => {
          button.textContent = "Copy";
          delete button.dataset.copied;
          button.append(status);
          status.textContent = "";
        }, 1400);
      } catch {
        button.textContent = "Failed";
        button.append(status);
        status.textContent = "Copy failed";
        window.setTimeout(() => {
          button.textContent = "Copy";
          button.append(status);
          status.textContent = "";
        }, 1400);
      }
    });

    block.prepend(button);
  });
}

function initArchiveTimeline() {
  const groups = Array.from(
    document.querySelectorAll("[data-archive-year-group]"),
  );
  const nav = document.querySelector(".archive-jump-nav");
  if (groups.length === 0 || !nav) return;

  nav.querySelectorAll("[data-year-link]").forEach((link) => {
    link.addEventListener("click", () => {
      const href = link.getAttribute("href");
      if (!href) return;
      const id = href.replace("#", "");
      const target = document.getElementById(id);
      if (!target) return;

      window.requestAnimationFrame(() => {
        target.scrollIntoView({ block: "start" });
      });
    });
  });

  const observer = new IntersectionObserver(
    (entries) => {
      const visible = entries
        .filter((entry) => entry.isIntersecting)
        .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)[0];
      if (!visible) return;

      const year = visible.target.getAttribute("data-archive-year-group");
      if (!year) return;

      const current = nav.querySelector('[aria-current="true"]');
      if (current?.getAttribute("data-year-link") === year) return;

      nav.querySelectorAll("[data-year-link]").forEach((link) => {
        const isActive = link.getAttribute("data-year-link") === year;
        if (isActive) {
          link.setAttribute("aria-current", "true");
          // Where the row scrolls sideways, bring the new year onto it.
          if (nav.scrollWidth > nav.clientWidth) {
            const navBox = nav.getBoundingClientRect();
            const linkBox = link.getBoundingClientRect();
            nav.scrollTo({
              left:
                nav.scrollLeft +
                linkBox.left -
                navBox.left -
                (navBox.width - linkBox.width) / 2,
            });
          }
        } else {
          link.removeAttribute("aria-current");
        }
      });
    },
    {
      rootMargin: "-12% 0px -78% 0px",
      threshold: [0, 1],
    },
  );

  groups.forEach((group) => {
    observer.observe(group);
  });
}

// A mouse reveals the photo by hovering, so its clicks are ignored; touch, pen
// and keyboard toggle. data-touch also stops a tap's sticky :hover pinning it.
function initPortrait() {
  document
    .querySelectorAll("[data-portrait] .portrait-frame")
    .forEach((frame) => {
      let pointerType = "";
      frame.addEventListener("pointerdown", (event) => {
        pointerType = event.pointerType;
        if (pointerType !== "mouse") frame.dataset.touch = "true";
      });
      // A mouse arriving after a tap hands control back to hover.
      frame.addEventListener("pointerenter", (event) => {
        if (event.pointerType !== "mouse" || !frame.dataset.touch) return;
        delete frame.dataset.touch;
        frame.setAttribute("aria-pressed", "false");
      });
      frame.addEventListener("click", (event) => {
        const fromKeyboard = event.detail === 0;
        if (!fromKeyboard && pointerType === "mouse") return;
        const showing = frame.getAttribute("aria-pressed") === "true";
        frame.setAttribute("aria-pressed", showing ? "false" : "true");
      });
    });
}

// Plays the footer scene's settle once, the first time it scrolls into view.
// Without this script the scene simply shows, since only data-armed hides it.
function initFooterScene() {
  const scene = document.querySelector("[data-footer-scene]");
  if (!scene || !("IntersectionObserver" in window)) return;
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)");
  if (reduce.matches) return;

  // Randomness keeps the loops from looking replayed: every figure gets its
  // own hop length, delay and entrance, and every glint or star its own beat.
  const rand = (min, max) => min + Math.random() * (max - min);
  const set = (el, vars) => {
    for (const [key, value] of Object.entries(vars))
      el.style.setProperty(key, value);
  };
  const figures = scene.querySelectorAll(".fs-dad, .fs-older, .fs-younger");
  figures.forEach((el, i) => {
    const name = ["dad", "older", "younger"].find((n) =>
      el.classList.contains(`fs-${n}`),
    );
    const shadow = scene.querySelector(`.fs-shadow[data-for="${name}"]`);
    const vars = {
      "--hop": `${rand(1.35, 1.75).toFixed(2)}s`,
      "--hop-delay": `${(-rand(0, 2)).toFixed(2)}s`,
      "--enter": `${(0.45 + i * 0.12 + rand(0, 0.1)).toFixed(2)}s`,
      "--boop-delay": `${(i * 0.07 + rand(0, 0.05)).toFixed(2)}s`,
    };
    set(el, vars);
    if (shadow) set(shadow, vars);
  });
  scene
    .querySelectorAll(".fs-mom")
    .forEach((el) => set(el, { "--enter": `${rand(0.3, 0.4).toFixed(2)}s` }));
  scene
    .querySelectorAll(".fs-splash")
    .forEach((el) => set(el, { "--enter": "0.5s" }));

  // Clouds drift left to right and wrap around, each at its own speed; the
  // bigger ones, nearer, go faster. Distances are in cqw of the stage.
  const drifts = [...scene.querySelectorAll(".fs-clouds")].map((el) => {
    const x = parseFloat(el.style.getPropertyValue("--x"));
    const w = parseFloat(el.style.getPropertyValue("--w"));
    const speed = (0.35 + w / 40) * rand(0.85, 1.15); // % of the stage per second
    const exit = (100 - x) / (100 + w);
    const anim = el.animate(
      [
        { translate: "0 0", offset: 0 },
        { translate: `${100 - x}cqw 0`, offset: exit },
        { translate: `${-(x + w)}cqw 0`, offset: Math.min(exit + 0.0001, 1) },
        { translate: "0 0", offset: 1 },
      ],
      {
        duration: ((100 + w) / speed) * 1000,
        iterations: Infinity,
        easing: "linear",
      },
    );
    anim.pause();
    return anim;
  });

  const spawn = (host, cls, count, make) => {
    for (let i = 0; i < count; i++) {
      const span = document.createElement("span");
      span.className = cls;
      set(span, make(i));
      host.append(span);
    }
  };
  const dayFx = scene.querySelector('[data-fx="day"]');
  const duskFx = scene.querySelector('[data-fx="dusk"]');
  if (dayFx) {
    spawn(dayFx, "fs-glint", 12, () => ({
      "--x": `${rand(20, 98).toFixed(1)}%`,
      "--y": `${rand(38, 55).toFixed(1)}%`,
      "--s": `${rand(0.22, 0.4).toFixed(2)}%`,
      "--d": `${rand(2.4, 4.8).toFixed(2)}s`,
      "--delay": `${(-rand(0, 4.8)).toFixed(2)}s`,
    }));
    // Feet of the father and the two boys on the 1536x1024 source.
    const feet = [50.5, 59.5, 67.5];
    spawn(dayFx, "fs-drop", 15, (i) => ({
      "--x": `${(feet[i % 3] + rand(-3, 3)).toFixed(1)}%`,
      "--y": `${rand(61, 63.5).toFixed(1)}%`,
      "--s": `${rand(0.14, 0.28).toFixed(2)}%`,
      "--dx": `${rand(-1.4, 1.4).toFixed(2)}rem`,
      "--dy": `${(-rand(0.6, 1.8)).toFixed(2)}rem`,
      "--d": `${rand(1.1, 1.9).toFixed(2)}s`,
      "--delay": `${(-rand(0, 2)).toFixed(2)}s`,
    }));
  }
  // The mother claps for the jumpers every few seconds, on her own clock so
  // it never falls into step with them, and once more when a pointer sends
  // them up for a bigger jump.
  const isDark = () =>
    getComputedStyle(scene.querySelector(".footer-scene-dusk")).opacity !== "0";
  const mom = scene.querySelector(".fs-mom.fs-sprite");
  const clap = () => {
    if (!mom || mom.dataset.clap !== undefined || isDark()) return;
    mom.dataset.clap = "";
  };
  if (mom)
    mom.addEventListener("animationend", (e) => {
      if (e.animationName === "fs-clap-frames") delete mom.dataset.clap;
    });
  let clapTimer;
  const queueClap = () => {
    clearTimeout(clapTimer);
    if (!mom || !scene.dataset.inview) return;
    clapTimer = setTimeout(
      () => {
        clap();
        queueClap();
      },
      rand(4500, 9000),
    );
  };

  let meteor;
  if (duskFx) {
    spawn(duskFx, "fs-star", 16, () => ({
      // The crop shows the sky only from about 25% of the height down.
      "--x": `${rand(42, 98).toFixed(1)}%`,
      "--y": `${rand(25.5, 31).toFixed(1)}%`,
      "--s": `${rand(0.1, 0.2).toFixed(2)}%`,
      "--d": `${rand(1.8, 4.5).toFixed(2)}s`,
      "--delay": `${(-rand(0, 4.5)).toFixed(2)}s`,
    }));
    meteor = document.createElement("span");
    meteor.className = "fs-meteor";
    duskFx.append(meteor);
  }

  let meteorTimer;
  const queueMeteor = () => {
    clearTimeout(meteorTimer);
    if (!meteor || !scene.dataset.inview) return;
    meteorTimer = setTimeout(
      () => {
        if (isDark()) {
          set(meteor, {
            "--x": `${rand(45, 75).toFixed(1)}%`,
            "--y": `${rand(25, 27.5).toFixed(1)}%`,
            "--s": "6%",
          });
          meteor.removeAttribute("data-go");
          void meteor.offsetWidth;
          meteor.dataset.go = "";
        }
        queueMeteor();
      },
      rand(6000, 14000),
    );
  };

  // A pointer over the scene sends the children up for a bigger jump, or
  // gives the family at dusk a squeeze.
  scene.addEventListener("pointerenter", () => {
    if (!scene.dataset.anim) return;
    setTimeout(clap, 350);
    scene
      .querySelectorAll(".fs-dad, .fs-older, .fs-younger, .fs-family")
      .forEach((el) => {
        if (el.dataset.boop !== undefined) return;
        // The shadow boops with its jumper, and both loops restart together
        // when the boop ends, so pose, jump and shadow stay in step.
        const name = [...el.classList]
          .find(
            (c) => c.startsWith("fs-") && c !== "fs-layer" && c !== "fs-sprite",
          )
          ?.slice(3);
        const shadow = scene.querySelector(`.fs-shadow[data-for="${name}"]`);
        const pair = shadow ? [el, shadow] : [el];
        pair.forEach((p) => (p.dataset.boop = ""));
        el.addEventListener(
          "animationend",
          () => pair.forEach((p) => delete p.dataset.boop),
          { once: true },
        );
      });
  });

  scene.dataset.anim = "true";
  const rect = scene.getBoundingClientRect();
  const startsBelow = rect.top >= window.innerHeight;
  if (startsBelow) scene.dataset.armed = "true";
  const observer = new IntersectionObserver(
    (entries) => {
      const entry = entries[entries.length - 1];
      if (entry.isIntersecting) {
        scene.dataset.inview = "true";
        drifts.forEach((anim) => anim.play());
        if (entry.intersectionRatio >= 0.35) scene.dataset.shown = "true";
        queueMeteor();
        queueClap();
      } else {
        delete scene.dataset.inview;
        drifts.forEach((anim) => anim.pause());
        clearTimeout(meteorTimer);
        clearTimeout(clapTimer);
      }
    },
    { threshold: [0, 0.35] },
  );
  observer.observe(scene);

  // Reduce motion turned on mid-visit: settle into the static painting, as a
  // page loaded with it would.
  reduce.addEventListener("change", () => {
    if (!reduce.matches) return;
    observer.disconnect();
    clearTimeout(meteorTimer);
    clearTimeout(clapTimer);
    drifts.forEach((anim) => anim.cancel());
    scene.querySelectorAll(".fs-fx").forEach((fx) => fx.replaceChildren());
    delete scene.dataset.anim;
    delete scene.dataset.armed;
  });
}
