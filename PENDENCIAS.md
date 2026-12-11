# solverone-dados — pendências (lista oficial e viva)

Lista do que ainda falta neste repositório. Item novo entra no fim, com o próximo número (números não mudam nem são
reaproveitados). Criada em 08/Dez/2026, na rodada única de varredura do código (decisão do dono, 08/Dez/2026, registrada em
`rootify-one/docs/PENDENCIAS-DO-DONO.md`, D25). A varredura só anota diferenças em relação à diretriz geral
(`rootify-one/diretrizes/DIRETRIZES-GERAIS.md`, "Definição de pronto", ponto 7); nada foi consertado.

**Situações:** 🟡 aberta · 🔵 em andamento · ⏸ aguardando decisão do dono · ✅ feita (com a versão)

| # | Pendência | Origem | Situação |
|---|---|---|---|
| 1 | Só dados (JSON): nenhum código, nenhuma chave e nenhum segredo encontrado. Os endereços de fora são conteúdo (sites de hotéis, passeios e lojas nos pacotes do GuiaXpert, em `conteudo/guiaxpert/pacotes/*.json`), não chamadas do programa. | Varredura única do código (conversa de diretrizes, `rootify-one`, decisão do dono de 08/Dez/2026) | 🟡 aberta |
| 2 | Sem `arquitetura.json` (manifesto do ArchONE): quando ele for criado, os endereços de fora listados abaixo entram nele e as diferenças são conferidas de novo (aqui o manifesto pode ser bem pequeno: só os arquivos master que cada app lê; a automação `manter-bancos-acordados.yml` saiu em 11/Dez/2026, item 3). | Varredura única do código (conversa de diretrizes, `rootify-one`, decisão do dono de 08/Dez/2026) | 🟡 aberta |
| 3 | Robô antigo `.github/workflows/manter-bancos-acordados.yml` (cópia de segurança do robô do `rootify-one`, 2 sinais por dia nos bancos) **removido**: o Pulso da plataforma (`solverone-app`, ficha `docs/specs/pulso-da-plataforma.md`) ficou 7 dias verde (03 a 11/Dez/2026: 16 execuções do robô, nenhum dia sem pulso, job `sol-pulso-irmaos` 185/185, nenhum aviso novo do Supabase). Este repositório volta a ser só dados. | Pendência #13 do `rootify-one`; conferência CA-10 do Pulso (chat Arquitetura, 11/Dez/2026, com o "pode" do dono de 03/Dez) | ✅ feita em 11/Dez/2026 |
