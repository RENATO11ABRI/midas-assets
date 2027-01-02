# Painel por níveis

Actualizado a 2 Jan 2027, pela Frente 01, depois da auditoria operacional que abriu as falhas N-48 a N-60, e do ensaio de volume (N-61, N-62) e das revisões seguintes (N-63 a N-81). Estão corrigidas na v59, e a N-60 está aplicada na base oficial; os níveis só mudam quando a Frente 02 confirmar.

Níveis: 0 por desenvolver · 1 código · 2 funciona na demonstração · 3 integrado com a base de testes · 4 validado entre sessões e perfis · 5 validado para produção · 6 publicado.
Os níveis 4 e 5 são os que a Frente 02 validou; provas de cada função na secção «Nível 5» de `qualidade/TESTES.md`.
**21 das 44 funções estão em validação pendente: tiveram falhas novas e só voltam ao nível 5 depois de corrigidas e testadas de novo.** Das outras, 17 estão no nível 5 com a v58 (16 com a v57 publicada) e 6 no nível 4 (7 com a v57). A classificação é da Frente 02. Nenhuma está no nível 6. O sistema não está pronto para estudantes reais.

| N.º | Funcionalidade | Nível | O que falta para subir |
|---|---|---|---|
| 1 | Matrículas e fichas | Validação pendente | Corrigir e testar de novo N-53, N-54, N-55 |
| 2 | Estudantes: pesquisa, ficha, histórico | Validação pendente | Corrigir e testar de novo N-53 |
| 3 | Cursos | 4 | Corrigir e testar N-48 e N-49; preços de sete cursos curtos (Director) |
| 4 | Registo de pagamentos | Validação pendente | Corrigir e testar de novo N-51, N-52, N-60, N-77 |
| 5 | Confirmação pela Direcção | 5 | Entrada em funcionamento com dados reais |
| 6 | Talão provisório e recibo definitivo | 5 | Entrada em funcionamento com dados reais |
| 7 | Anulação com motivo | 5 | Entrada em funcionamento com dados reais |
| 8 | Recusa de pagamentos repetidos | 5 | Entrada em funcionamento com dados reais |
| 9 | Fecho de caixa por unidade | Validação pendente | Corrigir e testar de novo N-51, N-77 |
| 10 | Tabela de preços, bolsas e descontos | Validação pendente | Corrigir e testar de novo N-52, N-60 |
| 11 | Permissões por perfil e por unidade | Validação pendente | Corrigir e testar de novo N-50, N-57, N-77 |
| 12 | Entrada da equipa e gestão de contas | Validação pendente | Corrigir e testar de novo N-59 |
| 13 | Entrada do estudante com número e senha | Validação pendente | Corrigir e testar de novo N-59 |
| 14 | Passagem de módulo | Validação pendente | Corrigir e testar de novo N-48 |
| 15 | Transferência entre unidades | 5 | Entrada em funcionamento com dados reais |
| 16 | Listas em PDF, Word e Excel, e resumo semanal | 5 | Entrada em funcionamento com dados reais |
| 17 | Turmas e delegado | Validação pendente | Corrigir e testar de novo N-48 |
| 18 | Notas e publicação | Validação pendente | Corrigir e testar de novo N-67, N-70, N-71, N-75, N-76 |
| 19 | Presenças de aula | Validação pendente | Corrigir e testar de novo N-66, N-67, N-70, N-74, N-75, N-76 |
| 20 | Programa de indicação | 5 | Entrada em funcionamento com dados reais |
| 21 | Inventário | 5 | Entrada em funcionamento com dados reais |
| 22 | Conta do estudante com os oito valores | Validação pendente | Corrigir e testar de novo N-48 |
| 23 | Devedores e dívida vencida | Validação pendente | Corrigir e testar de novo N-48 e N-81 |
| 24 | Devoluções e despesas | 5 | Entrada em funcionamento com dados reais |
| 25 | Reimpressão numerada e comprovativos | 5 | Entrada em funcionamento com dados reais |
| 26 | Portal do estudante (consulta) | Validação pendente | Corrigir e testar de novo N-48 |
| 27 | Estágios e escalas | Validação pendente | Corrigir e testar de novo N-56, N-57 |
| 28 | Aulas práticas mês a mês | 4 | Meses de práticas por módulo (Director) |
| 29 | Suspensão automática aos dois meses | Validação pendente | Corrigir e testar de novo N-48 |
| 30 | Documentos e avisos | 5 | Entrada em funcionamento com dados reais |
| 31 | Importação de estudantes e pagamentos | 4 | Corrigir e testar N-58 e N-79; ler um ficheiro verdadeiro, só com autorização |
| 32 | Cópia interna e reposição | Validação pendente | Corrigir e testar de novo N-80 |
| 33 | Fim de sessão aos 15 minutos e histórico de acessos | 5 na v58 (4 na v57) | Publicar a v58, com ordem do Director |
| 34 | Relatórios financeiros por período | Validação pendente | Corrigir e testar de novo N-48; N-78 no Painel |
| 35 | Alertas para a Direcção | 5 | Entrada em funcionamento com dados reais |
| 36 | Contactos e mensagens WhatsApp (CRM) | 4 | Abrir uma conversa no WhatsApp verdadeiro |
| 37 | Cópia externa cifrada | 4 | Observar a primeira cópia automática |
| 38 | Numeração anual por documento | 5 | Entrada em funcionamento com dados reais |
| 39 | Importação das outras oito categorias | 4 | Ler ficheiros verdadeiros, só com autorização |
| 40 | Professores e funcionários | 5 | Entrada em funcionamento com dados reais |
| 41 | Horários | Validação pendente | Corrigir e testar de novo N-48 |
| 42 | Calendário académico | 5 | Entrada em funcionamento com dados reais |
| 43 | Disciplinas (cadastro próprio) | Validação pendente | Corrigir e testar de novo N-48 |
| 44 | Identidade visual com o logótipo original | 5 | Entrada em funcionamento com dados reais |

## Contagem

| Nível | Funcionalidades |
|---|---|
| 5 — validadas para produção, na v58 | 17 |
| 4 — validadas entre sessões e perfis, na v58 | 6 |
| Validação pendente — com falha nova | 21 |
| 3 — ligadas à base de testes | 0 |
| 2 — só na demonstração | 0 |
| 1 — código incompleto | 0 |
| 0 — por desenvolver | 0 |
| **Total** | **44** |

A lista agrupa o que um utilizador reconhece como uma função. Não é uma percentagem de conclusão.
