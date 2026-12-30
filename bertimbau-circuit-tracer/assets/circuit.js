/* Componente visual do grafo de atribuição (sem dependências).
 *
 *   const view = BertimbauCircuit.mount(elemento, dados, { autoplay: true });
 *
 * `dados` é o dicionário de Graph.to_dict(). A animação do "modo construção" só
 * reproduz, camada por camada, um grafo que já foi calculado.
 */
(function () {
  "use strict";
  const NS = "http://www.w3.org/2000/svg";
  const fmt = (x, d = 2) => Number(x).toLocaleString("pt-BR", { minimumFractionDigits: d, maximumFractionDigits: d });
  const pct = (x, d = 1) => fmt(100 * x, d) + "%";
  const signed = (x, d = 2) => (x >= 0 ? "+" : "−") + fmt(Math.abs(x), d);
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

  function el(tag, attrs, parent) {
    const svg = ["svg", "g", "path", "circle", "rect", "line", "text", "polygon", "title"].includes(tag);
    const e = svg ? document.createElementNS(NS, tag) : document.createElement(tag);
    for (const k in attrs || {}) {
      if (k === "text") e.textContent = attrs[k];
      else if (k === "html") e.innerHTML = attrs[k];
      else e.setAttribute(k, attrs[k]);
    }
    if (parent) parent.appendChild(e);
    return e;
  }

  function mount(root, data, opts) {
    opts = Object.assign({ autoplay: false, startAtEnd: false, speed: 1 }, opts || {});
    const reduced = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    root.innerHTML = "";
    root.classList.add("bc-root");
    if (reduced) root.classList.add("bc-nomotion");

    const L = data.n_camadas, T = data.tokens.length;
    const STEP_OUT = L + 1, STEP_PRUNE = L + 2, LAST = STEP_PRUNE;
    const nodes = new Map();
    data.nos.forEach((n) => nodes.set(n.id, n));
    nodes.set("saida", { id: "saida", tipo: "saida", pos: data.mask_pos, camada: L });
    const edges = data.arestas.filter((e) => nodes.has(e.de) && nodes.has(e.para));
    const outE = new Map(), inE = new Map();
    edges.forEach((e) => {
      (outE.get(e.de) || outE.set(e.de, []).get(e.de)).push(e);
      (inE.get(e.para) || inE.set(e.para, []).get(e.para)).push(e);
    });
    const stepOf = (n) => (n.tipo === "token" ? 0 : n.tipo === "saida" ? STEP_OUT : n.camada + 1);

    // ---------------------------------------------------------------- estrutura
    if (data.smoke) el("div", { class: "bc-smoke", text: "SMOKE TEST: não é resultado. Este grafo vem de um transcoder de teste." }, root);
    const sentence = el("div", { class: "bc-sentence", role: "group", "aria-label": "Frase, com cada palavra sombreada pela influência sobre a previsão" }, root);
    const legend = el("div", { class: "bc-legend" }, root);
    legend.innerHTML =
      '<span><i class="bc-sw pos"></i>palavra a favor da previsão (+)</span>' +
      '<span><i class="bc-sw neg"></i>palavra contra (−)</span>' +
      '<span><svg width="14" height="14"><rect x="1" y="3" width="12" height="8" rx="3" fill="var(--bc-tok)"/></svg>token</span>' +
      '<span><svg width="14" height="14"><circle cx="7" cy="7" r="5.5" fill="var(--bc-feat)"/></svg>feature</span>' +
      '<span><svg width="14" height="14"><polygon points="7,1 13,7 7,13 1,7" fill="none" stroke="var(--bc-err)" stroke-width="2" stroke-dasharray="3 2"/></svg>erro (o que o transcoder não reconstrói)</span>' +
      '<span><svg width="14" height="14"><polygon points="7,1 12.5,4 12.5,10 7,13 1.5,10 1.5,4" fill="var(--bc-out)"/></svg>saída</span>' +
      '<span><svg width="26" height="14"><line x1="1" y1="7" x2="25" y2="7" stroke="var(--bc-ink2)" stroke-width="2"/></svg>aresta positiva</span>' +
      '<span><svg width="26" height="14"><line x1="1" y1="7" x2="25" y2="7" stroke="var(--bc-ink2)" stroke-width="2" stroke-dasharray="5 4"/></svg>aresta negativa</span>';

    const controls = el("div", { class: "bc-controls" }, root);
    const bPlay = el("button", { class: "bc-btn primary", type: "button" }, controls);
    const bBack = el("button", { class: "bc-btn", type: "button", text: "◀ Voltar", "aria-label": "Voltar uma camada" }, controls);
    const bNext = el("button", { class: "bc-btn", type: "button", text: "Avançar camada ▶", "aria-label": "Avançar uma camada" }, controls);
    const bEnd = el("button", { class: "bc-btn", type: "button", text: "Pular para o fim" }, controls);
    const speed = el("select", { class: "bc-speed", "aria-label": "Velocidade" }, controls);
    [["0.5", "0,5×"], ["1", "1×"], ["2", "2×"]].forEach(([v, t]) => el("option", { value: v, text: t }, speed));
    speed.value = String(opts.speed);
    const status = el("span", { class: "bc-status", "aria-live": "polite" }, controls);
    const progress = el("div", { class: "bc-progress" }, root);
    const progBar = el("i", {}, progress);

    const main = el("div", { class: "bc-main" }, root);
    const scroll = el("div", { class: "bc-scroll" }, main);
    const side = el("div", {}, main);
    const panel = el("div", { class: "bc-panel", "aria-live": "polite" }, side);
    const preds = el("div", { class: "bc-preds bc-hidden" }, side);
    const summary = el("div", { class: "bc-summary bc-hidden" }, root);
    const tip = el("div", { class: "bc-tip", role: "tooltip" }, root);

    // ---------------------------------------------------------------- geometria
    const GUT = 64, ROW = 40, TOP = 46, TOKH = 50;
    const avail = Math.max(260, scroll.clientWidth || (root.clientWidth || 900) - 340);
    const COL = Math.max(44, Math.min(120, Math.floor((avail - GUT - 10) / T)));
    const W = GUT + COL * T + 8, H = TOP + ROW * L + TOKH + 8;
    const cx = (p) => GUT + COL * p + COL / 2;
    const cy = (l) => TOP + ROW * (L - 1 - l) + ROW / 2;
    const yTok = TOP + ROW * L + 20, yOut = 22;
    const svg = el("svg", { class: "bc-svg draw", width: W, height: H, viewBox: `0 0 ${W} ${H}`, role: "img", "aria-label": `Grafo de atribuição da previsão “${data.alvo}”: posições no eixo horizontal, camadas no vertical.` }, scroll);
    const gGrid = el("g", {}, svg), gStripe = el("g", {}, svg), gEdge = el("g", {}, svg), gGhost = el("g", {}, svg), gNode = el("g", {}, svg);

    for (let l = 0; l < L; l++) {
      el("line", { class: "rowline", x1: GUT - 6, x2: W - 4, y1: cy(l) + ROW / 2, y2: cy(l) + ROW / 2 }, gGrid);
      el("text", { x: 6, y: cy(l) + 4, text: "camada " + l }, gGrid);
    }
    el("text", { x: 6, y: yOut + 4, text: "saída" }, gGrid);
    el("text", { x: 6, y: yTok + 4, text: "tokens" }, gGrid);

    // posição de cada nó dentro da célula (camada, posição)
    const cells = new Map();
    data.nos.filter((n) => n.tipo === "feature").forEach((n) => {
      const k = n.camada + "_" + n.pos;
      (cells.get(k) || cells.set(k, []).get(k)).push(n);
    });
    const xy = new Map();
    const radius = new Map();
    cells.forEach((list) => {
      list.sort((a, b) => b.influencia - a.influencia);
      // no máximo 3 linhas por célula; com muitas features, mais colunas e círculos menores
      const perRow = Math.max(1, Math.floor((COL - 22) / 13), Math.ceil(list.length / 3));
      const dx = Math.min(13, (COL - 14) / perRow), rad = Math.max(2.5, Math.min(5.5, dx / 2 - 0.6));
      const rows = Math.ceil(list.length / perRow), dy = Math.min(12, 2 * rad + 1.5);
      list.forEach((n, i) => {
        const r = Math.floor(i / perRow), inRow = Math.min(perRow, list.length - r * perRow), c = i % perRow;
        xy.set(n.id, [cx(n.pos) - 6 + (c - (inRow - 1) / 2) * dx, cy(n.camada) + (r - (rows - 1) / 2) * dy]);
        radius.set(n.id, rad);
      });
    });
    data.nos.forEach((n) => {
      if (n.tipo === "token") xy.set(n.id, [cx(n.pos), yTok]);
      if (n.tipo === "erro") xy.set(n.id, [cx(n.pos) + COL / 2 - 9, cy(n.camada)]);
    });
    xy.set("saida", [cx(data.mask_pos), yOut]);

    // faixas: onde cada feature escreve
    const stripeEls = new Map();
    data.nos.filter((n) => n.tipo === "feature" && n.escrita).forEach((n) => {
      const [x, y] = xy.get(n.id), max = Math.max.apply(null, n.escrita) || 1, g = [];
      n.escrita.forEach((w, l) => {
        if (l <= n.camada || w <= 0) return;
        const s = el("line", { class: "bc-stripe bc-hidden", x1: x, x2: x, y1: y - (l - n.camada - 1) * ROW - 7, y2: y - (l - n.camada) * ROW + 7, "stroke-width": 3, "data-step": l + 1 }, gStripe);
        s.style.opacity = "";
        s.dataset.o = (0.12 + 0.5 * (w / max)).toFixed(2);
        g.push(s);
      });
      stripeEls.set(n.id, g);
    });

    // arestas
    const maxW = edges.reduce((m, e) => Math.max(m, Math.abs(e.peso)), 1e-9);
    edges.forEach((e) => {
      const [x1, y1] = xy.get(e.de), [x2, y2] = xy.get(e.para), my = (y1 + y2) / 2;
      const p = el("path", { class: "bc-edge bc-hidden" + (e.peso < 0 ? " neg" : ""), d: `M${x1},${y1} C${x1},${my} ${x2},${my} ${x2},${y2}`, "stroke-width": (0.8 + 3.2 * Math.sqrt(Math.abs(e.peso) / maxW)).toFixed(2) }, gEdge);
      e.el = p;
      e.step = stepOf(nodes.get(e.para));
    });

    // features podadas: pontinhos que acendem com a camada e somem na poda
    (data.fantasmas || []).forEach(([l, p, n]) => {
      const k = Math.min(n, Math.floor((COL - 10) / 5));
      for (let i = 0; i < k; i++) el("circle", { class: "bc-ghost bc-hidden", cx: cx(p) + (i - (k - 1) / 2) * 5, cy: cy(l) + ROW / 2 - 6, r: 1.6, "data-step": l + 1 }, gGhost);
    });

    // nós
    const nodeEls = new Map();
    function describe(n) {
      if (n.tipo === "token") return `Token “${data.tokens[n.pos]}” (posição ${n.pos}). Contribuição para a previsão: ${signed(n.contribuicao)}.`;
      if (n.tipo === "feature") return `Feature ${n.feature} da camada ${n.camada}, em “${data.tokens[n.pos]}”. Ativação ${fmt(n.ativacao)}; influência ${pct(n.influencia)}.`;
      if (n.tipo === "erro") return `Erro da camada ${n.camada} em “${data.tokens[n.pos]}”: a parte da MLP que o transcoder não reconstrói. Influência ${pct(n.influencia)}.`;
      return `Saída: previsão “${data.alvo}”, com probabilidade ${pct(data.prob_alvo)}.`;
    }
    nodes.forEach((n) => {
      const [x, y] = xy.get(n.id);
      const g = el("g", { class: "bc-node bc-hidden " + n.tipo, tabindex: 0, role: "button", "aria-label": describe(n), "data-id": n.id }, gNode);
      if (n.tipo === "token") {
        const w = Math.min(COL - 8, 30), maxChars = Math.max(4, Math.floor(COL / 6.6));
        el("rect", { class: "shape", x: x - w / 2, y: y - 7, width: w, height: 14, rx: 5 }, g);
        const t = data.tokens[n.pos];
        el("text", { class: "lab-tok", x, y: y + 22, "text-anchor": "middle", text: t.length > maxChars ? t.slice(0, maxChars - 1) + "…" : t }, g);
      } else if (n.tipo === "feature") {
        el("circle", { class: "shape", cx: x, cy: y, r: radius.get(n.id) || 5.5 }, g);
      } else if (n.tipo === "erro") {
        el("polygon", { class: "shape", points: `${x},${y - 7} ${x + 7},${y} ${x},${y + 7} ${x - 7},${y}` }, g);
      } else {
        el("polygon", { class: "shape", points: `${x},${y - 11} ${x + 10},${y - 5.5} ${x + 10},${y + 5.5} ${x},${y + 11} ${x - 10},${y + 5.5} ${x - 10},${y - 5.5}` }, g);
        el("text", { x: x + 16, y: y + 4, text: data.alvo }, g);
      }
      el("rect", { x: x - 11, y: y - 11, width: 22, height: 22, fill: "transparent" }, g); // alvo de toque maior que a marca
      g.addEventListener("mouseenter", (ev) => { hover(n.id); showTip(describe(n), ev); });
      g.addEventListener("mousemove", (ev) => showTip(null, ev));
      g.addEventListener("mouseleave", () => { hover(null); tip.classList.remove("on"); });
      g.addEventListener("focus", () => hover(n.id));
      g.addEventListener("blur", () => hover(null));
      g.addEventListener("click", () => select(n.id));
      g.addEventListener("keydown", (ev) => { if (ev.key === "Enter" || ev.key === " ") { ev.preventDefault(); select(n.id); } });
      nodeEls.set(n.id, g);
    });

    function showTip(text, ev) {
      if (text) tip.textContent = text;
      const r = root.getBoundingClientRect();
      let x = ev.clientX - r.left + 14, y = ev.clientY - r.top + 14;
      if (x + 250 > r.width) x = Math.max(4, x - 270);
      tip.style.left = x + "px";
      tip.style.top = y + "px";
      tip.classList.add("on");
    }

    // ---------------------------------------------------------------- frase
    const maxC = Math.max.apply(null, data.palavras.map((w) => Math.abs(w.posicoes.reduce((s, p) => s + data.contrib_tokens[p], 0))).concat([1e-9]));
    const wordEls = data.palavras.map((w, i) => {
      const isMask = w.posicoes.includes(data.mask_pos);
      const c = w.posicoes.reduce((s, p) => s + data.contrib_tokens[p], 0);
      const b = el(isMask ? "span" : "button", { class: "bc-word" + (w.especial ? " special" : "") + (isMask ? " mask" : ""), text: w.texto }, sentence);
      if (!isMask) {
        b.type = "button";
        b.style.setProperty("--a", (0.15 + 0.85 * Math.abs(c) / maxC).toFixed(3));
        b.dataset.c = c;
        const label = `${w.texto}: ${signed(c)} ${c >= 0 ? "a favor" : "contra"} a previsão “${data.alvo}”`;
        b.addEventListener("click", () => selectWord(i));
        b.addEventListener("mouseenter", (ev) => { if (state.step >= STEP_OUT) showTip(label + ". Clique para ver os caminhos que saem desta palavra.", ev); hoverWord(i); });
        b.addEventListener("mouseleave", () => { tip.classList.remove("on"); hoverWord(null); });
        b.dataset.label = label;
      }
      return { el: b, w, c, isMask };
    });

    // ---------------------------------------------------------------- destaque de caminhos
    function closure(ids, map, key) {
      const seen = new Set(ids), used = new Set(), queue = Array.from(ids);
      while (queue.length) {
        const id = queue.pop();
        (map.get(id) || []).forEach((e) => {
          if (e.step > state.step) return;
          used.add(e);
          if (!seen.has(e[key])) { seen.add(e[key]); queue.push(e[key]); }
        });
      }
      return [seen, used];
    }
    function paint(ids, both) {
      svg.classList.toggle("bc-dim", !!ids);
      edges.forEach((e) => e.el.classList.remove("hl"));
      nodeEls.forEach((g) => g.classList.remove("hl"));
      stripeEls.forEach((list) => list.forEach((s) => s.classList.remove("hl")));
      if (!ids) return;
      const [down, dEdges] = closure(ids, outE, "para");
      const [up, uEdges] = both ? closure(ids, inE, "de") : [new Set(), new Set()];
      new Set([...down, ...up]).forEach((id) => {
        nodeEls.get(id) && nodeEls.get(id).classList.add("hl");
        (stripeEls.get(id) || []).forEach((s) => s.classList.add("hl"));
      });
      new Set([...dEdges, ...uEdges]).forEach((e) => e.el.classList.add("hl"));
    }
    const state = { step: 0, playing: false, timer: null, selNode: null, selWord: null };
    function refreshPaint(hoverIds, both) {
      if (hoverIds) return paint(hoverIds, both);
      if (state.selNode) return paint([state.selNode], true);
      if (state.selWord != null) return paint(data.palavras[state.selWord].posicoes.map((p) => "t" + p), false);
      paint(null);
    }
    const hover = (id) => refreshPaint(id ? [id] : null, true);
    const hoverWord = (i) => refreshPaint(i == null ? null : data.palavras[i].posicoes.map((p) => "t" + p), false);

    function select(id) {
      state.selNode = state.selNode === id ? null : id;
      state.selWord = null;
      nodeEls.forEach((g, k) => g.classList.toggle("sel", k === state.selNode));
      wordEls.forEach((w) => w.el.classList.remove("sel"));
      const n = state.selNode && nodes.get(state.selNode);
      const active = new Set(n && n.tipo === "feature" ? (n.posicoes_ativas || [[n.pos]]).map((x) => x[0]) : []);
      wordEls.forEach((w) => w.el.classList.toggle("active-feat", w.w.posicoes.some((p) => active.has(p))));
      renderPanel(n);
      refreshPaint(null);
    }
    function selectWord(i) {
      state.selWord = state.selWord === i ? null : i;
      state.selNode = null;
      nodeEls.forEach((g) => g.classList.remove("sel"));
      wordEls.forEach((w, k) => { w.el.classList.toggle("sel", k === state.selWord); w.el.classList.remove("active-feat"); });
      renderPanel(null);
      refreshPaint(null);
    }

    // ---------------------------------------------------------------- painel
    function renderPanel(n) {
      if (!n) {
        const w = state.selWord != null && wordEls[state.selWord];
        panel.innerHTML = w
          ? `<span class="bc-kind">palavra</span><h4>${esc(w.w.texto)}</h4><dl class="kv"><dt>Contribuição</dt><dd>${signed(w.c)} (${w.c >= 0 ? "a favor" : "contra"})</dd></dl><p>Em destaque no grafo: os caminhos que saem desta palavra e chegam à saída.</p>`
          : `<h4>Como ler</h4><p>Cada coluna é uma posição do texto e cada linha, uma camada. Os círculos são features do transcoder; a faixa acima de cada um mostra em quais camadas ele escreve.</p><p>Passe o mouse para destacar caminhos. Clique em uma feature para ver em que textos ela mais ativa, ou em uma palavra para ver por onde ela chega à previsão.</p>`;
        return;
      }
      if (n.tipo === "feature") {
        const max = Math.max.apply(null, n.escrita || [1]) || 1;
        const bars = (n.escrita || []).map((w, l) => `<i title="camada ${l}: ${fmt(w)}" style="height:${(100 * w / max).toFixed(1)}%"></i>`).join("");
        const ax = (n.escrita || []).map((_, l) => `<span>${l}</span>`).join("");
        const act = (n.posicoes_ativas || []).map(([p, a]) => `${esc(data.tokens[p])} (${fmt(a, 1)})`).join(", ");
        let ex = '<p>Exemplos de maior ativação não disponíveis neste arquivo.</p>';
        if (n.exemplos && n.exemplos.length) {
          ex = '<ul class="bc-ex">' + n.exemplos.map((x) => `<li><span class="v">${fmt(x.ativacao, 1)}</span>${x.tokens.map((t, i) => (i === x.centro ? `<mark>${esc(t)}</mark>` : esc(t))).join(" ").replace(/ ##/g, "")}</li>`).join("") + "</ul>";
        }
        panel.innerHTML =
          `<span class="bc-kind"><svg width="12" height="12"><circle cx="6" cy="6" r="5" fill="var(--bc-feat)"/></svg>feature</span>` +
          `<h4>Camada ${n.camada}, feature ${n.feature}</h4>` +
          `<dl class="kv"><dt>Lida em</dt><dd>“${esc(data.tokens[n.pos])}” (posição ${n.pos})</dd><dt>Ativação</dt><dd>${fmt(n.ativacao)}</dd><dt>Influência</dt><dd>${pct(n.influencia)}</dd><dt>Ativa em</dt><dd>${act || "—"}</dd></dl>` +
          `<p style="margin-bottom:0">Onde escreve (ativação × norma do decoder, por camada):</p><div class="bc-write" style="--n:${L}">${bars}</div><div class="bc-write-ax" style="--n:${L}">${ax}</div>` +
          `<h4 style="margin-top:12px">Textos em que mais ativa</h4>${ex}`;
      } else if (n.tipo === "erro") {
        panel.innerHTML = `<span class="bc-kind">erro</span><h4>Camada ${n.camada}, em “${esc(data.tokens[n.pos])}”</h4><dl class="kv"><dt>Influência</dt><dd>${pct(n.influencia)}</dd><dt>Contribuição</dt><dd>${signed(n.contribuicao)}</dd></dl><p>É a diferença entre a saída real da MLP e a reconstrução do transcoder. O que passa por aqui não está explicado por features.</p>`;
      } else if (n.tipo === "token") {
        panel.innerHTML = `<span class="bc-kind">token</span><h4>${esc(data.tokens[n.pos])}</h4><dl class="kv"><dt>Posição</dt><dd>${n.pos}</dd><dt>Contribuição</dt><dd>${signed(n.contribuicao)} (${n.contribuicao >= 0 ? "a favor" : "contra"})</dd><dt>Influência</dt><dd>${pct(n.influencia)}</dd></dl>`;
      } else {
        panel.innerHTML = `<span class="bc-kind">saída</span><h4>${esc(data.alvo)}</h4><dl class="kv"><dt>Probabilidade</dt><dd>${pct(data.prob_alvo)}</dd><dt>Projeção</dt><dd>${fmt(data.resumo.projecao_saida)}</dd></dl><p>O nó de saída é a projeção do último estado oculto no [MASK] sobre a direção que aumenta o logit desta palavra. É uma aproximação local: a cabeça de previsão do BERT não é linear.</p>`;
      }
    }

    // previsões e resumo
    const pmax = Math.max.apply(null, data.previsoes.map((p) => p.prob));
    preds.innerHTML = "<h4>O que o BERTimbau prevê no [MASK]</h4>" + data.previsoes.slice(0, 5).map((p) => `<div class="bc-pred${p.token === data.alvo ? " target" : ""}"><span class="name">${esc(p.token)}</span><span class="bar"><i data-w="${(100 * p.prob / pmax).toFixed(1)}" style="width:0"></i></span><span class="p">${pct(p.prob)}</span></div>`).join("");
    const r = data.resumo, tot = r.influencia_tokens + r.influencia_erros + r.influencia_bias || 1;
    summary.innerHTML =
      `<b>De onde vem a previsão, neste grafo:</b>` +
      `<div class="bc-split" role="img" aria-label="Influência: ${pct(r.influencia_tokens / tot)} tokens, ${pct(r.influencia_erros / tot)} erros, ${pct(r.influencia_bias / tot)} biases"><i class="tok" style="width:${100 * r.influencia_tokens / tot}%"></i><i class="err" style="width:${100 * r.influencia_erros / tot}%"></i><i class="bias" style="width:${100 * r.influencia_bias / tot}%"></i></div>` +
      `<div class="bc-split-legend"><span>tokens: <b>${pct(r.influencia_tokens / tot)}</b></span><span>nós de erro: <b>${pct(r.influencia_erros / tot)}</b></span><span>biases: <b>${pct(r.influencia_bias / tot)}</b></span></div>` +
      `<p style="margin:6px 0 0">${r.features_no_grafo} de ${r.features_ativas} features ativas ficaram depois da poda; os nós mantidos somam ${pct(r.cobertura_nos, 0)} da influência das features e dos erros. Conferência: tokens (${signed(r.soma_tokens)}) + erros (${signed(r.soma_erros)}) + biases (${signed(r.soma_bias)}) = ${fmt(r.soma_tokens + r.soma_erros + r.soma_bias)}; projeção de saída = ${fmt(r.projecao_saida)} (erro relativo ${r.erro_relativo_da_soma.toExponential(1)}).</p>`;

    // ---------------------------------------------------------------- passos
    function caption(s) {
      if (s === 0) return "texto dividido em <b>tokens</b>";
      if (s <= L) return `montando o grafo: <b>camada ${s - 1}</b> de ${L - 1}`;
      if (s === STEP_OUT) return `saída: o [MASK] vira <b>${esc(data.alvo)}</b>`;
      return "poda feita: sobra <b>o circuito</b>";
    }
    function render() {
      const s = state.step;
      nodeEls.forEach((g, id) => g.classList.toggle("bc-hidden", stepOf(nodes.get(id)) > s));
      edges.forEach((e) => e.el.classList.toggle("bc-hidden", e.step > s));
      gStripe.querySelectorAll(".bc-stripe").forEach((x) => { const on = +x.dataset.step <= s; x.classList.toggle("bc-hidden", !on); x.style.opacity = on ? x.dataset.o : ""; });
      gGhost.querySelectorAll(".bc-ghost").forEach((x) => x.classList.toggle("bc-hidden", +x.dataset.step > s || s >= STEP_PRUNE));
      const out = s >= STEP_OUT;
      wordEls.forEach((w) => {
        if (w.isMask) {
          w.el.classList.toggle("filled", out);
          w.el.innerHTML = out ? `${esc(data.alvo)}<small>${pct(data.prob_alvo)}</small>` : "[MASK]";
        } else {
          w.el.classList.toggle("pos", out && w.c >= 0);
          w.el.classList.toggle("neg", out && w.c < 0);
          w.el.innerHTML = esc(w.w.texto) + (out && !w.w.especial ? `<span class="bc-sign" aria-hidden="true">${w.c >= 0 ? "+" : "−"}</span>` : "");
          w.el.setAttribute("aria-label", out ? w.el.dataset.label : w.w.texto);
        }
      });
      preds.classList.toggle("bc-hidden", !out);
      preds.querySelectorAll(".bar i").forEach((i) => (i.style.width = out ? i.dataset.w + "%" : "0"));
      summary.classList.toggle("bc-hidden", s < STEP_PRUNE);
      status.innerHTML = caption(s);
      progBar.style.width = (100 * s / LAST).toFixed(1) + "%";
      bPlay.textContent = state.playing ? "❚❚ Pausar" : s >= LAST ? "↻ Reproduzir de novo" : "▶ Reproduzir";
      bBack.disabled = s <= 0;
      bNext.disabled = s >= LAST;
      bEnd.disabled = s >= LAST;
      refreshPaint(null);
      root.dataset.step = s;
    }
    function goTo(s) { state.step = Math.max(0, Math.min(LAST, s)); render(); }
    function pause() { state.playing = false; clearTimeout(state.timer); render(); }
    function tick() {
      if (!state.playing) return;
      if (state.step >= LAST) return pause();
      goTo(state.step + 1);
      const base = state.step >= STEP_OUT ? 1500 : 800;
      state.timer = setTimeout(tick, base / parseFloat(speed.value));
    }
    function play() {
      if (state.step >= LAST) goTo(0);
      state.playing = true;
      render();
      clearTimeout(state.timer);
      state.timer = setTimeout(tick, 700 / parseFloat(speed.value));
    }
    bPlay.addEventListener("click", () => (state.playing ? pause() : play()));
    bBack.addEventListener("click", () => { pause(); goTo(state.step - 1); });
    bNext.addEventListener("click", () => { pause(); goTo(state.step + 1); });
    bEnd.addEventListener("click", () => { pause(); goTo(LAST); });

    renderPanel(null);
    if (reduced || opts.startAtEnd) goTo(LAST);
    else { goTo(0); if (opts.autoplay) play(); }

    return { goTo, play, pause, select, selectWord, state, lastStep: LAST, data };
  }

  window.BertimbauCircuit = { mount };
})();
