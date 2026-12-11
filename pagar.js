/* Coronel CRM · Contas a pagar (11/12/2026)
   Tudo o que a empresa deve, fora da agenda: faturas de fornecedores por pagar no XD (xd_compras) e contas que não estão
   no XD (contas_pagar: AT, energia, MEO, Google…). Prioridade: obrigatório / essencial / pode esperar.
   Plano da semana: escreve-se quanto há para pagar e a app sugere o que pagar, por prioridade e atraso.
   Só quem vê valores. As faturas do XD ficam pagas quando o pagamento é lançado no XD (sincronização). */
window.PAGAR_INIT = () => {
  const PRI = { obrigatorio: ['Obrigatório', 'bad', 0], essencial: ['Essencial para trabalhar', 'warn', 1], pode_esperar: ['Pode esperar', 'mute', 2] };
  const P = { d: null, busy: false, erro: null };
  const seg = (t = TODAY()) => { const d = new Date(t + 'T12:00'); const w = (d.getDay() + 6) % 7; d.setDate(d.getDate() - w); return d.toISOString().slice(0, 10); };
  const dom = s => { const d = new Date(s + 'T12:00'); d.setDate(d.getDate() + 6); return d.toISOString().slice(0, 10); };
  const atraso = v => v ? Math.floor((new Date(TODAY() + 'T12:00') - new Date(String(v).slice(0, 10) + 'T12:00')) / 864e5) : null;

  async function carregar() {
    if (P.busy || !S.db || !S.verValores) return; P.busy = true; P.erro = null;
    try {
      const sem = seg();
      const [cp, xc, xf, fp, pl, cx, ec] = await Promise.all([
        S.db.from('contas_pagar').select('*').eq('estado', 'por_pagar'),
        S.db.from('xd_compras').select('xd_id,codigo_xd,tipo,serie,numero,v_referencia,data,vencimento,total,pendente').gt('pendente', 0.005),
        S.db.from('xd_fornecedores').select('codigo_xd,nome'),
        S.db.from('forn_prioridade').select('*'),
        S.db.from('plano_pagamentos').select('*').eq('semana', sem),
        S.db.from('caixa_semana').select('*').eq('semana', sem).maybeSingle(),
        S.db.from('xd_encontro_contas').select('codigo_fornecedor,a_receber'),
      ]);
      const err = [cp, xc, xf, fp, pl].find(r => r.error); if (err) throw err.error;
      const FN = new Map((xf.data || []).map(f => [f.codigo_xd, f.nome]));
      const FP = new Map((fp.data || []).map(f => [f.codigo_xd, f.prioridade]));
      const REC = new Map((ec.data || []).filter(x => +x.a_receber > 0.005).map(x => [x.codigo_fornecedor, +x.a_receber]));
      const itens = [
        ...(cp.data || []).map(c => ({ ref: 'cp:' + c.id, tipo: 'cp', id: c.id, credor: c.credor, doc: [c.descricao, c.documento].filter(Boolean).join(' · '), valor: c.valor == null ? null : +c.valor, venc: c.vencimento, pri: c.prioridade, notas: c.notas })),
        ...(xc.data || []).map(x => ({ ref: 'xd:' + x.xd_id, tipo: 'xd', cod: x.codigo_xd, credor: FN.get(x.codigo_xd) || x.codigo_xd, doc: [String(x.numero || '').includes(' ') ? x.numero : [x.tipo, x.numero].filter(Boolean).join(' '), x.v_referencia ? 'sua ref. ' + String(x.v_referencia).replace(/^V\/\s*/i, '') : ''].filter(Boolean).join(' · '), valor: +x.pendente, venc: x.vencimento || x.data, pri: FP.get(x.codigo_xd) || 'pode_esperar', rec: REC.get(x.codigo_xd) || 0 })),
      ];
      P.d = { sem, itens, plano: new Map((pl.data || []).map(p => [p.ref, +p.valor || 0])), disp: cx.data?.disponivel ?? null, FP };
    } catch (e) { P.erro = (e && e.message) || 'Sem ligação'; }
    P.busy = false; render();
  }
  window.pagarResumo = () => { if (!P.d) return null; const v = P.d.itens.reduce((s, x) => s + (x.valor || 0), 0), fs = dom(P.d.sem), sem = P.d.itens.filter(x => x.venc && x.venc <= fs).reduce((s, x) => s + (x.valor || 0), 0), pl = [...P.d.plano.values()].reduce((s, x) => s + x, 0); return { v, sem, pl, n: P.d.plano.size }; };

  const ordem = (a, b) => PRI[a.pri][2] - PRI[b.pri][2] || String(a.venc || '9999').localeCompare(String(b.venc || '9999'));
  const linha = x => {
    const a = atraso(x.venc), no = P.d.plano.has(x.ref);
    return `<div class="row" style="align-items:center"><label style="display:flex;align-items:center;padding-right:10px"><input type="checkbox" data-cp-plano="${esc(x.ref)}" ${no ? 'checked' : ''} title="No plano desta semana"></label>
      <span class="rt"><span class="r1">${esc(x.credor)}${x.tipo === 'xd' ? ' ' + badge('XD', 'info') : ''}</span><span class="r2">${esc(x.doc || '')}${x.venc ? ` · vence ${fD(x.venc)}${a > 0 ? ` · <b style="color:var(--bad)">${a} dias de atraso</b>` : ''}` : ' · sem data'}${x.rec && !x.sub ? ` · <b>também nos deve ${eur(x.rec)}</b> (encontro de contas)` : ''}${x.notas ? `<br>${esc(x.notas)}` : ''}</span></span>
      <span class="rr" style="display:flex;gap:6px;align-items:center;flex-wrap:wrap;justify-content:flex-end"><span class="num">${x.valor == null ? '—' : eur(x.valor)}</span>
      ${x.sub ? '' : `<select class="inp" style="width:auto;padding:4px 8px" data-cp-pri="${esc(x.tipo === 'xd' ? 'xd:' + x.cod : x.ref)}">${Object.entries(PRI).map(([k, [t]]) => `<option value="${k}" ${k === x.pri ? 'selected' : ''}>${t}</option>`).join('')}</select>`}
      ${x.tipo === 'cp' ? `<button class="btn" type="button" data-act="cpPaga" data-id="${x.id}">Paga</button>` : ''}</span></div>`;
  };

  /* as faturas do XD aparecem juntas por fornecedor (toque para ver cada uma) */
  const blocos = L => {
    const out = [], vistos = new Set();
    L.forEach(x => {
      if (x.tipo !== 'xd') { out.push(linha(x)); return; }
      if (vistos.has(x.cod)) return; vistos.add(x.cod);
      const F = L.filter(y => y.tipo === 'xd' && y.cod === x.cod); if (F.length === 1) { out.push(linha(x)); return; }
      const tot = F.reduce((s, y) => s + (y.valor || 0), 0), np = F.filter(y => P.d.plano.has(y.ref)), a = atraso(F[0].venc), aberto = P.abertos?.has(x.cod);
      out.push(`<div class="row" style="align-items:center"><label style="display:flex;align-items:center;padding-right:10px"><input type="checkbox" data-cp-forn="${esc(x.cod)}" ${np.length === F.length ? 'checked' : ''} ${np.length && np.length < F.length ? 'data-meio="1"' : ''} title="Todas no plano desta semana"></label>
        <span class="rt" role="button" data-act="cpAbrir" data-c="${esc(x.cod)}" style="cursor:pointer"><span class="r1">${esc(x.credor)} ${badge('XD', 'info')} <span class="note">${F.length} faturas ${aberto ? '▴' : '▾'}</span></span><span class="r2">mais antiga ${fD(F[0].venc)}${a > 0 ? ` · <b style="color:var(--bad)">${a} dias de atraso</b>` : ''}${np.length ? ` · <b>${np.length} no plano (${eur(np.reduce((s, y) => s + (y.valor || 0), 0))})</b>` : ''}${x.rec ? ` · <b>também nos deve ${eur(x.rec)}</b> (encontro de contas)` : ''}</span></span>
        <span class="rr" style="display:flex;gap:6px;align-items:center;flex-wrap:wrap;justify-content:flex-end"><span class="num">${eur(tot)}</span><select class="inp" style="width:auto;padding:4px 8px" data-cp-pri="xd:${esc(x.cod)}">${Object.entries(PRI).map(([k, [t]]) => `<option value="${k}" ${k === x.pri ? 'selected' : ''}>${t}</option>`).join('')}</select></span></div>`
        + (aberto ? `<div style="padding-left:28px;background:var(--bg2,#f7f7f8)">${F.map(y => linha({ ...y, sub: true })).join('')}</div>` : ''));
    });
    return out;
  };
  VIEWS.pagar = () => loadingOr(() => {
    if (!S.verValores) return `<div class="pg"><div class="panel empty"><b>Sem acesso</b>Este ecrã é só para a administração.</div></div>`;
    if (!P.d && !P.busy && !P.erro) setTimeout(carregar, 0);
    if (!P.d) return `<div class="pg"><div class="panel empty">${P.erro ? `<b>Não foi possível carregar</b>${esc(P.erro)}<br><button class="btn" data-act="cpRecarregar">Tentar outra vez</button>` : '<b>A carregar…</b>'}</div></div>`;
    const I = P.d.itens.slice().sort(ordem), fs = dom(P.d.sem);
    const tot = I.reduce((s, x) => s + (x.valor || 0), 0), venc = I.filter(x => x.venc && x.venc <= fs), vt = venc.reduce((s, x) => s + (x.valor || 0), 0);
    const plT = I.filter(x => P.d.plano.has(x.ref)).reduce((s, x) => s + (x.valor || 0), 0), disp = P.d.disp;
    const grupos = Object.keys(PRI).map(k => [k, I.filter(x => x.pri === k)]).filter(([, L]) => L.length);
    const receber = D('xd_documentos').filter(d => +d.pendente > 0.005 && !emLit(d.entidade) && diasAtraso(d) > 0).reduce((s, d) => s + (+d.pendente || 0), 0);
    return `<div class="pg">
      <div class="kpis" style="margin-bottom:12px">
        <div class="kpi hl"><span class="eyebrow">Total em dívida</span><span class="v">${eur(tot)}</span><span class="s">${I.length} conta${I.length === 1 ? '' : 's'} · XD e outras</span></div>
        <div class="kpi"><span class="eyebrow">Vencido e desta semana</span><span class="v">${eur(vt)}</span><span class="s">até domingo ${fD(fs)}</span></div>
        <div class="kpi"><span class="eyebrow">Plano desta semana</span><span class="v">${eur(plT)}</span><span class="s">${disp != null ? `disponível ${eur(disp)}${plT > disp + 0.005 ? ' · <b style="color:var(--bad)">passa o disponível</b>' : ''}` : 'escreva quanto pode pagar'}</span></div>
        <div class="kpi"><span class="eyebrow">Clientes com vencido</span><span class="v">${eur(receber)}</span><span class="s">a cobrar (Pendentes)</span></div>
      </div>
      <div class="panel" style="margin-bottom:14px"><div class="ph"><h2>Plano da semana de ${fD(P.d.sem)}</h2></div><div class="pb">
        <p class="note" style="margin:0 0 8px">Escreva quanto pode pagar esta semana e carregue em Sugerir: a app escolhe primeiro o obrigatório, depois o essencial, das contas mais atrasadas para as mais recentes. Pode marcar ou tirar à mão (quadrados à esquerda). O plano vira uma só tarefa na agenda.</p>
        <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center"><input class="inp" id="cp-disp" type="number" step="0.01" min="0" placeholder="Disponível (€)" value="${disp != null ? disp : ''}" style="max-width:180px"><button class="btn gold" type="button" data-act="cpSugerir">Sugerir plano</button><button class="btn" type="button" data-act="cpTarefa" ${P.d.plano.size ? '' : 'disabled'}>Pôr o plano na agenda</button><button class="btn" type="button" data-act="cpNova">${ic('plus', 18)}Nova conta</button><button class="btn" type="button" data-act="cpRecarregar">Atualizar</button></div>
      </div></div>
      ${grupos.map(([k, L]) => `<div class="panel" style="margin-bottom:14px"><div class="ph"><h2>${PRI[k][0]}</h2><span class="note">${L.length} · ${eur(L.reduce((s, x) => s + (x.valor || 0), 0))}</span></div>${blocos(L).join('')}</div>`).join('')}
      <p class="note">As faturas marcadas XD são as de fornecedores lançadas no XD; ficam pagas quando o pagamento é lançado no XD. A prioridade de uma fatura do XD vale para todas as faturas desse fornecedor.</p></div>`;
  });

  async function setPlano(ref, on, valor) {
    if (on) await S.db.from('plano_pagamentos').upsert({ semana: P.d.sem, ref, valor }); else await S.db.from('plano_pagamentos').delete().eq('semana', P.d.sem).eq('ref', ref);
    if (on) P.d.plano.set(ref, valor); else P.d.plano.delete(ref);
  }
  document.addEventListener('change', async e => {
    const t = e.target;
    if (t.dataset?.cpPlano) { const x = P.d?.itens.find(i => i.ref === t.dataset.cpPlano); if (x) { await setPlano(x.ref, t.checked, x.valor || 0); render(); } }
    if (t.dataset?.cpForn) { const F = P.d?.itens.filter(i => i.tipo === 'xd' && i.cod === t.dataset.cpForn) || []; for (const y of F) await setPlano(y.ref, t.checked, y.valor || 0); render(); }
    if (t.dataset?.cpPri) {
      const r = t.dataset.cpPri, v = t.value;
      const q = r.startsWith('xd:') ? S.db.from('forn_prioridade').upsert({ codigo_xd: r.slice(3), prioridade: v, atualizado: new Date().toISOString() }) : S.db.from('contas_pagar').update({ prioridade: v, atualizado: new Date().toISOString() }).eq('id', r.slice(3));
      const { error } = await q; if (error) return toast('Não foi possível guardar');
      P.d.itens.forEach(x => { if ((r.startsWith('xd:') && x.tipo === 'xd' && x.cod === r.slice(3)) || x.ref === r) x.pri = v; }); render();
    }
  });
  Object.assign(ACT, {
    cpAbrir: d => { P.abertos = P.abertos || new Set(); P.abertos.has(d.c) ? P.abertos.delete(d.c) : P.abertos.add(d.c); render(); },
    cpRecarregar: () => { P.d = null; carregar(); render(); },
    cpSugerir: async (d, b) => {
      const disp = parseFloat(String($('#cp-disp')?.value || '').replace(',', '.')); if (!isFinite(disp) || disp < 0) return toast('Escreva quanto pode pagar esta semana.');
      b.disabled = true; await S.db.from('caixa_semana').upsert({ semana: P.d.sem, disponivel: disp, atualizado: new Date().toISOString() }); P.d.disp = disp;
      const I = P.d.itens.filter(x => x.valor > 0).sort(ordem); let resto = disp; const esc2 = [];
      for (const x of I) { if (x.valor <= resto + 0.005) { esc2.push(x); resto -= x.valor; } }
      await S.db.from('plano_pagamentos').delete().eq('semana', P.d.sem);
      if (esc2.length) await S.db.from('plano_pagamentos').insert(esc2.map(x => ({ semana: P.d.sem, ref: x.ref, valor: x.valor })));
      P.d.plano = new Map(esc2.map(x => [x.ref, x.valor])); b.disabled = false; render();
      toast(esc2.length ? `${esc2.length} conta${esc2.length === 1 ? '' : 's'} no plano · ${eur(disp - resto)}` : 'Com esse valor não cabe nenhuma conta inteira');
    },
    cpTarefa: async (d, b) => {
      const I = P.d.itens.filter(x => P.d.plano.has(x.ref)).sort(ordem); if (!I.length) return;
      const tot = I.reduce((s, x) => s + (x.valor || 0), 0), titulo = `Pagamentos da semana · ${I.length} conta${I.length === 1 ? '' : 's'} · ${eur(tot)}`;
      const notas = I.map(x => `${x.credor} — ${x.doc || ''} — ${x.valor != null ? eur(x.valor) : 'sem valor'}${x.venc ? ' (vence ' + fD(x.venc) + ')' : ''}`).join('\n') + '\n\nDepois de pagar: nas contas fora do XD carregar em "Paga" (Contas a pagar); nas do XD lançar o pagamento no XD.';
      b.disabled = true;
      const ex = D('tarefas').find(t => !t.feito && String(t.titulo || '').startsWith('Pagamentos da semana') && t.data === P.d.sem);
      const id = await save('tarefas', ex?.id || null, { titulo, data: TODAY() > P.d.sem ? TODAY() : P.d.sem, prioridade: 'alta', notas, feito: false, resp: S.uid || ex?.resp || null });
      b.disabled = false; if (id) toast('Plano na agenda');
    },
    cpPaga: async (d, b) => {
      const x = P.d.itens.find(i => i.tipo === 'cp' && i.id === d.id); if (!x) return;
      if (!b.dataset.armed) { b.dataset.armed = 1; b.textContent = 'Confirmar'; return; }
      b.disabled = true; const { error } = await S.db.from('contas_pagar').update({ estado: 'paga', pago_em: TODAY(), pago_valor: x.valor, atualizado: new Date().toISOString() }).eq('id', d.id);
      if (error) { b.disabled = false; return toast('Não foi possível guardar'); }
      await S.db.from('plano_pagamentos').delete().eq('ref', x.ref); P.d.itens = P.d.itens.filter(i => i !== x); P.d.plano.delete(x.ref); render(); toast(`${x.credor}: paga`);
    },
    cpNova: () => {
      openSheet(`<div class="sh"><h2>Nova conta a pagar</h2><button class="ib" data-act="close" aria-label="Fechar">${ic('x')}</button></div><div class="sb"><div class="fg">
        <div class="fld full"><label for="cp-cr">A quem</label><input id="cp-cr" class="inp" placeholder="ex.: MEO, Finanças, Google"></div>
        <div class="fld"><label for="cp-de">O quê</label><input id="cp-de" class="inp" placeholder="ex.: Telefone, coima"></div>
        <div class="fld"><label for="cp-do">Documento</label><input id="cp-do" class="inp" placeholder="n.º da fatura"></div>
        <div class="fld"><label for="cp-va">Valor (€)</label><input id="cp-va" class="inp" type="number" step="0.01"></div>
        <div class="fld"><label for="cp-ve">Vencimento</label><input id="cp-ve" class="inp" type="date"></div>
        <div class="fld full"><label for="cp-pr">Prioridade</label><select id="cp-pr" class="inp">${Object.entries(PRI).map(([k, [t]]) => `<option value="${k}" ${k === 'essencial' ? 'selected' : ''}>${t}</option>`).join('')}</select></div>
        <div class="fld full"><label for="cp-no">Notas</label><input id="cp-no" class="inp" placeholder="referência Multibanco, débito direto…"></div></div></div>
        <div class="sf"><span class="grow"></span><button class="btn" data-act="close">Cancelar</button><button class="btn pri" data-act="cpNovaOk">Guardar</button></div>`);
    },
    cpNovaOk: async (d, b) => {
      const credor = $('#cp-cr')?.value.trim(); if (!credor) return toast('Escreva a quem é a conta.');
      const v = parseFloat(String($('#cp-va')?.value || '').replace(',', '.'));
      b.disabled = true;
      const { error } = await S.db.from('contas_pagar').insert({ credor, descricao: $('#cp-de')?.value.trim() || null, documento: $('#cp-do')?.value.trim() || null, valor: isFinite(v) ? v : null, vencimento: $('#cp-ve')?.value || null, prioridade: $('#cp-pr')?.value || 'essencial', notas: $('#cp-no')?.value.trim() || null, origem: 'manual' });
      b.disabled = false; if (error) return toast('Não foi possível guardar'); closeSheet(); toast('Conta guardada'); P.d = null; carregar();
    },
  });
  // para o Início: carregar em segundo plano
  window.pagarCarregar = () => { if (!P.d && !P.busy) carregar(); };
};
