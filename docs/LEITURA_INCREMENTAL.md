# Ler só o que mudou (N-85, migração 020)

Estado: a base (020) e o ecrã (`lerMudancas`, em `js/supabase-data.js`) estão prontos e ensaiados em laboratório a 2 de Janeiro de 2027. **Fora da v59.** Nada no midas-staging nem na base oficial. Falta a validação da Frente 02.

## O que a base dá
| Função | Devolve |
|---|---|
| `mudancas_desde(marca)` | A nova `marca`; por tabela, as `linhas` mudadas (`id`, `m`, `r`, `d` = dados) e o resumo do que a pessoa vê (`n`, `sm`, `sr`). Só vêm as tabelas em que houve gravações. `mudou` diz quais (`null` = conferir todas) |
| `ids_visiveis(tabela)` | `[id, mudanca]` do que a pessoa vê agora, pela ordem da leitura inteira. Só quando o resumo não bate certo ou volta a ver-se uma linha antiga (N-91) |

## O que o ecrã faz
O código de referência é a função `leitor` em `supabase/testes/020_leitura.mjs`.

1. Ao entrar, pedir `mudancas_desde(null)` e guardar a marca **antes** de ler as tabelas por páginas, com `select id, dados, mudanca, resumo`.
2. De 90 em 90 segundos, pedir `mudancas_desde(marca)`. Com `completo: true`, voltar ao passo 1.
3. Em cada tabela recebida: com `reler: true` (mais de 1.000 linhas), ler só essa tabela por páginas. Senão, pôr as linhas por `id` na cópia local.
4. Somar na cópia local quantas linhas há, os `m` e os `r`. Se não der `n`, `sm` e `sr`, pedir `ids_visiveis`, tirar o que já não consta e ler por `id` o que falta ou tem outro `m`.
5. Só no fim guardar a marca nova. Se um pedido falhar a meio, a marca fica a antiga e nada se perde.
6. Voltar a aplicar por cima a fila por enviar e as gravações em curso, como hoje (`aplicarOpsNaCache`). Os `m` e `r` guardam-se à parte das fichas, para essas gravações não mexerem nas somas.
7. Professor e delegado não lêem `estudantes`: pedem `lista_turma` só quando `mudou` for `null` ou tiver `estudantes`, `perfis`, `unidades` ou `configuracoes`. A configuração lê-se de novo quando `mudou` for `null` ou a incluir.
8. Se a função não existir na base, ler tudo como hoje.

## Medidas na réplica (9.500 estudantes, 9.499 pagamentos fictícios, sem compressão)
| | Hoje, cada leitura | Com a 020 |
|---|---|---|
| Nada mudou | 7,8 MB | 63 bytes, 2 ms |
| Um estudante mudou | 7,8 MB | 773 bytes, 10 ms |
| Alguém eliminado ou transferido | 7,8 MB | mais cerca de 200 KB por tabela a acertar |

## Ensaio
`020_leitura.mjs`: 4 escritores e 12 leitores de 6 perfis ao mesmo tempo, com transacções lentas e anuladas, eliminações e transferências. 240 comparações na mesma fotografia da base, 0 diferenças. Com a marca errada de propósito, o ensaio falha, como deve. As baterias 006 a 019 dão os mesmos resultados e a reversão repõe a estrutura da 019.

## Ensaio do ecrã (Frente 01, laboratório)
2.300 estudantes e 3.000 pagamentos fictícios, com a Direcção, uma Secretaria e um professor ligados:

- Nada mudou: um só pedido, 64 bytes. Uma ficha mudada: 542 bytes.
- Eliminado, criado, transferido e 2.301 fichas mudadas de uma vez: todos os ecrãs acertam.
- Pedido falhado a meio: a marca fica a antiga e a leitura seguinte apanha tudo.
- Alteração própria por enviar mantém-se; o que o ecrã mexe não entra na cópia; no fim, as nove tabelas são iguais à base.
- Passam os conjuntos de finanças, académico, importação, turmas, menus, sincronização e interrupções. Numa base sem a 020, o sistema lê tudo, como hoje (finanças 27 de 27).

## Limites
- A primeira leitura de cada entrada continua a trazer tudo.
- A réplica não prova o consumo nem a resistência do plano gratuito. Isso mede-se no painel do Supabase depois de o ecrã usar a 020.
