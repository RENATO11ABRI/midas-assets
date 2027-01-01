# Os 46 ramos do repositório — análise de 1 Jan 2027

Nenhum ramo foi apagado nem alterado. Comparação feita ficheiro a ficheiro contra o `main`.

| Grupo | O que significa | Quantos |
|---|---|---|
| A | Versão publicada (`main`) | 1 |
| B | Trabalho novo, a fundir no `main` no fim | 1 |
| C | Ramo antigo marcado como principal | 1 |
| D | Já está no `main` — pode arquivar-se sem perder nada | 40 |
| E | Tem algo que não está no `main` — rever | 1 |
| F | Outros projectos guardados neste repositório | 2 |

## Lista completa

| Ramo | Último trabalho | Grupo | Nota |
|---|---|---|---|
| `main` | 2027-01-01 | A | Versão publicada |
| `claude/estagios-portal` | 2027-01-01 | B | Trabalho novo por fundir (estágios, portal, regras, segurança) |
| `claude/loving-bohr-gV34q` | 2027-01-01 | C | Ramo antigo marcado como principal no GitHub; nada que falte no main |
| `claude/backups-automaticos` | 2026-06-12 | D | Passo intermédio de fix-jwt-sessao (já no main) |
| `claude/correcoes-auditoria` | 2026-12-16 | D | Totalmente contido no main |
| `claude/correcoes-revisao` | 2026-06-12 | D | Passo intermédio de fix-jwt-sessao (já no main) |
| `claude/devedores` | 2026-06-12 | D | Passo intermédio de fix-jwt-sessao (já no main) |
| `claude/escala-paginada` | 2026-06-10 | D | Totalmente contido no main |
| `claude/falhas-sync` | 2026-06-12 | D | Passo intermédio de fix-jwt-sessao (já no main) |
| `claude/fecho-detalhes` | 2026-06-10 | D | Totalmente contido no main |
| `claude/fecho-diario-bloqueio` | 2026-06-10 | D | Totalmente contido no main |
| `claude/fix-aparencia` | 2026-06-10 | D | Totalmente contido no main |
| `claude/fix-jwt-sessao` | 2026-06-13 | D | Conteúdo idêntico ao main de 13 Jun 2026 |
| `claude/fix-jwt-sync` | 2026-06-10 | D | Totalmente contido no main |
| `claude/fix-perda-dados` | 2026-06-14 | D | Totalmente contido no main |
| `claude/lucid-goodall-8jvnjw` | 2026-12-10 | D | Totalmente contido no main |
| `claude/marca-dashboard` | 2026-06-10 | D | Totalmente contido no main |
| `claude/midas-estagios-aptidao` | 2026-06-10 | D | Totalmente contido no main |
| `claude/midas-v2` | 2026-06-10 | D | Totalmente contido no main |
| `claude/moeda-kwanza` | 2026-06-11 | D | Passo intermédio de fix-jwt-sessao (já no main) |
| `claude/pdf-fecho-relatorios` | 2026-06-11 | D | Passo intermédio de fix-jwt-sessao (já no main) |
| `claude/polimento-analise` | 2026-07-07 | D | Totalmente contido no main |
| `claude/print-iframe` | 2026-06-11 | D | Passo intermédio de fix-jwt-sessao (já no main) |
| `claude/print-window-fix` | 2026-06-11 | D | Passo intermédio de fix-jwt-sessao (já no main) |
| `claude/project-thread-6k683c` | 2026-12-10 | D | Totalmente contido no main |
| `claude/recibo-multi-emolumento` | 2026-06-10 | D | Totalmente contido no main |
| `claude/recibo-pdf` | 2026-06-11 | D | Passo intermédio de fix-jwt-sessao (já no main) |
| `claude/redesign-premium` | 2026-06-10 | D | Totalmente contido no main |
| `claude/resiliencia-dados` | 2026-06-29 | D | Totalmente contido no main |
| `claude/sw-bump` | 2026-06-10 | D | Totalmente contido no main |
| `claude/turmas` | 2026-06-11 | D | Totalmente contido no main |
| `claude/unificar-pag-recibo` | 2026-06-10 | D | Totalmente contido no main |
| `claude/vaga1-seguranca` | 2026-06-11 | D | Passo intermédio de fix-jwt-sessao (já no main) |
| `claude/vaga3-calculos` | 2026-06-11 | D | Passo intermédio de fix-jwt-sessao (já no main) |
| `claude/vaga4-ux-modal` | 2026-06-12 | D | Passo intermédio de fix-jwt-sessao (já no main) |
| `claude/vagaA-dinheiro` | 2026-06-12 | D | Passo intermédio de fix-jwt-sessao (já no main) |
| `claude/vagaB-lixo` | 2026-06-12 | D | Passo intermédio de fix-jwt-sessao (já no main) |
| `claude/vagaB-multiuser` | 2026-06-12 | D | Passo intermédio de fix-jwt-sessao (já no main) |
| `claude/vagaC-cobranca` | 2026-06-12 | D | Passo intermédio de fix-jwt-sessao (já no main) |
| `claude/vagaE-perf` | 2026-06-12 | D | Passo intermédio de fix-jwt-sessao (já no main) |
| `claude/vagaE-refactor` | 2026-06-12 | D | Passo intermédio de fix-jwt-sessao (já no main) |
| `claude/wave2-dados-locais` | 2026-06-11 | D | Passo intermédio de fix-jwt-sessao (já no main) |
| `claude/wave2-sync` | 2026-06-11 | D | Passo intermédio de fix-jwt-sessao (já no main) |
| `claude/fix-recibo-impressao` | 2026-06-11 | E | 1 correcção de impressão de recibo (Jun 2026) que não entrou no main; rever antes de aproveitar |
| `claude/fotos-facebook` | 2026-12-31 | F | Outro projecto: 78 imagens de publicações do Facebook (26 MB) |
| `claude/nursing-training-program-angola-pv0tu2` | 2026-10-07 | F | Outro projecto: programa e portal da turma NOV-A e gerador de fascículos (25 ficheiros) |

## Como se verificou
- Grupo D: ou o ramo não tem nenhum commit que falte no `main`, ou é antepassado de `claude/fix-jwt-sessao`, cujo conteúdo é igual, ficheiro a ficheiro, ao `main` de 13 Jun 2026 (commit `02d946a`).
- `claude/loving-bohr-gV34q`: todos os 41 ficheiros existem no `main` com o mesmo conteúdo (incluindo `escola.html`).

## Proposta de consolidação (por fazer, depende da Direcção)
1. Mudar o ramo principal no GitHub para `main` (só o dono consegue: Settings → General → Default branch).
2. Fundir `claude/estagios-portal` no `main` quando a Direcção autorizar a publicação.
3. Arquivar os ramos do grupo D com uma etiqueta (`arquivo/<nome>`) antes de qualquer limpeza; só apagar com autorização.
4. Mover os ramos do grupo F para um repositório próprio e PRIVADO. Atenção: `claude/nursing-training-program-angola-pv0tu2` tem uma página de portal da turma NOV-A com notas e propinas cifradas por código, num repositório público. Não foi verificado linha a linha que nenhum nome esteja legível; deve ser revisto antes de continuar público.
5. `claude/fix-recibo-impressao`: comparar a correcção com a impressão actual do recibo e aproveitar só se ainda fizer falta.
