// Knucklewood website: snow, scroll animations, counters, clips that play when you can see them, card tilt, picture viewer.
(() => {
  "use strict";
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const fine = matchMedia("(hover: hover) and (pointer: fine)").matches;

  const year = document.getElementById("year");
  if (year) year.textContent = new Date().getFullYear();

  // ------------------------------------------------------------ nav + hero parallax
  const nav = document.getElementById("nav");
  const hero = document.querySelector(".hero");
  let ticking = false;
  const onScroll = () => {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(() => {
      ticking = false;
      nav.classList.toggle("scrolled", scrollY > 30);
      if (!reduce && hero) hero.style.setProperty("--scroll", Math.min(1, Math.max(0, scrollY / hero.offsetHeight)).toFixed(3));
    });
  };
  addEventListener("scroll", onScroll, { passive: true });
  onScroll();

  // ------------------------------------------------------------ things slide in as you scroll to them
  const reveals = [...document.querySelectorAll(".reveal")];
  reveals.forEach(el => {
    const group = [...el.parentElement.children].filter(c => c.classList.contains("reveal"));
    el.style.setProperty("--d", (group.indexOf(el) * 0.09).toFixed(2) + "s");
  });
  const revealer = new IntersectionObserver(entries => {
    for (const e of entries) {
      if (!e.isIntersecting) continue;
      const el = e.target;
      el.classList.add("in");
      revealer.unobserve(el);
      // once it has landed, tilting takes over its transform
      if (el.classList.contains("tilt")) setTimeout(() => el.classList.add("settled"), 1000 + parseFloat(getComputedStyle(el).getPropertyValue("--d")) * 1000);
    }
  }, { threshold: 0.12, rootMargin: "0px 0px -40px 0px" });
  reveals.forEach(el => revealer.observe(el));

  // ------------------------------------------------------------ counters
  const counter = new IntersectionObserver(entries => {
    for (const e of entries) {
      if (!e.isIntersecting) continue;
      counter.unobserve(e.target);
      const el = e.target, end = +el.dataset.count, suffix = el.dataset.suffix || "";
      if (reduce) { el.textContent = end + suffix; continue; }
      const t0 = performance.now(), dur = 1300;
      const step = now => {
        const k = Math.min(1, (now - t0) / dur);
        el.textContent = Math.round(end * (1 - Math.pow(1 - k, 3))) + suffix;
        if (k < 1) requestAnimationFrame(step);
      };
      el.textContent = "0" + suffix;
      requestAnimationFrame(step);
    }
  }, { threshold: 0.6 });
  document.querySelectorAll("[data-count]").forEach(el => counter.observe(el));

  // ------------------------------------------------------------ clips load and play only while on screen
  const player = new IntersectionObserver(entries => {
    for (const e of entries) {
      const v = e.target;
      if (e.isIntersecting) {
        if (!v.getAttribute("src")) v.src = v.dataset.src;
        if (!reduce) v.play().catch(() => {});
      } else if (!v.paused) {
        v.pause();
      }
    }
  }, { threshold: 0.25 });
  document.querySelectorAll("video[data-src]").forEach(v => player.observe(v));

  // ------------------------------------------------------------ the monster section: drips run, lights flicker
  const monster = document.querySelector(".monster");
  if (monster) {
    const lights = new IntersectionObserver(entries => {
      if (!entries[0].isIntersecting) return;
      monster.classList.add("lit");
      lights.disconnect();
    }, { threshold: 0.2 });
    lights.observe(monster);
  }

  // ------------------------------------------------------------ cards lean toward the mouse
  if (fine && !reduce) {
    document.querySelectorAll(".tilt").forEach(el => {
      el.addEventListener("pointermove", ev => {
        const r = el.getBoundingClientRect();
        const x = (ev.clientX - r.left) / r.width - 0.5, y = (ev.clientY - r.top) / r.height - 0.5;
        el.style.setProperty("--ry", (x * 9).toFixed(2) + "deg");
        el.style.setProperty("--rx", (-y * 9).toFixed(2) + "deg");
      });
      el.addEventListener("pointerleave", () => {
        el.style.setProperty("--rx", "0deg");
        el.style.setProperty("--ry", "0deg");
      });
    });
  }

  // ------------------------------------------------------------ falling snow
  let wind = 0;
  if (fine) addEventListener("pointermove", e => { wind = (e.clientX / innerWidth - 0.5) * 1.4; }, { passive: true });

  const snow = canvas => {
    const ctx = canvas.getContext("2d");
    const dpr = Math.min(2, devicePixelRatio || 1);
    let w = 0, h = 0, flakes = [], running = false, gust = 0;
    const flake = anywhere => {
      const z = Math.random(); // 0 far away, 1 close
      return { x: Math.random() * w, y: anywhere ? Math.random() * h : -8, r: 0.7 + z * 2.7, s: 0.35 + z * 1.15, a: 0.3 + z * 0.65, p: Math.random() * 6.28, q: 0.5 + Math.random() };
    };
    const draw = () => {
      ctx.clearRect(0, 0, w, h);
      ctx.fillStyle = "#fff";
      for (const f of flakes) {
        ctx.globalAlpha = f.a;
        ctx.beginPath();
        ctx.arc(f.x, f.y, f.r, 0, 6.283);
        ctx.fill();
      }
    };
    const size = () => {
      const r = canvas.getBoundingClientRect();
      const widthChanged = Math.abs(r.width - w) > 1;
      w = r.width;
      h = r.height;
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      if (widthChanged) flakes = Array.from({ length: Math.round(Math.min(230, (w * h) / 6500)) }, () => flake(true));
      draw();
    };
    const tick = () => {
      if (!running) return;
      gust += (wind - gust) * 0.02;
      for (const f of flakes) {
        f.p += 0.012 * f.q;
        f.y += f.s;
        f.x += Math.sin(f.p) * 0.45 + gust * f.s;
        if (f.y > h + 8) Object.assign(f, flake(false));
        if (f.x > w + 8) f.x = -8;
        else if (f.x < -8) f.x = w + 8;
      }
      draw();
      requestAnimationFrame(tick);
    };
    size();
    let t;
    addEventListener("resize", () => { clearTimeout(t); t = setTimeout(size, 150); });
    if (reduce) return; // a still snowfall
    new IntersectionObserver(entries => {
      const visible = entries[0].isIntersecting;
      if (visible && !running) { running = true; requestAnimationFrame(tick); }
      else if (!visible) running = false;
    }).observe(canvas);
  };
  document.querySelectorAll("canvas.snow").forEach(snow);

  // ------------------------------------------------------------ picture viewer
  const box = document.querySelector(".lightbox");
  const pics = [...document.querySelectorAll(".gallery .g img")];
  if (box && typeof box.showModal === "function" && pics.length) {
    const big = box.querySelector("img");
    let cur = 0;
    const show = i => {
      cur = (i + pics.length) % pics.length;
      big.src = pics[cur].currentSrc || pics[cur].src;
      big.alt = pics[cur].alt;
      big.style.animation = "none";
      void big.offsetWidth; // restart the zoom-in
      big.style.animation = "";
    };
    pics.forEach((img, i) => img.closest("button").addEventListener("click", () => { show(i); box.showModal(); }));
    box.querySelector(".lb-close").addEventListener("click", () => box.close());
    box.querySelector(".lb-prev").addEventListener("click", () => show(cur - 1));
    box.querySelector(".lb-next").addEventListener("click", () => show(cur + 1));
    box.addEventListener("click", e => { if (e.target === box) box.close(); });
    box.addEventListener("keydown", e => {
      if (e.key === "ArrowLeft") show(cur - 1);
      else if (e.key === "ArrowRight") show(cur + 1);
    });
  }
})();
