/* =====================================================================
   TESTE DO ROBÔ PÚBLICO DO PULSO DA PLATAFORMA  —  teste/pulso.js  (1.1.0, 23/Dez/2026)
   ---------------------------------------------------------------------
   Ficha (mestre): solverone-app/docs/specs/pulso-da-plataforma.md, regra RN-14 e critérios CA-11 a CA-13.
   Este repositório é público: os robôs daqui não gastam os minutos da conta. Por isso o robô do Pulso tem uma
   segunda casa aqui (a primeira continua no solverone-app). Confere, sem rede:
   - pulso/bancos.json: cópia da lista do solverone-app (nome único, endereço https://<ref>.supabase.co, chave
     PÚBLICA sb_publishable_, prefixo curto), com o solverone-app dentro e no máximo 2 bancos;
   - pulso/bancos.sha256: a impressão digital da lista. Tem de ser igual à gravada no solverone-app: é o que diz
     que a cópia e a lista mestre são a mesma;
   - .github/workflows/pulso-da-plataforma.yml: agenda a cada 4 h (fora de fase com o robô do solverone-app),
     timeout-minutes: 5, uma execução por vez, permissions contents: read, recusa de chave não pública e de
     endereço fora de *.supabase.co, nenhum segredo. A conferência do robô é por LISTA FECHADA: só as chaves, os
     gatilhos, a permissão e o job esperados; qualquer coisa a mais reprova.
   Antes de conferir os arquivos, roda um autoteste com exemplos certos e errados (o teste nunca aprova por engano).

   USO (na raiz do repositório): node teste/pulso.js        → saída 0 = tudo certo; 1 = algo errado (a lista diz o quê)
        node teste/pulso.js --impressao                     → mostra a impressão digital da lista de hoje
   Node puro, sem dependências.
   ===================================================================== */
'use strict';
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const RAIZ = path.join(__dirname, '..');
const ARQ_BANCOS = 'pulso/bancos.json';
const ARQ_IMPRESSAO = 'pulso/bancos.sha256';
const ARQ_WORKFLOW = '.github/workflows/pulso-da-plataforma.yml';
const CENTRAL = 'solverone-app';   /* identificador do banco SolverONE Central na lista (não trocar: o SQL do pulso usa) */

const RE_URL = /^https:\/\/[a-z0-9]+\.supabase\.co$/;
const RE_CHAVE = /^sb_publishable_[A-Za-z0-9_-]+$/;
const RE_PREFIXO = /^[a-z][a-z0-9]{1,11}$/;
const MAX_BANCOS = 2;   /* 10 requisições × 10 s + 9 × 2 s = 118 s por banco no pior caso; o job tem 5 min */

