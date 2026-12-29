// backup-diario (29/12/2026): cópia diária do CRM (Supabase wajuoxdtjywjdndgatxp) para o Google Drive do André.
// Proteção: cabeçalho x-backup-token = segredo 'backup_token' guardado no Vault (verificado pela função SQL backup_token_ok, só service_role).
// Corre pelo pg_cron às 06:00 e 07:00 UTC; só trabalha se em Lisboa forem 07h e se ainda não houver cópia ok do dia.
// Corpo (opcional): {forcar:true} ignora a hora e a cópia do dia · {sem_drive:true} não envia nada para o Drive (teste)
//                   {so_ficheiros:true} só copia ficheiros do Storage em falta (para completar a 1.ª cópia) · {max_seg:n} · {ping:true}
// Passos: 1) exporta todas as BASE TABLE do public (páginas de 1000) + estrutura -> JSON gzip em backups/AAAA-MM-DD/crm.json.gz
//         2) envia para o Drive (Apps Script "Gui · Drive", ação backup, subpasta diarios, "CRM AAAA-MM-DD.json.gz") e chama backup_limpar
//         3) ficheiros dos buckets artigos/publicacoes/documentos: manifesto backups/AAAA-MM-DD/manifesto.json; os novos ou alterados
//            vão para o Drive em "Backups CRM/ficheiros/<bucket>/<pasta>" (com limite de tempo; o que faltar fica para a execução seguinte)
//         4) no Storage só ficam os últimos 7 dias de backups/ · 5) regista em backup_log · se falhar, email para geral@ (Microsoft Graph)
import { createClient } from "jsr:@supabase/supabase-js@2";
const PROJ = "wajuoxdtjywjdndgatxp";
const J = (o: unknown, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { "Content-Type": "application/json" } });
function lisboa(d = new Date()) {
  const p: Record<string, string> = {};
  for (const x of new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Lisbon", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", hourCycle: "h23" }).formatToParts(d)) p[x.type] = x.value;
  return { dia: `${p.year}-${p.month}-${p.day}`, hora: +p.hour };
}
function menosDias(dia: string, n: number) { const d = new Date(dia + "T12:00:00Z"); d.setUTCDate(d.getUTCDate() - n); return d.toISOString().slice(0, 10); }
async function gzip(str: string) { const s = new Blob([str]).stream().pipeThrough(new CompressionStream("gzip")); return new Uint8Array(await new Response(s).arrayBuffer()); }
async function emailErro(assunto: string, texto: string) {
  try {
    const tr = await fetch(`https://login.microsoftonline.com/${Deno.env.get("MS_TENANT_ID")}/oauth2/v2.0/token`, { method: "POST", headers: { "content-type": "application/x-www-form-urlencoded" }, body: new URLSearchParams({ client_id: Deno.env.get("MS_CLIENT_ID")!, client_secret: Deno.env.get("MS_CLIENT_SECRET")!, grant_type: "client_credentials", scope: "https://graph.microsoft.com/.default" }) });
    const tk = (await tr.json()).access_token; if (!tk) return false;
    const G = "geral@coronelcafe.com";
    const html = `<p>O backup diário do CRM falhou.</p><pre>${texto.replace(/[<>&]/g, "")}</pre><p>Ver a tabela backup_log no Supabase.</p>`;
    const m = await fetch(`https://graph.microsoft.com/v1.0/users/${encodeURIComponent(G)}/sendMail`, { method: "POST", headers: { authorization: `Bearer ${tk}`, "content-type": "application/json" }, body: JSON.stringify({ message: { subject: assunto, body: { contentType: "HTML", content: html }, toRecipients: [{ emailAddress: { address: G } }] }, saveToSentItems: true }) });
    return m.ok;
  } catch { return false; }
}

