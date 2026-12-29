# Backups CRM – como restaurar

Cópia diária automática do CRM da Coronel Café (projeto Supabase `wajuoxdtjywjdndgatxp`) para o Google Drive do André. Montado a 29/12/2026.

## 1. Onde estão as cópias

| Onde | O quê | Quanto tempo fica |
|---|---|---|
| Google Drive (andre.coronelcafe@gmail.com) › **Backups CRM / diarios** | `CRM AAAA-MM-DD.json.gz`: todas as tabelas + estrutura | 30 dias + a cópia do dia 1 de cada mês durante 12 meses |
| Google Drive › **Backups CRM / ficheiros / &lt;bucket&gt; / &lt;pasta&gt;** | Fotos e documentos dos buckets `artigos`, `publicacoes` e `documentos` (só os novos ou alterados de cada dia) | Não se apagam. Um ficheiro alterado fica com "(alterado AAAA-MM-DD)" no nome |
| Supabase › Storage › bucket privado **backups** › `AAAA-MM-DD/` | `crm.json.gz` e `manifesto.json` (lista de todos os ficheiros do Storage, com o link no Drive) | Últimos 7 dias |
| Tabela **backup_log** | Uma linha por execução | Sempre |

### Como funciona

- O **pg_cron** (job `backup-diario`) corre às 06:00 e às 07:00 UTC.
- A Edge Function **backup-diario** só trabalha quando em Lisboa são 07h, por isso cobre a mudança de hora. Se já houver uma cópia `ok` desse dia, não faz nada.
- **Token:** o cabeçalho `x-backup-token` é verificado contra o segredo `backup_token` do Vault. O cron lê o token do Vault, por isso não aparece no texto do job.
- **Envio para o Drive:** usa o Apps Script **"Gui · Drive"**, com as ações `backup`, `backup_limpar` e `backup_ver`. O URL e o token do Apps Script estão no Vault, em `gui_drive_url` e `gui_drive_token`.
- **Falhas:** se algo falhar, vai um email de geral@coronelcafe.com para geral@coronelcafe.com e a linha fica em `backup_log` com `ok = false`.

## 2. Verificar o backup

```sql
-- últimas execuções
select data, criado, ok, bytes, tabelas, linhas, ficheiros_novos, erro, drive_link
from backup_log order by criado desc limit 10;

-- houve cópia ok hoje?
select exists(select 1 from backup_log where data = (now() at time zone 'Europe/Lisbon')::date and ok);
```

O campo `erro` pode ter avisos mesmo com `ok = true`, por exemplo ficheiros do Storage que ficaram para o dia seguinte.

Para correr à mão, no SQL Editor do Supabase:

```sql
select net.http_post(
  url := 'https://wajuoxdtjywjdndgatxp.supabase.co/functions/v1/backup-diario',
  headers := jsonb_build_object('Content-Type','application/json',
             'x-backup-token',(select decrypted_secret from vault.decrypted_secrets where name='backup_token')),
  body := '{"forcar":true}'::jsonb, timeout_milliseconds := 300000);
-- depois: select status_code, content from net._http_response where id = <id devolvido>;
```

Opções do corpo:
- `{"forcar":true}`: cópia já, mesmo fora das 07h.
- `{"so_ficheiros":true}`: só completa os ficheiros do Storage em falta.
- `{"sem_drive":true}`: teste, não envia nada para o Drive.
- `{"ping":true}`: testa a ligação ao Apps Script.

## 3. Formato do ficheiro

`CRM AAAA-MM-DD.json.gz` é um JSON comprimido com gzip:

```json
{
  "gerado": "2026-12-29T07:00:05Z",
  "projeto": "wajuoxdtjywjdndgatxp",
  "tabelas": { "entidades": { "n": 744, "linhas": [ {"id": "...", "nome": "..."}, ... ] }, ... },
  "estrutura": { "colunas": [...], "restricoes": [...], "indices": [...], "rls": [...],
                 "politicas": [...], "funcoes": [...], "triggers": [...], "sequencias": [...] }
}
```

Para abrir:
- **Windows:** 7-Zip, "Extrair aqui".
- **Mac/Linux:** `gunzip "CRM 2026-12-29.json.gz"`.

## 4. Restaurar UMA tabela

Exemplo: a tabela `tarefas` ficou estragada e quer voltar à cópia de ontem.

1. Descarregue do Drive o `CRM AAAA-MM-DD.json.gz` certo e descomprima.
2. Tire as linhas da tabela, com Python:
   ```python
   import json, gzip
   d = json.load(gzip.open("CRM 2026-12-29.json.gz"))
   json.dump(d["tabelas"]["tarefas"]["linhas"], open("tarefas.json", "w"), ensure_ascii=False)
   print(d["tabelas"]["tarefas"]["n"], "linhas")
   ```
3. No SQL Editor do Supabase, **primeiro guarde o estado atual**: `create table tarefas_antes_restauro as select * from tarefas;`
4. Restaure. Para colar o conteúdo de `tarefas.json`, use `$json$...$json$` como no exemplo:
   ```sql
   begin;
   delete from tarefas;  -- ou só as linhas que interessam
   insert into tarefas
   select * from jsonb_populate_recordset(null::tarefas, $json$[ ...conteúdo de tarefas.json... ]$json$::jsonb);
   commit;
   ```
   Para repor só algumas linhas sem apagar as outras, use `... on conflict (id) do update set ...` ou filtre pelo `id`.
5. Confira: `select count(*) from tarefas;` tem de dar o mesmo `n` do ficheiro.

Notas:
- Se a tabela tiver triggers que mexem noutras tabelas, desligue-os durante o restauro: `alter table tarefas disable trigger user;` e depois `enable`.
- Ficheiros muito grandes, por exemplo `xd_sync_log`, devem ser restaurados em partes de 1000 linhas.

## 5. Restaurar TUDO (num projeto novo ou depois de um desastre)

1. Crie as tabelas, ou um projeto novo. A estrutura está em `estrutura`:
   - `colunas`: nome, tipo, nulo e valor por omissão de cada coluna;
   - `restricoes`: chaves primárias, estrangeiras e checks, com a definição SQL pronta em `def`;
   - `indices`: `def` é o `CREATE INDEX` completo;
   - `funcoes` e `triggers`: `def` é o SQL completo (`CREATE OR REPLACE FUNCTION` / `CREATE TRIGGER`);
   - `politicas` e `rls`: políticas RLS e se a RLS está ativa.

   Ordem: tabelas e colunas → chaves primárias → dados → chaves estrangeiras → índices → funções → triggers → RLS e políticas → acertar as sequências com `setval`, usando `sequencias`.
2. Carregue os dados de cada tabela como no ponto 4, começando pelas tabelas sem chaves estrangeiras (`entidades`, `artigos`, `membros`…).
3. Ficheiros: o `manifesto.json` (no Storage, ou reconstruído a partir do Drive) diz onde estava cada ficheiro (`bucket/caminho`) e o link no Drive. Volte a carregá-los nos buckets `artigos`, `publicacoes` e `documentos` com o mesmo caminho.
4. Edge Functions e segredos não estão neste backup. O código das funções está no Supabase e no repositório. Os segredos (XD, Microsoft 365, Meta, etc.) têm de ser introduzidos de novo no painel.

## 6. Em caso de dúvida

Não apague nada antes de ter a cópia de segurança do estado atual (ponto 4.3). Peça ao Tomás para ver o `backup_log` e preparar o SQL de restauro.
