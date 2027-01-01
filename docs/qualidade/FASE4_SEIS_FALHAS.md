# Fase 4 — As seis falhas da auditoria

1 Jan 2027. Ramo `fase6/seis-falhas`, feito por cima da integração v52 (`55a99aa`). **Não está em `main` nem no ramo de integração**: a Frente 01 é que o junta.
Nada foi aplicado na base oficial nem no `midas-staging`.

## Resultado

| Falha | Antes | Agora | Nível |
|---|---|---|---|
| AN-20 Aulas práticas | Um mês pago libertava todos | Cada pagamento leva estudante, curso, módulo e mês. Mês repetido, meio mês e mês a mais são recusados, também na base. Meses por curso e módulo definidos pelo Director no ecrã | 4 |
| CX-03 Fecho por unidade | Fechar o dia parava as três unidades | Cada unidade fecha com responsável, hora, valor contado e conferência. A reabertura exige motivo e guarda o fecho antigo | 4 |
| RC-16 Bónus e despesas | O bónus não saía do saldo | 5.800.000 − 200.000 = 5.600.000 Kz em painel, relatório, caixa, fechos, base e exportação. Um só bónus por inscrição, aprovado antes de pago, com comprovativo | 4 |
| AN-21 Passagem de módulo | Sem ecrã colectivo nem protecção | Individual e por turma, excepção com motivo, histórico que não se apaga, uma só passagem se duas pessoas carregarem ao mesmo tempo | 4 |
| POR-01 Entrada do estudante | Sem entrada real | Número e senha provisória, BI, senha própria, recuperação, bloqueio aos 5 BI errados, 15 minutos, desactivação | 4 em laboratório |
| PERF-10000 | Situação: 3,6 s | 10.000 estudantes e 50.000 pagamentos: pior ecrã 2,0 s; Situação 0,1 s. A entrada, só uma vez por sessão, demora 5,2 s | 4 |

Nível 4 é atribuído por quem fez o trabalho. A confirmação cabe à Frente 02.

## Testes

- 198 testes com base de dados e sessões reais: 138 da auditoria e 60 novos ou refeitos. Todos passam. `node --test`: 157 de 157.
- Os antigos AN-21 e POR-01 foram substituídos: procuravam um ecrã antigo e uma conta que não existia. Os novos fazem a operação completa.
- Ajustaram-se guiões à numeração da v42 (talão até confirmar, recibo depois) e a dados de teste impossíveis. Nenhum critério foi aliviado.
- Base usada: PostgreSQL 16, PostgREST e o serviço de entrada do Supabase (GoTrue), locais, com dados fictícios.

## Dia completo de três Secretarias

| | Kz |
|---|---:|
| Entradas confirmadas | 414.000 |
| Despesas | 9.000 |
| Bónus | 30.000 |
| Saldo esperado, base, painel, relatório e fechos | 375.000 |
| Diferença | **0** |

Transferências internas (150.000 Kz): registadas, sem contar como receita nem como despesa.

## Para a Frente 01 juntar

- Migração `012_seis_falhas.sql`, depois da 011; reversão `reverter/012_reverter.sql` (255 → 270 → 255 objectos, estado idêntico; reaplicar dá o mesmo).
- A 012 **redefine** `guarda_fecho`, `valida_pagamento`, `caixa_fechado`, `pode_escrever_registo`, `portal_dados` e a política `p_registos_read`. Uma migração posterior que lhes mexa tem de partir destas versões.
- `acesso_turma` (012) substitui `acesso_aulas` no ecrã do delegado: as práticas passam a ser pelo mês pago. Ecrã e base deram a mesma resposta em 96 de 96 casos.
- Publicar também as funções `admin-users` e `midas-acesso` deste ramo.
- Retirado de Operação o separador «Passagem de módulo»: fica só o de Académico e Estágios.
- A integração já vai na v55. A junção da v53 à v55 fica por fazer, e os testes repetem-se depois dela.

## Não testado

Telemóveis físicos, Safari e Edge, impressora, código QR em papel, WhatsApp, cópia automática das 03h15, e este ramo no `midas-staging`.

## Falta para produção

1. Frente 01 junta este ramo; Frente 02 valida.
2. Director: desligar «Allow new users to sign up», autorizar 006 a 012 na base oficial e a publicação.
3. Director: meses de práticas por curso e módulo; disciplinas dos módulos 2 e 3; Excel do Zango 2.
4. Cópia recuperável da base antes de aplicar, e ensaio da reposição.