/* ---------- 1. a lista de bancos ---------- */
function conferirBancos(json) {
  const erros = [];
  let dados;
  try { dados = JSON.parse(json); } catch (e) { return ['bancos.json não é JSON válido (' + e.message + ')']; }
  if (!dados || !Array.isArray(dados.bancos) || !dados.bancos.length) return ['bancos.json precisa de "bancos" com pelo menos um banco'];
  /* repositório público: nada além do esperado entra na lista, e nenhuma chave mora fora do campo "chave" */
  Object.keys(dados).forEach(k => { if (k !== 'nota' && k !== 'bancos') erros.push('bancos.json: campo "' + k + '" não é esperado (só "nota" e "bancos")'); });
  if (/\bsb_(?!publishable_)[A-Za-z]+_|service_role|\beyJ[A-Za-z0-9_-]{8,}/.test(json)) erros.push('bancos.json: há algo com cara de chave secreta (sb_secret_, service_role ou token) — este arquivo é público');
  const chavesNoTexto = (json.match(/sb_publishable_[A-Za-z0-9_-]{4,}/g) || []).length;
  if (chavesNoTexto !== dados.bancos.length) erros.push('bancos.json: ' + chavesNoTexto + ' chave(s) no arquivo para ' + dados.bancos.length + ' banco(s): chave só no campo "chave" de cada banco');
  const nomes = new Set();
  dados.bancos.forEach((b, i) => {
    const quem = 'banco ' + (b && b.nome ? b.nome : '#' + (i + 1));
    if (!b || typeof b !== 'object') { erros.push(quem + ': entrada inválida'); return; }
    Object.keys(b).forEach(k => { if (!['nome', 'url', 'chave', 'prefixo'].includes(k)) erros.push(quem + ': campo "' + k + '" não é esperado (só nome, url, chave e prefixo)'); });
    if (!b.nome || typeof b.nome !== 'string') erros.push(quem + ': sem "nome"');
    else if (nomes.has(b.nome)) erros.push(quem + ': nome repetido');
    nomes.add(b.nome);
    if (!RE_URL.test(String(b.url))) erros.push(quem + ': "url" tem de ser https://<ref>.supabase.co');
    if (!RE_CHAVE.test(String(b.chave))) erros.push(quem + ': "chave" tem de ser a chave PÚBLICA (sb_publishable_...)');
    if (!RE_PREFIXO.test(String(b.prefixo))) erros.push(quem + ': "prefixo" tem de ser 2 a 12 letras minúsculas ou dígitos (ex.: sol, road)');
  });
  if (!nomes.has(CENTRAL)) erros.push('bancos.json precisa incluir o banco ' + CENTRAL);
  if (dados.bancos.length > MAX_BANCOS) erros.push('bancos.json com ' + dados.bancos.length + ' bancos: o robô cabe em 5 minutos com no máximo ' + MAX_BANCOS + ' (118 s por banco no pior caso). Mude primeiro a ficha e o robô do solverone-app');
  return erros;
}

/* ---------- 2. a impressão digital da lista (igual à do solverone-app) ---------- */
function impressao(json) {
  const bancos = JSON.parse(json).bancos.map(b => [b.nome, b.url, b.chave, b.prefixo]);
  return crypto.createHash('sha256').update(JSON.stringify(bancos)).digest('hex');
}
function conferirImpressao(json, gravada) {
  let calculada;
  try { calculada = impressao(json); } catch (e) { return ['bancos.json inválido: não dá para calcular a impressão digital']; }
  if (String(gravada).trim() !== calculada) {
    return ['a lista de bancos não bate com ' + ARQ_IMPRESSAO + ': esta é a CÓPIA pública; a lista mestre é solverone-app/pulso/bancos.json. Copie de lá os dois arquivos (bancos.json e bancos.sha256) e não mude só aqui'];
  }
  return [];
}

/* ---------- 3. o robô tem os limites da diretriz "Uso de recursos" ----------
   Repositório público: a conferência é por LISTA FECHADA. O arquivo só pode ter as chaves, os gatilhos, a permissão
   e o job esperados; qualquer coisa a mais reprova (achados da revisão independente de 23/Dez/2026). */
