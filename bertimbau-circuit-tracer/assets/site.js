/* Site do projeto. Todo gráfico de resultado lê um JSON de docs/data/, gerado pelos scripts
 * do repositório (evaluate.py, intervention_experiment.py, build_site.py). Nenhum número é
 * digitado à mão aqui; os dois diagramas didáticos levam o rótulo "ilustração". */
(function () {
  "use strict";
  const NS = "http://www.w3.org/2000/svg";
  const $ = (id) => document.getElementById(id);
  // ---------------------------------------------------------------- idioma
  // ?lang=en ou ?lang=pt na URL, depois a escolha salva, depois o idioma do navegador.
  const LANG = (function () {
    let l = new URLSearchParams(location.search).get("lang");
    try { if (l) localStorage.setItem("idioma", l); else l = localStorage.getItem("idioma"); } catch (e) {}
    if (!l) l = (navigator.language || "pt").toLowerCase().startsWith("pt") ? "pt" : "en";
    return l === "en" ? "en" : "pt";
  })();
  const EN = LANG === "en", LOC = EN ? "en-US" : "pt-BR";
  const T = (pt, en) => (EN ? en : pt);
  const fmt = (x, d = 2) => Number(x).toLocaleString(LOC, { minimumFractionDigits: d, maximumFractionDigits: d });
  const pct = (x, d = 0) => fmt(100 * x, d) + "%";
  const signed = (x, d = 2) => (x >= 0 ? "+" : "−") + fmt(Math.abs(x), d);
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  function s(tag, attrs, parent) {
    const e = document.createElementNS(NS, tag);
    for (const k in attrs || {}) k === "text" ? (e.textContent = attrs[k]) : e.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(e);
    return e;
  }
  const tip = document.createElement("div");
  tip.className = "tipbox";
  tip.setAttribute("role", "tooltip");
  document.body.appendChild(tip);
  function showTip(html, ev) {
    tip.innerHTML = html;
    tip.classList.add("on");
    const w = tip.offsetWidth, x = Math.min(window.innerWidth - w - 8, ev.clientX + 14);
    tip.style.left = Math.max(8, x) + "px";
    tip.style.top = ev.clientY + 16 + "px";
  }
  const hideTip = () => tip.classList.remove("on");
  function hoverTip(el, html) {
    el.addEventListener("mouseenter", (ev) => showTip(html, ev));
    el.addEventListener("mousemove", (ev) => showTip(html, ev));
    el.addEventListener("mouseleave", hideTip);
    el.addEventListener("focus", () => { const r = el.getBoundingClientRect(); showTip(html, { clientX: r.left, clientY: r.bottom }); });
    el.addEventListener("blur", hideTip);
  }
  function picks(el, labels, onPick, start) {
    el.innerHTML = "";
    const bs = labels.map((t, i) => {
      const b = document.createElement("button");
      b.type = "button";
      b.setAttribute("role", "tab");
      b.textContent = t;
      if (EN && GLOSS[t]) b.title = GLOSS[t];
      b.addEventListener("click", () => choose(i));
      el.appendChild(b);
      return b;
    });
    function choose(i) { bs.forEach((b, k) => b.setAttribute("aria-selected", k === i ? "true" : "false")); onPick(i); }
    choose(start || 0);
  }
  // redesenha o gráfico quando a largura do contêiner muda, para o texto não encolher no celular
  function responsive(host, draw) {
    let last = -1, timer = null;
    const run = () => { const w = Math.max(260, Math.floor(host.clientWidth)); if (w !== last) { last = w; draw(w); } };
    run();
    window.addEventListener("resize", () => { clearTimeout(timer); timer = setTimeout(run, 120); });
  }
  const maskHtml = (t) => esc(t).replace("[MASK]", '<span class="m">[MASK]</span>');
  function hbars(el, rows) {
    const max = Math.max.apply(null, rows.map((r) => r.v).concat([1e-9]));
    el.innerHTML = rows.map((r) => `<div class="hbar ${r.cls || ""}" title="${esc(r.name)}: ${r.label}"><span class="name">${esc(r.name)}</span><span class="track"><i style="width:${(100 * r.v / max).toFixed(1)}%"></i></span><span class="v">${r.label}</span></div>`).join("");
  }
  function table(el, head, rows) {
    el.innerHTML = '<div class="scroll"><table><thead><tr>' + head.map((h) => `<th>${h}</th>`).join("") + "</tr></thead><tbody>" + rows.map((r) => "<tr>" + r.map((c) => `<td>${c}</td>`).join("") + "</tr>").join("") + "</tbody></table></div>";
  }

  // textos fixos da página: troca pelo inglês de assets/i18n-en.js, indexado pelo texto em português
  (function staticText() {
    const b = document.getElementById("idioma");
    b.textContent = EN ? "PT" : "EN";
    b.setAttribute("aria-label", EN ? "Mudar para português" : "Switch to English");
    b.addEventListener("click", () => {
      try { localStorage.setItem("idioma", EN ? "pt" : "en"); } catch (e) {}
      const u = new URL(location.href);
      u.searchParams.delete("lang");
      location.replace(u.toString());
    });
    if (!EN) return;
    document.documentElement.lang = "en";
    const D = window.SITE_EN || {};
    document.querySelectorAll("title, .skip, nav a, .eyebrow, h1, h2, h3, p.lead, p.how, p.note, p.cta a, p.links a, .tag, #clt-replay, summary, #limites strong, #limites li, #substituto li, .foot p:first-child, #aviso-smoke").forEach((e) => {
      const en = D[e.innerHTML.trim()];
      if (en) e.innerHTML = en;
    });
    const m = document.querySelector('meta[name="description"]');
    if (m) m.content = "Attribution graphs for BERTimbau base, a Portuguese BERT, with cross-layer transcoders. See, layer by layer, where the word the model puts in the [MASK] comes from.";
    document.querySelectorAll("pre code").forEach((c) => (c.innerHTML = c.innerHTML.replace(/pasta ou repo do HF/g, "folder or HF repo")));
    document.querySelector("nav").setAttribute("aria-label", "Sections");
    $("tema").textContent = "Theme";
    $("tema").setAttribute("aria-label", "Switch between light and dark theme");
  })();
  // glosas em inglês das frases de exemplo (o modelo é de português)
  const GLOSS = {
    "A capital da França é [MASK].": "The capital of France is [MASK].",
    "Tinha uma pedra no meio do [MASK].": "There was a stone in the middle of the [MASK]. (a line by the poet Drummond; expected: “road”)",
    "O contrário de quente é [MASK].": "The opposite of hot is [MASK].",
    "Segunda, terça, quarta, quinta e [MASK].": "Monday, Tuesday, Wednesday, Thursday and [MASK].",
    "A capital da Argentina é [MASK].": "The capital of Argentina is [MASK].",
  };
  const gloss = (t) => (EN && GLOSS[t] ? `<span class="gloss">${esc(GLOSS[t])}</span>` : "");

  // ---------------------------------------------------------------- tema
  (function theme() {
    const root = document.documentElement;
    try { const saved = localStorage.getItem("tema"); if (saved) root.dataset.theme = saved; } catch (e) {}
    $("tema").addEventListener("click", () => {
      const dark = root.dataset.theme ? root.dataset.theme === "dark" : window.matchMedia("(prefers-color-scheme: dark)").matches;
      root.dataset.theme = dark ? "light" : "dark";
      try { localStorage.setItem("tema", root.dataset.theme); } catch (e) {}
    });
  })();

  // ---------------------------------------------------------------- ilustrações
  function ilusNeuronios() {
    const host = $("ilus-neuronios");
    responsive(host, (cw) => {
      host.innerHTML = "";
      const narrow = cw < 620, W = narrow ? Math.min(cw, 340) : 720, H = narrow ? 470 : 250;
      const svg = s("svg", { viewBox: `0 0 ${W} ${H}`, width: W, height: H, style: `max-width:${W}px`, role: "img", "aria-label": T("Ilustração: neurônios respondem a vários assuntos misturados; features, a um assunto cada.", "Illustration: neurons respond to several mixed topics; features, to one topic each.") }, host);
      const defs = s("defs", {}, svg);
      const pats = [["p-lin", '<path d="M0 6 L6 0" stroke="var(--ink)" stroke-width="1.6"/>'], ["p-dot", '<circle cx="3" cy="3" r="1.4" fill="var(--ink)"/>'], ["p-hor", '<path d="M0 3 H6" stroke="var(--ink)" stroke-width="1.6"/>']];
      pats.forEach(([id, body]) => { const p = s("pattern", { id, width: 6, height: 6, patternUnits: "userSpaceOnUse" }, defs); p.innerHTML = body; });
      const fills = ["var(--ink2)", "url(#p-lin)", "url(#p-dot)", "url(#p-hor)"], names = T(["capitais", "dias da semana", "pontuação", "negação"], ["capitals", "days of the week", "punctuation", "negation"]);
      s("text", { class: "cap", x: 4, y: 18, text: T("Neurônios: vários assuntos em cada um", "Neurons: several topics in each") }, svg);
      const mix = [[0, 1, 2], [1, 3], [0, 2, 3], [2, 1], [3, 0, 1], [0, 3], [1, 2, 3], [2, 0]];
      mix.forEach((m, i) => {
        const x = 4 + (i % 4) * 78, y = 32 + Math.floor(i / 4) * 78, w = 62;
        m.forEach((k, j) => s("rect", { x: x + (j * w) / m.length, y, width: w / m.length, height: w, fill: fills[k], stroke: "var(--surface)", "stroke-width": 2 }, svg));
        s("rect", { x, y, width: w, height: w, fill: "none", stroke: "var(--ink2)", rx: 6 }, svg);
      });
      const fx = narrow ? 4 : 380, fy = narrow ? 222 : 0;
      s("text", { class: "cap", x: fx, y: fy + 18, text: T("Features: um assunto em cada (o esperado)", "Features: one topic each (the expectation)") }, svg);
      names.forEach((n, k) => {
        const x = fx + 32 + k * (narrow ? 76 : 84), y = fy + 66, words = n.split(" ");
        s("circle", { cx: x, cy: y, r: 26, fill: fills[k], stroke: "var(--feat)", "stroke-width": 4 }, svg);
        const lines = words.length > 2 ? [words.slice(0, 2).join(" "), words.slice(2).join(" ")] : [n];
        lines.forEach((ln, q) => s("text", { x, y: y + 46 + q * 14, "text-anchor": "middle", text: ln }, svg));
      });
      const ly = narrow ? 388 : 216;
      names.forEach((n, k) => {
        const x = 4 + (narrow ? (k % 2) * 170 : k * 170), y = ly + (narrow ? Math.floor(k / 2) * 28 : 0);
        s("rect", { x, y, width: 16, height: 16, fill: fills[k], stroke: "var(--ink2)", rx: 3 }, svg);
        s("text", { x: x + 22, y: y + 13, text: n }, svg);
      });
    });
  }

  function ilusClt() {
    const host = $("ilus-clt"), L = 12;
    let timers = [], mlps = [], feats = [], played = false;
    function play() {
      played = true;
      timers.forEach(clearTimeout);
      timers = [];
      if (reduced) { mlps.forEach((m) => m.classList.add("gone")); feats.forEach((f) => f.classList.remove("clt-off")); return; }
      mlps.forEach((m) => m.classList.remove("gone"));
      feats.forEach((f) => f.classList.add("clt-off"));
      for (let l = 0; l < L; l++) timers.push(setTimeout(() => { mlps[l].classList.add("gone"); feats[l].classList.remove("clt-off"); }, 600 + l * 380));
    }
    responsive(host, (cw) => {
      host.innerHTML = "";
      mlps = []; feats = [];
      const W = Math.min(cw, 760), narrow = W < 520, ROW = 26, TOP = 34, H = TOP + L * ROW + 8;
      const LAB = 66, MW = narrow ? 56 : 150, FX = LAB + MW + (narrow ? 26 : 70), GAP = (W - FX - 14) / (L - 1);
      const svg = s("svg", { viewBox: `0 0 ${W} ${H}`, width: W, height: H, role: "img", "aria-label": T("Ilustração: as 12 MLPs do BERTimbau são trocadas por features que leem em uma camada e escrevem naquela e nas seguintes.", "Illustration: BERTimbau’s 12 MLPs are replaced by features that read in one layer and write to that layer and the following ones.") }, host);
      const y = (l) => TOP + (L - 1 - l) * ROW + ROW / 2;
      s("text", { class: "cap", x: LAB, y: 18, text: "MLPs" }, svg);
      s("text", { class: "cap", x: FX - 8, y: 18, text: T("Features do CLT", "CLT features") }, svg);
      for (let l = 0; l < L; l++) {
        s("text", { x: 0, y: y(l) + 4, text: T("camada ", "layer ") + l }, svg);
        mlps.push(s("rect", { class: "clt-mlp", x: LAB, y: y(l) - 9, width: MW, height: 18, rx: 5, fill: "var(--ink2)" }, svg));
        s("line", { x1: FX - 12, x2: W - 2, y1: y(l) + ROW / 2, y2: y(l) + ROW / 2, stroke: "var(--grid)" }, svg);
      }
      for (let l = 0; l < L; l++) {
        const x = FX + l * GAP, g = s("g", { class: "clt-feat clt-off" }, svg);
        for (let t = l; t < L; t++) s("line", { x1: x, x2: x, y1: y(t) + ROW / 2 - 3, y2: y(t) - ROW / 2 + 3, stroke: "var(--feat)", "stroke-width": 5, "stroke-linecap": "round", opacity: (0.8 - 0.55 * (t - l) / L).toFixed(2) }, g);
        s("circle", { cx: x, cy: y(l), r: 7, fill: "var(--feat)", stroke: "var(--surface)", "stroke-width": 2 }, g);
        feats.push(g);
      }
      if (played || reduced) { mlps.forEach((m) => m.classList.add("gone")); feats.forEach((f) => f.classList.remove("clt-off")); }
    });
    $("clt-replay").onclick = play;
    if ("IntersectionObserver" in window && !reduced) {
      const io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { play(); io.disconnect(); } }), { threshold: 0.4 });
      io.observe(host);
    } else play();
    window.cltPlay = play;
  }

  function ilusSubst() {
    const host = $("ilus-subst");
    responsive(host, (cw) => {
      host.innerHTML = "";
      const V = cw < 640, W = V ? Math.max(Math.min(cw, 340), 286) : 740, H = V ? 596 : 290;
      const svg = s("svg", { viewBox: `0 0 ${W} ${H}`, width: W, height: H, style: `max-width:${W}px`, role: "img", "aria-label": T("Ilustração de uma camada do modelo substituto: atenção e LayerNorms congelados, e no lugar da MLP a soma das features desta camada, das features de camadas anteriores e de um nó de erro.", "Illustration of one layer of the replacement model: attention and LayerNorms frozen, and in place of the MLP the sum of this layer’s features, earlier layers’ features and an error node.") }, host);
      s("defs", {}, svg).innerHTML = '<marker id="ar" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 0 L10 5 L0 10 z" fill="var(--ink2)"/></marker>';
      // u = ao longo do caminho; v = para o lado (negativo: features; positivo: atalho residual)
      const U = V ? { in: 34, at: 86, a1: 140, l1: 190, h: 244, m: 318, a2: 392, l2: 442, out: 500 } : { in: 34, at: 122, a1: 196, l1: 270, h: 342, m: 446, a2: 550, l2: 624, out: 708 };
      const M0 = V ? 92 : 178, SK = V ? 70 : 50, FV = V ? 84 : 104;
      const P = (u, v) => (V ? [M0 - v, u] : [u, M0 + v]);
      const line = (pts, o) => s("path", Object.assign({ d: "M" + pts.map((p) => p.join(" ")).join(" L"), fill: "none", stroke: "var(--ink2)", "stroke-width": 1.5, "marker-end": "url(#ar)" }, o || {}), svg);
      const BW = V ? 96 : 78, BH = V ? 30 : 34, half = V ? BH / 2 : BW / 2, MW = V ? 96 : 96, mhalf = V ? BH / 2 : MW / 2;
      const flow = (u1, u2) => line([P(u1, 0), P(u2, 0)]);
      flow(U.in + (V ? 8 : 26), U.at - half); flow(U.at + half, U.a1 - 9); flow(U.a1 + 9, U.l1 - half); flow(U.l1 + half, U.m - mhalf);
      flow(U.m + mhalf, U.a2 - 9); flow(U.a2 + 9, U.l2 - half); flow(U.l2 + half, U.out - (V ? 14 : 26));
      // atalhos residuais
      line([P(U.in + (V ? 18 : 32), 0), P(U.in + (V ? 18 : 32), SK), P(U.a1, SK), P(U.a1, 9)]);
      line([P(U.h, 0), P(U.h, SK), P(U.a2, SK), P(U.a2, 9)]);
      const box = (u, w, label, frozen) => {
        const [x, y] = P(u, 0), bw = V ? BW : w;
        s("rect", { x: x - bw / 2, y: y - BH / 2, width: bw, height: BH, rx: 6, fill: "var(--surface)", stroke: "var(--ink2)", "stroke-width": 1.5, "stroke-dasharray": frozen ? "5 4" : null }, svg);
        s("text", { x, y: y + 4, "text-anchor": "middle", text: label }, svg);
      };
      const plus = (u) => { const [x, y] = P(u, 0); s("circle", { cx: x, cy: y, r: 9, fill: "var(--surface)", stroke: "var(--ink2)", "stroke-width": 1.5 }, svg); s("text", { x, y: y + 4, "text-anchor": "middle", text: "+" }, svg); };
      box(U.at, BW, T("Atenção", "Attention"), true); box(U.l1, BW, "LayerNorm", true); box(U.l2, BW, "LayerNorm", true);
      plus(U.a1); plus(U.a2);
      const [mx, my] = P(U.m, 0), mw = V ? BW : MW;
      s("rect", { x: mx - mw / 2, y: my - BH / 2, width: mw, height: BH, rx: 6, fill: "var(--surface)", stroke: "var(--feat)", "stroke-width": 2.5 }, svg);
      s("text", { class: "cap", x: mx, y: my + 4, "text-anchor": "middle", text: T("soma", "sum") }, svg);
      const [hx, hy] = P(U.h, 0);
      s("circle", { cx: hx, cy: hy, r: 4, fill: "var(--ink2)" }, svg);
      const io = (u, lab) => { const [x, y] = P(u, 0); s("text", { class: "cap", x: V ? x : x - 26, y: V ? y - 4 : y + 4, "text-anchor": V ? "middle" : "start", text: lab }, svg); };
      io(U.in, T("entrada", "input")); 
      { const [x, y] = P(U.out, 0); s("text", { class: "cap", x: V ? x : x - 22, y: V ? y + 12 : y + 4, "text-anchor": V ? "middle" : "start", text: T("saída", "output") }, svg); }
      // quem escreve no lugar da MLP
      const D = V ? 62 : 104;
      const items = [
        { u: U.m - D, kind: "feat", lab: T(["features", "desta camada"], ["this layer’s", "features"]) },
        { u: U.m, kind: "prev", lab: V ? T(["features de", "camadas", "anteriores"], ["earlier", "layers’", "features"]) : T(["features de", "camadas anteriores"], ["earlier layers’", "features"]) },
        { u: U.m + D, kind: "err", lab: T(["nó de erro"], ["error node"]) },
      ];
      items.forEach((it) => {
        const [x, y] = P(it.u, -FV);
        const [tx, ty] = V ? [mx + mw / 2, my + (it.u - U.m) * 0.18] : [mx + (it.u - U.m) * 0.3, my - BH / 2];
        line([V ? [x - 12, y] : [x, y + 12], [tx, ty]]);
        if (it.kind === "err") s("rect", { x: x - 8, y: y - 8, width: 16, height: 16, rx: 2, fill: "var(--surface)", stroke: "var(--err)", "stroke-width": 2.5, transform: `rotate(45 ${x} ${y})` }, svg);
        else s("circle", { cx: x, cy: y, r: 9, fill: it.kind === "feat" ? "var(--feat)" : "var(--surface)", stroke: "var(--feat)", "stroke-width": 2.5 }, svg);
        it.lab.forEach((ln, q) => s("text", V ? { x: x + 16, y: y + 4 + (q - (it.lab.length - 1) / 2) * 14, text: ln } : { x, y: y - 18 - (it.lab.length - 1 - q) * 14, "text-anchor": "middle", text: ln }, svg));
      });
      // leitura: de h para as features desta camada
      const [fx, fy] = P(U.m - D, -FV);
      line(V ? [[hx + 5, hy + 2], [fx - 6, fy - 11]] : [[hx + 2, hy - 5], [fx - 10, fy + 8]], { "stroke-dasharray": "2 3" });
      const [lx, ly] = V ? [hx + 12, hy - 10] : [(hx + fx) / 2 - 16, (hy + fy) / 2 + 2];
      s("text", { x: lx, y: ly, "text-anchor": V ? "start" : "end", text: T("leem aqui", "read here") }, svg);
      // legenda
      const gy = H - 14;
      s("rect", { x: 4, y: gy - 11, width: 22, height: 14, rx: 3, fill: "none", stroke: "var(--ink2)", "stroke-width": 1.5, "stroke-dasharray": "5 4" }, svg);
      s("text", { x: 32, y: gy, text: T("congelado nos valores da frase", "frozen at the sentence’s values") }, svg);
      const g2 = V ? [4, gy - 22] : [250, gy];
      s("circle", { cx: g2[0] + 11, cy: g2[1] - 4, r: 9, fill: "var(--surface)", stroke: "var(--ink2)", "stroke-width": 1.5 }, svg);
      s("text", { x: g2[0] + 11, y: g2[1], "text-anchor": "middle", text: "+" }, svg);
      s("text", { x: g2[0] + 28, y: g2[1], text: T("soma com o atalho residual", "added to the residual shortcut") }, svg);
    });
  }

  // ---------------------------------------------------------------- 1. previsões
  function secPrevisoes(G) {
    picks($("pick-pred"), G.frases.map((f) => f.texto), (i) => {
      const f = G.frases[i];
      $("pred-titulo").textContent = T(`Para esta frase, a aposta do BERTimbau é “${f.alvo}”, com ${pct(f.prob_alvo)} de probabilidade`, `For this sentence, BERTimbau’s guess is “${f.alvo}”, with ${pct(f.prob_alvo)} probability`);
      $("pred-frase").innerHTML = maskHtml(f.texto) + gloss(f.texto);
      hbars($("pred-chart"), f.previsoes.slice(0, 8).map((p) => ({ name: p.token, v: p.prob, label: pct(p.prob, 1), cls: p.token === f.alvo ? "alvo" : "" })));
    });
  }

  // ---------------------------------------------------------------- 4. grafo
  function secGrafo(G) {
    let started = false;
    picks($("pick-grafo"), G.frases.map((f) => f.texto), (i) => {
      const f = G.frases[i], r = f.resumo;
      $("grafo-titulo").textContent = T(`“${f.texto}” → ${f.alvo}: ${r.features_no_grafo} features desenhadas, que cobrem ${pct(r.cobertura_nos)} da influência; ${pct(r.influencia_erros)} do total passa por nós de erro`, `“${f.texto}” → ${f.alvo}: ${r.features_no_grafo} features drawn, covering ${pct(r.cobertura_nos)} of the influence; ${pct(r.influencia_erros)} of the total flows through error nodes`);
      window.vista = BertimbauCircuit.mount($("grafo-view"), f, { autoplay: started, startAtEnd: false, lang: LANG });
    });
    if ("IntersectionObserver" in window && !reduced) {
      const io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting && !started) { started = true; window.vista.play(); io.disconnect(); } }), { threshold: 0.25 });
      io.observe($("grafo-view"));
    }
  }

  // ---------------------------------------------------------------- 5. intervenções
  function secTeste(I, G) {
    const N = Object.keys(I.resumo).map(Number).sort((a, b) => b - a)[0], key = String(N), R = I.sorteios_por_frase, sum = I.resumo[key], FQ = I.frequentes;
    const demo = G.frases.map((f) => I.frases.find((x) => x.texto === f.texto)).filter(Boolean);
    const list = demo.length ? demo : I.frases.slice(0, 4);
    picks($("pick-int"), list.map((f) => f.texto), (i) => {
      const f = list[i], d = f.por_n[key];
      $("int-titulo-1").textContent = T(`Desligar as ${N} features mais influentes leva “${f.alvo}” de ${pct(d.top.prob_antes)} para ${pct(d.top.prob_depois)}; desligar ${N} sorteadas de força parecida deixa em ${pct(d.top.pareado.prob_depois_media)}`, `Switching off the ${N} most influential features takes “${f.alvo}” from ${pct(d.top.prob_antes)} to ${pct(d.top.prob_depois)}; switching off ${N} random ones of similar strength leaves it at ${pct(d.top.pareado.prob_depois_media)}`);
      hbars($("int-bars"), [
        { name: T("antes", "before"), v: d.top.prob_antes, label: pct(d.top.prob_antes, 1), cls: "alvo" },
        { name: T(`sem as ${N} mais influentes`, `without the ${N} most influential`), v: d.top.prob_depois, label: pct(d.top.prob_depois, 1), cls: "feat" },
        { name: T(`sem as ${N} mais a favor`, `without the ${N} most in favour`), v: d.a_favor.prob_depois, label: pct(d.a_favor.prob_depois, 1), cls: "favor" },
        { name: T(`sem as ${N} mais a favor, fora as frequentes`, `without the ${N} most in favour, frequent ones excluded`), v: d.a_favor_especificas.prob_depois, label: pct(d.a_favor_especificas.prob_depois, 1), cls: "favor2" },
        { name: T(`sem ${N} sorteadas de força parecida (média)`, `without ${N} random ones of similar strength (mean)`), v: d.top.pareado.prob_depois_media, label: pct(d.top.pareado.prob_depois_media, 1), cls: "hollow" },
      ]);
      const after = d.top.top_depois.slice(0, 3).map(([t, p]) => `${esc(t)} (${pct(p)})`).join(", ");
      $("int-bars").insertAdjacentHTML("beforeend", `<p class="muted" style="margin:12px 0 0">${T(`Depois de desligar as ${N} mais influentes, as previsões passam a ser`, `After switching off the ${N} most influential, the predictions become`)}: ${after}. ${T(`Das ${N}, ${d.top.n_frequentes} são features frequentes.`, `Of those ${N}, ${d.top.n_frequentes} are frequent features.`)}</p>`);
    });

    const st = sum.top, sf = sum.a_favor, ste = sum.top_especificas, sfe = sum.a_favor_especificas;
    $("int-titulo-2").textContent = T(`Em ${st.frases_em_que_caiu_mais_que_todos_os_pareados} de ${I.n_frases} frases, desligar as ${N} features mais influentes derrubou o logit mais do que todos os ${R} sorteios de força parecida`, `In ${st.frases_em_que_caiu_mais_que_todos_os_pareados} of ${I.n_frases} sentences, switching off the ${N} most influential features lowered the logit more than all ${R} random draws of similar strength`);
    $("int-nota").innerHTML = T(
      `<b>Sinal.</b> “Mais influentes” são as de maior influência sem sinal, que podem empurrar a favor ou contra a palavra: desligá-las baixou o logit em ${st.frases_em_que_o_logit_caiu} de ${I.n_frases} frases (média de ${signed(st.delta_logit_media)}). “Mais a favor” são as ${N} de maior contribuição positiva no grafo: baixou em ${sf.frases_em_que_o_logit_caiu} de ${I.n_frases} (média de ${signed(sf.delta_logit_media)}).<br><b>Features frequentes.</b> ${FQ.n_features_frequentes} das ${FQ.n_features.toLocaleString(LOC)} features ficam ativas em mais de ${pct(FQ.limiar)} dos tokens. Elas entram em quase todo grafo (em média, ${fmt(st.frequentes_por_frase_media, 1)} das ${N} mais influentes de cada frase) e respondem por parte do efeito: sem elas, a média cai para ${signed(ste.delta_logit_media)} (mais influentes) e ${signed(sfe.delta_logit_media)} (mais a favor).<br><b>Controle.</b> Sortear features ao acaso é um controle fraco (média de ${signed(st.sorteio_delta_logit_media)}), porque a maioria escreve pouco. O gráfico usa features sorteadas de força parecida, que mudam o logit em ${signed(st.pareado_delta_logit_media)}, em média.`,
      `<b>Sign.</b> “Most influential” means the largest unsigned influence, which may push for or against the word: switching them off lowered the logit in ${st.frases_em_que_o_logit_caiu} of ${I.n_frases} sentences (mean ${signed(st.delta_logit_media)}). “Most in favour” are the ${N} with the largest positive contribution in the graph: it dropped in ${sf.frases_em_que_o_logit_caiu} of ${I.n_frases} (mean ${signed(sf.delta_logit_media)}).<br><b>Frequent features.</b> ${FQ.n_features_frequentes} of the ${FQ.n_features.toLocaleString(LOC)} features are active on more than ${pct(FQ.limiar)} of tokens. They show up in almost every graph (on average, ${fmt(st.frequentes_por_frase_media, 1)} of each sentence’s ${N} most influential) and account for part of the effect: without them, the mean drops to ${signed(ste.delta_logit_media)} (most influential) and ${signed(sfe.delta_logit_media)} (most in favour).<br><b>Control.</b> Drawing features uniformly at random is a weak control (mean ${signed(st.sorteio_delta_logit_media)}), because most of them write very little. The chart uses random features of similar strength, which change the logit by ${signed(st.pareado_delta_logit_media)} on average.`);
    const rows = I.frases.map((f) => { const d = f.por_n[key]; return { f, d, a: d.a_favor.delta_logit, e: d.a_favor_especificas.delta_logit, t: d.top.delta_logit, c: d.top.pareado.delta_logit_media, sd: d.top.pareado.delta_logit_dp }; }).sort((a, b) => a.t - b.t);
    const lo = Math.min.apply(null, rows.map((r) => Math.min(r.t, r.a, r.e, r.c - r.sd))), hi = Math.max.apply(null, rows.map((r) => Math.max(r.t, r.a, r.e, r.c + r.sd)).concat([0]));
    const host = $("int-dots"), t2 = $("int-titulo-2").textContent;
    host.className = "chart";
    responsive(host, (W) => {
      const RH = 34, PADL = 4, PADR = 14, TOP = 26, H = TOP + rows.length * RH + 6, chars = Math.floor((W - 10) / 6.4);
      const x = (v) => PADL + ((v - lo) / (hi - lo || 1)) * (W - PADL - PADR);
      host.innerHTML = `<div class="legend"><span><svg width="14" height="14"><circle cx="7" cy="7" r="5" fill="var(--feat)"/></svg>${N} ${T("mais influentes", "most influential")}</span><span><svg width="14" height="14"><rect x="2.5" y="2.5" width="9" height="9" rx="1.5" fill="var(--pos)"/></svg>${N} ${T("mais a favor", "most in favour")}</span><span><svg width="14" height="14"><rect x="3" y="3" width="8" height="8" rx="1.5" fill="var(--surface)" stroke="var(--pos)" stroke-width="2"/></svg>${T("mais a favor, fora as frequentes", "most in favour, frequent ones excluded")}</span><span><svg width="14" height="14"><polygon points="7,1 13,7 7,13 1,7" fill="var(--surface)" stroke="var(--ink2)" stroke-width="2"/></svg>${N} ${T("sorteadas de força parecida (média ± desvio-padrão)", "random of similar strength (mean ± standard deviation)")}</span></div>`;
      const svg = s("svg", { viewBox: `0 0 ${W} ${H}`, width: W, height: H, role: "img", "aria-label": t2 }, host);
      s("line", { class: "axis", x1: x(0), x2: x(0), y1: TOP - 6, y2: H }, svg);
      s("text", { x: x(0), y: 12, "text-anchor": "end", text: T("variação do logit: 0", "change in logit: 0") }, svg);
      s("text", { x: x(lo), y: 12, text: fmt(lo, 1) }, svg);
      rows.forEach((r, i) => {
        const y = TOP + i * RH + 24, g = s("g", { tabindex: 0 }, svg);
        s("text", { class: "lab", x: PADL, y: y - 10, text: r.f.texto.length > chars ? r.f.texto.slice(0, chars - 1) + "…" : r.f.texto }, g);
        s("line", { class: "grid", x1: PADL, x2: W - PADR, y1: y, y2: y }, g);
        s("line", { x1: x(r.c - r.sd), x2: x(r.c + r.sd), y1: y, y2: y, stroke: "var(--ink2)", "stroke-width": 2 }, g);
        const cx = x(r.c);
        s("polygon", { points: `${cx},${y - 5.5} ${cx + 5.5},${y} ${cx},${y + 5.5} ${cx - 5.5},${y}`, fill: "var(--surface)", stroke: "var(--ink2)", "stroke-width": 2 }, g);
        s("rect", { x: x(r.a) - 5, y: y - 5, width: 10, height: 10, rx: 1.5, fill: "var(--pos)", stroke: "var(--surface)", "stroke-width": 2 }, g);
        s("rect", { x: x(r.e) - 4, y: y - 4, width: 8, height: 8, rx: 1.5, fill: "var(--surface)", stroke: "var(--pos)", "stroke-width": 2 }, g);
        s("circle", { cx: x(r.t), cy: y, r: 5.5, fill: "var(--feat)", stroke: "var(--surface)", "stroke-width": 2 }, g);
        s("rect", { x: 0, y: y - 24, width: W, height: RH, fill: "transparent" }, g);
        hoverTip(g, T(`<b>${esc(r.f.texto)}</b><br>previsão: ${esc(r.f.alvo)}<br>${N} mais influentes: ${signed(r.t)}<br>${N} mais a favor: ${signed(r.a)}<br>mais a favor, fora as frequentes: ${signed(r.e)}<br>${N} sorteadas de força parecida: ${signed(r.c)} ± ${fmt(r.sd)}`, `<b>${esc(r.f.texto)}</b><br>prediction: ${esc(r.f.alvo)}<br>${N} most influential: ${signed(r.t)}<br>${N} most in favour: ${signed(r.a)}<br>most in favour, frequent ones excluded: ${signed(r.e)}<br>${N} random of similar strength: ${signed(r.c)} ± ${fmt(r.sd)}`));
      });
    });
    table($("int-table"), T(["Frase", "Previsão", "Δ mais influentes", "Δ mais a favor", "Δ mais influentes, fora as frequentes", "Δ mais a favor, fora as frequentes", "Δ sorteadas de força parecida", "Δ sorteadas ao acaso", "p antes", "p depois (mais influentes)"], ["Sentence", "Prediction", "Δ most influential", "Δ most in favour", "Δ most influential, frequent excluded", "Δ most in favour, frequent excluded", "Δ random of similar strength", "Δ uniformly random", "p before", "p after (most influential)"]),
      rows.map((r) => [esc(r.f.texto), esc(r.f.alvo), signed(r.t), signed(r.a), signed(r.d.top_especificas.delta_logit), signed(r.e), `${signed(r.c)} ± ${fmt(r.sd)}`, `${signed(r.d.top.sorteio.delta_logit_media)} ± ${fmt(r.d.top.sorteio.delta_logit_dp)}`, pct(r.d.top.prob_antes), pct(r.d.top.prob_depois)]));
    return { N, key, R };
  }

  // ---------------------------------------------------------------- 6. confiança
  function lineChart(host, series, xs, title) {
    host.className = "chart";
    responsive(host, (W) => drawLine(host, series, xs, title, W));
  }
  function drawLine(host, series, xs, title, W) {
    const H = 280, L = 40, R = 46, TP = 14, B = 34;
    const max = Math.max.apply(null, series.flatMap((q) => q.v)) * 1.12 || 1;
    const X = (i) => L + (i / (xs.length - 1 || 1)) * (W - L - R), Y = (v) => TP + (1 - v / max) * (H - TP - B);
    host.innerHTML = series.length > 1 ? '<div class="legend">' + series.map((q) => `<span><svg width="22" height="12"><line x1="0" y1="6" x2="22" y2="6" stroke="${q.color}" stroke-width="2"/>${q.square ? `<rect x="7" y="2" width="8" height="8" fill="${q.color}"/>` : `<circle cx="11" cy="6" r="4" fill="${q.color}"/>`}</svg>${q.name}</span>`).join("") + "</div>" : "";
    const svg = s("svg", { viewBox: `0 0 ${W} ${H}`, width: W, height: H, role: "img", "aria-label": title }, host);
    const ticks = 4;
    for (let i = 0; i <= ticks; i++) {
      const v = (max / 1.12) * (i / ticks);
      s("line", { class: "grid", x1: L, x2: W - R, y1: Y(v), y2: Y(v) }, svg);
      s("text", { x: L - 6, y: Y(v) + 4, "text-anchor": "end", text: fmt(v, 2) }, svg);
    }
    xs.forEach((l, i) => s("text", { x: X(i), y: H - B + 16, "text-anchor": "middle", text: l }, svg));
    s("text", { x: (L + W - R) / 2, y: H - 2, "text-anchor": "middle", text: T("camada", "layer") }, svg);
    series.forEach((q) => {
      s("path", { d: q.v.map((v, i) => (i ? "L" : "M") + X(i) + "," + Y(v)).join(" "), fill: "none", stroke: q.color, "stroke-width": 2, "stroke-linejoin": "round" }, svg);
      q.v.forEach((v, i) => (q.square ? s("rect", { x: X(i) - 4, y: Y(v) - 4, width: 8, height: 8, fill: q.color, stroke: "var(--surface)", "stroke-width": 1.5 }, svg) : s("circle", { cx: X(i), cy: Y(v), r: 4.5, fill: q.color, stroke: "var(--surface)", "stroke-width": 1.5 }, svg)));
      s("text", { class: "lab", x: X(xs.length - 1) + 9, y: Y(q.v[q.v.length - 1]) + 4, text: q.name }, svg);
    });
    const cross = s("line", { class: "axis", y1: TP, y2: H - B, opacity: 0 }, svg);
    xs.forEach((l, i) => {
      const hit = s("rect", { x: X(i) - (W - L - R) / xs.length / 2, y: TP, width: (W - L - R) / xs.length, height: H - TP - B, fill: "transparent", tabindex: 0 }, svg);
      const html = `<b>${T("camada", "layer")} ${l}</b><br>` + series.map((q) => `${q.name}: ${fmt(q.v[i], 3)}`).join("<br>");
      hoverTip(hit, html);
      const on = () => { cross.setAttribute("x1", X(i)); cross.setAttribute("x2", X(i)); cross.setAttribute("opacity", 1); };
      hit.addEventListener("mouseenter", on);
      hit.addEventListener("focus", on);
      hit.addEventListener("mouseleave", () => cross.setAttribute("opacity", 0));
      hit.addEventListener("blur", () => cross.setAttribute("opacity", 0));
    });
  }

  function secConfianca(M, I, G, info) {
    const names = Object.keys(M.modelos), clt = M.modelos.CLT, plt = M.modelos.PLT;
    const layers = clt.por_camada.map((r) => r.camada);
    const series = names.map((n) => ({ name: n, v: M.modelos[n].por_camada.map((r) => r.fvu_sem_especiais), color: n === "CLT" ? "var(--s1)" : "var(--s2)", square: n !== "CLT" }));
    let t = T(`O CLT deixa de explicar, em média, ${pct(clt.fvu_medio_sem_especiais)} da variância da saída das MLPs`, `On average, the CLT leaves ${pct(clt.fvu_medio_sem_especiais)} of the variance of the MLP outputs unexplained`);
    if (plt) {
      const a = clt.fvu_medio_sem_especiais, b = plt.fvu_medio_sem_especiais;
      t = a < b ? T(`O CLT reconstrói melhor que o PLT: FVU médio de ${fmt(a, 3)} contra ${fmt(b, 3)}`, `The CLT reconstructs better than the PLT: mean FVU of ${fmt(a, 3)} against ${fmt(b, 3)}`) : T(`O PLT reconstrói melhor que o CLT: FVU médio de ${fmt(b, 3)} contra ${fmt(a, 3)}`, `The PLT reconstructs better than the CLT: mean FVU of ${fmt(b, 3)} against ${fmt(a, 3)}`);
    }
    $("fvu-titulo").textContent = t;
    lineChart($("fvu-chart"), series, layers, t);
    const head = [T("Camada", "Layer")].concat(names.flatMap((n) => [`FVU ${n}`, T(`FVU ${n}, com [CLS] e [SEP]`, `FVU ${n}, with [CLS] and [SEP]`), `L0 ${n}`, T(`Mortas ${n}`, `Dead ${n}`)]));
    table($("fvu-table"), head, layers.map((l, i) => [l].concat(names.flatMap((n) => { const r = M.modelos[n].por_camada[i]; return [fmt(r.fvu_sem_especiais, 3), fmt(r.fvu, 3), fmt(r.l0, 1), pct(r.mortas_pct / 100, 1)]; }))));

    const f = clt.troca_das_mlps_sem_erro, base = M.baseline_media;
    let ft = T(`Trocando todas as MLPs pelo CLT, a palavra mais provável se mantém em ${pct(f.top1)} dos [MASK]`, `With all MLPs swapped for the CLT, the most likely word stays the same in ${pct(f.top1)} of the [MASK] positions`);
    ft += plt ? ` (PLT: ${pct(plt.troca_das_mlps_sem_erro.top1)}; ${T("trocando pela média", "swapping for the mean")}: ${pct(base.top1)})` : ` (${T("trocando pela média", "swapping for the mean")}: ${pct(base.top1)})`;
    $("fid-titulo").textContent = ft;
    const bars = names.map((n) => ({ name: n, v: M.modelos[n].troca_das_mlps_sem_erro.top1, label: pct(M.modelos[n].troca_das_mlps_sem_erro.top1, 1), cls: n === "CLT" ? "s1" : "s2" }));
    bars.push({ name: T("MLPs → média", "MLPs → mean"), v: base.top1, label: pct(base.top1, 1), cls: "hollow" });
    hbars($("fid-chart"), bars);
    $("fid-chart").querySelectorAll(".hbar.s1 .track i").forEach((e) => (e.style.background = "var(--s1)"));
    $("fid-chart").querySelectorAll(".hbar.s2 .track i").forEach((e) => (e.style.background = "var(--s2)"));
    let kpi = '<div class="kpi">' + names.map((n) => `<span><b>${fmt(M.modelos[n].troca_das_mlps_sem_erro.kl, 2)}</b>${T("KL com o", "KL with the")} ${n}</span>`).join("") + `<span><b>${fmt(base.kl, 2)}</b>${T("KL com a média", "KL with the mean")}</span></div>`;
    kpi += `<p class="muted" style="margin:14px 0 0">${T("KL entre a distribuição original e a do modelo com as MLPs trocadas (zero = idênticas), em", "KL between the original distribution and that of the model with the MLPs swapped (zero = identical), over")} ${f.n_mask.toLocaleString(LOC)} ${T("posições de [MASK]", "[MASK] positions")}. `;
    if (plt) kpi += T(`O CLT tem ${fmt(clt.n_parametros / plt.n_parametros, 1)} vezes mais parâmetros que o PLT (${fmt(clt.n_parametros / 1e6, 0)} M contra ${fmt(plt.n_parametros / 1e6, 0)} M); a comparação fixa o número de features, o k e os tokens de treino, e não o tamanho.`, `The CLT has ${fmt(clt.n_parametros / plt.n_parametros, 1)} times as many parameters as the PLT (${fmt(clt.n_parametros / 1e6, 0)} M against ${fmt(plt.n_parametros / 1e6, 0)} M); the comparison fixes the number of features, k and the training tokens, not the size.`);
    $("fid-kl").innerHTML = kpi + "</p>";

    // influência dos nós de erro
    const pts = I.frases.map((x) => ({ v: x.influencia_erros, t: x.texto })).sort((a, b) => a.v - b.v);
    const med = pts.length % 2 ? pts[(pts.length - 1) / 2].v : (pts[pts.length / 2 - 1].v + pts[pts.length / 2].v) / 2;
    const et = T(`Em mediana, ${pct(med)} da influência de um grafo passa por nós de erro (de ${pct(pts[0].v)} a ${pct(pts[pts.length - 1].v)} nas ${pts.length} frases)`, `At the median, ${pct(med)} of a graph’s influence flows through error nodes (from ${pct(pts[0].v)} to ${pct(pts[pts.length - 1].v)} across the ${pts.length} sentences)`);
    $("err-titulo").textContent = et;
    const host = $("err-chart");
    host.className = "chart";
    responsive(host, (W) => {
      host.innerHTML = "";
      const H = 104, L = 8, R = 8, Y = 52, X = (v) => L + v * (W - L - R);
      const svg = s("svg", { viewBox: `0 0 ${W} ${H}`, width: W, height: H, role: "img", "aria-label": et }, host);
      s("line", { class: "axis", x1: L, x2: W - R, y1: Y + 20, y2: Y + 20 }, svg);
      (W < 480 ? [0, 0.5, 1] : [0, 0.25, 0.5, 0.75, 1]).forEach((v) => { s("line", { class: "grid", x1: X(v), x2: X(v), y1: Y - 22, y2: Y + 20 }, svg); s("text", { x: X(v), y: Y + 38, "text-anchor": v === 0 ? "start" : v === 1 ? "end" : "middle", text: pct(v) }, svg); });
      s("line", { x1: X(med), x2: X(med), y1: Y - 34, y2: Y + 20, stroke: "var(--ink)", "stroke-width": 2 }, svg);
      const right = X(med) < W - 110;
      s("text", { class: "lab", x: X(med) + (right ? 6 : -6), y: Y - 26, "text-anchor": right ? "start" : "end", text: T("mediana ", "median ") + pct(med) }, svg);
      pts.forEach((p, i) => {
        const x = X(p.v), y = Y + ((i % 3) - 1) * 11;
        const d = s("polygon", { points: `${x},${y - 6} ${x + 6},${y} ${x},${y + 6} ${x - 6},${y}`, fill: "var(--surface)", stroke: "var(--err)", "stroke-width": 2, tabindex: 0 }, svg);
        hoverTip(d, T(`<b>${esc(p.t)}</b><br>influência por nós de erro: ${pct(p.v, 1)}`, `<b>${esc(p.t)}</b><br>influence through error nodes: ${pct(p.v, 1)}`));
      });
    });

    // onde falhou
    const key = info.key, N = info.N, fails = [];
    I.frases.forEach((x) => {
      const d = x.por_n[key];
      if (d.top.delta_logit >= d.top.pareado.delta_logit_media) fails.push({ x, why: T(`Desligar as ${N} features mais influentes mudou o logit em ${signed(d.top.delta_logit)}, o que não é uma queda maior que a média dos sorteios de força parecida (${signed(d.top.pareado.delta_logit_media)}). A influência não tem sinal: parte dessas features empurrava contra a palavra.`, `Switching off the ${N} most influential features changed the logit by ${signed(d.top.delta_logit)}, which is not a bigger drop than the mean of the random draws of similar strength (${signed(d.top.pareado.delta_logit_media)}). Influence is unsigned: some of these features were pushing against the word.`) });
      else if (!d.top.caiu_mais_que_todos_os_pareados) fails.push({ x, why: T(`Pelo menos um dos ${info.R} sorteios de força parecida derrubou o logit tanto quanto as ${N} features mais influentes (${signed(d.top.delta_logit)}; pior sorteio: ${signed(d.top.pareado.delta_logit_min)}).`, `At least one of the ${info.R} random draws of similar strength lowered the logit as much as the ${N} most influential features (${signed(d.top.delta_logit)}; worst draw: ${signed(d.top.pareado.delta_logit_min)}).`) });
    });
    const worst = I.frases.slice().sort((a, b) => b.influencia_erros - a.influencia_erros)[0];
    fails.push({ x: worst, why: T(`É a frase em que o transcoder explica menos: ${pct(worst.influencia_erros)} da influência sobre a previsão passa por nós de erro.`, `This is the sentence the transcoder explains least: ${pct(worst.influencia_erros)} of the influence on the prediction flows through error nodes.`) });
    const wrong = G.frases.find((g) => /Argentina/.test(g.texto));
    $("falha-titulo").textContent = T(`Onde o método falhou: ${fails.length} ${fails.length === 1 ? "caso" : "casos"} entre as ${I.n_frases} frases do experimento`, `Where the method failed: ${fails.length} ${fails.length === 1 ? "case" : "cases"} among the ${I.n_frases} sentences of the experiment`);
    $("falhas").innerHTML = fails.slice(0, 6).map((q) => `<div class="fail"><q>${esc(q.x.texto)}</q> → ${esc(q.x.alvo)}<p>${q.why}</p></div>`).join("") +
      (wrong ? `<div class="fail"><q>${esc(wrong.texto)}</q> → ${esc(wrong.alvo)}<p>${T(`Este caso é diferente: quem erra é o BERTimbau, que responde “${esc(wrong.alvo)}”. O grafo explica a resposta dada, e não a resposta certa.`, `This case is different: the one that gets it wrong is BERTimbau, which answers “${esc(wrong.alvo)}” (the capital is Buenos Aires). The graph explains the answer given, not the right answer.`)}</p></div>` : "");
  }

  // ---------------------------------------------------------------- carga
  async function load(name) {
    const r = await fetch("data/" + name + ".json");
    if (!r.ok) throw new Error(name + ".json: " + r.status);
    return r.json();
  }
  async function main() {
    ilusNeuronios();
    ilusClt();
    ilusSubst();
    let G, I, M;
    try { [G, I, M] = await Promise.all([load("graphs"), load("interventions"), load("metrics")]); }
    catch (e) {
      const w = $("aviso-smoke");
      w.hidden = false;
      w.textContent = T("Não consegui carregar os dados (docs/data/*.json). Se abriu o arquivo direto do disco, sirva a pasta com: python -m http.server -d docs", "Could not load the data (docs/data/*.json). If you opened the file straight from disk, serve the folder with: python -m http.server -d docs");
      return;
    }
    if (G.smoke || I.smoke || M.smoke) $("aviso-smoke").hidden = false;
    secPrevisoes(G);
    secGrafo(G);
    const info = secTeste(I, G);
    secConfianca(M, I, G, info);
    $("proveniencia").textContent = T(`Dados gerados pelos scripts do repositório. Grafos: ${G.gerado_em} (${G.checkpoint}, seed ${G.seed}). Intervenções: ${I.gerado_em} (seed ${I.seed}, ${I.sorteios_por_frase} sorteios por frase). Métricas: ${M.gerado_em} (${M.validacao.documentos} documentos de validação).`, `Data generated by the repository’s scripts. Graphs: ${G.gerado_em} (${G.checkpoint}, seed ${G.seed}). Interventions: ${I.gerado_em} (seed ${I.seed}, ${I.sorteios_por_frase} random draws per sentence). Metrics: ${M.gerado_em} (${M.validacao.documentos} validation documents).`);
    document.body.dataset.pronto = "1";
  }
  main();
})();