Deno.serve(async (req) => {
  const t0 = Date.now();
  const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
  const { data: okTok } = await sb.rpc("backup_token_ok", { t: req.headers.get("x-backup-token") || "" });
  if (okTok !== true) return J({ error: "sem acesso" }, 403);
  const b = await req.json().catch(() => ({}));
  const { dia, hora } = lisboa();
  const forcar = b.forcar === true, semDrive = b.sem_drive === true, soFich = b.so_ficheiros === true;
  const maxMs = Math.min(Math.max(+b.max_seg || 110, 20), 300) * 1000;
  let GS = Deno.env.get("GUI_DRIVE_URL") || "", GT = Deno.env.get("GUI_DRIVE_TOKEN") || "";
  if (!GS || !GT) { const { data: v } = await sb.rpc("backup_gui_drive"); GS = GS || v?.url || ""; GT = GT || v?.token || ""; } // Vault: gui_drive_url / gui_drive_token
  const gs = async (o: any) => {
    const r = await fetch(GS, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...o, token: GT }), redirect: "follow" });
    const t = await r.text(); try { return JSON.parse(t); } catch { return { ok: false, erro: "Apps Script " + r.status + ": " + t.slice(0, 200) }; }
  };
  if (b.ping === true) return J({ segredos: { GUI_DRIVE_URL: !!GS, GUI_DRIVE_TOKEN: !!GT }, ping: GS ? await gs({ acao: "ping" }) : null, backup_ver: GS ? await gs({ acao: "backup_ver" }) : null });
  if (!forcar && !soFich) {
    if (hora !== 7) return J({ ok: true, saltado: `fora das 07h de Lisboa (agora ${hora}h)` });
    const { data: feito } = await sb.from("backup_log").select("id").eq("data", dia).eq("ok", true).limit(1);
    if (feito?.length) return J({ ok: true, saltado: "já há cópia ok de hoje" });
  }
  const log: any = { data: dia, ok: false, bytes: null, tabelas: null, linhas: null, ficheiros_novos: 0, erro: null, drive_link: null };
  const avisos: string[] = []; const contagem: Record<string, number> = {};
  let pendentes = 0, totalObj = 0, falhou = false;
  try {
    if (!semDrive && (!GS || !GT)) throw new Error("faltam os segredos GUI_DRIVE_URL / GUI_DRIVE_TOKEN");
    // 1) base de dados
    if (!soFich) {
      const { data: tabs, error } = await sb.rpc("backup_tabelas"); if (error) throw new Error("backup_tabelas: " + error.message);
      const tabelas: Record<string, { n: number; linhas: unknown[] }> = {}; let linhas = 0;
      for (const t of tabs as { tabela: string; n: number }[]) {
        const out: unknown[] = [];
        for (let off = 0; ; off += 1000) {
          const { data, error } = await sb.rpc("backup_dados", { t: t.tabela, o: off, l: 1000 });
          if (error) throw new Error(`${t.tabela}: ${error.message}`);
          out.push(...(data as unknown[])); if ((data as unknown[]).length < 1000) break;
        }
        if (out.length !== Number(t.n)) avisos.push(`${t.tabela}: contagem ${t.n}, exportadas ${out.length}`);
        tabelas[t.tabela] = { n: out.length, linhas: out }; contagem[t.tabela] = out.length; linhas += out.length;
      }
      const { data: estrutura, error: e2 } = await sb.rpc("backup_estrutura"); if (e2) throw new Error("backup_estrutura: " + e2.message);
      const gz = await gzip(JSON.stringify({ gerado: new Date().toISOString(), projeto: PROJ, tabelas, estrutura }));
      const path = `${dia}/crm.json.gz`;
      const up = await sb.storage.from("backups").upload(path, gz, { contentType: "application/gzip", upsert: true }); if (up.error) throw new Error("Storage: " + up.error.message);
      log.bytes = gz.length; log.tabelas = (tabs as unknown[]).length; log.linhas = linhas;
      if (!semDrive) {
        const { data: su, error: e3 } = await sb.storage.from("backups").createSignedUrl(path, 900); if (e3 || !su) throw new Error("URL assinado: " + e3?.message);
        const r = await gs({ acao: "backup", url: su.signedUrl, nome: `CRM ${dia}.json.gz`, subpasta: "diarios", mime: "application/gzip" });
        if (!r.ok) throw new Error("Drive (backup): " + (r.erro || JSON.stringify(r).slice(0, 300)));
        log.drive_link = r.link || null;
        const lim = await gs({ acao: "backup_limpar" }); if (!lim.ok) avisos.push("backup_limpar: " + (lim.erro || JSON.stringify(lim).slice(0, 200)));
      }
    }
    // 2) ficheiros do Storage (incremental, comparando com o último manifesto)
    const { data: lst } = await sb.storage.from("backups").list("", { limit: 1000, sortBy: { column: "name", order: "desc" } });
    const datas = (lst || []).map((x: any) => x.name).filter((n: string) => /^\d{4}-\d{2}-\d{2}$/.test(n)).sort().reverse();
    let prev: Record<string, any> = {};
    for (const d of datas) { const { data: f } = await sb.storage.from("backups").download(`${d}/manifesto.json`); if (f) { try { prev = JSON.parse(await f.text()).objetos || {}; } catch { /* */ } break; } }
    const { data: objs, error: e4 } = await sb.rpc("backup_objetos"); if (e4) throw new Error("backup_objetos: " + e4.message);
    const atual: Record<string, any> = {}; const fila: any[] = [];
    for (const o of objs as any[]) {
      const k = `${o.bucket}/${o.nome}`; const p = prev[k]; const at = String(o.atualizado);
      const mudou = !p || p.atualizado !== at || !p.copiado;
      atual[k] = { atualizado: at, bytes: o.bytes, copiado: !mudou, link: mudou ? null : (p.link || null), nome_drive: mudou ? null : (p.nome_drive || null) };
      if (mudou) fila.push({ k, o, alterado: !!(p && p.copiado && p.atualizado !== at) });
    }
    totalObj = (objs as any[]).length;
    if (!semDrive && fila.length) {
      const fim = t0 + maxMs; let i = 0;
      const worker = async () => {
        while (i < fila.length && Date.now() < fim) {
          const it = fila[i++]; const o = it.o;
          const barra = o.nome.lastIndexOf("/"); const pasta = barra > 0 ? o.nome.slice(0, barra) : ""; let base = barra >= 0 ? o.nome.slice(barra + 1) : o.nome;
          if (it.alterado) { const pt = base.lastIndexOf("."); base = pt > 0 ? `${base.slice(0, pt)} (alterado ${dia})${base.slice(pt)}` : `${base} (alterado ${dia})`; }
          const { data: su, error } = await sb.storage.from(o.bucket).createSignedUrl(o.nome, 900);
          if (error || !su) { if (avisos.length < 15) avisos.push(`${it.k}: URL ${error?.message}`); continue; }
          const r = await gs({ acao: "backup", url: su.signedUrl, nome: base, subpasta: `ficheiros/${o.bucket}${pasta ? "/" + pasta : ""}`, mime: o.mime || undefined });
          if (r.ok) { atual[it.k].copiado = true; atual[it.k].link = r.link || null; atual[it.k].nome_drive = base; log.ficheiros_novos++; }
          else if (avisos.length < 15) avisos.push(`${it.k}: ${r.erro || "erro"}`);
        }
      };
      await Promise.all([worker(), worker(), worker(), worker()]);
    }
    pendentes = Object.values(atual).filter((x: any) => !x.copiado).length;
    const man = new TextEncoder().encode(JSON.stringify({ gerado: new Date().toISOString(), dia, total: totalObj, pendentes, objetos: atual }));
    const um = await sb.storage.from("backups").upload(`${dia}/manifesto.json`, man, { contentType: "application/json", upsert: true }); if (um.error) avisos.push("manifesto: " + um.error.message);
    // 3) no Storage só os últimos 7 dias
    const corte = menosDias(dia, 7);
    for (const d of datas.filter((x: string) => x <= corte)) {
      const { data: fs } = await sb.storage.from("backups").list(d, { limit: 100 });
      const caminhos = (fs || []).map((f: any) => `${d}/${f.name}`); if (caminhos.length) await sb.storage.from("backups").remove(caminhos);
    }
    if (pendentes && !semDrive) avisos.push(`${pendentes} ficheiro(s) do Storage ainda por copiar para o Drive (seguem na próxima execução)`);
    log.ok = !semDrive;
    log.erro = (semDrive ? "TESTE sem Drive. " : "") + (avisos.length ? "Avisos: " + avisos.join(" | ") : "");
    log.erro = log.erro ? log.erro.slice(0, 3000) : null;
  } catch (e) {
    falhou = true; log.ok = false;
    log.erro = (String((e as Error)?.message || e) + (avisos.length ? " | " + avisos.join(" | ") : "")).slice(0, 3000);
    if (!semDrive) await emailErro(`[CRM] Backup diário falhou · ${dia}`, log.erro);
  }
  // as execuções só de ficheiros não contam como cópia do dia (só ficam registadas se falharem)
  if (!soFich || falhou) {
    const { error: el } = await sb.from("backup_log").insert(log);
    if (el) avisos.push("backup_log: " + el.message);
  }
  return J({ ...log, sem_drive: semDrive, so_ficheiros: soFich, ficheiros_total: totalObj, ficheiros_pendentes: pendentes, contagem, avisos, segundos: Math.round((Date.now() - t0) / 1000) });
});
