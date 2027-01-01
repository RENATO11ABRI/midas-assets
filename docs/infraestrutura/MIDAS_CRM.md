# MIDAS-INF-002 — Dependências do `midas-crm`

Verificado a 1 Jan 2027, só leitura. **A pausa continua pendente.** Nada foi pausado nem apagado.

O que é: base criada a 9 Dez 2026 para receber os relatórios diários das Secretarias com fotografias, lançar os movimentos de caixa e
conciliar extractos bancários. Tem uma função, `processamento`, feita para ser chamada por uma tarefa do Claude.

| Onde se procurou | Resultado |
|---|---|
| Repositórios da conta no GitHub (pesquisa de código, ramo principal de cada um) | Nenhuma referência |
| Todos os ramos do MIDAS OS | Só na documentação |
| Sites Lovable editados depois de 9 Dez 2026 (portal e Midas Saúde Edu): formulários e captação de candidatos | Nenhuma referência |
| Vercel | Um só projecto, o MIDAS OS, que não a usa |
| Tarefas agendadas do Claude na nuvem | Nenhuma a refere. A análise semanal de relatórios lê uma pasta do computador |
| Registos de actividade das últimas 24 horas | Nenhum |
| Estado | O painel diz activa, mas a base não respondeu a duas leituras (tempo esgotado) |

A falta de actividade recente não prova que não haja dependências. O conteúdo da base não pôde ser lido.

## O que falta confirmar

1. **Secretarias:** alguma envia o relatório diário com fotografia por uma página própria, fora do WhatsApp?
2. **Computador:** existe o ficheiro `%USERPROFILE%\.midas\processamento.key` em algum computador do Director, e uma tarefa local do Claude que o use?

Duas respostas «não» permitem pausar. A pausa preserva os dados e desfaz-se com «Resume project»; libertaria o lugar para `midas-staging`.
Até lá, os testes correm na base local (`supabase/staging/local/`), que não depende desta decisão.
