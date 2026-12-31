/* =====================================================================
   TESTE DO AVISO DA CÓPIA DE SEGURANÇA  —  teste/copia.js  (1.0.0, 31/Dez/2026)
   Ficha: solverone-app/docs/specs/copia-de-seguranca.md (RN-13, CA-20). Sem rede: o curl e o sleep são de mentira.
   - copia/vigia.sh passa só quando a última cópia completa tem menos de 4 horas; em todo o resto falha e diz o porquê
     (robô que falha faz o GitHub mandar e-mail ao dono)
   - .github/workflows/copia-de-seguranca.yml é exatamente o previsto (repositório público: lista fechada)
   USO (na raiz do repositório): node teste/copia.js      saída 0 = tudo certo; 1 = algo reprovou
   Precisa de bash e jq. Node puro, sem dependências.
   ===================================================================== */
'use strict';
const fs = require('fs');
const os = require('os');
const path = require('path');
const cp = require('child_process');
const RAIZ = path.join(__dirname, '..');

let passos = 0, falhas = 0;
function ok(cond, nome, detalhe) {
  passos++;
  if (!cond) falhas++;
  console.log((cond ? '  ok      ' : '  FALHOU  ') + nome + (!cond && detalhe ? '\n          ' + detalhe : ''));
}

/* ---------- 1. o robô: tudo o que não é comentário tem de ser exatamente isto ---------- */
const PREVISTO = `name: Cópia de segurança dos bancos
on:
  schedule:
    - cron: '17 18,23 * * *'
  workflow_dispatch:
permissions:
  contents: read
concurrency:
  group: copia-de-seguranca
  cancel-in-progress: false
jobs:
  vigia:
    runs-on: ubuntu-latest
    timeout-minutes: 5
    steps:
      - uses: actions/checkout@v4
      - run: bash copia/vigia.sh`;
const limpo = (t) => t.split('\n').map((l) => (/^\s*#/.test(l) ? '' : l.replace(/\s+#.*$/, '').trimEnd())).filter(Boolean).join('\n');
const robo = fs.readFileSync(path.join(RAIZ, '.github/workflows/copia-de-seguranca.yml'), 'utf8');
ok(limpo(robo) === PREVISTO, 'o robô é exatamente o previsto (duas vezes por dia, só leitura, 5 minutos, sem segredo)');
ok(limpo(robo.replace('contents: read', 'contents: write')) !== PREVISTO, 'autoteste: robô com permissão de escrita reprova');
ok(!/\$\{\{|secrets|service_role|sb_secret/i.test(robo), 'o robô não lê segredo nem expressão do GitHub (vale para comentário)');

/* ---------- 2. o programa, com respostas de mentira ---------- */
const base = fs.mkdtempSync(path.join(os.tmpdir(), 'vigia-'));
fs.writeFileSync(path.join(base, 'curl'), `#!/bin/bash
echo "$*" >> "${base}/chamadas"
n=$(wc -l < "${base}/chamadas")
[ -f "${base}/r$n" ] || n=1
cat "${base}/r$n"; exit "$(cat "${base}/c$n")"
`, { mode: 0o755 });
fs.writeFileSync(path.join(base, 'sleep'), '#!/bin/bash\n', { mode: 0o755 });
const estado = (h) => JSON.stringify({ ultima: h === null ? null : '2026-12-31T03:07:00+00:00', horas: h });
function vigia(...respostas) {                     // cada resposta: texto, ou [texto, código do curl]
  for (const f of fs.readdirSync(base)) if (!['curl', 'sleep'].includes(f)) fs.rmSync(path.join(base, f));
  respostas.forEach((r, i) => {
    const [texto, codigo] = Array.isArray(r) ? r : [r, 0];
    fs.writeFileSync(path.join(base, 'r' + (i + 1)), texto);
    fs.writeFileSync(path.join(base, 'c' + (i + 1)), String(codigo));
  });
  const x = cp.spawnSync('bash', ['copia/vigia.sh'], { cwd: RAIZ, encoding: 'utf8', timeout: 20000, env: { PATH: base + ':' + process.env.PATH } });
  const chamadas = fs.existsSync(path.join(base, 'chamadas')) ? fs.readFileSync(path.join(base, 'chamadas'), 'utf8').trim().split('\n') : [];
  return { codigo: x.status, saida: x.stdout + x.stderr, chamadas };
}
try {
  let r = vigia(estado(3));
  ok(r.codigo === 0 && /em dia/.test(r.saida) && r.chamadas.length === 1, 'CA-20 última cópia completa há 3 horas: passa', r.saida);
  const central = JSON.parse(fs.readFileSync(path.join(RAIZ, 'pulso/bancos.json'), 'utf8')).bancos.find((b) => b.nome === 'solverone-app');
  ok(r.chamadas[0].includes(central.url + '/rest/v1/rpc/sol_copia_estado') && r.chamadas[0].includes('apikey: ' + central.chave), 'CA-20 pergunta ao Central, com a chave pública da lista do Pulso', r.chamadas[0]);
  ok(vigia(estado(3.9)).codigo === 0, 'CA-20 há 3,9 horas: passa');
  r = vigia(estado(4));
  ok(r.codigo === 1 && /::error::.*parada há 4 horas/.test(r.saida) && /sol-copia/.test(r.saida), 'CA-20 há 4 horas: falha, diz há quanto tempo e onde olhar', r.saida);
  ok(vigia(estado(30.5)).codigo === 1, 'CA-20 há 30,5 horas: falha');
  r = vigia(estado(null));
  ok(r.codigo === 1 && /::error::.*nunca/.test(r.saida), 'CA-20 sem nenhuma marca: falha', r.saida);
  r = vigia('{"code":"PGRST202","message":"Could not find the function"}');
  ok(r.codigo === 1 && /::error::.*não consegui saber/.test(r.saida) && r.chamadas.length === 3, 'CA-20 erro do banco: tenta 3 vezes e falha dizendo que não sabe', r.saida);
  ok(vigia(['', 28]).codigo === 1, 'CA-20 sem resposta: falha');
  ok(vigia('<html>fora do ar</html>').codigo === 1, 'CA-20 resposta que não é o estado: falha');
  ok(vigia('{"ultima":"x","horas":"3"}').codigo === 1, 'CA-20 horas que não é número: falha');
  r = vigia(estado(-87672));
  ok(r.codigo === 1 && /::error::.*futuro/.test(r.saida), 'CA-20 marca no futuro (horas negativas): falha', r.saida);
  ok(vigia(estado(0)).codigo === 0, 'CA-20 há 0 horas: passa');
  ok(vigia('[]').codigo === 1, 'CA-20 lista vazia: falha');
  r = vigia(['', 28], estado(1));
  ok(r.codigo === 0 && r.chamadas.length === 2, 'CA-20 uma falha de rede e depois resposta boa: passa', r.saida);
} finally {
  fs.rmSync(base, { recursive: true, force: true });
}
console.log(`\n${falhas === 0 ? 'OK' : 'REPROVADO'}: ${passos - falhas} de ${passos} conferências passaram.`);
process.exit(falhas === 0 ? 0 : 1);
