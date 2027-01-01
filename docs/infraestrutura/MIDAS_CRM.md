# MIDAS-INF-002 — `midas-crm`: dependências e pausa

**Pausada a 1 Jan 2027**, com autorização do Director, sem apagar nada. Estado lido depois da pausa: `INACTIVE`.

O que é: base criada a 9 Dez 2026 para receber os relatórios diários das Secretarias com fotografias, lançar os movimentos de caixa e
conciliar extractos bancários. Tem uma função, `processamento`, feita para ser chamada por uma tarefa do Claude.

| Onde se procurou | Resultado |
|---|---|
| Secretarias | O Director respondeu que nenhuma a usa (1 Jan 2027) |
| Conteúdo da base, antes da pausa | 1 relatório e 1 ficheiro, 8 movimentos, 6 interessados, 2 contas. Último registo e última entrada a 9 Dez 2026, o dia da criação |
| Dentro da base | Sem tarefas agendadas, sem avisos automáticos para fora e sem ligações a outras bases |
| Repositórios no GitHub, sites Lovable editados depois de 9 Dez 2026, Vercel, tarefas do Claude na nuvem | Nenhuma referência |
| Registos de actividade (últimas 24 horas e três dias por amostra) | Nenhum |

**O que não se conseguiu ver:** tarefas guardadas só nos computadores do Director. Se alguma usar esta base, passa a dar erro de ligação.
A base não tem sinais disso: nada entrou depois de 9 de Dezembro.

## Como desfazer

Supabase › `midas-crm` › «Resume project». Volta com os dados e a configuração. O plano gratuito permite-o durante 1 ano após a pausa,
ou seja, até ao fim de Dezembro de 2027. Como o plano só aceita 2 projectos activos, é preciso pausar antes o `midas-staging`.