function semComentario(linha) { return /^\s*#/.test(linha) ? '' : linha.replace(/\s+#.*$/, '').replace(/\s+$/, ''); }
function blocosDeTopo(yml) {
  const blocos = {}; const ordem = []; let atual = null;
  yml.split('\n').forEach(bruta => {
    const l = semComentario(bruta);
    if (!l.trim()) return;
    const m = /^(["']?)([A-Za-z_][\w-]*)\1\s*:(.*)$/.exec(l);
    if (m && !/^\s/.test(l)) { atual = m[2]; ordem.push(atual); blocos[atual] = { valor: m[3].trim(), linhas: [], vezes: (blocos[atual] ? blocos[atual].vezes : 0) + 1 }; }
    else if (atual) blocos[atual].linhas.push(l);
    else ordem.push('(linha solta)');
  });
  return { blocos, ordem };
}
function conferirWorkflow(yml) {
  const erros = [];
  const { blocos, ordem } = blocosDeTopo(yml);
  const TOPO = ['name', 'on', 'permissions', 'concurrency', 'jobs'];
  ordem.forEach(k => { if (!TOPO.includes(k)) erros.push('workflow: chave de topo não esperada: ' + k + ' (só ' + TOPO.join(', ') + ')'); });
  TOPO.forEach(k => { if (!blocos[k]) erros.push('workflow: falta a chave de topo ' + k); else if (blocos[k].vezes > 1) erros.push('workflow: chave de topo repetida: ' + k); });
  const iguais = (bloco, esperado) => !!bloco && bloco.valor === '' && bloco.linhas.length === esperado.length && esperado.every((re, i) => re.test(bloco.linhas[i].trim()));

  /* gatilhos: só a agenda (uma) e o botão de rodar à mão */
  if (!iguais(blocos.on, [/^schedule:$/, /^- cron: '[0-9]{1,2} 2-22\/4 \* \* \*'$/, /^workflow_dispatch:$/])) {
    erros.push("workflow: os gatilhos têm de ser exatamente: schedule com UMA agenda '<min> 2-22/4 * * *' (a cada 4 horas, fora de fase com o solverone-app) e workflow_dispatch; nada disparado por gente de fora (push, pedido de mudança, fork...)");
  }
  /* permissão: só leitura, declarada uma vez, no topo */
  if (!iguais(blocos.permissions, [/^contents: read$/])) erros.push('workflow: permissions tem de ser exatamente "contents: read"');
  if (!iguais(blocos.concurrency, [/^group: pulso-da-plataforma$/, /^cancel-in-progress: false$/])) erros.push('workflow: concurrency tem de ser uma execução por vez (group: pulso-da-plataforma), sem cancelar a anterior');

  /* um job só, com as três chaves esperadas e o limite de 5 minutos */
  const lj = blocos.jobs ? blocos.jobs.linhas : [];
  const jobs = lj.filter(l => /^ {2}\S/.test(l));
  if (blocos.jobs && (blocos.jobs.valor !== '' || jobs.length !== 1 || !/^ {2}[\w-]+:$/.test(jobs[0]))) erros.push('workflow: tem de haver exatamente um job (achei ' + jobs.length + ')');
  const chavesDoJob = lj.filter(l => /^ {4}\S/.test(l)).map(l => l.trim());
  const esperadasDoJob = [/^runs-on: ubuntu-latest$/, /^timeout-minutes: 5$/, /^steps:$/];
  if (chavesDoJob.length !== esperadasDoJob.length || !esperadasDoJob.every(re => chavesDoJob.some(c => re.test(c)))) {
    erros.push('workflow: o job só pode ter runs-on: ubuntu-latest, timeout-minutes: 5 e steps (achei: ' + (chavesDoJob.join(' | ') || 'nada') + ')');
  }
  const uteis = yml.split('\n').map(semComentario).filter(l => l.trim());
  const conta = re => uteis.filter(l => re.test(l)).length;
  if (conta(/^\s*-?\s*["']?timeout-minutes["']?\s*:/) !== 1) erros.push('workflow: timeout-minutes só uma vez, no job (limite em passo não vale)');
  if (conta(/^\s*-?\s*["']?permissions["']?\s*:/) !== 1) erros.push('workflow: permissions só uma vez, no topo (nada de permissão dentro do job)');
  if (conta(/^\s*-?\s*["']?concurrency["']?\s*:/) !== 1 || conta(/cancel-in-progress/) !== 1) erros.push('workflow: concurrency só uma vez, no topo');
  uteis.filter(l => /^\s*-?\s*uses\s*:/.test(l)).forEach(l => { if (!/^\s*-\s*uses:\s*actions\/checkout@v4$/.test(l)) erros.push('workflow: só a ação actions/checkout@v4 é aceita (achei: ' + l.trim() + ')'); });

  /* o que o passo precisa ter */
  const exige = [
    [/sb_publishable_\*\)/, 'recusa de chave que não seja pública (case sb_publishable_*)'],
    [/\[\[ "\$URL" =~ \^https:\/\/\[a-z0-9\]\+\\\.supabase\\\.co\$ \]\]/, 'recusa de endereço fora de https://<ref>.supabase.co'],
    [/_dar_pulso/, 'POST em rpc/<prefixo>_dar_pulso'],
    [/_pulso_estado/, 'GET em rpc/<prefixo>_pulso_estado'],
    [/sparse-checkout:\s*pulso\/bancos\.json/, 'lê a lista pulso/bancos.json']
  ];
  exige.forEach(([re, oque]) => { if (!re.test(yml)) erros.push('workflow: falta ' + oque); });

  /* nada de segredo nem de expressão do GitHub (vale também para comentário) */
  if (/\$\{\{/.test(yml)) erros.push('workflow: não pode ter expressão ${{ ... }} (o robô não lê segredo nem dado de quem disparou)');
  if (/\bsecrets\b/.test(yml)) erros.push('workflow: menciona "secrets" (o robô não pode depender de segredo cadastrado)');
  if (/service_role|sb_secret/i.test(yml)) erros.push('workflow: menciona chave secreta');
  return erros;
}

/* ---------- 4. autoteste (não depende dos arquivos do repositório) ---------- */
const YML_BOM = [
  'name: Pulso da plataforma',
  'on:',
  '  schedule:',
  "    - cron: '43 2-22/4 * * *'",
  '  workflow_dispatch:',
  'permissions:',
  '  contents: read',
  'concurrency:',
  '  group: pulso-da-plataforma',
  '  cancel-in-progress: false',
  'jobs:',
  '  pulso:',
  '    runs-on: ubuntu-latest',
  '    timeout-minutes: 5',
  '    steps:',
  '      - uses: actions/checkout@v4',
  '        with:',
  '          sparse-checkout: pulso/bancos.json',
  '      - run: |',
  '          case "$CHAVE" in',
  '            sb_publishable_*) ;;',
  '          esac',
  '          if ! [[ "$URL" =~ ^https://[a-z0-9]+\\.supabase\\.co$ ]]; then exit 1; fi',
  '          curl -X POST "$URL/rest/v1/rpc/${PREFIXO}_dar_pulso"',
  '          curl "$URL/rest/v1/rpc/${PREFIXO}_pulso_estado"',
  ''
].join('\n');

function autoteste() {
  const erros = [];
  const bom = { bancos: [
    { nome: 'solverone-app', url: 'https://abcdefghijklmnopqrst.supabase.co', chave: 'sb_publishable_AAAA', prefixo: 'sol' },
    { nome: 'outro', url: 'https://zyxwvutsrqponmlkjihg.supabase.co', chave: 'sb_publishable_BBBB', prefixo: 'out' }
  ] };
  const J = o => JSON.stringify(o);
  const troca = (i, campo, valor) => J({ bancos: bom.bancos.map((b, k) => k === i ? Object.assign({}, b, { [campo]: valor }) : b) });
  const casos = [
    ['lista válida passa', () => conferirBancos(J(bom)), 0],
    ['chave não pública reprova', () => conferirBancos(troca(1, 'chave', 'sb_secret_x')), 1],
    ['endereço fora do supabase reprova', () => conferirBancos(troca(1, 'url', 'https://exemplo.com')), 1],
    ['prefixo inválido reprova', () => conferirBancos(troca(1, 'prefixo', 'Road One')), 1],
    ['nome repetido reprova', () => conferirBancos(troca(1, 'nome', 'solverone-app')), 1],
    ['sem o banco central reprova', () => conferirBancos(J({ bancos: [bom.bancos[1]] })), 1],
    ['três bancos reprovam (o robô não cabe em 5 min)', () => conferirBancos(J({ bancos: bom.bancos.concat([{ nome: 'terceiro', url: 'https://aaaaaaaaaaaaaaaaaaaa.supabase.co', chave: 'sb_publishable_DDDD', prefixo: 'ter' }]) })), 1],
    ['impressão da própria lista passa', () => conferirImpressao(J(bom), impressao(J(bom)) + '\n'), 0],
    ['impressão não muda com a "nota" nem com a ordem das chaves', () => conferirImpressao(J({ nota: 'x', bancos: bom.bancos.map(b => ({ prefixo: b.prefixo, chave: b.chave, url: b.url, nome: b.nome })) }), impressao(J(bom))), 0],
    ['lista com chave trocada não bate com a impressão', () => conferirImpressao(troca(1, 'chave', 'sb_publishable_CCCC'), impressao(J(bom))), 1],
    ['lista com endereço trocado não bate com a impressão', () => conferirImpressao(troca(0, 'url', 'https://bbbbbbbbbbbbbbbbbbbb.supabase.co'), impressao(J(bom))), 1],
    ['lista com banco a menos não bate com a impressão', () => conferirImpressao(J({ bancos: [bom.bancos[0]] }), impressao(J(bom))), 1],
    ['impressão vazia reprova', () => conferirImpressao(J(bom), ''), 1],
    ['workflow de exemplo passa', () => conferirWorkflow(YML_BOM), 0],
    ['workflow sem limite reprova', () => conferirWorkflow(YML_BOM.replace('timeout-minutes: 5', 'timeout-minutes: 60')), 1],
    ['workflow com outra agenda reprova', () => conferirWorkflow(YML_BOM.replace('2-22/4 * * *', '* * * *')), 1],
    ['workflow na mesma fase do solverone-app reprova', () => conferirWorkflow(YML_BOM.replace("'43 2-22/4 * * *'", "'13 */4 * * *'")), 1],
    ['workflow com segredo reprova', () => conferirWorkflow(YML_BOM + '      # ${{ secrets.X }}\n'), 1],
    ['workflow sem recusa de chave reprova', () => conferirWorkflow(YML_BOM.replace('sb_publishable_*)', 'sb_*)')), 1],
    ['workflow sem recusa de endereço reprova', () => conferirWorkflow(YML_BOM.replace('=~ ^https://[a-z0-9]+\\.supabase\\.co$', '=~ ^https://')), 1],
    ['workflow com permissão de escrita reprova', () => conferirWorkflow(YML_BOM.replace('  contents: read\n', '  contents: read\n  actions: write\n')), 1],
    ['workflow disparado por pedido de mudança reprova', () => conferirWorkflow(YML_BOM.replace('  workflow_dispatch:\n', '  workflow_dispatch:\n  pull_request:\n')), 1],
    ['workflow que cancela a execução anterior reprova', () => conferirWorkflow(YML_BOM.replace('cancel-in-progress: false', 'cancel-in-progress: true')), 1],
    /* achados da revisão independente de 23/Dez/2026: cada um vira guarda */
    ['chave secreta escondida na "nota" reprova', () => conferirBancos(J(Object.assign({ nota: 'ver sb_secret_FALSO123' }, bom))), 1],
    ['campo a mais num banco reprova', () => conferirBancos(troca(1, 'service_key', 'qualquer')), 1],
    ['chave pública a mais escondida na "nota" reprova', () => conferirBancos(J(Object.assign({ nota: 'sb_publishable_ZZZZZZZZZZZZ' }, bom))), 1],
    ['campo a mais no topo da lista reprova', () => conferirBancos(J(Object.assign({ extra: 1 }, bom))), 1],
    ['permissão maior dentro do job reprova', () => conferirWorkflow(YML_BOM.replace('    timeout-minutes: 5\n', '    timeout-minutes: 5\n    permissions: write-all\n')), 1],
    ['permissão a mais depois de um comentário reprova', () => conferirWorkflow(YML_BOM.replace('  contents: read\n', '  contents: read\n# nota\n  actions: write\n')), 1],
    ['gatilho entre aspas reprova', () => conferirWorkflow(YML_BOM.replace('  workflow_dispatch:\n', '  workflow_dispatch:\n  "push":\n')), 1],
    ['gatilho fork reprova', () => conferirWorkflow(YML_BOM.replace('  workflow_dispatch:\n', '  workflow_dispatch:\n  fork:\n')), 1],
    ['gatilho watch reprova', () => conferirWorkflow(YML_BOM.replace('  workflow_dispatch:\n', '  workflow_dispatch:\n  watch:\n')), 1],
    ['segunda agenda (a cada minuto) reprova', () => conferirWorkflow(YML_BOM.replace("    - cron: '43 2-22/4 * * *'\n", "    - cron: '43 2-22/4 * * *'\n    - cron: '* * * * *'\n")), 1],
    ['segunda agenda na fase do solverone-app reprova', () => conferirWorkflow(YML_BOM.replace("    - cron: '43 2-22/4 * * *'\n", "    - cron: '43 2-22/4 * * *'\n    - cron: '13 */4 * * *'\n")), 1],
    ['limite de 5 min só num passo (job com 360) reprova', () => conferirWorkflow(YML_BOM.replace('    timeout-minutes: 5\n', '    timeout-minutes: 360\n').replace('      - run: |\n', '      - timeout-minutes: 5\n        run: |\n')), 1],
    ['segundo job sem limite reprova', () => conferirWorkflow(YML_BOM + '  outro:\n    runs-on: ubuntu-latest\n    steps:\n      - run: echo oi\n'), 1],
    ['concurrency que cancela dentro do job reprova', () => conferirWorkflow(YML_BOM.replace('    timeout-minutes: 5\n', '    timeout-minutes: 5\n    concurrency:\n      group: x\n      cancel-in-progress: true\n')), 1],
    ["segredo escrito como secrets['X'] reprova", () => conferirWorkflow(YML_BOM.replace('          curl "$URL', "          echo ${{ secrets['X'] }}\n          curl \"$URL")), 1],
    ['segredo por toJSON(secrets) reprova', () => conferirWorkflow(YML_BOM.replace('          curl "$URL', '          echo ${{ toJSON(secrets) }}\n          curl "$URL')), 1],
    ['ação de terceiros reprova', () => conferirWorkflow(YML_BOM.replace('      - uses: actions/checkout@v4\n', '      - uses: actions/checkout@v4\n      - uses: alguem/acao@v1\n')), 1],
    ['chave de topo a mais (env) reprova', () => conferirWorkflow(YML_BOM.replace('jobs:\n', 'env:\n  X: 1\njobs:\n')), 1]
  ];
  casos.forEach(([nome, fn, reprova]) => { const r = fn(); if ((r.length > 0) !== (reprova > 0)) erros.push(nome + ' (achou ' + r.length + ' erro(s), esperado ' + (reprova ? 'reprovar' : 'passar') + (r.length ? ': ' + r.join(' / ') : '') + ')'); });
  return { total: casos.length, erros };
}

/* ---------- 5. rodar ---------- */
function principal() {
  const ler = a => fs.readFileSync(path.join(RAIZ, a), 'utf8');
  if (process.argv.includes('--impressao')) { console.log(impressao(ler(ARQ_BANCOS))); return 0; }
  const at = autoteste();
  if (at.erros.length) { console.log('FALHOU o autoteste de teste/pulso.js:\n - ' + at.erros.join('\n - ')); return 1; }
  console.log('  ✓ autoteste: ' + at.total + ' exemplos certos e errados');
  const falhas = [];
  let bancos, gravada, yml;
  try { bancos = ler(ARQ_BANCOS); } catch (e) { falhas.push('não achei ' + ARQ_BANCOS); }
  try { gravada = ler(ARQ_IMPRESSAO); } catch (e) { falhas.push('não achei ' + ARQ_IMPRESSAO); }
  try { yml = ler(ARQ_WORKFLOW); } catch (e) { falhas.push('não achei ' + ARQ_WORKFLOW); }
  if (bancos !== undefined) {
    const eb = conferirBancos(bancos);
    eb.forEach(e => falhas.push(e));
    if (!eb.length && gravada !== undefined) conferirImpressao(bancos, gravada).forEach(e => falhas.push(e));
  }
  if (yml !== undefined) conferirWorkflow(yml).forEach(e => falhas.push(e));
  if (falhas.length) { console.log('\nFALHOU:\n - ' + falhas.join('\n - ')); return 1; }
  const n = JSON.parse(bancos).bancos.length;
  console.log('  ✓ ' + ARQ_BANCOS + ': ' + n + ' banco(s), todos com chave pública e endereço do Supabase');
  console.log('  ✓ ' + ARQ_IMPRESSAO + ': a cópia tem a mesma impressão digital gravada (' + impressao(bancos).slice(0, 12) + '…)');
  console.log('  ✓ ' + ARQ_WORKFLOW + ': agenda a cada 4 h fora de fase, timeout 5 min, uma execução por vez, só leitura, sem segredo');
  console.log('OK: robô público do pulso conferido.');
  return 0;
}

if (require.main === module) process.exit(principal());
module.exports = { conferirBancos, conferirImpressao, conferirWorkflow, impressao, autoteste };
