/* Coronel CRM · Máquinas (vending e café)
   Abastecimento por QR, assistências com peças e tempo, mudanças de local, faturação e rentabilidade por máquina,
   e stock do armazém. Controlo interno: nada disto vai para o XD. */
window.MAQ_INIT = function () {
  const FREQ = { '3s': '3 vezes por semana', '2s': '2 vezes por semana', '1s': 'Semanal', '15d': 'Quinzenal', '1m': 'Mensal' };
  const FREQ_D = { '3s': 2, '2s': 3, '1s': 7, '15d': 14, '1m': 30 };
  const DIAS = { '1': 'Segunda', '2': 'Terça', '3': 'Quarta', '4': 'Quinta', '5': 'Sexta', '6': 'Sábado' };
  const DIA_C = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];
  const TIPO_M = { vending_cafe: 'Vending café', vending_comida: 'Vending comida', combinado: 'Vending combinado', cafe: 'Máquina de café' };
  const tipoT = m => TIPO_M[m?.tipo] || (m?.tipo === 'vending' ? 'Vending' : 'Máquina');
  const NOVAS = ['maquinas', 'maq_local', 'maq_assist', 'stock_mov', 'maq_fat', 'maq_leituras', 'maq_cofre', 'maq_troco'];
  NOVAS.forEach(c => { if (!COLS.includes(c)) COLS.push(c); S.data[c] = new Map(); });

  /* ---------- ícones, navegação, estilos ---------- */
  P.maq = 'M6 3h12a1 1 0 0 1 1 1v16a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1zM8 6h5v8H8zM15.5 7v1M15.5 10v1M8 17h8';
  P.qr = 'M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h2v2h-2zM18 14h2v2h-2zM14 18h2v2h-2zM18 18h2v2h-2z';
  const iP = NAV.findIndex(n => n[0] === 'pedidos');
  NAV.splice(iP + 1, 0, ['maquinas', 'Máquinas', 'maq'], ['rota', 'Rota de abastecimento', 'pin'], ['mapa', 'Mapa das máquinas', 'pin']);
  const iC = NAV.findIndex(n => n[0] === 'compras');
  NAV.splice(iC + 1, 0, ['stock', 'Stock do armazém', 'box']);
  SO_VALORES.push('stock', 'maqqr');
  Object.assign(TITLES, { maquinas: 'Máquinas', maquina: 'Máquina', stock: 'Stock do armazém', maqqr: 'Etiquetas QR', rota: 'Rota', mapa: 'Mapa' });
  NOMES.maquinas = ['máquina', 'Nova máquina'];
  F.maquinas = [
    { k: 'numero', l: 'Número da máquina', t: 'text', req: 1, ph: 'Ex.: 15' },
    { k: 'tipo', l: 'Tipo', t: 'sel', o: TIPO_M, req: 1, def: 'vending_cafe' },
    { k: 'modelo', l: 'Modelo', t: 'text', ph: 'Ex.: Kikko' },
    { k: 'sitio', l: 'Local dentro do cliente', t: 'text', ph: 'Ex.: Urgência, piso 1, refeitório' },
    { k: 'nSerie', l: 'N.º de série', t: 'text' },
    { k: 'estado', l: 'Estado', t: 'sel', o: { armazem: 'No armazém', ativa: 'Ativa (num cliente)', parada: 'Parada', abate: 'Abatida' }, req: 1, def: 'armazem' },
    { k: 'freq', l: 'Abastecimento', t: 'sel', o: FREQ },
    { k: 'ordem', l: 'Ordem na rota (opcional)', t: 'num' },
    { k: 'dias', l: 'Dias de visita (opcional)', t: 'multi', o: DIAS, full: 1 },
    { k: 'semContador', l: 'Sem contador de serviços (avariado): não conta para as médias das peças', t: 'bool', full: 1 },
    { k: 'notas', l: 'Notas', t: 'area', full: 1 },
  ];
  F.artigos.push(
    { k: 'custo', l: 'Preço de custo s/ IVA (€) · vem do XD', t: 'num', so: 1 },
    { k: 'nomeMaq', l: 'Nome no ecrã de abastecimento (opcional, ex.: Açúcar 4 g · pacote de 50)', t: 'text', full: 1 },
    { k: 'unCaixa', l: 'Unidades da máquina por unidade do XD (ex.: caixa de 30 → 30; XD à paletina e máquina em packs de 100 → 0,01)', t: 'num', ph: '1' },
    { k: 'precoMaquina', l: 'Preço de venda na máquina (€, por unidade)', t: 'num' },
    { k: 'maquinas', l: 'Aparece no abastecimento das máquinas', t: 'bool' },
    { k: 'maqTipo', l: 'Em que máquina entra', t: 'sel', o: { cafe: 'Máquina de café (bebidas quentes)', snack: 'Máquina de snacks (comida e bebidas frias)' } },
    { k: 'peca', l: 'É peça (aparece nas assistências)', t: 'bool' },
    { k: 'vidaServicos', l: 'Duração típica da peça (n.º de serviços, opcional)', t: 'num' },
    { k: 'pesoKg', l: 'Peso por unidade (kg) · para a carga da carrinha', t: 'num' },
    { k: 'modelos', l: 'Modelos de máquina onde serve a peça (separados por vírgula, ex.: Brio 250, Brio 3)', t: 'text', full: 1 },
    { k: 'grupoPeca', l: 'Grupo da peça (ex.: Grupo café, Caldeira, Moinho)', t: 'text' },
  );
  const st = document.createElement('style');
  st.textContent = `
.mq-acts{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px;margin-bottom:14px}
@media(min-width:760px){.mq-acts{grid-template-columns:repeat(5,minmax(0,1fr))}}
.mq-acts .btn{justify-content:center;min-height:52px;font-size:15px}
.mq-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px}
@media(min-width:560px){.mq-grid{grid-template-columns:repeat(4,minmax(0,1fr))}}
@media(min-width:900px){.mq-grid{grid-template-columns:repeat(6,minmax(0,1fr))}}
.mq-it{position:relative;background:var(--surface);border:1px solid var(--line);border-radius:12px;overflow:hidden;padding:0;text-align:left;display:flex;flex-direction:column;min-width:0;cursor:pointer}
.mq-it.on{border-color:var(--gold,#C4A052);box-shadow:0 0 0 1px var(--gold,#C4A052)}
.mq-it .ph-img{aspect-ratio:1/1}.mq-it .ph-img img{width:100%;height:100%;object-fit:contain;background:#fff}
.mq-it .nm{font-size:12px;line-height:1.25;padding:6px 8px 8px;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;color:var(--ink)}
.mq-q{position:absolute;top:6px;right:6px;min-width:28px;height:28px;border-radius:14px;background:#1D1D1F;color:#fff;font-weight:500;display:grid;place-items:center;padding:0 7px;font-size:14px}
.mq-q.neg{background:#b3261e}
.mq-pm{display:flex;border-top:1px solid var(--line)}.mq-pm button{flex:1;border:0;background:none;padding:8px 0;font-size:18px;cursor:pointer;color:var(--ink)}
.mq-pm button+button{border-left:1px solid var(--line)}
.mq-pm .mq-ret{font-size:13px;color:#b3261e;padding:6px 0}
.mq-it.on:has(.mq-q.neg){border-color:#b3261e;box-shadow:0 0 0 1px #b3261e}
.mq-bar{position:sticky;bottom:0;background:var(--surface);border-top:1px solid var(--line);padding:10px 0 0;margin-top:12px;display:flex;gap:10px;align-items:center;flex-wrap:wrap}
.mq-bar .note{flex:1 1 100%}@media(min-width:560px){.mq-bar .note{flex:1 1 auto}}
.mq-sw{display:flex;gap:6px;margin:0 0 10px}.mq-tl .row{cursor:default}.mq-tl .row[role=button]{cursor:pointer}.mq-tl .row[data-act=maqMovVer] .r1::after,.mq-tl .row[data-act=maqAssistVer] .r1::after{content:' ›';color:var(--ink-3)}
.pg a.btn{text-decoration:none;color:inherit}
.pg button.lnk{background:none;border:0;padding:0;font:inherit;font-size:14px;color:#6E6E73;text-decoration:underline;text-underline-offset:3px;cursor:pointer}
.mq-big{font-family:'Cormorant Garamond',serif;font-size:40px;line-height:1}
`;
  document.head.appendChild(st);

  /* ---------- utilitários ---------- */
  const M = id => S.data.maquinas.get(id);
  const mByNum = n => D('maquinas').find(m => String(m.numero).trim().toLowerCase() === String(n).trim().toLowerCase());
  const local = m => m && m.entidade ? entName(m.entidade) : 'Armazém';
  const EST = { ativa: ['Ativa', 'ok'], parada: ['Parada', 'bad'], armazem: ['No armazém', 'mute'], abate: ['Abatida', 'mute'] };
  const estB = m => badge(...(EST[m.estado] || ['—', 'mute']));
  const art = id => S.data.artigos.get(id);
  /* nome curto para o ecrã das máquinas (ex.: «Açúcar 4 g · pacote de 50»); sem ele usa o nome do XD */
  const nmA = a => (a && (a.nomeMaq || a.nome)) || '';
  const custoArt = a => a ? (a.custo != null && a.custo !== '' ? +a.custo : null) : null;
  /* o custo do XD é por embalagem (caixa, tabuleiro); nas máquinas entra à unidade */
  const unCx = a => (+(a && a.unCaixa) > 0 ? +a.unCaixa : 1);
  const custoUn = a => { const c = custoArt(a); return c == null ? null : c / unCx(a); };
  const MAQ_MODOS = ['abastecimento', 'retirada'];
  const movsM = id => D('stock_mov').filter(x => x.maquina === id);
  const desde = per => { const t = TODAY(); return per === 'dia' ? t : per === 'mes' ? t.slice(0, 8) + '01' : per === 'mesant' ? addMonths(t.slice(0, 8) + '01', -1) : per === '3m' ? addMonths(t, -3) : per === 'ano' ? t.slice(0, 4) + '-01-01' : '0000'; };
  /* fim do período (exclusivo): só o mês passado tem fim; os outros vão até hoje */
  const ate = per => per === 'mesant' ? TODAY().slice(0, 8) + '01' : '9999';
  const PER = [['mes', 'Este mês'], ['3m', '3 meses'], ['ano', 'Este ano'], ['tudo', 'Sempre']];
  function rent(id, per) {
    const d0 = desde(per), d1 = ate(per), noP = v => (v || '') >= d0 && (v || '') < d1;
    const mv = movsM(id).filter(x => noP(x.data));
    let prod = 0, pecas = 0, semCusto = 0, vendaEsp = 0;
    mv.forEach(x => {
      const a = art(x.artigo), c = x.custo != null ? +x.custo : custoArt(a), q = +x.qt || 0;
      if (c == null) semCusto++;
      const v = (c || 0) * q;
      if (x.tipo === 'abastecimento') { prod += v; if (a && a.precoMaquina) vendaEsp += q * +a.precoMaquina; }
      else if (x.tipo === 'retirada') { prod -= v; if (a && a.precoMaquina) vendaEsp -= q * +a.precoMaquina; }
      else if (x.tipo === 'peca') pecas += v;
    });
    const fat = D('maq_fat').filter(f => f.maquina === id && noP(f.data)).reduce((s, f) => s + (+f.valor || 0), 0);
    const minutos = D('maq_assist').filter(a => a.maquina === id && noP(a.data)).reduce((s, a) => s + (+a.minutos || 0), 0);
    /* troco: moedas que saíram da empresa para o moedeiro; volta no cofre, por isso desconta-se à faturação */
    const troco = D('maq_troco').filter(t => t.maquina === id && noP(t.data)).reduce((s, t) => s + (t.tipo === 'retirar' ? -1 : 1) * (+t.valor || 0), 0);
    const vendas = fat - troco;
    return { fat, troco, vendas, prod, pecas, res: vendas - prod - pecas, semCusto, vendaEsp, minutos };
  }

  /* ---------- rotas: próxima visita ---------- */
  const addD = (iso, n) => { const d = new Date(iso + 'T12:00:00'); d.setDate(d.getDate() + n); return d.toISOString().slice(0, 10); };
  const difD = (a, b) => Math.round((new Date(a + 'T12:00:00') - new Date(b + 'T12:00:00')) / 864e5);
  const wd = iso => new Date(iso + 'T12:00:00').getDay();
  const ultimoAb = id => { let u = null; D('stock_mov').forEach(x => { if (x.maquina === id && x.tipo === 'abastecimento' && x.contaRota !== false && x.data && (!u || x.data > u)) u = x.data; }); return u; };
  function proxima(m) {
    if (!m || !m.freq || !FREQ_D[m.freq] || !m.entidade || m.estado === 'armazem' || m.estado === 'abate') return null;
    const dias = (m.dias || []).map(String).filter(x => DIAS[x]), int = FREQ_D[m.freq];
    /* regra: visitas fora do dia previsto (manutenções, desenrasques) não mudam o dia da rota —
       cada abastecimento conta como se tivesse sido feito no último dia previsto antes dele */
    let u = null;
    D('stock_mov').forEach(x => {
      if (x.maquina !== m.id || x.tipo !== 'abastecimento' || x.contaRota === false || !x.data) return;
      let d = String(x.data).slice(0, 10);
      if (dias.length) for (let i = 0; i < 7 && !dias.includes(String(wd(d))); i++) d = addD(d, -1);
      if (!u || d > u) u = d;
    });
    if (!u) { let d = TODAY(); if (dias.length) for (let i = 0; i < 7 && !dias.includes(String(wd(d))); i++) d = addD(d, 1); return d; }
    let d = addD(u, dias.length ? Math.max(1, int - 3) : int);
    if (dias.length) for (let i = 0; i < 7 && !dias.includes(String(wd(d))); i++) d = addD(d, 1);
    return d;
  }
  const fDia = iso => { const n = difD(iso, TODAY()); return n === 0 ? 'hoje' : n === 1 ? 'amanhã' : n === -1 ? 'ontem' : `${DIA_C[wd(iso)]} ${fD(iso)}`; };
  const visitaB = m => { const p = proxima(m); if (!p) return ''; const n = difD(p, TODAY()); return n < 0 ? badge(`Atrasada ${-n} dia${n === -1 ? '' : 's'}`, 'bad') : n === 0 ? badge('Abastecer hoje', 'gold') : ''; };
  const freqTxt = m => m.freq ? FREQ[m.freq] + ((m.dias || []).length ? ' (' + m.dias.map(x => DIA_C[+x]).join(', ') + ')' : '') : '';
  const moradaE = e => e ? [e.morada, [e.cp, e.localidade].filter(Boolean).join(' ')].filter(Boolean).join(', ') : '';
  const temGeo = m => m && m.lat != null && m.lng != null && m.lat !== '' && m.lng !== '';
  const geoTxt = m => `${(+m.lat).toFixed(6)},${(+m.lng).toFixed(6)}`;
  const mapaU = (e, m) => 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(temGeo(m) ? geoTxt(m) : (moradaE(e) || e?.nome || ''));

  /* ---------- contador de serviços e duração das peças ---------- */
  const nF = n => Math.round(+n || 0).toLocaleString('pt-PT');
  const semCont = mid => !!M(mid)?.semContador;
  function contadorAtual(mid) {
    if (semCont(mid)) return null;
    let best = null;
    const ver = (c, data) => { if (c == null || c === '') return; c = +c; if (!best || c > best.c) best = { c, data }; };
    D('maq_leituras').forEach(l => { if (l.maquina === mid) ver(l.contador, l.data); });
    D('maq_assist').forEach(a => { if (a.maquina === mid) ver(a.contador, a.data); });
    return best;
  }
  // trocas de cada peça com o contador da assistência em que foi posta
  function trocas(mid) {
    const A = new Map(D('maq_assist').map(a => [a.id, a])), by = new Map();
    D('stock_mov').forEach(x => {
      if (x.tipo !== 'peca' || (mid && x.maquina !== mid)) return;
      const a = A.get(x.assist), c = a && a.contador != null && a.contador !== '' ? +a.contador : null;
      const k = x.maquina + '|' + x.artigo; if (!by.has(k)) by.set(k, { maq: x.maquina, artigo: x.artigo, L: [] });
      by.get(k).L.push({ c, data: x.data, prev: !!(a && a.preventiva) });
    });
    by.forEach(g => g.L.sort((a, b) => (a.c ?? -1) - (b.c ?? -1) || String(a.data).localeCompare(String(b.data))));
    return [...by.values()];
  }
  // Duração de referência de uma peça, sempre medida pelo contador DENTRO de cada máquina (troca → troca na mesma máquina).
  // As durações das várias máquinas juntam-se depois numa média: primeiro só as do mesmo modelo (ex.: Brio 250);
  // se esse modelo ainda não tiver avarias, usa todas as máquinas. A duração da ficha do artigo, se existir, manda.
  // Peças que continuam a funcionar (ou foram trocadas por prevenção) acima da média também entram: a média vai subindo.
  const modeloN = mid => String(M(mid)?.modelo || '').trim().toLowerCase().replace(/\s+/g, ' ');
  let vidaCache = null, vidaKey = '';
  function vidaRef(artigo, mid) {
    const a = art(artigo); if (a && +a.vidaServicos > 0) return { v: +a.vidaServicos, fonte: 'ficha' };
    let key = S.data.stock_mov.size + '|' + S.data.maq_assist.size + '|' + S.data.maq_leituras.size + '|' + S.data.maquinas.size; S.data.maq_assist.forEach(x => { key += '|' + (x.contador ?? '') + (x.preventiva ? 'p' : ''); }); S.data.maquinas.forEach(x => { key += '|' + (x.modelo || ''); });
    if (!vidaCache || vidaKey !== key) {
      vidaKey = key; vidaCache = new Map();
      const get = k => { if (!vidaCache.has(k)) vidaCache.set(k, { fails: [], cens: [] }); return vidaCache.get(k); };
      trocas(null).forEach(g => {
        if (semCont(g.maq)) return;
        const md = modeloN(g.maq), alvos = [get('*|' + g.artigo)].concat(md ? [get(md + '|' + g.artigo)] : []);
        const add = (t, v) => alvos.forEach(o => o[t].push(v));
        for (let i = 1; i < g.L.length; i++) { const p = g.L[i - 1], q = g.L[i]; if (p.c == null || q.c == null || q.c <= p.c) continue; add(q.prev ? 'cens' : 'fails', q.c - p.c); }
        const ult = [...g.L].reverse().find(x => x.c != null), at = contadorAtual(g.maq);
        if (ult && at && at.c > ult.c) add('cens', at.c - ult.c);
      });
    }
    const md = mid ? modeloN(mid) : '';
    const calc = (o, fonte) => { if (!o || !o.fails.length) return null; const m = o.fails.reduce((s, x) => s + x, 0) / o.fails.length, acima = o.cens.filter(x => x > m), all = o.fails.concat(acima); return { v: Math.round(all.reduce((s, x) => s + x, 0) / all.length), fonte, n: o.fails.length, acima: acima.length, modelo: M(mid)?.modelo || '' }; };
    return (md && calc(vidaCache.get(md + '|' + artigo), 'modelo')) || calc(vidaCache.get('*|' + artigo), 'geral');
  }
  function pecasEstado(mid) {
    const atual = contadorAtual(mid);
    return trocas(mid).map(g => {
      const ult = [...g.L].reverse().find(x => x.c != null), ref = vidaRef(g.artigo, mid);
      const hist = []; for (let i = 1; i < g.L.length; i++) { const p = g.L[i - 1], q = g.L[i]; if (p.c != null && q.c != null && q.c > p.c) hist.push({ de: p.c, a: q.c, d: q.c - p.c, prev: q.prev }); }
      let prox = null, falta = null, est = '';
      if (ult && ref) { prox = ult.c + ref.v; if (atual) { falta = prox - atual.c; est = falta <= 0 ? 'ja' : falta <= Math.max(500, ref.v * 0.1) ? 'breve' : ''; } }
      return { artigo: g.artigo, ult, ref, hist, prox, falta, est, semContador: g.L.some(x => x.c == null) };
    }).sort((a, b) => (a.falta ?? 9e12) - (b.falta ?? 9e12));
  }
  const pecaB = mid => { const L = pecasEstado(mid); return L.some(x => x.est === 'ja') ? badge('Peça a trocar', 'bad') : L.some(x => x.est === 'breve') ? badge('Peça a trocar em breve', 'gold') : ''; };
  function pecasPanel(m) {
    const L = pecasEstado(m.id), atual = contadorAtual(m.id);
    const row = x => { const a = art(x.artigo);
      const sub = [x.ult ? `posta aos ${nF(x.ult.c)} serviços (${fD(x.ult.data)})` : 'troca sem contador registado',
        x.ref ? `dura ~${nF(x.ref.v)}${x.ref.fonte === 'ficha' ? ' (ficha do artigo)' : ` (média ${x.ref.fonte === 'modelo' ? 'nas ' + x.ref.modelo : 'de todas as máquinas'}: ${x.ref.n} avaria${x.ref.n === 1 ? '' : 's'}${x.ref.acima ? `, ${x.ref.acima} peça${x.ref.acima === 1 ? '' : 's'} acima da média` : ''}${x.ref.n < 3 ? '; provisória' : ''})`}` : (x.ult && atual && atual.c > x.ult.c ? `a funcionar há ${nF(atual.c - x.ult.c)} serviços; ainda sem avarias para calcular a duração` : 'duração ainda desconhecida'),
        x.hist.length ? 'histórico: ' + x.hist.map(h => `${nF(h.de)}→${nF(h.a)} = ${nF(h.d)}${h.prev ? ' (preventiva)' : ''}`).join('; ') : ''].filter(Boolean).join(' · ');
      const dir = x.prox == null ? '' : `<span class="num">troca aos ${nF(x.prox)}</span>${x.falta != null ? `<span class="note">${x.falta <= 0 ? `passou ${nF(-x.falta)}` : `faltam ${nF(x.falta)}`}</span>` : ''}`;
      return `<div class="row" style="cursor:default"><span class="rt"><span class="r1">${esc(a?.nome || 'Peça')}</span><span class="r2" style="white-space:normal">${esc(sub)}</span></span><span class="rr">${x.est === 'ja' ? badge('Trocar já', 'bad') : x.est === 'breve' ? badge('Trocar em breve', 'gold') : ''}${dir}</span></div>`; };
    return `<div class="panel" style="margin-top:14px"><div class="ph"><h2>Peças e duração</h2><span class="grow"></span>${S.canWrite && !semCont(m.id) ? `<button class="btn sm" data-act="maqContador" data-id="${m.id}">Registar contador</button>` : ''}</div>
      <p class="note" style="margin:0 16px 8px">${atual ? `Contador atual: <b>${nF(atual.c)}</b> serviços (lido ${esc(fD(atual.data))}).` : (semCont(m.id) ? '<b>Máquina sem contador de serviços</b>: não entra nas médias e não tem previsão de trocas.' : 'Ainda sem leitura do contador de serviços.')} A duração mede-se pelo contador em cada máquina, de troca a troca, e faz-se a média das máquinas do mesmo modelo (ou de todas, se o modelo ainda não tiver avarias). Peças que continuam a funcionar acima da média puxam-na para cima.</p>
      ${L.length ? L.map(row).join('') : '<div class="empty"><b>Sem peças trocadas</b>As peças das assistências aparecem aqui, com o contador em que foram postas.</div>'}</div>`;
  }

  /* ---------- lista de máquinas ---------- */
  VIEWS.maquinas = () => loadingOr(() => {
    const chips = ['Todas', 'Vending café', 'Vending comida', 'Vending combinado', 'Máquina de café', 'Paradas', 'Em atraso', 'Sem rota', 'No armazém'], c = S.f.maquinas ?? chips[0];
    const per = S.f.maqper || 'mes';
    let L = D('maquinas').filter(m => m.estado !== 'abate' || c === 'Todas')
      .filter(m => c === 'Todas' || (Object.values(TIPO_M).includes(c) ? tipoT(m) === c : c === 'Paradas' ? m.estado === 'parada' : c === 'Em atraso' ? (proxima(m) || '9') < TODAY() : c === 'Sem rota' ? (m.entidade && !m.freq) : !m.entidade))
      .filter(m => match('maquinas', { ...m, entidade: m.entidade }, ['numero', 'modelo', 'nSerie', 'entidade', 'sitio']));
    L.sort((a, b) => (parseInt(a.numero) || 9e9) - (parseInt(b.numero) || 9e9) || String(a.numero).localeCompare(String(b.numero)));
    const R = S.verValores ? new Map(L.map(m => [m.id, rent(m.id, per)])) : null;
    const tot = R ? [...R.values()].reduce((s, r) => ({ fat: s.fat + r.fat, res: s.res + r.res }), { fat: 0, res: 0 }) : null;
    const top = `<div class="tb"><div class="tbr"><label class="srch">${ic('search', 18)}<input id="q-maquinas" data-q="maquinas" type="search" placeholder="Número, modelo ou cliente" value="${esc(S.q.maquinas || '')}" autocomplete="off"></label>
      ${S.canWrite && S.db ? `<button class="btn pri" data-act="new" data-col="maquinas">${ic('plus', 18)}<span>Nova máquina</span></button>` : ''}
      ${S.verValores ? `<button class="btn" data-act="go" data-v="maqqr">${ic('qr', 18)}<span>Etiquetas QR</span></button>` : ''}</div>
      <div class="chips">${chips.map(x => `<button class="chipb ${x === c ? 'on' : ''}" data-act="chip" data-v="maquinas" data-c="${esc(x)}">${esc(x)}</button>`).join('')}</div>
      ${S.verValores ? `<div class="chips">${PER.map(([k, t]) => `<button class="chipb ${k === per ? 'on' : ''}" data-act="maqPer" data-c="${k}">${t}</button>`).join('')}</div>` : ''}</div>`;
    const resumo = S.verValores ? maqResumoH() + cofresH() : '';
    return `<div class="pg">${roBanner()}${resumo}${top}${MAQ_SUM(L, tot)}${listBlock('maquinas', L, MAQ_ROW(R), '<b>Sem máquinas</b>Registe as máquinas com o número que têm (ou vão ter) na etiqueta QR.')}</div>`;
  });
  /* 11/12: cofres levantados por contar, para contar sempre na máquina certa */
  const cofresH = () => {
    const L = window.cofresPorContar(); if (!L.length) return '';
    return `<div class="panel" style="margin-bottom:14px"><div class="ph"><h2>Cofres por contar</h2><span class="note">${L.length}</span></div><div class="pb" style="padding-top:4px">${L.map(({ m, c }) => `<div class="row" role="button" tabindex="0" data-act="maqFat" data-id="${m.id}"><span class="rt"><span class="r1">#${esc(m.numero)} · ${esc(m.entidade ? entName(m.entidade) : 'Armazém')}</span><span class="r2">levantado ${fDiaHora(c.data)}</span></span><span class="rr"><span class="btn" style="pointer-events:none">Contar</span></span></div>`).join('')}<p class="note" style="margin:8px 0 0">Conte a partir daqui: a app só mostra máquinas com o cofre levantado e ainda por contar.</p></div></div>`;
  };
  /* resumo de todas as máquinas: hoje, mês e ano (só para quem vê valores); também no Início do computador */
  window.maqResumoH = () => {
    {
      const todas = D('maquinas');
      const melhor = {};
      const bloco = (k, t) => {
        let best = null;
        const z = todas.reduce((a, m) => { const r = rent(m.id, k); a.fat += r.fat; a.troco += r.troco; a.cus += r.prod + r.pecas;
          const rs = r.vendas / 1.23 - r.prod - r.pecas; if (k !== 'dia' && r.fat > 0 && (!best || rs > best.rs)) best = { m, rs, mg: r.vendas > 0 ? Math.round(rs / (r.vendas / 1.23) * 100) : null }; return a; }, { fat: 0, troco: 0, cus: 0 });
        const liq = (z.fat - z.troco) / 1.23, res = liq - z.cus, mg = liq > 0 ? Math.round(res / liq * 100) : null;
        const ln = 'display:block;margin-top:2px';
        if (k !== 'dia') melhor[k] = best;
        return `<div><span>${t}</span><b>${eur(z.fat)}</b><small class="note" style="${ln}">${z.troco ? `troco −${eur(z.troco)} · ` : ''}sem IVA ${eur(liq)}</small>${k !== 'dia' ? `<small class="note" style="${ln}">Rentabilidade <b style="color:${res < 0 ? 'var(--bad)' : 'inherit'}">${eur(res)}</b>${mg != null ? ` · margem ${mg}%` : ''}</small>` : ''}</div>`;
      };
      return `<div class="panel" style="margin:0 0 12px"><div class="ph"><h2>Faturado nas máquinas</h2></div><div class="pb"><div class="mini" style="grid-template-columns:repeat(auto-fit,minmax(150px,1fr))">${bloco('dia', 'Hoje')}${bloco('mes', 'Este mês')}${bloco('mesant', 'Mês passado')}${bloco('ano', 'Este ano')}${(() => { const lin = (k, t) => { const b = melhor[k]; if (!b) return `<small class="note" style="display:block;margin-top:6px">${t}: —</small>`; return `<button class="lnk" style="display:block;padding:0;margin-top:6px;text-align:left" data-act="maqOpen" data-id="${b.m.id}"><small class="note" style="display:block">${t}</small><b style="font-size:18px">#${esc(b.m.numero)} · ${eur(b.rs)}</b>${b.mg != null ? ` <small class="note">${b.mg}%</small>` : ''}</button>`; }; return `<div><span>★ Melhor máquina</span>${lin('mes', 'Este mês')}${lin('mesant', 'Mês passado')}${lin('ano', 'Este ano')}</div>`; })()}</div>
        <p class="note" style="margin:8px 0 0">Total do cofre de todas as máquinas, com IVA. Rentabilidade = faturado sem IVA (23%), descontado o troco e o custo dos produtos e peças. A melhor máquina é a de maior rentabilidade no período; toque para a abrir.</p></div></div>`;
    }
  };
  const MAQ_SUM = (L, tot) => `<p class="note" style="margin:0 0 10px"><b>${L.length}</b> máquina${L.length === 1 ? '' : 's'}${tot ? ` · faturado <b>${eur(tot.fat)}</b> · resultado <b>${eur(tot.res)}</b>` : ''}. Leia o QR colado na máquina para abrir a ficha diretamente.</p>`;
  const MAQ_ROW = R => m => rowH({ act: 'maqOpen', id: m.id, av: m.numero, avk: 1, title: `Máquina ${m.numero}${m.modelo ? ' · ' + m.modelo : ''}`, sub: `${tipoT(m)} · ${local(m)}${m.sitio ? ' (' + m.sitio + ')' : ''}${m.freq ? ' · ' + FREQ[m.freq].toLowerCase() : ''}`, right: R ? eur(R.get(m.id).res) : undefined, badges: estB(m) + visitaB(m) + pecaB(m.id) });

  /* ---------- ficha da máquina ---------- */
  VIEWS.maquina = () => loadingOr(() => {
    let m = S.params.id ? M(S.params.id) : (S.params.num ? mByNum(S.params.num) : null);
    if (!m) {
      if (!S.ready.maquinas) return `<div class="panel" style="padding:8px 0">${'<div class="skel"></div>'.repeat(4)}</div>`;
      const n = S.params.num || '';
      return `<div class="pg"><div class="panel empty"><b>A máquina ${esc(n)} ainda não está registada.</b>${S.canWrite ? `<div style="margin-top:12px"><button class="btn pri" data-act="maqNova" data-c="${esc(n)}">Registar máquina ${esc(n)}</button></div>` : 'Peça ao administrador para a registar.'}</div></div>`;
    }
    const aberta = D('maq_assist').find(a => a.maquina === m.id && a.estado === 'aberta');
    const per = S.f.maqper || 'mes';
    let h = `<div class="pg">${roBanner()}
    <div class="panel"><div class="pb" style="display:flex;gap:16px;align-items:center;flex-wrap:wrap">
      <div class="mq-big">${esc(m.numero)}</div>
      <div style="flex:1;min-width:180px"><div class="eyebrow">${esc(tipoT(m))}${m.modelo ? ' · ' + esc(m.modelo) : ''}</div>
      <div style="font-size:17px;margin-top:2px">${esc(local(m))}${m.sitio ? ` <span class="note">· ${esc(m.sitio)}</span>` : ''}</div>${m.entidade ? `<button class="lnk" style="padding:0;margin-top:2px" data-act="ficha" data-id="${m.entidade}">Ver ficha do cliente</button>` : ''}
      ${m.nSerie ? `<div class="note">N.º de série ${esc(m.nSerie)}</div>` : ''}
      <div class="note">${temGeo(m) ? `<a href="${esc(mapaU(null, m))}" target="_blank" rel="noopener" data-act="link">Ver localização no mapa</a>` : 'Sem localização GPS.'}${S.canWrite ? ` · <button class="lnk" style="padding:0" data-act="maqGeo" data-id="${m.id}">${temGeo(m) ? 'Atualizar' : 'Guardar'} localização aqui</button>` : ''}</div>
      ${contadorAtual(m.id) ? `<div class="note">Contador: <b>${nF(contadorAtual(m.id).c)}</b> serviços (${esc(fD(contadorAtual(m.id).data))})</div>` : ''}
      ${temCofre(m) && ultCofre(m.id) ? `<div class="note">Último cofre levantado: <b>${esc(fDiaHora(ultCofre(m.id).data))}</b> · ${esc(nameOf(ultCofre(m.id).criadoPor))}</div>` : ''}
      ${m.entidade ? `<div class="note">${m.freq ? `Abastecimento ${esc(freqTxt(m).toLowerCase())} · próxima visita <b>${esc(fDia(proxima(m)))}</b>` : 'Sem frequência de abastecimento: defina em Editar para entrar na rota.'}${ultimoAb(m.id) ? ` · último ${esc(fDia(ultimoAb(m.id)))}` : ''}</div>` : ''}</div>
      <div>${estB(m)}</div>
      ${S.canWrite ? `<button class="btn" data-act="edit" data-col="maquinas" data-id="${m.id}">Editar</button>` : ''}</div></div>`;
    if (S.canWrite) h += `<div class="mq-acts" style="margin-top:14px">
      <button class="btn pri" data-act="maqCart" data-c="abastecimento" data-id="${m.id}">${ic('box', 18)}Abastecer</button>
      <button class="btn ${aberta ? 'gold' : ''}" data-act="maqAssist" data-id="${m.id}">${ic('tool', 18)}${aberta ? 'Assistência aberta' : 'Assistência'}</button>
      ${temCofre(m) ? `<button class="btn" data-act="maqCofre" data-id="${m.id}">${ic('euro', 18)}Levantar cofre</button><button class="btn" data-act="maqTroco" data-id="${m.id}">${ic('plus', 18)}Meter troco</button>` : ''}
      <button class="btn" data-act="maqMover" data-id="${m.id}">${ic('pin', 18)}Mover</button>
      <button class="btn" data-act="maqParada" data-id="${m.id}">${ic('cal', 18)}Máquina parada</button>
      ${S.verValores ? `<button class="btn" data-act="maqFat" data-id="${m.id}">${ic('euro', 18)}Faturação</button>` : `<button class="btn" data-act="maqCart" data-c="retirada" data-id="${m.id}">Retirar produtos</button>`}</div>`;
    if (aberta) h += assistPanel(aberta);
    if (S.verValores) {
      const r = rent(m.id, per);
      h += `<div class="panel" style="margin-top:14px"><div class="ph"><h2>Rentabilidade</h2></div><div class="pb"><div class="chips" style="margin:0 0 12px">${PER.map(([k, t]) => `<button class="chipb ${k === per ? 'on' : ''}" data-act="maqPer" data-c="${k}">${t}</button>`).join('')}</div>
      <div class="mini"><div><span>Faturado</span><b>${eur(r.fat)}</b></div>${r.troco ? `<div><span>Troco metido</span><b>−${eur(r.troco)}</b></div>` : ''}<div><span>Produtos (custo)</span><b>${eur(r.prod)}</b></div><div><span>Peças (custo)</span><b>${eur(r.pecas)}</b></div><div><span>Resultado</span><b style="color:${r.res < 0 ? 'var(--bad)' : 'inherit'}">${eur(r.res)}</b></div></div>
      <p class="note" style="margin:10px 0 0">${r.troco ? `Vendas reais ${eur(r.vendas)} (faturado − troco metido). ` : ''}${r.vendas > 0 ? `Margem ${Math.round(r.res / r.vendas * 100)}%. ` : ''}${r.vendaEsp ? `Ao preço da máquina, os produtos que entraram valem ${eur(r.vendaEsp)}. ` : ''}${r.minutos ? `Assistências: ${Math.round(r.minutos / 6) / 10} h. ` : ''}${r.semCusto ? `${r.semCusto} movimento${r.semCusto === 1 ? '' : 's'} sem preço de custo no XD.` : ''}</p></div></div>`;
    }
    h += pecasPanel(m) + timeline(m) + `</div>`;
    return h;
  });

  S.asDraft = {};
  const dr = (a, k) => (S.asDraft[a.id] && S.asDraft[a.id][k] !== undefined) ? S.asDraft[a.id][k] : (a[k] || '');
  document.addEventListener('input', e => { const t = e.target; if (t.dataset && t.dataset.as) { (S.asDraft[t.dataset.as] = S.asDraft[t.dataset.as] || {})[t.dataset.k] = t.value; } });
  const asVal = t => t.type === 'checkbox' ? t.checked : t.dataset.num ? (t.value === '' ? null : Math.max(0, parseInt(t.value) || 0)) : t.value.trim();
  document.addEventListener('change', e => { const t = e.target; if (t.dataset && t.dataset.as && S.canWrite) patch('maq_assist', t.dataset.as, { [t.dataset.k]: asVal(t) }); });
  function assistPanel(a) {
    const pec = D('stock_mov').filter(x => x.assist === a.id);
    const min = a.inicio ? Math.max(1, Math.round((Date.now() - new Date(a.inicio)) / 60000)) : (a.minutos || 0);
    return `<div class="panel" style="margin-top:14px;border-color:var(--gold,#C4A052)"><div class="ph"><h2>Assistência em curso</h2><span class="note">desde ${a.inicio ? new Date(a.inicio).toLocaleTimeString('pt-PT', { hour: '2-digit', minute: '2-digit' }) : fD(a.data)} · ${min} min</span></div><div class="pb">
      <div class="fg"><div class="fld full"><label for="as-avaria">Avaria</label><input id="as-avaria" data-as="${a.id}" data-k="avaria" class="inp" value="${esc(dr(a, 'avaria'))}" placeholder="O que a máquina tinha (1 linha)"></div>
      <div class="fld full"><label for="as-sol">O que foi feito</label><input id="as-sol" data-as="${a.id}" data-k="solucao" class="inp" value="${esc(dr(a, 'solucao'))}" placeholder="Ex.: troca da bomba, limpeza do misturador"></div>
      ${semCont(a.maquina) ? '' : `<div class="fld"><label for="as-cont">Contador de serviços</label><input id="as-cont" data-as="${a.id}" data-k="contador" data-num="1" type="number" inputmode="numeric" min="0" class="inp" value="${esc(dr(a, 'contador'))}" placeholder="${contadorAtual(a.maquina) ? 'último: ' + nF(contadorAtual(a.maquina).c) : 'Ex.: 14000'}"></div>`}
      <div class="fld" style="align-self:end"><label class="tog"><input id="as-prev" type="checkbox" data-as="${a.id}" data-k="preventiva" ${a.preventiva ? 'checked' : ''}><span>Troca preventiva (a peça ainda não tinha avariado)</span></label></div></div>
      <div class="eyebrow" style="margin:14px 0 6px">Peças usadas</div>
      ${pec.length ? `<table class="tt"><tbody>${pec.map(x => `<tr><td>${esc(nmA(art(x.artigo)) || 'Artigo')}</td><td class="num">${+x.qt}</td>${S.verValores ? `<td class="num">${x.custo != null ? eur(x.custo * x.qt) : '—'}</td>` : ''}</tr>`).join('')}</tbody></table>` : '<p class="note" style="margin:0">Ainda sem peças.</p>'}
      <div style="display:flex;gap:10px;flex-wrap:wrap;margin-top:12px"><button class="btn" data-act="maqCart" data-c="peca" data-id="${a.maquina}" data-a="${a.id}">${ic('plus', 16)}Peças</button>
      <span class="grow"></span><button class="btn" data-act="maqAssistGuardar" data-id="${a.id}">Guardar</button><button class="btn gold" data-act="maqAssistFechar" data-id="${a.id}">Fechar assistência</button></div></div></div>`;
  }

  function timeline(m) {
    const ev = [];
    const grp = new Map();
    movsM(m.id).filter(x => x.tipo !== 'peca').forEach(x => {
      const k = x.tipo + '|' + (x.criado || '').slice(0, 16) + '|' + (x.criadoPor || '');
      if (!grp.has(k)) grp.set(k, { quando: x.criado || x.data, data: x.data, tipo: x.tipo, por: x.criadoPor, L: [] });
      grp.get(k).L.push(x);
    });
    grp.forEach(g => {
      const n = g.L.reduce((s, x) => s + (+x.qt || 0), 0);
      const c = g.L.reduce((s, x) => s + (x.custo != null ? +x.custo * +x.qt : 0), 0);
      ev.push({ q: g.quando, t: (g.tipo === 'retirada' ? 'Produtos retirados' : 'Abastecimento') + ` · ${g.L.length} produto${g.L.length === 1 ? '' : 's'}`, s: g.L.map(x => `${qTxt(+x.qt)} ${nmA(art(x.artigo)) || 'artigo'}`).join(', '), r: S.verValores && c ? eur(c) : `${qTxt(n)} un.`, por: g.por, mov: g.L.map(x => x.id).join(',') });
    });
    D('maq_assist').filter(a => a.maquina === m.id && a.estado === 'fechada').forEach(a => {
      const c = D('stock_mov').filter(x => x.assist === a.id).reduce((s, x) => s + (x.custo != null ? +x.custo * +x.qt : 0), 0);
      ev.push({ q: a.fim || a.criado, t: 'Assistência' + (a.minutos ? ` · ${a.minutos} min` : '') + (a.contador != null ? ` · aos ${nF(a.contador)} serviços` : '') + (a.preventiva ? ' · preventiva' : ''), s: [a.avaria, a.solucao].filter(Boolean).join(' → ') || 'Sem descrição', r: S.verValores && c ? eur(c) : '', por: a.criadoPor, as: a.id });
    });
    D('maq_troco').filter(t => t.maquina === m.id).forEach(t => ev.push({ q: t.criado || t.data, t: t.tipo === 'retirar' ? 'Troco retirado do moedeiro' : 'Troco metido no moedeiro', s: t.notas || 'Moedas da empresa', r: (t.tipo === 'retirar' ? '−' : '') + eur(t.valor), por: t.criadoPor }));
    D('maq_local').filter(l => l.maquina === m.id).forEach(l => ev.push({ q: l.criado, t: 'Mudança de local', s: (l.entidade ? entName(l.entidade) : 'Armazém') + (l.notas ? ' · ' + l.notas : ''), r: '', por: l.criadoPor }));
    if (S.verValores) D('maq_fat').filter(f => f.maquina === m.id).forEach(f => ev.push({ q: f.data + 'T23:59', t: 'Faturação', s: f.notas || (f.entidade ? entName(f.entidade) : ''), r: eur(f.valor), por: f.criadoPor, fat: f.id }));
    ev.sort((a, b) => String(b.q).localeCompare(String(a.q)));
    const lim = S.lim.maqtl || 30;
    return `<div class="panel mq-tl" style="margin-top:14px"><div class="ph"><h2>Histórico</h2></div>${ev.length ? ev.slice(0, lim).map(e => `<div class="row"${e.fat ? ` role="button" data-act="maqFatDel" data-id="${e.fat}" title="Carregue para apagar este registo"` : e.as ? ` role="button" data-act="maqAssistVer" data-id="${e.as}" title="Ver a assistência"` : e.mov ? ` role="button" data-act="maqMovVer" data-id="${e.mov}" title="Ver o que foi carregado"` : ''}><span class="rt"><span class="r1">${esc(e.t)}</span><span class="r2">${esc(e.s)}</span></span><span class="rr"><span class="note">${esc(fD(String(e.q).slice(0, 10)))} · ${esc(nameOf(e.por))}</span>${e.r ? `<span class="num">${esc(e.r)}</span>` : ''}</span></div>`).join('') + (ev.length > lim ? `<button class="more" data-act="more" data-v="maqtl">Mostrar mais (${ev.length - lim})</button>` : '') : '<div class="empty"><b>Sem movimentos</b>Os abastecimentos, assistências e mudanças aparecem aqui.</div>'}</div>`;
  }

  /* ---------- carrinho (abastecer, retirar, peças, stock) ---------- */
  const MODOS = {
    abastecimento: ['Abastecer máquina', 'Confirmar abastecimento', 'maquinas'],
    retirada: ['Retirar da máquina', 'Confirmar retirada', 'maquinas'],
    peca: ['Peças da assistência', 'Juntar peças', 'peca'],
    inicial: ['Stock inicial', 'Guardar stock inicial', 'stock'],
    entrada: ['Entrada no armazém', 'Guardar entrada', 'stock'],
    acerto: ['Acerto de stock', 'Guardar acerto', 'stock'],
    carga: ['Guia da carga', 'Emitir guia no XD', 'maquinas'],
  };
  /* cofre: só registo de levantamento (o dinheiro é contado na empresa) */
  const temCofre = m => !!(m && m.entidade && m.tipo !== 'cafe' && m.estado !== 'armazem');
  const ultCofre = id => { let u = null; D('maq_cofre').forEach(x => { if (x.maquina === id && (!u || x.data > u.data)) u = x; }); return u; };
  /* 11/12: cofres levantados ainda por contar (sem faturação nesse dia ou depois, antes do levantamento seguinte) */
  const diaL = t => { const d = new Date(t); return new Date(d.getTime() - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 10); };
  const porContar = id => {
    const C = D('maq_cofre').filter(x => x.maquina === id).sort((a, b) => String(a.data).localeCompare(String(b.data)));
    const F = D('maq_fat').filter(f => f.maquina === id).map(f => String(f.data).slice(0, 10)).sort();
    const usadas = new Set(); const out = [];
    C.forEach((c, i) => { if (C[i + 1] && new Date(C[i + 1].data) - new Date(c.data) < 2 * 3600e3) return; /* registado duas vezes seguidas: conta como um */ const d0 = diaL(c.data), d1 = C[i + 1] ? diaL(C[i + 1].data) : '9999'; const k = F.findIndex((f, j) => !usadas.has(j) && f >= d0 && f <= d1); if (k >= 0) usadas.add(k); else if (d0 >= '2026-11-01') out.push(c); });
    return out;
  };
  window.cofresPorContar = () => D('maquinas').flatMap(m => porContar(m.id).map(c => ({ m, c }))).sort((a, b) => String(a.c.data).localeCompare(String(b.c.data)));
  /* valor esperado: média por dia das últimas contagens × dias desde a contagem anterior */
  const esperado = (id, dia) => {
    const F = D('maq_fat').filter(f => f.maquina === id && String(f.data) < dia).sort((a, b) => String(a.data).localeCompare(String(b.data)));
    if (F.length < 3) return null;
    const pd = []; for (let i = 1; i < F.length; i++) { const dd = (new Date(F[i].data) - new Date(F[i - 1].data)) / 864e5; if (dd >= 3) pd.push(+F[i].valor / dd); }
    const u = pd.slice(-4); if (u.length < 2) return null;
    const med = u.reduce((s, x) => s + x, 0) / u.length, dias = (new Date(dia) - new Date(F[F.length - 1].data)) / 864e5;
    return dias >= 3 ? { valor: med * dias, dias, med } : null;
  };
  /* ecrã final do abastecimento: duas perguntas e um só botão */
  function abFimSheet() {
    const f = S.abFim; if (!f) return; const m = M(f.maq); if (!m) return;
    const sn = (k, t, sub) => `<div style="margin:0 0 16px"><p style="margin:0 0 8px;font-size:17px">${t}</p>${sub ? `<p class="note" style="margin:-4px 0 8px">${sub}</p>` : ''}<div style="display:flex;gap:10px">${[['1', 'Sim'], ['0', 'Não']].map(([v, l]) => `<button type="button" class="btn ${f[k] === (v === '1') ? 'pri' : ''}" style="flex:1;justify-content:center;min-height:52px" data-act="abSel" data-k="${k}" data-v="${v}">${l}</button>`).join('')}</div></div>`;
    const lt = L => L.map(l => `${esc(l.nome)} × ${String(l.qt).replace('.', ',')}`).join(' · ');
    const dev = f.dev || [], semGlobal = f.linhas.length && S.guias && !S.guias.some(g => g.tipo === 'GTG' && g.dia === TODAY() && g.estado === 'emitida' && String(g.chave).startsWith('gt-'));
    const pg = f.linhas.length && dev.length ? 'Emitir as 2 guias desta máquina no XD?' : dev.length ? 'Emitir a guia de devolução no XD?' : 'Emitir a guia desta máquina no XD?';
    const sub = [f.linhas.length ? `<b>Abastecimento</b> (carrinha → máquina, com a referência da guia global de hoje): ${lt(f.linhas)}` : '', dev.length ? `<b style="color:#b3261e">Devolução</b> (máquina → armazém, produto retirado): ${lt(dev)}` : ''].filter(Boolean).join('<br>') + ` <span style="opacity:.8">(unidades do XD; guias a Consumidor Final; uma guia certificada não se pode apagar)</span>${semGlobal ? '<br><b style="color:var(--bad)">Ainda não há guia global de hoje: emita-a primeiro na Rota (Guia da carga).</b>' : ''}`;
    openSheet(`<div class="sh"><h2>Máquina ${esc(m.numero)} · ${f.modo === 'retirada' ? 'produto retirado' : 'abastecida'}</h2><button class="ib" data-act="close" aria-label="Fechar">${ic('x')}</button></div><div class="sb">
      ${f.modo !== 'retirada' && temCofre(m) ? sn('cofre', 'Levantou o cofre?') : ''}
      ${f.linhas.length || dev.length ? sn('guia', pg, sub) : '<p class="note">Os produtos não têm código do XD, por isso não há guia a emitir.</p>'}
      <p class="note" id="ab-msg" style="margin:0"></p></div>
      <div class="sf"><span class="grow"></span><button class="btn pri" type="button" data-act="abFimOk" ${f.cofre === null || f.guia === null ? 'disabled' : ''}>Concluir</button></div>`);
  }
  async function registaCofre(m) {
    const u = ultCofre(m.id);
    if (u && Date.now() - new Date(u.data).getTime() < 2 * 3600e3) { toast(`O cofre da máquina ${m.numero} já foi registado às ${new Date(u.data).toLocaleTimeString('pt-PT', { hour: '2-digit', minute: '2-digit' })}: não registei outra vez.`); return true; }
    const r = await insertRows('maq_cofre', [{ maquina: m.id }]);
    if (!r) return false;
    let avisado = false;
    try {
      const { data: { session } } = await S.db.auth.getSession();
      const x = await fetch(CFG.url + '/functions/v1/cofre-aviso', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + (session?.access_token || ''), apikey: CFG.anonKey }, body: JSON.stringify({ cofre: r[0].id }) });
      avisado = x.ok;
    } catch (_) { }
    toast(avisado ? `Cofre da máquina ${m.numero} registado. O André foi avisado.` : `Cofre da máquina ${m.numero} registado. O aviso por email não seguiu.`);
    return true;
  }
  const fDiaHora = t => { const d = new Date(t); return d.toLocaleDateString('pt-PT', { day: 'numeric', month: 'short' }) + ', ' + d.toLocaleTimeString('pt-PT', { hour: '2-digit', minute: '2-digit' }); };
  /* produtos ao quilo (café, chocolate, açúcar, leite) somam de 0,5 em 0,5 */
  /* copos de 160 cc vêm em mangas de 100: na máquina mete-se meia manga (50) de cada vez */
  const meiaManga = a => !!a && (a.ref === '0804' || /copo.*160\s*cc.*100\s*un/i.test(a.nome || ''));
  const passoArt = a => { const n = (a && a.nome) || ''; if (meiaManga(a)) return 0.5; if (/(caps|c[aá]psula|pastilha|monodose|\bcx\b|cx\/|\d\s*x\s*\d|copo|motor|empacotad)/i.test(n)) return 1; return /(^|[^.,\d])1\s*kg\b/i.test(n) || (/(caf[eé]|chocolate|leite|a[çc][uú]car)/i.test(n) && /(vending|em p[oó](\s|$))/i.test(n)) ? 0.5 : 1; };
  const qTxt = q => String(Math.round(q * 100) / 100).replace('.', ',');
  /* uma peça serve na máquina se um dos modelos da peça for o modelo da máquina (ou o início dele: Kikko serve no Kikko Max) */
  const servePeca = (a, m) => { const mm = norm((m && m.modelo) || ''); if (!mm) return true; return String(a.modelos || '').split(',').map(x => norm(x.trim())).filter(Boolean).some(x => mm === x || mm.startsWith(x + ' ')); };
  function cartItems() {
    const c = S.maqCart, mode = MODOS[c.modo][2];
    /* cada máquina mostra só os artigos do seu tipo: café, snacks ou os dois (combinada) */
    const mt = c.maq ? M(c.maq)?.tipo : null, quer = mt === 'vending_comida' ? ['snack'] : (mt === 'vending_cafe' || mt === 'cafe') ? ['cafe'] : null;
    const doTipo = a => !quer || !a.maqTipo || quer.includes(a.maqTipo);
    let L = D('artigos').filter(a => a.ativo !== false && (mode === 'maquinas' ? a.maquinas && doTipo(a) : mode === 'peca' ? a.peca : (a.maquinas || a.peca)));
    /* peças: só as do modelo da máquina (as peças sem modelo indicado servem para todas) */
    if (mode === 'peca' && c.maq) { const mm = M(c.maq), so = L.filter(a => !a.modelos || servePeca(a, mm)); if (so.length) L = so; }
    const q = norm(c.q);
    if (q) L = D('artigos').filter(a => a.ativo !== false && (mode !== 'peca' || a.peca) && q.split(/\s+/).every(w => norm([a.nome, a.nomeMaq, a.ref, mode === 'peca' ? a.grupoPeca : ''].join(' ')).includes(w)));
    const freq = new Map();
    if (c.maq) D('stock_mov').filter(x => x.maquina === c.maq).forEach(x => freq.set(x.artigo, (freq.get(x.artigo) || 0) + 1));
    L.sort((a, b) => ((c.items[b.id] ? 1 : 0) - (c.items[a.id] ? 1 : 0)) || ((freq.get(b.id) || 0) - (freq.get(a.id) || 0)) || ((b.foto ? 1 : 0) - (a.foto ? 1 : 0)) || String(a.nome).localeCompare(String(b.nome)));
    return L.slice(0, q ? 60 : 48);
  }
  function cartBody() {
    const c = S.maqCart, L = cartItems();
    const n = Object.values(c.items).filter(v => v).length, un = Object.values(c.items).reduce((s, v) => s + (+v || 0), 0);
    const cst = Object.entries(c.items).reduce((s, [id, q]) => s + ((MAQ_MODOS.includes(c.modo) || c.modo === 'carga' ? custoUn : custoArt)(art(id)) || 0) * (+q || 0), 0);
    return `<label class="srch" style="margin-bottom:10px">${ic('search', 18)}<input id="mq-q" data-mqq="1" type="search" placeholder="Procurar produto" value="${esc(c.q)}" autocomplete="off"></label>
    <div class="mq-grid">${L.map(a => { const q = +c.items[a.id] || 0; return `<div class="mq-it ${q ? 'on' : ''}">
      <div data-act="mqAdd" data-id="${a.id}" data-c="1"><div class="ph-img">${a.foto ? `<img src="${esc(fotoUrl(a.foto))}" alt="" loading="lazy">` : esc(initials(nmA(a)))}</div><div class="nm">${esc(nmA(a))}${c.modo === 'peca' && a.ref ? `<small style="display:block;color:var(--ink-3)">${esc(a.ref)}${a.grupoPeca ? ' · ' + esc(a.grupoPeca) : ''}</small>` : ''}</div></div>
      ${q ? `<span class="mq-q ${q < 0 ? 'neg' : ''}" data-act="mqSet" data-id="${a.id}">${qTxt(q)}${passoArt(a) < 1 && !meiaManga(a) ? ' kg' : ''}</span><div class="mq-pm"><button data-act="mqAdd" data-id="${a.id}" data-c="-1" aria-label="Menos">−</button><button data-act="mqAdd" data-id="${a.id}" data-c="1" aria-label="Mais">+</button></div>` : c.modo === 'abastecimento' ? `<div class="mq-pm"><button class="mq-ret" data-act="mqAdd" data-id="${a.id}" data-c="-1" aria-label="Retirar da máquina">− retirar</button></div>` : ''}</div>` }).join('') || '<p class="note">Nenhum produto. Procure pelo nome ou marque os artigos "Aparece no abastecimento" no catálogo.</p>'}</div>
    ${c.maq && !semCont(c.maq) && (c.modo === 'abastecimento' || c.modo === 'retirada') ? `<div class="fld" style="margin-top:12px;max-width:260px"><label for="mq-cont">Contador de serviços (opcional)</label><input id="mq-cont" type="number" inputmode="numeric" min="0" class="inp" value="${esc(c.cont || '')}" data-mqc="1" placeholder="${contadorAtual(c.maq) ? 'último: ' + nF(contadorAtual(c.maq).c) : 'Ex.: 14000'}"></div>` : ''}
    ${c.modo === 'carga' ? '<p class="note" id="gc-msg" style="margin:10px 0 0"></p>' : ''}
    <div class="mq-bar"><span class="note">${c.modo === 'abastecimento' && Object.values(c.items).some(v => +v < 0) ? (() => { const p = Object.values(c.items).filter(v => +v > 0), r = Object.values(c.items).filter(v => +v < 0); return `Pôr <b>${p.length}</b> · <b style="color:#b3261e">Retirar ${r.length}</b> produto${r.length === 1 ? '' : 's'}`; })() : `<b>${n}</b> produto${n === 1 ? '' : 's'} · <b>${qTxt(un)}</b> un.${S.verValores && cst ? ` · custo ${eur(cst)}` : ''}`}</span><span class="grow"></span><button class="btn" data-act="close">Cancelar</button><button class="btn pri" data-act="mqOk" ${n ? '' : 'disabled'}>${MODOS[c.modo][1]}</button></div>`;
  }
  function cartOpen(modo, maq, assist) {
    S.maqCart = { modo, maq: maq || null, assist: assist || null, items: {}, q: '' };
    const m = maq ? M(maq) : null;
    openSheet(`<div class="sh"><h2>${MODOS[modo][0]}${m ? ' ' + esc(m.numero) : ''}${modo === 'carga' ? ' · ' + fD(TODAY()) : ''}</h2><button class="ib" data-act="close" aria-label="Fechar">${ic('x')}</button></div><div class="sb">${modo === 'carga' ? `<p class="note" style="margin:0 0 10px">Guia GLOBAL: tudo o que vai na carrinha, como num abastecimento. ${S.gc && S.gc.n ? `Já vem com o que as ${S.gc.n} máquinas de hoje levaram da última vez: acerte com + e −.` : ''}</p>` : ''}<p class="note" style="margin:0 0 10px">${modo === 'acerto' ? 'Toque para somar e use − para tirar (pode ficar negativo).' : 'Toque no produto para somar uma unidade (café, chocolate, açúcar e leite ao quilo: 0,5 kg; copos de 160 cc: meia manga). Toque no número para escrever a quantidade.'}${modo === 'abastecimento' ? ' <b>Para retirar produto da máquina, use «− retirar»: fica a vermelho e sai na guia de devolução.</b>' : ''}</p><div id="mq-cart">${cartBody()}</div></div>`);
  }
  const cartRedraw = () => { const el = document.getElementById('mq-cart'); if (!el) return; const f = document.activeElement?.id === 'mq-q'; const pos = f ? document.activeElement.selectionStart : null; el.innerHTML = cartBody(); if (f) { const i = document.getElementById('mq-q'); i.focus(); try { i.setSelectionRange(pos, pos) } catch (_) { } } };
  document.addEventListener('input', e => { if (e.target.dataset && e.target.dataset.mqq && S.maqCart) { S.maqCart.q = e.target.value; cartRedraw(); } if (e.target.dataset && e.target.dataset.mqc && S.maqCart) S.maqCart.cont = e.target.value; });

  async function insertRows(col, rows) {
    if (!canAct() || !rows.length) return null;
    const { data, error } = await S.db.from(col).insert(rows.map(toRow)).select((typeof SEL !== 'undefined' && SEL[col]) || '*');
    if (error) { dbErr(error); return null; }
    data.forEach((r, i) => putLocal(col, r, S.verValores ? rows[i] : null));
    return data;
  }

  /* ---------- ações ---------- */
  Object.assign(ACT, {
    maqOpen: d => go('maquina', { id: d.id }),
    maqPer: d => { S.f.maqper = d.c; render(); },
    maqNova: d => openForm('maquinas', null, { numero: d.c }),
    maqCart: d => cartOpen(d.c, d.id, d.a),
    /* histórico: ver o que foi carregado (ou retirado) num abastecimento */
    maqMovVer: d => {
      const ids = String(d.id || '').split(','), L = ids.map(i => S.data.stock_mov.get(i)).filter(Boolean);
      if (!L.length) return;
      const x0 = L[0], m = M(x0.maquina), ret = x0.tipo === 'retirada';
      const quando = x0.criado ? new Date(x0.criado) : null;
      const hora = quando ? quando.toLocaleTimeString('pt-PT', { hour: '2-digit', minute: '2-digit' }) : '';
      const lt = D('maq_leituras').find(l => l.maquina === x0.maquina && x0.criado && l.criado && Math.abs(new Date(l.criado) - quando) < 5 * 60000);
      const tot = L.reduce((s, x) => s + (x.custo != null ? +x.custo * +x.qt : 0), 0);
      L.sort((a, b) => nmA(art(a.artigo)).localeCompare(nmA(art(b.artigo)), 'pt'));
      openSheet(`<div class="sh"><h2>${ret ? 'Produtos retirados' : 'Abastecimento'}${m ? ' · máquina ' + esc(m.numero) : ''}</h2><button class="ib" data-act="close" aria-label="Fechar">${ic('x')}</button></div><div class="sb">
        <p class="note" style="margin:0 0 10px">${esc(fD(x0.data || String(x0.criado || '').slice(0, 10)))}${hora ? ' às ' + esc(hora) : ''} · ${esc(nameOf(x0.criadoPor))}${m && m.entidade ? ' · ' + esc(entName(m.entidade)) : ''}${lt ? ` · contador ${esc(nF(lt.contador))}` : ''}</p>
        <table class="tt"><thead><tr><th>Produto</th><th class="num">Qt.</th>${S.verValores ? '<th class="num">Custo</th>' : ''}</tr></thead><tbody>${L.map(x => `<tr><td>${esc(nmA(art(x.artigo)) || 'Artigo')}${art(x.artigo)?.ref ? `<div class="note">${esc(art(x.artigo).ref)}</div>` : ''}</td><td class="num">${qTxt(+x.qt)}</td>${S.verValores ? `<td class="num">${x.custo != null ? eur(x.custo * x.qt) : '—'}</td>` : ''}</tr>`).join('')}</tbody>
        ${S.verValores && tot ? `<tfoot><tr><td><b>Total</b></td><td></td><td class="num"><b>${eur(tot)}</b></td></tr></tfoot>` : ''}</table></div>`);
    },
    maqAssistVer: d => {
      const a = S.data.maq_assist.get(d.id); if (!a) return;
      const m = M(a.maquina), pec = D('stock_mov').filter(x => x.assist === a.id);
      const hm = v => v ? new Date(v).toLocaleTimeString('pt-PT', { hour: '2-digit', minute: '2-digit' }) : '';
      const tot = pec.reduce((s, x) => s + (x.custo != null ? +x.custo * +x.qt : 0), 0);
      const ed = S.canWrite;
      const campo = (id, k, l, ph) => ed ? `<div class="fld full"><label for="${id}">${l}</label><textarea id="${id}" class="inp" rows="2" placeholder="${ph}">${esc(a[k] || '')}</textarea></div>` : `<div class="fld full"><label>${l}</label><div>${esc(a[k] || '—')}</div></div>`;
      openSheet(`<div class="sh"><h2>Assistência${m ? ' · máquina ' + esc(m.numero) : ''}</h2><button class="ib" data-act="close" aria-label="Fechar">${ic('x')}</button></div><div class="sb">
        <p class="note" style="margin:0 0 10px">${esc(fD(a.data || String(a.criado || '').slice(0, 10)))}${a.inicio ? ' · das ' + esc(hm(a.inicio)) + (a.fim ? ' às ' + esc(hm(a.fim)) : '') : ''}${a.minutos ? ' · ' + a.minutos + ' min' : ''} · ${esc(nameOf(a.criadoPor))}${m && m.entidade ? ' · ' + esc(entName(m.entidade)) : ''}</p>
        <div class="fg">${campo('av-avaria', 'avaria', 'Avaria', 'O que a máquina tinha')}${campo('av-sol', 'solucao', 'O que foi feito', 'Ex.: troca da bomba')}
        ${semCont(a.maquina) ? '' : (ed ? `<div class="fld"><label for="av-cont">Contador de serviços</label><input id="av-cont" type="number" inputmode="numeric" min="0" class="inp" value="${a.contador ?? ''}"></div>` : `<div class="fld"><label>Contador de serviços</label><div>${a.contador != null ? esc(nF(a.contador)) : '—'}</div></div>`)}
        <div class="fld"><label>Tipo</label><div>${a.preventiva ? 'Troca preventiva' : 'Avaria'}</div></div></div>
        <div class="eyebrow" style="margin:14px 0 6px">Peças usadas</div>
        ${pec.length ? `<table class="tt"><tbody>${pec.map(x => `<tr><td>${esc(nmA(art(x.artigo)) || 'Artigo')}</td><td class="num">${qTxt(+x.qt)}</td>${S.verValores ? `<td class="num">${x.custo != null ? eur(x.custo * x.qt) : '—'}</td>` : ''}</tr>`).join('')}</tbody>${S.verValores && tot ? `<tfoot><tr><td><b>Total</b></td><td></td><td class="num"><b>${eur(tot)}</b></td></tr></tfoot>` : ''}</table>` : '<p class="note" style="margin:0">Sem peças.</p>'}
        ${ed ? `<div style="display:flex;justify-content:flex-end;margin-top:14px"><button class="btn pri" data-act="maqAssistEd" data-id="${a.id}">Guardar alterações</button></div>` : ''}</div>`);
    },
    maqAssistEd: async d => {
      const c = $('#av-cont'), v = c ? (c.value === '' ? null : Math.max(0, parseInt(c.value) || 0)) : undefined;
      const ok = await patch('maq_assist', d.id, { avaria: $('#av-avaria')?.value.trim() || null, solucao: $('#av-sol')?.value.trim() || null, ...(c ? { contador: v } : {}) });
      if (ok) { toast('Assistência guardada'); closeSheet(); }
    },
    mqAdd: d => { const c = S.maqCart; if (!c) return; let v = Math.round(((+c.items[d.id] || 0) + (+d.c) * passoArt(art(d.id))) * 100) / 100; if (v < 0 && c.modo !== 'acerto' && c.modo !== 'abastecimento') v = 0; if (v) c.items[d.id] = v; else delete c.items[d.id]; cartRedraw(); },
    mqSet: d => { const c = S.maqCart; if (!c) return; const v = prompt('Quantidade', String(c.items[d.id] || '')); if (v === null) return; const n = parseFloat(String(v).replace(',', '.')); if (!isFinite(n) || (!n)) delete c.items[d.id]; else c.items[d.id] = c.modo === 'acerto' || c.modo === 'abastecimento' ? n : Math.abs(n); cartRedraw(); },
    mqOk: async (d, b) => {
      const c = S.maqCart; if (!c) return;
      if (c.modo === 'carga') return gcEmitirCarrinho(b);
      /* no abastecimento, quantidades negativas são produto RETIRADO da máquina (registado como retirada) */
      const rows = Object.entries(c.items).filter(([, q]) => +q).map(([id, q]) => { const ret = c.modo === 'abastecimento' && +q < 0; return { tipo: ret ? 'retirada' : c.modo, artigo: id, qt: ret ? -q : +q, custo: (MAQ_MODOS.includes(c.modo) ? custoUn : custoArt)(art(id)), maquina: c.maq, assist: c.assist, data: TODAY() }; });
      b.disabled = true; const ok = await insertRows('stock_mov', rows); b.disabled = false;
      if (!ok) return;
      const cont = parseInt(c.cont); if (c.maq && isFinite(cont) && cont >= 0) await insertRows('maq_leituras', [{ maquina: c.maq, contador: cont, data: TODAY() }]);
      const nP = rows.filter(r => r.tipo !== 'retirada').length, nR = c.modo === 'abastecimento' ? rows.length - nP : 0; closeSheet();
      toast(c.modo === 'abastecimento' ? `Abastecimento registado (${nP} produto${nP === 1 ? '' : 's'})${nR ? ` · ${nR} retirado${nR === 1 ? '' : 's'}` : ''}` : 'Registado');
      S.maqCart = null;
      /* depois de abastecer (ou de retirar): no mesmo ecrã, cofre sim/não e guias sim/não.
         Guia de abastecimento (carrinha → máquina) com o que entrou; guia de devolução (máquina → armazém) com o que foi retirado. */
      const mq = (c.modo === 'abastecimento' || c.modo === 'retirada') && c.maq ? M(c.maq) : null;
      if (mq) {
        const linhas = [], dev = [];
        rows.forEach(r => { const a = art(r.artigo); if (!a || !a.ref || !(+r.qt > 0)) return; (r.tipo === 'retirada' ? dev : linhas).push({ ref: a.ref, nome: a.nomeMaq || a.nome, qt: Math.round(+r.qt / unCx(a) * 1000) / 1000, iva: String(a.iva ?? '23') }); });
        S.abFim = { maq: mq.id, modo: c.modo, cofre: c.modo === 'abastecimento' && temCofre(mq) ? null : false, guia: linhas.length || dev.length ? null : false, linhas, dev, chave: 'ab-' + TODAY() + '-' + Math.random().toString(36).slice(2, 10) };
        setTimeout(abFimSheet, 350);
        if (linhas.length) loadGuias().then(() => { if (S.abFim && S.abFim.maq === mq.id && !S.abFim.guiaFeita) abFimSheet(); }).catch(() => {});
      }
    },
    abSel: d => { const f = S.abFim; if (!f) return; f[d.k] = d.v === '1'; abFimSheet(); },
    abFimOk: async (d, b) => {
      const f = S.abFim; if (!f) return; const m = M(f.maq); if (!m || !canAct()) return;
      if (f.cofre === null || f.guia === null) return toast('Responda às duas perguntas.');
      b.disabled = true; const msg = $('#ab-msg');
      if (f.cofre && !f.cofreFeito) { b.textContent = 'A registar o cofre…'; if (await registaCofre(m)) f.cofreFeito = true; }
      if (f.guia && f.linhas.length && !f.guiaFeita) {
        b.textContent = 'A emitir a guia…';
        try {
          const r = await callSoba({ acao: 'gt_maquina', chave: f.chave, maquina: f.maq, linhas: f.linhas });
          const j = await r.json().catch(() => ({}));
          if (!r.ok || !j.ok) { if (msg) msg.innerHTML = `<span style="color:var(--bad)">A guia não foi emitida: ${esc(j.error || 'erro ' + r.status)}</span>`; b.disabled = false; b.textContent = 'Tentar outra vez'; return; }
          f.guiaFeita = j.guia?.identificador || 'Guia';
        } catch (_) { if (msg) msg.textContent = 'Sem ligação. Tente outra vez.'; b.disabled = false; b.textContent = 'Tentar outra vez'; return; }
      }
      /* guia de devolução (produto retirado): máquina → armazém, na função xd-devolucao */
      if (f.guia && (f.dev || []).length && !f.devFeita) {
        b.textContent = 'A emitir a guia de devolução…';
        try {
          const r = await fetch(CFG.url + '/functions/v1/xd-devolucao', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + ((await S.db.auth.getSession()).data.session?.access_token || ''), apikey: CFG.anonKey }, body: JSON.stringify({ chave: f.chave + '-dv', maquina: f.maq, linhas: f.dev }) });
          const j = await r.json().catch(() => ({}));
          if (!r.ok || !j.ok) { if (msg) msg.innerHTML = `${f.guiaFeita ? `${esc(f.guiaFeita)} emitida. ` : ''}<span style="color:var(--bad)">A guia de devolução não foi emitida: ${esc(j.error || 'erro ' + r.status)}</span>`; b.disabled = false; b.textContent = 'Tentar outra vez'; return; }
          f.devFeita = j.guia?.identificador || 'Guia de devolução';
        } catch (_) { if (msg) msg.textContent = 'Sem ligação. Tente outra vez.'; b.disabled = false; b.textContent = 'Tentar outra vez'; return; }
      }
      closeSheet(); S.abFim = null;
      toast([f.cofreFeito ? 'Cofre registado' : '', f.guiaFeita ? `${f.guiaFeita} emitida` : '', f.devFeita ? `${f.devFeita} (devolução) emitida` : ''].filter(Boolean).join(' · ') || (f.modo === 'retirada' ? 'Retirada concluída' : 'Abastecimento concluído'));
      if (f.guiaFeita || f.devFeita) loadGuias().catch(() => {});
      render();
    },
    maqTroco: d => {
      const m = M(d.id); if (!m || !canAct()) return;
      openSheet(`<div class="sh"><h2>Troco · máquina ${esc(m.numero)}</h2><button class="ib" data-act="close" aria-label="Fechar">${ic('x')}</button></div><div class="sb">
        <p class="note" style="margin:0 0 12px">Escreva o total em euros das moedas que meteu no moedeiro (só moedas que saíram da empresa; troco tirado do próprio cofre não se regista).</p>
        <div class="fg"><div class="fld"><label for="tr-v">Total (€)</label><input id="tr-v" class="inp" type="text" inputmode="decimal" placeholder="Ex.: 15,00" autocomplete="off"></div>
        <div class="fld"><label for="tr-t">O que fez</label><select id="tr-t" class="inp"><option value="meter">Meti troco no moedeiro</option><option value="retirar">Retirei moedas dos tubos</option></select></div>
        <div class="fld full"><label for="tr-n">Notas (opcional)</label><input id="tr-n" class="inp" type="text" placeholder="Ex.: 10 € em 0,10 e 5 € em 0,05"></div></div>
        <div style="display:flex;gap:10px;margin-top:14px"><span class="grow"></span><button class="btn" data-act="close">Cancelar</button><button class="btn pri" data-act="maqTrocoOk" data-id="${m.id}">Registar</button></div></div>`);
      setTimeout(() => document.getElementById('tr-v')?.focus(), 50);
    },
    maqTrocoOk: async (d, b) => {
      const m = M(d.id); if (!m || !canAct()) return;
      const v = Math.round(parseFloat(String(document.getElementById('tr-v')?.value || '').replace(/\s|€/g, '').replace(',', '.')) * 100) / 100;
      if (!(v > 0)) return toast('Escreva o valor em euros, por exemplo 15,00.');
      if (v > 500) return toast('Valor muito alto — confirme o total das moedas.');
      const tipo = document.getElementById('tr-t')?.value === 'retirar' ? 'retirar' : 'meter';
      const notas = (document.getElementById('tr-n')?.value || '').trim() || null;
      b.disabled = true; const ok = await insertRows('maq_troco', [{ maquina: m.id, valor: v, tipo, notas, data: TODAY() }]); b.disabled = false;
      if (!ok) return;
      closeSheet(); toast(`${tipo === 'retirar' ? 'Troco retirado' : 'Troco metido'}: ${eur(v)} na máquina ${m.numero}`); render();
    },
    maqCofre: async (d, b) => {
      const m = M(d.id); if (!m || !canAct()) return;
      if (!b.dataset.armed) { b.dataset.armed = 1; b.dataset.t0 = b.innerHTML; b.textContent = 'Confirmar: cofre levantado'; b.classList.add('pri'); setTimeout(() => { if (b.isConnected && b.dataset.armed) { delete b.dataset.armed; b.innerHTML = b.dataset.t0; b.classList.remove('pri'); } }, 6000); return; }
      delete b.dataset.armed; b.disabled = true; b.textContent = 'A registar…';
      if (!(await registaCofre(m))) { b.disabled = false; b.innerHTML = b.dataset.t0; b.classList.remove('pri'); return; }
      render();
    },
    maqGeo: d => {
      const m = M(d.id); if (!m || !canAct()) return;
      if (!navigator.geolocation) return toast('Este telemóvel não dá a localização.');
      toast('A obter a localização…');
      navigator.geolocation.getCurrentPosition(async pos => {
        const { latitude: lat, longitude: lng, accuracy } = pos.coords;
        if (accuracy > 150 && !confirm(`A localização tem pouca precisão (cerca de ${Math.round(accuracy)} m). Guardar mesmo assim?`)) return;
        const outras = D('maquinas').filter(x => x.id !== m.id && x.entidade && x.entidade === m.entidade && (x.sitio || '') === (m.sitio || '') && !temGeo(x));
        if (await patch('maquinas', m.id, { lat, lng })) {
          for (const x of outras) await patch('maquinas', x.id, { lat, lng });
          toast('Localização guardada' + (outras.length ? ` (também nas máquinas ${outras.map(x => x.numero).join(', ')})` : ''));
        }
      }, err => toast(err.code === 1 ? 'Permita o acesso à localização para o CRM.' : 'Não foi possível obter a localização.'), { enableHighAccuracy: true, timeout: 20000, maximumAge: 0 });
    },
    maqContador: async d => {
      const m = M(d.id); if (!m) return; const ult = contadorAtual(m.id);
      const v = prompt(`Contador de serviços da máquina ${m.numero}${ult ? ` (última leitura ${nF(ult.c)})` : ''}`, ''); if (v === null || v.trim() === '') return;
      const n = parseInt(v); if (!isFinite(n) || n < 0) return toast('Escreva só o número do contador.');
      if (ult && n < ult.c && !confirm(`${nF(n)} é menor do que a última leitura (${nF(ult.c)}). Guardar mesmo assim?`)) return;
      if (await insertRows('maq_leituras', [{ maquina: m.id, contador: n, data: TODAY() }])) toast('Contador registado: ' + nF(n));
    },
    maqAssist: async d => {
      const m = M(d.id); if (!m) return;
      if (D('maq_assist').some(a => a.maquina === m.id && a.estado === 'aberta')) { window.scrollTo({ top: 260, behavior: 'smooth' }); return; }
      const r = await insertRows('maq_assist', [{ maquina: m.id, entidade: m.entidade, inicio: new Date().toISOString(), data: TODAY(), estado: 'aberta' }]);
      if (r) toast('Assistência aberta. O tempo está a contar.');
    },
    maqAssistGuardar: async d => { const c = $('#as-cont'); const ok = await patch('maq_assist', d.id, { avaria: $('#as-avaria')?.value.trim(), solucao: $('#as-sol')?.value.trim(), contador: c ? asVal(c) : undefined, preventiva: !!$('#as-prev')?.checked }); if (ok) toast('Guardado'); },
    maqAssistFechar: async (d, b) => {
      const a = S.data.maq_assist.get(d.id); if (!a) return;
      const fim = new Date(), min = a.inicio ? Math.max(1, Math.round((fim - new Date(a.inicio)) / 60000)) : (a.minutos || null);
      let cont = $('#as-cont') ? asVal($('#as-cont')) : (a.contador ?? null);
      if (cont == null && !semCont(a.maquina) && D('stock_mov').some(x => x.assist === a.id)) {
        const c = prompt('Contador de serviços da máquina (para saber quanto dura cada peça). Deixe vazio se não souber.', '');
        if (c === null) return; cont = c.trim() === '' ? null : Math.max(0, parseInt(c) || 0);
      }
      const ult = contadorAtual(a.maquina);
      if (cont != null && ult && cont < ult.c && !confirm(`O contador (${nF(cont)}) é menor do que a última leitura (${nF(ult.c)}). Guardar mesmo assim?`)) return;
      const v = prompt('Tempo da assistência (minutos)', String(min || '')); if (v === null) return;
      b.disabled = true;
      const ok = await patch('maq_assist', a.id, { avaria: $('#as-avaria')?.value.trim(), solucao: $('#as-sol')?.value.trim(), contador: cont, preventiva: !!$('#as-prev')?.checked, estado: 'fechada', fim: fim.toISOString(), minutos: parseInt(v) || min });
      b.disabled = false; if (!ok) return;
      const m = M(a.maquina);
      if (m && m.estado === 'parada') await patch('maquinas', m.id, { estado: m.entidade ? 'ativa' : 'armazem' });
      for (const t of D('tarefas').filter(t => t.maquina === a.maquina && !t.feito)) await patch('tarefas', t.id, { feito: true });
      toast('Assistência fechada');
    },
    maqMover: d => {
      const m = M(d.id); if (!m) return;
      S.form = { col: 'maq_local', id: null, linhas: [] };
      openSheet(`<div class="sh"><h2>Mover máquina ${esc(m.numero)}</h2><button class="ib" data-act="close" aria-label="Fechar">${ic('x')}</button></div><div class="sb">
        <p class="note" style="margin:0 0 12px">Agora: <b>${esc(local(m))}</b>. A rentabilidade fica sempre com a máquina.</p>
        <div class="fg">${fieldH({ k: 'entidade', l: 'Novo cliente', t: 'ent', full: 1 }, '')}
        <details class="fld full" id="mv-novo"><summary class="lnk" style="cursor:pointer">O cliente ainda não existe (nem no XD)? Criar aqui</summary>
          <div class="fg" style="margin-top:10px">
          <div class="fld full"><label for="mv-nome">Nome do cliente *</label><input id="mv-nome" class="inp" autocomplete="off"></div>
          <div class="fld"><label for="mv-nif">NIF</label><input id="mv-nif" class="inp" inputmode="numeric" autocomplete="off" placeholder="Junta-se sozinho quando for criado no XD"></div>
          <div class="fld"><label for="mv-zona">Zona</label><select id="mv-zona" class="inp"><option value="">—</option>${ZONAS.map(z => `<option>${esc(z)}</option>`).join('')}</select></div>
          <div class="fld full"><label for="mv-mor">Morada</label><input id="mv-mor" class="inp" autocomplete="off"></div>
          <div class="fld"><label for="mv-loc">Localidade</label><input id="mv-loc" class="inp" autocomplete="off"></div>
          <div class="fld"><label for="mv-tel">Telemóvel</label><input id="mv-tel" class="inp" inputmode="tel" autocomplete="off"></div></div></details>
        <div class="fld full"><label><input type="checkbox" id="mv-arm"> Volta para o armazém</label></div>
        ${fieldH({ k: 'freq', l: 'Abastecimento', t: 'sel', o: FREQ }, m.freq || '')}
        <div class="fld"><label for="mv-data">Data</label><input id="mv-data" type="date" class="inp" value="${TODAY()}"></div>
        <div class="fld full"><label for="mv-notas">Notas</label><input id="mv-notas" class="inp" placeholder="Opcional"></div></div></div>
        <div class="sf"><span class="grow"></span><button class="btn" data-act="close">Cancelar</button><button class="btn pri" data-act="maqMoverOk" data-id="${m.id}">Mover</button></div>`);
    },
    maqMoverOk: async (d, b) => {
      const m = M(d.id); const arm = $('#mv-arm')?.checked; let eid = arm ? null : ($('#f-entidade')?.value || null);
      const nome = ($('#mv-nome')?.value || '').trim(), novo = !arm && !eid && $('#mv-novo')?.open && nome;
      if (!arm && !eid && !novo) return toast('Escolha o cliente da lista, crie um cliente novo ou marque "Volta para o armazém".');
      b.disabled = true;
      if (novo) {
        const v = k => ($('#' + k)?.value || '').trim() || null;
        const nif = (v('mv-nif') || '').replace(/\s/g, '') || null;
        if (nif) { const ja = D('entidades').find(e => String(e.nif || '').replace(/\s/g, '').replace(/^PT/i, '') === nif.replace(/^PT/i, '')); if (ja) { b.disabled = false; return toast('Já existe um cliente com este NIF: ' + ja.nome + '. Escolha-o na lista.'); } }
        eid = await save('entidades', null, { nome, nif, morada: v('mv-mor'), localidade: v('mv-loc'), zona: v('mv-zona'), telemovel: v('mv-tel'), estado: 'cliente', origem: 'Máquinas' });
        if (!eid) { b.disabled = false; return; }
      }
      const r = await insertRows('maq_local', [{ maquina: m.id, entidade: eid, data: $('#mv-data')?.value || TODAY(), notas: $('#mv-notas')?.value.trim() || null }]);
      if (r) await patch('maquinas', m.id, { entidade: eid, estado: eid ? (m.estado === 'parada' ? 'parada' : 'ativa') : 'armazem', freq: eid ? ($('#f-freq')?.value || null) : m.freq });
      b.disabled = false; if (r) { closeSheet(); toast('Máquina movida para ' + (eid ? entName(eid) : 'o armazém')); }
    },
    maqParada: d => {
      const m = M(d.id); if (!m) return;
      const ids = teamIds(), pim = ids.find(i => i !== S.uid) || S.uid;
      openSheet(`<div class="sh"><h2>Máquina ${esc(m.numero)} parada</h2><button class="ib" data-act="close" aria-label="Fechar">${ic('x')}</button></div><div class="sb">
        <p class="note" style="margin:0 0 12px">${esc(local(m))}. Cria uma tarefa urgente para hoje.</p>
        <div class="fg"><div class="fld full"><label for="pr-av">Avaria que a máquina indica</label><input id="pr-av" class="inp" placeholder="Ex.: erro E12, sem água, moedeiro bloqueado"></div>
        <div class="fld"><label for="pr-resp">Para quem</label><select id="pr-resp" class="inp">${ids.map(i => `<option value="${i}" ${i === pim ? 'selected' : ''}>${esc(nameOf(i))}</option>`).join('')}</select></div></div></div>
        <div class="sf"><span class="grow"></span><button class="btn" data-act="close">Cancelar</button><button class="btn pri" data-act="maqParadaOk" data-id="${m.id}">Criar tarefa</button></div>`);
      setTimeout(() => $('#pr-av')?.focus(), 50);
    },
    maqParadaOk: async (d, b) => {
      const m = M(d.id), av = ($('#pr-av')?.value || '').trim(); if (!av) return toast('Escreva a avaria numa linha.');
      b.disabled = true;
      const quem = $('#pr-resp')?.value || S.uid;
      const id = await save('tarefas', null, { titulo: `Máquina ${m.numero} parada: ${av}`, data: TODAY(), prioridade: 'alta', resp: quem, entidade: m.entidade || null, maquina: m.id, notas: `${local(m)} · leia o QR da máquina ${m.numero} para abrir a assistência.`, feito: false });
      if (id) await patch('maquinas', m.id, { estado: 'parada' });
      b.disabled = false; if (id) { closeSheet(); toast('Tarefa criada para ' + nameOf(quem)); }
    },
    maqFat: d => {
      const m = M(d.id); if (!m) return;
      const pc = porContar(m.id), u = ultCofre(m.id), dia = pc.length ? diaL(pc[0].c ? pc[0].c.data : pc[0].data) : TODAY();
      const info = pc.length ? `<p class="note" style="margin:0 0 12px">Cofre levantado a <b>${fDiaHora(pc[0].data)}</b>, ainda por contar${pc.length > 1 ? ` (há mais ${pc.length - 1} levantamento${pc.length > 2 ? 's' : ''} por contar)` : ''}.</p>`
        : `<p class="note" style="margin:0 0 12px;color:#b3261e"><b>Esta máquina não tem nenhum cofre levantado por contar.</b> ${u ? `O último levantamento (${fDiaHora(u.data)}) já foi contado.` : ''} Confirme se é mesmo a máquina ${esc(m.numero)}.</p>`;
      openSheet(`<div class="sh"><h2>Faturação da máquina ${esc(m.numero)}</h2><button class="ib" data-act="close" aria-label="Fechar">${ic('x')}</button></div><div class="sb">${info}
        <div class="fg"><div class="fld"><label for="ft-v">Valor contado (€)</label><input id="ft-v" type="number" step="0.01" inputmode="decimal" class="inp"></div>
        <div class="fld"><label for="ft-d">Data</label><input id="ft-d" type="date" class="inp" value="${dia}"></div>
        <div class="fld full"><label for="ft-n">Notas</label><input id="ft-n" class="inp" placeholder="Opcional"></div></div></div>
        <div class="sf"><span class="grow"></span><button class="btn" data-act="close">Cancelar</button><button class="btn pri" data-act="maqFatOk" data-id="${m.id}">Guardar</button></div>`);
      setTimeout(() => $('#ft-v')?.focus(), 50);
    },
    maqFatOk: async (d, b) => {
      const m = M(d.id), v = parseFloat(String($('#ft-v')?.value || '').replace(',', '.')); if (!isFinite(v)) return toast('Escreva o valor.');
      const dia = $('#ft-d')?.value || TODAY(), ex = esperado(m.id, dia);
      if (ex && v < ex.valor * 0.6 && b.dataset.baixo !== String(v)) { b.dataset.baixo = String(v); b.textContent = 'Guardar mesmo assim'; toast(`Atenção: para ${Math.round(ex.dias)} dias esta máquina costuma dar cerca de ${eur(ex.valor)} (${eur(ex.med)}/dia). Conte outra vez ou veja se falta algum cofre.`); return; }
      b.disabled = true; const r = await insertRows('maq_fat', [{ maquina: m.id, valor: v, data: $('#ft-d')?.value || TODAY(), entidade: m.entidade, notas: $('#ft-n')?.value.trim() || null }]); b.disabled = false;
      if (r) { closeSheet(); toast(`Faturação de ${eur(v)} registada`); }
    },
    maqFatDel: async (d, b) => { if (!S.verValores) return; if (!confirm('Apagar este registo de faturação?')) return; if (await remove('maq_fat', d.id)) toast('Apagado'); },
    stockCart: d => cartOpen(d.c),
  });

  /* ---------- rota de abastecimento ---------- */

  /* ---------- Guias de transporte: de manhã a guia GLOBAL (GTG) com a carga; em cada máquina uma GT ao cliente que a referencia ---------- */
  async function loadGuias() { const { data } = await S.db.from('xd_guias').select('*').gte('dia', addD(TODAY(), -7)).order('criado', { ascending: false }); S.guias = data || []; }
  const guiasHoje = () => (S.guias || []).filter(g => g.dia === TODAY() && g.estado === 'emitida' && (g.tipo === 'GTG' || g.tipo === 'GT' || g.tipo === 'GTM' || g.tipo === 'GTD'));
  /* sugestão da carga: para cada máquina a abastecer hoje, o que levou no último abastecimento (em unidades do XD) */
  function sugereCarga() {
    const ativas = D('maquinas').filter(m => m.entidade && m.estado !== 'armazem' && m.estado !== 'abate');
    const hoje = ativas.filter(m => { const p = proxima(m); return p && p <= TODAY() && ultimoAb(m.id) !== TODAY(); });
    const tot = new Map();
    hoje.forEach(m => { const u = ultimoAb(m.id); if (!u) return; D('stock_mov').forEach(x => { if (x.maquina === m.id && x.tipo === 'abastecimento' && x.data === u && +x.qt > 0 && x.artigo) tot.set(x.artigo, (tot.get(x.artigo) || 0) + +x.qt); }); });
    const L = [];
    tot.forEach((q, id) => { const a = S.data.artigos.get(id); if (!a || !a.ref) return; L.push({ artigo: id, ref: a.ref, nome: a.nomeMaq || a.nome, qt: Math.max(1, Math.ceil(q / unCx(a) - 1e-9)), iva: String(a.iva ?? '23') }); });
    L.sort((a, b) => a.nome.localeCompare(b.nome, 'pt'));
    return { L, n: hoje.length, un: tot };
  }
  const gcLinhasH = () => (S.gc.L.length ? S.gc.L.map((l, i) => `<div class="row" style="cursor:default"><span class="rt"><span class="r1">${esc(l.nome)}</span><span class="r2">${esc(l.ref)}</span></span><span class="rr" style="display:flex;gap:6px;align-items:center"><input class="inp" style="width:80px;text-align:right" type="number" inputmode="decimal" step="1" min="0" data-gcq="${i}" value="${esc(l.qt)}" aria-label="Quantidade"><button type="button" class="ib" data-act="gcDel" data-i="${i}" aria-label="Tirar">${ic('x', 16)}</button></span></div>`).join('') : '<div class="empty"><b>Sem artigos</b>Junte os artigos que vão na carrinha.</div>');
  const gcSync = () => { document.querySelectorAll('[data-gcq]').forEach(el => { const l = S.gc?.L[+el.dataset.gcq]; if (l) l.qt = +el.value || 0; }); };
  const gcSheet = () => {
    const arts = D('artigos').filter(a => a.ref && a.ativo !== false && !a.oculto && a.maquinas).sort((a, b) => String(a.nomeMaq || a.nome).localeCompare(String(b.nomeMaq || b.nome), 'pt'));
    openSheet(`<div class="sh"><h2>Guia da carga · ${fD(TODAY())}</h2><button class="ib" data-act="close" aria-label="Fechar">${ic('x')}</button></div>
      <div class="sb"><p class="note" style="margin:0 0 10px">Guia de transporte GLOBAL: sai do armazém (Rua Outeiro do Casal, Fafe) com tudo o que vai na carrinha, válida até ao fim do dia. Em cada máquina abastecida é emitida uma guia a Consumidor Final, com descarga no local da máquina, que referencia esta. ${S.gc.n ? `Sugestão feita com o último abastecimento das ${S.gc.n} máquinas de hoje: acerte as quantidades ao que vai mesmo na carrinha (unidades do XD).` : ''}</p>
      <div id="gc-l">${gcLinhasH()}</div>
      <div style="display:flex;gap:8px;margin-top:10px"><select class="inp" id="gc-add" style="flex:1"><option value="">Juntar artigo…</option>${arts.map(a => `<option value="${a.id}">${esc(a.nomeMaq || a.nome)} (${esc(a.ref)})</option>`).join('')}</select><button type="button" class="btn" data-act="gcAdd">Juntar</button></div>
      <p class="note" id="gc-msg" style="margin:10px 0 0"></p></div>
      <div class="sf"><button class="btn" data-act="close" type="button">Cancelar</button><span class="grow"></span><button class="btn gold" type="button" data-act="gcEmitir" id="gc-b">Emitir guia no XD</button></div>`);
  };
  /* guia da carga a partir do carrinho (igual ao abastecimento): unidades da máquina -> unidades do XD, como na guia de cada máquina */
  async function gcEmitirCarrinho(b) {
    const c = S.maqCart; if (!c || !S.gc) return; const msg = $('#gc-msg');
    const L = []; Object.entries(c.items).forEach(([id, q]) => { const a = art(id); if (!a || !a.ref || !(+q > 0)) return; L.push({ ref: a.ref, nome: a.nomeMaq || a.nome, qt: Math.round(+q / unCx(a) * 1000) / 1000, iva: String(a.iva ?? '23') }); });
    const sem = Object.keys(c.items).filter(id => +c.items[id] > 0 && !art(id)?.ref).map(id => nmA(art(id)));
    if (!L.length) { if (msg) msg.textContent = 'A guia não tem artigos.'; return; }
    if (!confirm(`Emitir no XD a guia de transporte global com ${L.length} artigo${L.length === 1 ? '' : 's'}?${sem.length ? `\n\nSem código do XD (ficam de fora): ${sem.join(', ')}` : ''}\n\nUm documento certificado não se pode apagar.`)) return;
    b.disabled = true; const t0 = b.textContent; b.textContent = 'A emitir…'; if (msg) msg.textContent = '';
    try {
      const r = await callSoba({ acao: 'gt_carga', chave: S.gc.chave, linhas: L });
      const j = await r.json().catch(() => ({}));
      if (!r.ok || !j.ok) { if (msg) msg.innerHTML = `<span style="color:var(--bad)">Não foi emitida: ${esc(j.error || 'erro ' + r.status)}</span>`; b.disabled = false; b.textContent = 'Tentar outra vez'; await loadGuias(); return; }
      await loadGuias(); closeSheet(); S.maqCart = null; toast(`Guia global ${j.guia?.identificador || ''} emitida no XD`); render();
    } catch (e) { if (msg) msg.textContent = 'Sem ligação. Tente outra vez.'; b.disabled = false; b.textContent = t0; }
  }
  const callSoba = async body => { const r = await fetch(CFG.url + '/functions/v1/xd-soba', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + ((await S.db.auth.getSession()).data.session?.access_token || ''), apikey: CFG.anonKey }, body: JSON.stringify(body) }); return r; };
  Object.assign(ACT, {
    /* 03/12: a guia global abre vazia (pedido do André); a sugestão pelo último abastecimento (sugereCarga) deixou de ser usada */
    gcAbrir: () => { S.gc = { L: [], n: 0, chave: 'gt-' + TODAY() + '-' + Math.random().toString(36).slice(2, 10) }; cartOpen('carga'); S.maqCart.items = {}; cartRedraw(); },
    gcDel: d => { gcSync(); S.gc.L.splice(+d.i, 1); $('#gc-l').innerHTML = gcLinhasH(); },
    gcAdd: () => { gcSync(); const id = $('#gc-add')?.value; const a = id && S.data.artigos.get(id); if (!a) return; const l = S.gc.L.find(x => x.artigo === id); if (l) l.qt = (+l.qt || 0) + 1; else S.gc.L.push({ artigo: id, ref: a.ref, nome: a.nomeMaq || a.nome, qt: 1, iva: String(a.iva ?? '23') }); $('#gc-l').innerHTML = gcLinhasH(); $('#gc-add').value = ''; },
    gcEmitir: async () => {
      gcSync(); const L = S.gc.L.filter(l => +l.qt > 0);
      if (!L.length) { $('#gc-msg').textContent = 'A guia não tem artigos.'; return; }
      if (!confirm(`Emitir no XD a guia de transporte com ${L.length} artigo${L.length === 1 ? '' : 's'}?\n\nUm documento certificado não se pode apagar.`)) return;
      const b = $('#gc-b'); b.disabled = true; b.textContent = 'A emitir…'; $('#gc-msg').textContent = '';
      try {
        const r = await callSoba({ acao: 'gt_carga', chave: S.gc.chave, linhas: L.map(l => ({ ref: l.ref, nome: l.nome, qt: +l.qt, iva: l.iva })) });
        const j = await r.json().catch(() => ({}));
        if (!r.ok || !j.ok) { $('#gc-msg').innerHTML = `<span style="color:var(--bad)">Não foi emitida: ${esc(j.error || 'erro ' + r.status)}</span>`; b.disabled = false; b.textContent = 'Tentar outra vez'; await loadGuias(); return; }
        await loadGuias(); closeSheet(); toast(`Guia global ${j.guia?.identificador || ''} emitida no XD`); render();
      } catch (e) { $('#gc-msg').textContent = 'Sem ligação. Tente outra vez.'; b.disabled = false; b.textContent = 'Tentar outra vez'; }
    },
    gcPdf: async d => {
      toast('A abrir a guia…');
      try {
        const r = await callSoba({ acao: 'guia_pdf', id: d.id });
        if (r.ok) { const u = URL.createObjectURL(await r.blob()); window.open(u, '_blank') || (location.href = u); return; }
        // o serviço de PDF do XD falhou: a app monta a guia com os dados certificados do XD (ATCUD, QR, assinatura)
        await window.docXdVer({ id: d.id });
      } catch (_) { toast('Sem ligação'); }
    },
  });
  // guia impressa pela app quando o PDF do XD falha (mesmos dados certificados: ATCUD, QR, 4 caracteres da assinatura, n.º do programa)
  const guiaHtml = (j, w) => {
    const h = j.header || {}, L = j.linhas || [];
    const e = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
    const dt = s => { if (!s) return ''; const x = new Date(s); return isNaN(x) ? e(s) : x.toLocaleString('pt-PT', { timeZone: 'Europe/Lisbon', day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' }); };
    const lugar = s => e(String(s || '').split(';').filter(Boolean).filter(x => x !== 'PT').join(', '));
    const n2 = v => (+v || 0).toLocaleString('pt-PT', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    const qtd = v => (+v || 0).toLocaleString('pt-PT', { maximumFractionDigits: 3 });
    const logo = document.querySelector('.logo .hat')?.src || '';
    const gt = /^GT|^GR/.test(String(h.documentKeyId || h.documentIdentifier || '')) || !!h.loadPlaceDescription;
    const cert = (String(h.qrCode || '').match(/\*R:(\d+)/) || [])[1] || '';
    let qrSvg = ''; try { const q = qrcode(0, 'M'); q.addData(String(h.qrCode || '')); q.make(); qrSvg = q.createSvgTag({ cellSize: 4, margin: 4, scalable: true }); } catch (_) { qrSvg = ''; }
    const n4 = v => (+v || 0).toLocaleString('pt-PT', { minimumFractionDigits: 4, maximumFractionDigits: 4 });
    const dia = s => String(s || '').slice(0, 10);
    const tipo = h.documentTypeName || 'Documento';
    const vat = String(h.entityVat || '999999990');
    const cf = vat === '999999990';
    const cidade = h.entityCity || h.entitycity || '';
    const portes = L.filter(l => String(l.itemKeyId) === '1002').reduce((s, l) => s + (+l.totalAmount || 0), 0);
    const impostos = {}; L.forEach(l => { const k = +l.taxValue || 0; const o = impostos[k] || (impostos[k] = { inc: 0, imp: 0 }); o.inc += +l.totalNetAmount || 0; o.imp += +l.totalTaxAmount || 0; });
    const linhas = L.map(l => { const pu = +l.retailPrice || ((+l.netPrice || 0) * (1 + (+l.taxValue || 0) / 100)); const ds = +(l.discount ?? l.discountPercentage ?? 0) || 0; return `<tr><td>${e(l.itemKeyId)}</td><td>${e(l.itemDescription)}${l.observation ? '<br><i>' + e(l.observation) + '</i>' : ''}</td><td class="n">${n2(l.quantity)}</td><td class="n">${n4(pu)}</td><td class="n">${n2(ds)}%</td><td class="n">${n2(l.taxValue)}</td><td class="n">${n2(l.totalAmount ?? (+l.totalNetAmount + +l.totalTaxAmount))}</td></tr>`; }).join('');
    const resumo = Object.entries(impostos).map(([k, o]) => `<tr><td>${+k ? 'IVA ' + (+k === 23 ? 'Normal' : +k === 13 ? 'Intermédia' : +k === 6 ? 'Reduzida' : '') : 'Isento'}</td><td class="n">${n2(k)} %</td><td class="n">${n2(o.inc)}</td><td class="n">${n2(o.imp)}</td></tr>`).join('');
    const html = `<!doctype html><html lang="pt"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${e(h.documentIdentifier)}</title>
<style>*{-webkit-print-color-adjust:exact;print-color-adjust:exact;box-sizing:border-box}body{font:9px/1.35 Tahoma,Verdana,Arial,sans-serif;color:#111;margin:0;background:#fff}.pg{width:200mm;max-width:100%;margin:0 auto;padding:10mm 8mm}table{width:100%;border-collapse:collapse}th{font-size:8px;font-weight:700;text-align:left;border-bottom:1px solid #111;padding:3px 4px;vertical-align:bottom}td{padding:3px 4px;vertical-align:top}.n{text-align:right;white-space:nowrap}.top{display:grid;grid-template-columns:62mm 34mm 1fr;gap:6mm;align-items:start}.marca{text-align:center;width:52mm}.marca img{width:34mm}.marca div{font:500 13px Georgia,serif;letter-spacing:.32em;margin-top:2mm}.emp b{font-size:12px;letter-spacing:.03em;display:block;margin:5mm 0 3mm}.emp{font-size:8px;line-height:1.45}.qr .at{font-size:10px;margin-bottom:1mm}#qr{width:32mm;height:32mm}#qr svg{width:32mm;height:32mm}.tit{font-size:17px}.mini{font-size:7.5px}.exmo{margin-top:5mm;font-weight:700}.cab{margin-top:6mm}.cab td{border-bottom:1px solid #999}.ref{margin:5mm 0 6mm;font-size:8px}.lin td{border-bottom:1px solid #bbb}.obs{margin-top:10mm;border-bottom:1px solid #111;font-weight:700;font-size:8px}.bx{display:grid;grid-template-columns:1fr 1fr;gap:10mm;margin-top:4mm}.res th,.res td{border-bottom:1px solid #999}.sum td{border-bottom:1px solid #999;font-weight:700}.tot{display:flex;justify-content:flex-end;gap:14mm;font:700 14px Tahoma,Verdana,Arial,sans-serif;margin-top:8mm}.bt{display:block;margin:6mm auto;padding:12px 22px;font-size:16px;background:#111;color:#fff;border:0;border-radius:8px}.cont{margin-top:6mm;font-size:7px;color:#666;text-align:center}@media print{.bt{display:none}.pg{padding:0}@page{size:A4;margin:10mm}}</style></head><body><div class="pg">
<div class="top"><div class="emp"><div class="marca">${logo ? `<img src="${logo}" alt="">` : ''}<div>CORONEL CAFÉ</div></div><b>LPAM UNIPESSOAL LDA</b>URBANIZAÇÃO CAPITÃO SALGUEIRO MAIA, 68<br>4820-360 FAFE<br>Portugal<br><br>Nr. Contribuinte: ${e(h.clientVat || '513386815')}<br>IBAN: PT50 0010 0000 5596 1190 0014 4<br>Email: geral@coronelcafe.com</div>
<div class="qr"><div class="at">ATCUD:${e(h.atcud)}</div><div id="qr">${qrSvg}</div></div>
<div><div class="tit">${e(tipo)} Nº: ${e(h.documentIdentifier)}</div><div class="mini">Natureza: ${e(tipo)}<br>ORIGINAL</div><div class="exmo">Exmo(s) Senhor(es)</div><div style="margin-top:2mm">${cf && !h.entityAddress ? '' : `<b>${e(h.entityDescription || '')}</b><br>${e(h.entityAddress || '')}<br>${e([h.entityPostalCode, cidade].filter(Boolean).join(' '))}`}</div></div></div>
<table class="cab"><tr><th>V/Nº CONTRIB.</th><th>CLIENTE&nbsp; V/ REFª</th><th>VEND.</th><th>CONDIÇÃO DE PAGAMENTO</th><th>DATA EMISSÃO</th><th>DATA VENCIMENTO</th><th class="n">PÁG.</th></tr>
<tr><td>${cf ? 'Consumidor Final' : e(vat)}</td><td>${cf ? '' : e(h.entityKeyId || '')}</td><td>${e(h.creationUserId ?? '')}</td><td>${e(h.paymentModeName || '')}</td><td>${dia(h.creationDate || h.osDate)}</td><td>${dia(h.dueDate || h.creationDate)}</td><td class="n">1 / 1</td></tr></table>
<div class="ref">${h.docReference ? 'Referente a: ' + e(h.docReference) + '<br>' : ''}${gt ? `Local de carga: ${lugar(h.loadPlaceDescription)} · ${dt(h.loadPlaceDate)}<br>Local de descarga: ${h.unloadPlaceDescription ? lugar(h.unloadPlaceDescription) : 'Diversos locais (abastecimento de máquinas de vending)'}${h.unloadPlaceDate ? ' · até ' + dt(h.unloadPlaceDate) : ''}${h.vehicleLicensePlate ? '<br>Viatura: ' + e(h.vehicleLicensePlate) : ''}` : ''}</div>
<table class="lin"><thead><tr><th>REFERÊNCIA</th><th>DESCRIÇÃO</th><th class="n">QTD.</th><th class="n">P.UNIT<br>(C/IMP.)</th><th class="n">DESC (%)</th><th class="n">IVA (%)</th><th class="n">TOTAL</th></tr></thead><tbody>${linhas}</tbody></table>
<div class="obs">OBSERVAÇÕES</div><div style="padding:2mm 1mm">${e(h.obs || '')}</div><div class="mini" style="margin-top:2mm">${e(h.signatureStampPt || '')}-Emitido por programa certificado N.${e(cert)}/AT</div>
<div class="bx"><div><div style="font-weight:700;font-size:8px;margin-bottom:1mm">RESUMO DE IMPOSTOS</div><table class="res"><tr><th>DESIGNAÇÃO</th><th class="n">TAXA</th><th class="n">INCIDÊNCIA</th><th class="n">IMPOSTO</th></tr>${resumo}</table></div>
<table class="sum"><tr><td>MERCADORIAS/SERVIÇOS</td><td class="n">${n2(h.total)}</td></tr><tr><td>DESCONTO GLOBAL 0.00 %</td><td class="n">0,00</td></tr><tr><td>DESCONTOS LINHA</td><td class="n">${n2(h.totalDiscounts || 0)}</td></tr><tr><td>PORTES</td><td class="n">${n2(portes)}</td></tr><tr><td>LÍQUIDO</td><td class="n">${n2(h.totalNetAmount)}</td></tr><tr><td>IMPOSTO</td><td class="n">${n2(h.totalTaxAmount)}</td></tr><tr><td>RETENÇÃO 0,00%</td><td class="n">${n2(h.holdingTaxValue || 0)}</td></tr></table></div>
<div class="tot"><span>TOTAL ( Euro )</span><span>${n2(h.total)} €</span></div>
<div class="cont">Cópia emitida pelo Coronel CRM com os dados do documento certificado no XD (serviço de PDF do XD indisponível).</div>
<button class="bt" onclick="print()" ${w ? '' : 'style="display:none"'}>Imprimir</button></div></body></html>`;
    if (w) { w.document.open(); w.document.write(html); w.document.close(); return; }
    // dentro da app (no telemóvel uma janela nova fica em branco): ecrã por cima da app com Imprimir e Fechar
    document.getElementById('guia-ov')?.remove();
    const ov = document.createElement('div'); ov.id = 'guia-ov';
    ov.style.cssText = 'position:fixed;inset:0;z-index:99999;background:#fff;display:flex;flex-direction:column';
    ov.innerHTML = `<div style="display:flex;gap:8px;align-items:center;padding:10px 12px;border-bottom:1px solid #ddd;background:#fafafa"><b style="flex:1;font:600 15px Arial">${e(h.documentIdentifier || 'Guia')}</b><button type="button" id="guia-pr" style="padding:10px 16px;font-size:15px;background:#111;color:#fff;border:0;border-radius:8px">Imprimir</button><button type="button" id="guia-fx" style="padding:10px 14px;font-size:15px;background:#eee;border:0;border-radius:8px">Fechar</button></div><iframe id="guia-if" style="flex:1;border:0;width:100%" title="Guia"></iframe>`;
    document.body.appendChild(ov);
    const fr = ov.querySelector('#guia-if'); fr.srcdoc = html;
    ov.querySelector('#guia-fx').onclick = () => ov.remove();
    ov.querySelector('#guia-pr').onclick = () => { try { fr.contentWindow.focus(); fr.contentWindow.print(); } catch (_) { window.print(); } };
  };
  // ponto único para qualquer documento do XD quando o PDF falha: { id } guia · { loja } · { encomenda } · { doc }
  window.docXdVer = async body => {
    try {
      const r = await fetch(CFG.url + '/functions/v1/xd-doc', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + ((await S.db.auth.getSession()).data.session?.access_token || ''), apikey: CFG.anonKey }, body: JSON.stringify(body) });
      const j = await r.json().catch(() => ({}));
      if (!r.ok || !j.ok) { toast('Não foi possível abrir o documento: ' + (j.error || 'erro ' + r.status)); return false; }
      try { await loadQR(); } catch (_) { }
      guiaHtml(j); toast('PDF do XD indisponível: documento montado pela app'); return true;
    } catch (_) { toast('Sem ligação'); return false; }
  };
  const guiaPainel = () => {
    if (!S.guias) { if (!S._gL) { S._gL = 1; loadGuias().then(() => { if (S.view === 'rota') render(); }).catch(() => {}); } return ''; }
    const G = guiasHoje().sort((a, b) => (a.tipo === 'GTG' ? 0 : 1) - (b.tipo === 'GTG' ? 0 : 1)), temG = G.some(g => g.tipo === 'GTG');
    return `<div class="panel" style="margin-bottom:14px"><div class="ph"><h2>Guia da carga</h2><span class="grow"></span><button class="btn sm ${G.length ? '' : 'gold'}" data-act="gcAbrir">${temG ? 'Nova guia global' : 'Emitir guia da carga'}</button></div>
      ${G.length ? G.map(g => `<div class="row" role="button" data-act="gcPdf" data-id="${g.id}"><span class="av k">${ic('doc', 16)}</span><span class="rt"><span class="r1">${esc(g.identificador || 'Guia de transporte')}${g.tipo === 'GTG' ? ' · global' : g.tipo === 'GTM' ? ' · máquina' : g.tipo === 'GTD' ? ' · devolução' : ''}</span><span class="r2">${esc([g.atcud ? 'ATCUD ' + g.atcud : '', (g.linhas || []).length + ' artigos', new Date(g.criado).toLocaleTimeString('pt-PT', { hour: '2-digit', minute: '2-digit' })].filter(Boolean).join(' · '))}</span></span><span class="rr">${badge('PDF', 'mute')}</span></div>`).join('') : '<p class="note" style="margin:0 16px 12px">Antes de sair, emita a guia global com o que vai na carrinha. Em cada máquina, a guia da máquina é emitida no fim do abastecimento. Ficam aqui para mostrar à GNR.</p>'}</div>`;
  };
  VIEWS.rota = () => loadingOr(() => {
    const chips = ['Hoje', 'Amanhã', 'Próximos 7 dias'], c = S.f.rota ?? chips[0];
    const ate = c === 'Hoje' ? TODAY() : c === 'Amanhã' ? addD(TODAY(), 1) : addD(TODAY(), 7);
    const ativas = D('maquinas').filter(m => m.entidade && m.estado !== 'armazem' && m.estado !== 'abate');
    const feitas = ativas.filter(m => ultimoAb(m.id) === TODAY());
    let L = ativas.map(m => ({ m, p: proxima(m), e: S.data.entidades.get(m.entidade) }))
      .filter(x => (x.p && x.p <= ate && !(c === 'Hoje' && feitas.includes(x.m))) || (c === 'Hoje' && x.m.estado === 'parada' && x.m.freq))
      .filter(x => match('rota', { ...x.m, ...(x.e || {}), numero: x.m.numero }, ['numero', 'nome', 'localidade', 'morada']));
    const diaV = c === 'Hoje' || c === 'Amanhã', dia = c === 'Hoje' ? TODAY() : addD(TODAY(), 1);
    /* em "Próximos 7 dias" uma máquina aparece em todas as voltas da semana (ex.: hospital segunda, quarta e sexta), não só na próxima */
    if (!diaV) L = L.flatMap(x => {
      if (!x.p || !FREQ_D[x.m.freq]) return [x];
      const out = [x], int = FREQ_D[x.m.freq], dias = (x.m.dias || []).map(String).filter(k => DIAS[k]);
      let d = x.p < TODAY() ? TODAY() : x.p;
      for (let k = 0; k < 10; k++) {
        d = addD(d, dias.length ? Math.max(1, int - 3) : int);
        if (dias.length) for (let i = 0; i < 7 && !dias.includes(String(wd(d))); i++) d = addD(d, 1);
        if (d > ate) break;
        out.push({ ...x, p: d });
      }
      return out;
    });
    /* agrupado pelo dia da volta (e não pela zona): em "Próximos 7 dias" cada dia é um bloco, pela ordem da volta */
    const diaDe = x => { const p = x.p && x.p > TODAY() ? x.p : TODAY(); return p; };
    const lab = d => (d === TODAY() ? 'Hoje · ' : '') + DIA_N[wd(d)].replace(/^./, c => c.toUpperCase()) + ' ' + fD(d);
    const zona = x => diaV ? 'Volta de ' + DIA_N[wd(dia)] : lab(diaDe(x));
    if (!diaV) L.sort((a, b) => diaDe(a).localeCompare(diaDe(b)) || ((a.m.ordem ?? 9e9) - (b.m.ordem ?? 9e9)) || (parseInt(a.m.numero) || 0) - (parseInt(b.m.numero) || 0));
    else L.sort((a, b) => ((a.m.ordem ?? 9e9) - (b.m.ordem ?? 9e9)) || (parseInt(a.m.numero) || 0) - (parseInt(b.m.numero) || 0));
    const grupos = new Map(), gDia = new Map(); L.forEach(x => { const z = zona(x); if (!grupos.has(z)) { grupos.set(z, []); gDia.set(z, diaV ? dia : diaDe(x)); } grupos.get(z).push(x); });
    /* encomendas por entregar: em "Próximos 7 dias" entram no dia da entrega (as atrasadas contam para hoje) */
    const entDe = x => x.entrega && x.entrega > TODAY() ? x.entrega : TODAY();
    const EN = D('encomendas').filter(x => encAberta(x) && x.entrega && (diaV ? (x.entrega === dia || (c === 'Hoje' && x.entrega < dia)) : x.entrega <= ate)).filter(x => match('rota', ent(x.entidade) || {}, ['nome', 'localidade', 'morada']));
    const labG = d => diaV ? 'Volta de ' + DIA_N[wd(dia)] : lab(d);
    EN.forEach(x => { const d = diaV ? dia : entDe(x), z = labG(d); if (!grupos.has(z)) { grupos.set(z, []); gDia.set(z, d); } });
    /* junta as entregas à volta: cada entrega entra logo a seguir à máquina mais perto (pelas coordenadas do cliente);
       sem coordenadas, junto a uma máquina da mesma localidade; senão, no início */
    const ptG = o => temGeo(o) ? [+o.lat, +o.lng] : null;
    const semAc = t => String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim().toLowerCase();
    const LOCAIS = { 'fafe': [41.4506, -8.1643], 'felgueiras': [41.3644, -8.1979], 'lixa': [41.3355, -8.1505], 'macieira da lixa': [41.3415, -8.1479], 'vizela': [41.3772, -8.3071], 'guimaraes': [41.4425, -8.2918], 'moreira de conegos': [41.3814, -8.3308], 'lousada': [41.2777, -8.2830], 'celorico de basto': [41.3870, -8.0030], 'cabeceiras de basto': [41.5143, -7.9933], 'povoa de lanhoso': [41.5759, -8.2701], 'travassos': [41.4953, -8.1915], 'medelo': [41.4635, -8.1585], 'braga': [41.5454, -8.4265], 'porto': [41.1579, -8.6291] };
    const ptE = e => ptG(e) || LOCAIS[semAc(e?.localidade)] || null;
    const ptM = x => ptG(x.m) || ptG(x.e);
    const locDe = o => o.local && S.data.entrega_locais ? S.data.entrega_locais.get(o.local) : null;
    const dist2 = (a, b) => { const dy = a[0] - b[0], dx = (a[1] - b[1]) * 0.75; return dy * dy + dx * dx; };
    const juntar = (xs, en) => {
      const it = xs.map(x => ({ t: 'm', x }));
      en.forEach(o => {
        const e = ent(o.entidade), pe = ptG(locDe(o)) || ptE(e), loc = String(e?.localidade || '').trim().toLowerCase();
        let k = -1, best = Infinity;
        it.forEach((y, i) => {
          if (y.t !== 'm') return;
          if (pe) { const pm = ptM(y.x); if (pm) { const d = dist2(pe, pm); if (d < best) { best = d; k = i; } } }
          else if (loc && String(y.x.e?.localidade || '').trim().toLowerCase() === loc) k = i;
        });
        if (k >= 0) { while (k + 1 < it.length && it[k + 1].t === 'm' && it[k + 1].x.e?.id && it[k + 1].x.e?.id === it[k].x.e?.id) k++; it.splice(k + 1, 0, { t: 'e', x: o }); }
        else it.unshift({ t: 'e', x: o });
      });
      return it;
    };
    const ordG = [...grupos.keys()].sort((a, b) => String(gDia.get(a)).localeCompare(String(gDia.get(b))));
    const encRowR = x => { const e = ent(x.entidade), cg = cargaLinhas(x.linhas); return `<div class="row" role="button" tabindex="0" data-act="open" data-col="encomendas" data-id="${x.id}"><span class="av k">${ic('box', 16)}</span><span class="rt"><span class="r1">Entrega · ${esc(entName(x.entidade))}${locDe(x) ? ' · ' + esc(locDe(x).nome) : ''}</span><span class="r2">${esc([e?.semNif ? 'SEM NIF' : '', e?.localidade, (x.linhas || []).map(l => (+l.qt || 0) + '× ' + String(l.nome || '').replace(/ \([^)]*\)$/, '')).join(', ')].filter(Boolean).join(' · '))}</span></span><span class="rr">${x.entrega < TODAY() ? badge('Atrasada', 'bad') : ''}${cg.g ? badge(cg.g + ' garr.', 'mute') : ''}</span></div>`; };
    const semRota = ativas.filter(m => !m.freq).length;
    const top = `<div class="tb"><div class="tbr"><label class="srch">${ic('search', 18)}<input id="q-rota" data-q="rota" type="search" placeholder="Máquina, cliente ou localidade" value="${esc(S.q.rota || '')}" autocomplete="off"></label></div>
      <div class="chips">${chips.map(x => `<button class="chipb ${x === c ? 'on' : ''}" data-act="chip" data-v="rota" data-c="${esc(x)}">${esc(x)}</button>`).join('')}</div></div>`;
    const sum = `<p class="note" style="margin:0 0 10px"><b>${L.length}</b> máquina${L.length === 1 ? '' : 's'} a visitar${EN.length ? ` · <b>${EN.length}</b> entrega${EN.length === 1 ? '' : 's'}` : ''}${c === 'Hoje' ? ` · <b>${feitas.length}</b> já abastecida${feitas.length === 1 ? '' : 's'} hoje` : ''}. Leia o QR e abasteça: a máquina sai da lista.${semRota ? ` ${semRota} máquina${semRota === 1 ? '' : 's'} sem frequência definida não ${semRota === 1 ? 'entra' : 'entram'} na rota.` : ''}</p>`;
    const row = x => { const n = x.p ? difD(x.p, TODAY()) : 0; return `<div class="row" role="button" data-act="maqOpen" data-id="${x.m.id}"><span class="av k">${esc(x.m.numero)}</span><span class="rt"><span class="r1">${esc(x.e?.nome || 'Cliente')}${x.m.sitio ? ' · ' + esc(x.m.sitio) : ''}</span><span class="r2">${esc([moradaE(x.e) || x.e?.localidade, x.m.freq ? FREQ[x.m.freq] : ''].filter(Boolean).join(' · '))}</span></span><span class="rr">${pecaB(x.m.id)}${x.m.estado === 'parada' ? badge('Parada', 'bad') : n < 0 ? badge(`Atrasada ${-n} d`, 'bad') : (n > 0 || c !== 'Hoje') ? `<span class="note">${esc(fDia(x.p))}</span>` : ''}<a class="btn sm" href="${esc(mapaU(x.e, x.m))}" target="_blank" rel="noopener" data-act="link">Mapa</a></span></div>`; };
    const rotaU = it => { const pts = [...new Set(it.map(y => { if (y.t === 'e') { const e = ent(y.x.entidade), lc = locDe(y.x); return temGeo(lc) ? geoTxt(lc) : temGeo(e) ? geoTxt(e) : (moradaE(e) || e?.nome); } const x = y.x; return temGeo(x.m) ? geoTxt(x.m) : (moradaE(x.e) || x.e?.nome); }).filter(Boolean))].slice(0, 10); if (!pts.length) return ''; return 'https://www.google.com/maps/dir/?api=1&travelmode=driving&destination=' + encodeURIComponent(pts[pts.length - 1]) + (pts.length > 1 ? '&waypoints=' + encodeURIComponent(pts.slice(0, -1).join('|')) : ''); };
    const blocos = ordG.map(z => { const xs = grupos.get(z), en = EN.filter(x => (diaV ? dia : entDe(x)) === gDia.get(z)), it = juntar(xs, en), u = rotaU(it); return `<div class="panel" style="margin-bottom:14px"><div class="ph"><h2>${esc(z)}</h2><span class="grow"></span>${u ? `<a class="btn sm" href="${esc(u)}" target="_blank" rel="noopener">${ic('pin', 16)}Rota no mapa</a>` : ''}</div>${it.map(y => y.t === 'e' ? encRowR(y.x) : row(y.x)).join('')}</div>`; }).join('');
    /* entregas e carga da carrinha no dia (Hoje / Amanhã) */
    let entH = '';
    if (diaV) {
      const E = D('encomendas').filter(x => encAberta(x) && x.entrega && (x.entrega === dia || (c === 'Hoje' && x.entrega < dia))).sort((a, b) => String(ent(a.entidade)?.localidade || '').localeCompare(String(ent(b.entidade)?.localidade || ''), 'pt'));
      const cg = cargaDia(dia), over = cg.g > BERLINGO.garrafoes || cg.kg > BERLINGO.kg;
      entH = `<div class="panel" style="margin-bottom:14px"><div class="ph"><h2>Entregas</h2><span class="note">${E.length} encomenda${E.length === 1 ? '' : 's'} · ${cg.g} garrafões · ${Math.round(cg.kg)} kg</span></div>
        ${over ? `<p class="note" style="margin:0 16px 8px;color:var(--bad);font-weight:500">Passa o limite da Berlingo (${BERLINGO.garrafoes} garrafões / ${BERLINGO.kg} kg): passar entregas para o outro dia da zona ou levar a Iveco (Hospital logo de manhã).</p>` : ''}
        ${E.length ? '<p class="note" style="margin:0 16px 10px">As entregas estão na volta, junto às máquinas mais perto.</p>' : '<div class="empty"><b>Sem entregas marcadas</b>As encomendas com entrega neste dia aparecem na volta.</div>'}</div>`;
    }
    return `<div class="pg">${top}${sum}${c === 'Hoje' ? guiaPainel() : ''}${entH}${blocos || `<div class="panel empty"><b>${c === 'Hoje' ? 'Nada para abastecer hoje' : 'Nada previsto'}</b>${D('maquinas').some(m => m.freq) ? 'Veja os próximos dias.' : 'Defina a frequência de abastecimento em cada máquina (Editar ou Mover).'}</div>`}</div>`;
  });

  /* ---------- mapa das máquinas ---------- */
  const FREQ_COR = { '3s': '#1D1D1F', '2s': '#3A3A3C', '1s': '#6E6E73', '15d': '#FFFFFF', '1m': '#F2F2F4' };
  let leafP = null;
  const loadLeaflet = () => window.L ? Promise.resolve() : (leafP = leafP || new Promise((ok, ko) => {
    const c = document.createElement('link'); c.rel = 'stylesheet'; c.href = 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min.css'; document.head.appendChild(c);
    const s = document.createElement('script'); s.src = 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min.js'; s.onload = ok; s.onerror = () => { leafP = null; ko(); }; document.head.appendChild(s);
  }));
  let mapaObj = null;
  VIEWS.mapa = () => loadingOr(() => {
    const L0 = D('maquinas').filter(m => m.estado !== 'abate');
    const com = L0.filter(temGeo), sem = L0.filter(m => !temGeo(m) && m.entidade);
    setTimeout(desenhaMapa, 0);
    return `<div class="pg"><p class="note" style="margin:0 0 10px"><b>${com.length}</b> máquina${com.length === 1 ? '' : 's'} no mapa${sem.length ? ` · sem localização: ${sem.map(m => esc(m.numero)).join(', ')} (na ficha da máquina, "Guardar localização aqui")` : ''}.</p>
      <div class="chips" style="margin:0 0 10px">${[['3s', '3x semana'], ['1s', 'Semanal'], ['15d', 'Quinzenal']].map(([k, t]) => `<span class="chipb" style="cursor:default"><span style="display:inline-block;width:10px;height:10px;border-radius:5px;margin-right:6px;background:${FREQ_COR[k]};border:1px solid #1D1D1F"></span>${t}</span>`).join('')}</div>
      <div id="mq-mapa" style="height:calc(100vh - 230px);min-height:380px;border-radius:12px;border:1px solid var(--line);overflow:hidden;background:#F2F2F4"></div></div>`;
  });
  async function desenhaMapa() {
    const el = document.getElementById('mq-mapa'); if (!el || el._feito) return; el._feito = 1;
    try { await loadLeaflet(); } catch (_) { el.innerHTML = '<p class="note" style="padding:16px">Sem ligação para carregar o mapa.</p>'; return; }
    if (!document.body.contains(el)) return;
    let vista = null;
    if (mapaObj) { try { vista = { c: mapaObj.getCenter(), z: mapaObj.getZoom() }; mapaObj.remove(); } catch (_) { } }
    const map = mapaObj = window.L.map(el, { zoomControl: true });
    map.on('popupopen', ev => ev.popup.getElement().querySelectorAll('[data-mq]').forEach(b => { b.onclick = () => { map.closePopup(); go('maquina', { id: b.dataset.mq }); }; }));
    window.L.tileLayer('https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png', { maxZoom: 19, attribution: '&copy; OpenStreetMap &copy; CARTO' }).addTo(map);
    const grupos = new Map();
    D('maquinas').filter(m => m.estado !== 'abate' && temGeo(m)).forEach(m => { const k = geoTxt(m); if (!grupos.has(k)) grupos.set(k, []); grupos.get(k).push(m); });
    const pts = [];
    grupos.forEach(ms => {
      ms.sort((a, b) => (parseInt(a.numero) || 0) - (parseInt(b.numero) || 0));
      const m0 = ms[0], e = S.data.entidades.get(m0.entidade), f = ms.map(m => m.freq).find(Boolean) || '';
      const cor = FREQ_COR[f] || '#F2F2F4', claro = f === '15d' || f === '1m' || !f;
      const atras = ms.some(m => (proxima(m) || '9') < TODAY()), parada = ms.some(m => m.estado === 'parada');
      const txt = ms.length > 2 ? `${ms[0].numero}–${ms[ms.length - 1].numero}` : ms.map(m => m.numero).join(',');
      const icon = window.L.divIcon({ className: '', iconSize: null, html: `<div style="transform:translate(-50%,-50%);white-space:nowrap;padding:3px 7px;border-radius:12px;font:500 12px 'Hanken Grotesk',Arial,sans-serif;background:${cor};color:${claro ? '#1D1D1F' : '#fff'};border:1.5px solid ${parada || atras ? '#b3261e' : '#1D1D1F'};box-shadow:0 1px 3px rgba(0,0,0,.25)">${esc(txt)}</div>` });
      const lat = +m0.lat, lng = +m0.lng; pts.push([lat, lng]);
      window.L.marker([lat, lng], { icon }).addTo(map).bindPopup(`<div style="font:13px 'Hanken Grotesk',Arial,sans-serif;min-width:180px"><b>${esc(e?.nome || 'Sem cliente')}</b>${m0.sitio ? '<br>' + esc(m0.sitio) : ''}<br><span style="color:#6E6E73">${f ? esc(FREQ[f]) : 'sem frequência'}</span>
        <div style="margin-top:6px">${ms.map(m => `<button class="lnk" style="display:block;padding:2px 0" data-mq="${m.id}">Máquina ${esc(m.numero)} · ${esc(tipoT(m))}${m.estado === 'parada' ? ' · parada' : ''}</button>`).join('')}</div>
        <a href="${esc(mapaU(null, m0))}" target="_blank" rel="noopener" style="display:inline-block;margin-top:6px;color:#1D1D1F">Abrir no Google Maps</a></div>`);
    });
    if (vista) map.setView(vista.c, vista.z); else if (pts.length) map.fitBounds(pts, { padding: [30, 30], maxZoom: 15 }); else map.setView([41.45, -8.17], 11);
    setTimeout(() => map.invalidateSize(), 50);
  }

  /* ---------- stock do armazém ---------- */
  function stockMap() {
    const M0 = new Map();
    const g = id => { if (!M0.has(id)) M0.set(id, { ini: 0, ent: 0, ace: 0, maq: 0, ret: 0, pec: 0, xd: 0, d0: null }); return M0.get(id); };
    D('stock_mov').forEach(x => {
      const s = g(x.artigo), q = +x.qt || 0;
      if (x.tipo === 'inicial') { s.ini += q; if (!s.d0 || x.data < s.d0) s.d0 = x.data; }
      else if (x.tipo === 'entrada') s.ent += q; else if (x.tipo === 'acerto') s.ace += q;
      else if (x.tipo === 'abastecimento') s.maq += q / unCx(art(x.artigo)); else if (x.tipo === 'retirada') s.ret += q / unCx(art(x.artigo)); else if (x.tipo === 'peca') s.pec += q;
    });
    const byRef = new Map(D('artigos').filter(a => a.ref).map(a => [String(a.ref), a.id]));
    xdVendas().forEach(doc => (doc.linhas || []).forEach(l => {
      const id = byRef.get(String(l.ref)); if (!id || !M0.has(id)) return; const s = M0.get(id); if (!s.d0 || doc.data < s.d0) return;
      s.xd += (+l.qt || 0) * (doc.tipo === 'NC' ? -1 : 1);
    }));
    M0.forEach(s => { s.atual = s.ini + s.ent + s.ace + s.ret - s.maq - s.pec - s.xd; });
    /* stock do XD (sincronizado a cada 10 min): quando existe, é o que conta */
    D('artigos').forEach(a => { if (a.stockXd == null || a.stockXd === '' || a.oculto) return; const s = g(a.id); s.xdStock = +a.stockXd; s.atual = s.xdStock; });
    return M0;
  }
  VIEWS.stock = () => loadingOr(() => {
    const SM = stockMap(), chips = ['Com stock', 'Todos', 'Em falta'], c = S.f.stock ?? chips[0];
    let L = [...SM.entries()].map(([id, s]) => ({ a: art(id), s })).filter(x => x.a)
      .filter(x => c === 'Todos' || (c === 'Com stock' ? x.s.atual > 0 : x.s.atual <= 0))
      .filter(x => match('stock', x.a, ['nome', 'ref']));
    L.sort((a, b) => String(a.a.nome).localeCompare(String(b.a.nome)));
    const val = [...SM.entries()].reduce((t, [id, s]) => t + Math.max(0, s.atual) * (custoArt(art(id)) || 0), 0);
    const top = `<div class="tb"><div class="tbr"><label class="srch">${ic('search', 18)}<input id="q-stock" data-q="stock" type="search" placeholder="Pesquisar artigo" value="${esc(S.q.stock || '')}" autocomplete="off"></label>
      ${S.canWrite ? `<button class="btn pri" data-act="stockCart" data-c="entrada">${ic('plus', 18)}<span>Entrada</span></button><button class="btn" data-act="stockCart" data-c="inicial">Stock inicial</button><button class="btn" data-act="stockCart" data-c="acerto">Acerto</button>` : ''}</div>
      <div class="chips">${chips.map(x => `<button class="chipb ${x === c ? 'on' : ''}" data-act="chip" data-v="stock" data-c="${esc(x)}">${esc(x)}</button>`).join('')}</div></div>`;
    const sum = `<p class="note" style="margin:0 0 10px"><b>${SM.size}</b> artigo${SM.size === 1 ? '' : 's'}${S.verValores ? ` · valor em stock <b>${eur(val)}</b> (preço de custo)` : ''}. O stock vem do XD e atualiza a cada 10 minutos; entradas, acertos e contagens fazem-se no XD.</p>`;
    const row = x => rowH({ act: 'open', col: 'artigos', id: x.a.id, title: x.a.nome, sub: x.s.xdStock != null ? `${x.a.ref ? x.a.ref + ' · ' : ''}stock do XD${x.s.maq ? ' · abastecido nas máquinas ' + qTxt(x.s.maq - x.s.ret) : ''}` : `${x.a.ref ? x.a.ref + ' · ' : ''}inicial ${x.s.ini} · entradas ${x.s.ent + x.s.ace} · máquinas ${qTxt(x.s.maq - x.s.ret)} · peças ${x.s.pec} · vendas XD ${x.s.xd}`, right: String(Math.round(x.s.atual * 100) / 100), badges: x.s.atual < 0 ? badge('Negativo', 'bad') : '' });
    return `<div class="pg">${top}${sum}${listBlock('stock', L, row, SM.size ? '<b>Nenhum artigo neste filtro</b>Veja "Todos".' : '<b>Sem movimentos de stock</b>Comece por "Stock inicial": conte o armazém e registe as quantidades.')}</div>`;
  });

  /* ---------- etiquetas QR ---------- */
  const QR_URL = n => `${location.origin}${location.pathname.replace(/index\.html$/, '')}?maq=${encodeURIComponent(n)}`;
  function loadQR() { return window.qrcode ? Promise.resolve() : new Promise((ok, ko) => { const s = document.createElement('script'); s.src = 'qrcode-gen.js'; s.onload = ok; s.onerror = ko; document.head.appendChild(s); }); }
  VIEWS.maqqr = () => `<div class="pg"><div class="panel"><div class="ph"><h2>Etiquetas QR das máquinas</h2></div><div class="pb">
    <p class="note" style="margin-top:0">Cada etiqueta abre a ficha da máquina com esse número. Pode imprimir números que ainda não estão registados: ao ler o QR pela primeira vez, o CRM pergunta se quer registar a máquina.</p>
    <div class="fg"><div class="fld"><label for="qr-de">Do número</label><input id="qr-de" type="number" class="inp" value="1"></div><div class="fld"><label for="qr-ate">Até ao número</label><input id="qr-ate" type="number" class="inp" value="60"></div>
    <div class="fld full"><label for="qr-lista">Ou só estes números (separados por vírgulas)</label><input id="qr-lista" class="inp" placeholder="Ex.: 3, 15, 22"></div>
    <div class="fld full"><label for="qr-fmt">Formato</label><select id="qr-fmt" class="inp">${[['a6', 'A6 autocolante: uma etiqueta grande por folha'], ['a4', 'A4: 15 etiquetas por folha']].map(([k, t]) => `<option value="${k}" ${qrFmt() === k ? 'selected' : ''}>${t}</option>`).join('')}</select></div></div>
    <div style="margin-top:14px"><button class="btn pri" data-act="qrPrint">${ic('qr', 18)}Criar etiquetas para imprimir</button></div></div></div></div>`;
  function qrFmt() { try { return localStorage.getItem('maqQrFmt') || 'a6'; } catch (_) { return 'a6'; } }
  ACT.qrPrint = async () => {
    const fmt = $('#qr-fmt')?.value || 'a6'; try { localStorage.setItem('maqQrFmt', fmt); } catch (_) { }
    let nums = ($('#qr-lista')?.value || '').split(/[,;\s]+/).map(s => s.trim()).filter(Boolean);
    if (!nums.length) { const a = parseInt($('#qr-de')?.value) || 1, b = parseInt($('#qr-ate')?.value) || a; for (let i = a; i <= Math.min(b, a + 199); i++) nums.push(String(i)); }
    const w = window.open('', '_blank'); if (!w) return toast('O navegador bloqueou a janela. Permita janelas para este site.');
    try { await loadQR(); } catch (_) { w.close(); return toast('Sem ligação para gerar os QR.'); }
    const svg = n => { const q = qrcode(0, 'M'); q.addData(QR_URL(n)); q.make(); return q.createSvgTag({ cellSize: 4, margin: 0, scalable: true }); };
    const limpa = n => String(n).replace(/[<>&]/g, '');
    if (fmt === 'a6') {
      w.document.write(`<!doctype html><html lang="pt-PT"><head><meta charset="utf-8"><title>Etiquetas QR A6 · Coronel Café</title>
<link href="https://fonts.googleapis.com/css2?family=Cormorant+Garamond:wght@500&family=Hanken+Grotesk:wght@400;500&display=swap" rel="stylesheet">
<style>@page{size:105mm 148mm;margin:0}*{box-sizing:border-box}body{margin:0;font-family:'Hanken Grotesk',Arial,sans-serif;color:#1D1D1F;background:#fff}
.e{width:105mm;height:148mm;padding:8mm 8mm 7mm;display:flex;flex-direction:column;align-items:center;justify-content:space-between;text-align:center;break-after:page;page-break-after:always;overflow:hidden}
.e:last-child{break-after:auto;page-break-after:auto}
.b{font-size:9pt;color:#6E6E73;letter-spacing:.18em;text-transform:uppercase}.r{height:.4mm;background:#C4A052;width:22mm;margin:2.5mm auto 0}
.l{font-size:9pt;color:#6E6E73;letter-spacing:.14em;text-transform:uppercase;margin-top:2mm}
.n{font-family:'Cormorant Garamond',serif;font-size:96pt;line-height:.9;margin:0}
.e svg{width:66mm;height:66mm;display:block}.t{font-size:9pt;color:#6E6E73;line-height:1.35}
.p{text-align:center;margin:6mm 0;font-size:10pt}@media print{.p{display:none}}@media screen{body{background:#F2F2F4}.e{background:#fff;margin:6mm auto;border:1px solid #E5E5EA}}</style></head><body>
<div class="p"><button onclick="print()">Imprimir</button> · imprima em tamanho A6, sem ajustar à página</div>${nums.map(n => `<div class="e"><div><div class="b">Coronel Café</div><div class="r"></div></div><div><div class="l">Máquina</div><div class="n">${limpa(n)}</div></div>${svg(n)}<div class="t">Leia o código para abastecer<br>ou pedir assistência · 919 982 150</div></div>`).join('')}</body></html>`);
      w.document.close(); return;
    }
    w.document.write(`<!doctype html><html lang="pt-PT"><head><meta charset="utf-8"><title>Etiquetas QR · Coronel Café</title>
<link href="https://fonts.googleapis.com/css2?family=Cormorant+Garamond:wght@500&family=Hanken+Grotesk:wght@400;500&display=swap" rel="stylesheet">
<style>@page{size:A4;margin:10mm}body{margin:0;font-family:'Hanken Grotesk',Arial,sans-serif;color:#1D1D1F}
.g{display:grid;grid-template-columns:repeat(3,1fr);gap:6mm}.e{border:1px solid #E5E5EA;border-radius:3mm;padding:5mm;text-align:center;break-inside:avoid}
.e svg{width:38mm;height:38mm}.n{font-family:'Cormorant Garamond',serif;font-size:30pt;line-height:1;margin:2mm 0 1mm}.b{font-size:8pt;color:#6E6E73;letter-spacing:.08em;text-transform:uppercase}
.r{height:.3mm;background:#C4A052;width:16mm;margin:2mm auto}.t{font-size:8pt;color:#6E6E73}.p{text-align:center;margin:6mm 0;font-size:10pt}@media print{.p{display:none}}</style></head><body>
<div class="p"><button onclick="print()">Imprimir</button></div><div class="g">${nums.map(n => `<div class="e">${svg(n)}<div class="n">${String(n).replace(/[<>&]/g, '')}</div><div class="r"></div><div class="b">Coronel Café</div><div class="t">Leia para abastecer ou pedir assistência</div></div>`).join('')}</div></body></html>`);
    w.document.close();
  };

  /* ---------- abrir pelo QR (?maq=15) ---------- */
  let qp = new URLSearchParams(location.search).get('maq');
  try { if (qp) sessionStorage.setItem('maqPend', qp); else qp = sessionStorage.getItem('maqPend'); } catch (_) { }
  if (qp) {
    if (location.search) history.replaceState(null, '', location.pathname);
    const t = setInterval(() => { if (S.uid && S.ready.maquinas) { clearInterval(t); try { sessionStorage.removeItem('maqPend') } catch (_) { } go('maquina', { num: qp }); } }, 300);
  }
};
