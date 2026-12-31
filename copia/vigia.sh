#!/usr/bin/env bash
# =====================================================================
# SolverONE · AVISO DA CÓPIA DE SEGURANÇA · copia/vigia.sh (1.0.0, 31/Dez/2026)
# Ficha: solverone-app/docs/specs/copia-de-seguranca.md (RN-13) · Teste: node teste/copia.js
# Roda no robô .github/workflows/copia-de-seguranca.yml. Pergunta ao SolverONE Central, com a chave PÚBLICA de
# pulso/bancos.json, há quantas horas todos os bancos estavam com a cópia do dia. 4 horas ou mais, nunca, ou sem
# resposta: falha, e robô que falha faz o GitHub mandar e-mail ao dono. Só lê uma hora; nenhum dado de ninguém.
# =====================================================================
set -u
LIMITE=4   # horas; com tudo bem a marca anda a cada 30 minutos
OLHAR="Onde olhar: painel da Hostinger, VPS, Gerenciador Docker, projeto sol-copia, registro."
falha() { echo "::error::$1 $OLHAR"; exit 1; }

BANCO=$(jq -c '.bancos[] | select(.nome == "solverone-app")' pulso/bancos.json)
URL=$(jq -r .url <<< "$BANCO")
CHAVE=$(jq -r .chave <<< "$BANCO")

for n in 1 2 3; do
  RESPOSTA=$(curl -sS --connect-timeout 5 --max-time 10 "$URL/rest/v1/rpc/sol_copia_estado" -H "apikey: $CHAVE") || RESPOSTA=""
  # número = horas; "nunca" = função respondeu e não há marca; vazio = não é a resposta esperada
  HORAS=$(jq -r 'if type == "object" and has("horas") then (if .horas == null then "nunca" elif (.horas | type) == "number" then .horas else empty end) else empty end' <<< "$RESPOSTA" 2> /dev/null)
  [ -n "$HORAS" ] && break
  [ "$n" = 3 ] || sleep 20
done

[ -n "$HORAS" ] || falha "Cópia de segurança: não consegui saber se está em dia (o banco SolverONE Central não respondeu como esperado)."
[ "$HORAS" != nunca ] || falha "Cópia de segurança: nunca houve uma rodada completa marcada."
jq -en --argjson h "$HORAS" '$h >= 0' > /dev/null || falha "Cópia de segurança: a marca está no futuro ($HORAS horas), não dá para confiar nela."
jq -en --argjson h "$HORAS" --argjson l "$LIMITE" '$h < $l' > /dev/null || falha "Cópia de segurança parada há $HORAS horas."
echo "Cópia de segurança em dia: última conferência completa há $HORAS hora(s)."
