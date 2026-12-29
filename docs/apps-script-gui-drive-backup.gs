// ===== Backup CRM (acrescentado a 29/12/2026) — Apps Script "Gui · Drive" =====
// Ficheiro novo "Backup.gs". Não altera nada do que já existe.
// Ações (com o mesmo token das outras ações):
//   {acao:"backup", url, nome, subpasta?, mime?} -> descarrega o url e guarda em "Backups CRM/<subpasta>"; não duplica ficheiros com o mesmo nome
//   {acao:"backup_limpar"}                        -> em "Backups CRM/diarios" manda para o lixo os ficheiros com mais de 30 dias,
//                                                   exceto os do dia 1 de cada mês com menos de 12 meses (só mexe nessa pasta)
//   {acao:"backup_ver"}                           -> lista os ficheiros de "Backups CRM/diarios"
// No doPost, logo a seguir à linha  if (b.acao === 'mover') return moverTratados_(b);  acrescentar:
//   if (b.acao === 'backup') return backupGuardar_(b);
//   if (b.acao === 'backup_limpar') return backupLimpar_(b);
//   if (b.acao === 'backup_ver') return backupVer_(b);

function bkJson_(o) {
  return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
}

function bkPasta_(caminho) {
  var lock = LockService.getScriptLock();
  lock.waitLock(30000);
  try {
    var f = DriveApp.getRootFolder();
    var partes = ['Backups CRM'].concat(String(caminho || '').split('/').filter(function (p) { return p; }));
    for (var i = 0; i < partes.length; i++) {
      var it = f.getFoldersByName(partes[i]);
      f = it.hasNext() ? it.next() : f.createFolder(partes[i]);
    }
    return f;
  } finally {
    lock.releaseLock();
  }
}

function backupGuardar_(b) {
  try {
    if (!b.url || !b.nome) return bkJson_({ ok: false, erro: 'falta url ou nome' });
    var pasta = bkPasta_(b.subpasta || '');
    var nome = String(b.nome).replace(/[\\\/]/g, '-');
    var ex = pasta.getFilesByName(nome);
    if (ex.hasNext()) {
      var f0 = ex.next();
      return bkJson_({ ok: true, ja_existia: true, id: f0.getId(), link: f0.getUrl(), bytes: f0.getSize() });
    }
    var r = UrlFetchApp.fetch(String(b.url), { muteHttpExceptions: true, followRedirects: true });
    if (r.getResponseCode() !== 200) return bkJson_({ ok: false, erro: 'download ' + r.getResponseCode() });
    var blob = r.getBlob().setName(nome);
    if (b.mime) blob.setContentType(String(b.mime));
    var f = pasta.createFile(blob);
    return bkJson_({ ok: true, id: f.getId(), link: f.getUrl(), bytes: f.getSize() });
  } catch (e) {
    return bkJson_({ ok: false, erro: String(e) });
  }
}

function bkDataFicheiro_(f) {
  var m = String(f.getName()).match(/(\d{4})-(\d{2})-(\d{2})/);
  if (m) return new Date(+m[1], +m[2] - 1, +m[3]);
  return f.getDateCreated();
}

function backupLimpar_(b) {
  try {
    var pasta = bkPasta_('diarios');
    var hoje = new Date();
    var apagados = [], mantidos = 0;
    var it = pasta.getFiles();
    while (it.hasNext()) {
      var f = it.next();
      var d = bkDataFicheiro_(f);
      var dias = (hoje.getTime() - d.getTime()) / 86400000;
      var mensal = d.getDate() === 1 && dias < 365;
      if (dias > 30 && !mensal) { f.setTrashed(true); apagados.push(f.getName()); } else { mantidos++; }
    }
    return bkJson_({ ok: true, apagados: apagados, mantidos: mantidos });
  } catch (e) {
    return bkJson_({ ok: false, erro: String(e) });
  }
}

function backupVer_(b) {
  try {
    var pasta = bkPasta_('diarios');
    var out = [];
    var it = pasta.getFiles();
    while (it.hasNext()) {
      var f = it.next();
      out.push({ nome: f.getName(), data: f.getDateCreated().toISOString(), bytes: f.getSize(), link: f.getUrl() });
    }
    out.sort(function (a, c) { return a.nome < c.nome ? 1 : -1; });
    return bkJson_({ ok: true, ficheiros: out });
  } catch (e) {
    return bkJson_({ ok: false, erro: String(e) });
  }
}
