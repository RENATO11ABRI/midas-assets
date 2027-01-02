# Inventário funcional do MIDAS OS (MIDAS-REL-020)

Auditoria de leitura à **v59** (`dc86397`, o código publicado em `midas26.com`), a 2 Jan 2027, pedida pelo Director às 12h08. Nenhum menu, ecrã ou regra foi alterado.

**Como se fez**
- Leitura do código dos ecrãs (`js/`), das migrações 001 a 019 e das funções do servidor.
- Percurso automático da demonstração, com dados fictícios, por sete perfis internos e pelo portal do estudante: **0 erros de página**.
- `node --test test/*.test.js`: **177 de 177**.
- Os níveis vêm da classificação da Frente 02 (`../PAINEL_POR_NIVEIS.md`, `../qualidade/TESTES.md`). Esta auditoria não repetiu os ensaios com a base de dados nem entrou na base oficial. Onde discorda do nível, di-lo na secção 2.

Níveis: 0 por desenvolver · 1 código · 2 demonstração · 3 ligado à base de testes · 4 validado entre sessões e perfis · 5 validado para produção · 6 publicado e confirmado em funcionamento.

## 1. Dimensão

| O quê | Quantidade | Onde se vê |
|---|---|---|
| Menus | 17 | `js/app.js`, `index.html` |
| Submenus (separadores) | 44 | Académico 12, Operação 10, Finanças 8, Configurações 8, CRM 4, MIDAS 2026 2 |
| Ecrãs da Direcção | 55 | 11 menus simples e 44 submenus |
| Páginas fora do painel | 4 em uso | `portal.html`, `inscricao.html`, `escola.html`, `verificar.html` |
| Perfis | 9 | 8 internos e o estudante |
| Relatórios | 16 tipos, mais 12 listas | Relatórios; Operação › Listas e relatórios |

| Perfil | Menus | Ecrãs percorridos na demonstração |
|---|---|---|
| Director-Geral | 17 | 51, mais Auditoria e três separadores do CRM, vistos à parte ou no código |
| Directora Administrativa | 17 | 50 |
| Secretaria | 14 | 30 |
| Coordenador | 4 | 13 |
| Coordenador de estágios | 1 | 5 |
| Professor | 1 | 3 |
| Delegado | 1 | 2 |
| Financeiro | 9 | Não percorrido: a demonstração não tem esta conta; lido no código |
| Estudante | Portal | 7 blocos |

## 2. As 44 funções, por nível

**Classificação em vigor: 38 no nível 5, 6 no nível 4, nenhuma no nível 6.** «Nível 5» quer dizer que passou na réplica e pela internet com perfis fictícios. Não quer dizer que já foi usada no Midas.

**Revisão aceite pela Frente 02 a 2 Jan e corrigida por ela às 13h15 (`docs/qualidade/TESTES.md`, PR 109); a Frente 01 fecha o número no relatório único.** A regra do Director de 1 Jan (18h04) diz que uma função com falha nova sai do nível 5. O teste dele à v59 encontrou falhas em três funções que o painel ainda dá no 5. Esta auditoria e a Frente 02 encontraram mais três, na base de dados, e a N-93 (ano errado nos documentos emitidos em 2027) baixa outras três. Até as correcções serem validadas e publicadas, a conta é **29 no nível 5 e 15 no nível 4**. Na versão nova (PR 110), 38 passam na réplica, mas nenhuma se declara no nível 5 antes da passagem pela Internet.

| N.º | Função | Painel | Proposta | Porquê |
|---|---|---|---|---|
| 1 | Matrículas e fichas | 5 | 4 | N-87: aceita a inscrição abaixo de 17.500 Kz sem aviso |
| 2 | Estudantes | 5 | 4 | N-88: diz «eliminado» à Secretaria quando a base recusou |
| 4 | Registo de pagamentos | 5 | 4 | N-86: recebe dinheiro sem forma de pagamento |
| 20 | Programa de indicação | 5 | 4 | Por pedido directo, a Secretaria muda o bónus por pagar de 10.000 para 90.000 Kz; o mesmo indicado entra duas vezes (Frente 02, na réplica). Corrigido na 022, por aplicar |
| 21 | Inventário | 5 | 4 | Por pedido directo, a Secretaria altera e elimina movimentos; a base aceita uma saída maior do que o stock (Frente 02, na réplica). Corrigido na 022, por aplicar |
| 6 | Talão e recibo | 5 | 4 | N-93: mostrava o ano anterior |
| 16 | Listas e resumo semanal | 5 | 4 | N-93: mostravam o ano anterior |
| 30 | Documentos e avisos | 5 | 4 | N-93: mostravam o ano anterior |
| 24 | Devoluções e despesas | 5 | 4 | AUD-05: despesas mudam com o dia fechado. Corrigido na 022, por aplicar |

Evidência por função: o ecrã, o que toca na base e o código do ensaio da Frente 02 (`../qualidade/TESTES.md`).

| N.º | Função | Nível | Onde está | Liga a | Evidência |
|---|---|---|---|---|---|
| 1 | Matrículas e fichas | 5 → 4 | Nova matrícula | `estudantes`, `pagamentos` | NAV-01, N-53 a N-55. Falha nova: N-87 |
| 2 | Estudantes | 5 → 4 | Estudantes | `estudantes`, `lixo` | NAV-06 a NAV-08, NAV-12. Falha nova: N-88 |
| 3 | Cursos | 4 | Cursos | `cursos` | Os preços dos cursos curtos já não faltam (Director, 11h43); N-90 por publicar |
| 4 | Registo de pagamentos | 5 → 4 | Recibos, Pagamentos | `pagamentos` | `testes-precos-base.mjs`, 12 de 12. Falha nova: N-86 |
| 5 | Confirmação pela Direcção | 5 | Académico › Confirmar | `pagamentos`, `guarda_confirmacao` | D1-14, D7-04, NAV-05 |
| 6 | Talão e recibo | 5 → 4 | Recibos; `verificar.html` | `pagamentos`, `numeracao` | D7-15, NAV-02 |
| 7 | Anulação com motivo | 5 | Finanças › Pagamentos e anulações | `pagamentos` | D2-11, REC-02 |
| 8 | Recusa de repetidos | 5 | Ao registar pagamento | `valida_pagamento` | D1-06 a D1-08, HUM-05, RED-01 |
| 9 | Fecho por unidade | 5 | Fecho de Caixa | `fechos`, `guarda_fecho` | N-51, NAV-00, semana completa, `testes-fecho.mjs` |
| 10 | Preços, bolsas, descontos | 5 | Finanças › Preços | `registos` (preco), `cursos` | `testes-precos-base.mjs`, 12 de 12 |
| 11 | Permissões | 5 | Todo o sistema | Regras de acesso da base | N-50, NAV-07, CTA-02, CTA-03, CTA-06 |
| 12 | Contas da equipa | 5 | Configurações › Utilizadores | `perfis`, `admin-users` | CTA-01 a CTA-07, REL-01 a REL-04 |
| 13 | Entrada do estudante | 5 | `portal.html` | `midas-acesso` | NAV-09, NAV-10, portal 13 de 13. Falta o telemóvel físico |
| 14 | Passagem de módulo | 5 | Operação | `estudantes` | MOD-01, MOD-02 |
| 15 | Transferências | 5 | Operação | `transferencias` | D5-08, NAV-11 |
| 16 | Listas e resumo semanal | 5 → 4 | Operação | `resumos_semanais` | NAV-13, NAV-14 |
| 17 | Turmas e delegado | 5 | Académico › Turmas | `registos` (turma) | TUR-01 a TUR-05, DEL-01 a DEL-03 |
| 18 | Notas e publicação | 5 | Académico › Notas | `registos` (nota) | NOT-01 a NOT-04, N-67, N-68 |
| 19 | Presenças de aula | 5 | Académico › Presenças | `registos` (presenca), `acesso_aulas` | PRS-01, PRS-02, N-66, N-75 |
| 20 | Programa de indicação | 5 → 4 | Finanças › Indicações | `registos` (indicacao) | D6-02, IND-01, IND-02 |
| 21 | Inventário | 5 → 4 | Finanças › Stock | `registos` (stock) | D6-04, D6-06, INV-01 a INV-03 |
| 22 | Conta do estudante | 5 | Ficha; portal | calculado | CON-01 a CON-07, REL-05 |
| 23 | Devedores | 5 | Devedores | calculado | `testes-devedores.mjs`, 18 de 18 |
| 24 | Devoluções e despesas | 5 → 4 | Finanças | `registos` | D6-01, D6-03, DSP-01 a DSP-03, DEV-01 a DEV-04. Limites: AUD-04, AUD-05 |
| 25 | Reimpressão e comprovativos | 5 | Recibo | `impressoes`, ficheiros | D1-09, NAV-03, NAV-04 |
| 26 | Portal (consulta) | 5 | `portal.html` | `midas-acesso` | NAV-10B, CON-03, CON-04 |
| 27 | Estágios e escalas | 5 | Académico | `registos`, `estagios` | `testes-precos-base.mjs`, EST-01 a EST-05, ESC-01 a ESC-04 |
| 28 | Aulas práticas mês a mês | 4 | Académico | `registos` (pratica) | Faltam os meses por módulo (Director) |
| 29 | Suspensão aos dois meses | 5 | Académico › Situação | calculado | SUS-01 a SUS-06 |
| 30 | Documentos e avisos | 5 → 4 | Académico | `registos` | DOC-01 a DOC-04, AVI-01 a AVI-06 |
| 31 | Importação de estudantes | 4 | Importar Excel | `gravar_lote` | IMP-10, IMP-12, IMP-13. Falta um ficheiro verdadeiro |
| 32 | Cópia interna e reposição | 5 | Configurações › Dados | `copias` | REP-01, reposição de 13.052 linhas |
| 33 | Fim de sessão e acessos | 5 | Automático; Finanças › Acessos | `registos` (acesso) | SEG-01 a SEG-07, SES-01, SAI-01 a SAI-04 |
| 34 | Relatórios por período | 5 | Relatórios | leitura | REL, N-78, totais iguais à base |
| 35 | Alertas | 5 | Operação › Alertas | calculado | ALE-01 a ALE-03, D2-01 |
| 36 | CRM | 4 | CRM WhatsApp; pré-matrícula | `leads`, `mensagens`, `lead-submit` | CRM-01 a CRM-05. Falta o WhatsApp verdadeiro; ver AUD-07 |
| 37 | Cópia externa | 4 | `midas-copias` | GitHub | Horário automático falhou a 2 Jan |
| 38 | Numeração anual | 5 | Automática | `numeracao`, `atribui_numero` | D1-04, D7-15, NAV-02. Contabilista por rever |
| 39 | Importar outras oito categorias | 4 | Importar Excel | `gravar_lote` | IMP-11, IMP-14 a IMP-19. Faltam ficheiros verdadeiros |
| 40 | Professores e funcionários | 5 | Operação › Professores | `registos` (pessoal) | OPE-01, IMP-18, IMP-19 |
| 41 | Horários | 5 | Operação | `registos` (horario) | OPE-03, OPE-04 |
| 42 | Calendário | 5 | Operação | `registos` (calendario) | OPE-05 a OPE-07 |
| 43 | Disciplinas | 5 | Operação | `registos` (disciplina) | OPE-02 |
| 44 | Identidade visual | 5 | Todo o sistema | — | aspecto aprovado pelo Director, 1 Jan, 15h30 |

**Nenhuma está no nível 6.** A v59 está publicada, mas a base oficial tem 0 estudantes e 0 pagamentos: falta a prova com trabalho real, que é o piloto.

## 3. Menus, botões e formulários

«Secretaria» vê só a sua unidade. Botões lidos nos ecrãs da demonstração.

| Menu | O que se faz lá (botões e formulários) | Perfis |
|---|---|---|
| Painel Principal | Nova Matrícula, Emitir Recibo, Relatórios, Ver todos. Indicadores e gráficos | Direcção, Secretaria, Financeiro |
| Nova Matrícula | Formulário com 26 campos; Gerar matrícula, Carregar fotografia, Ficha, Limpar | Direcção, Secretaria |
| Recibos | Emitir recibo ou registar pagamento, Ver, Imprimir | Direcção, Secretaria, Financeiro |
| Estudantes | Pesquisa; Ver, Pagar, Editar, Eliminar, CSV, PDF | Direcção, Secretaria |
| Turmas | Listas com filtros; CSV e impressão da lista | Direcção, Secretaria, Coordenador |
| Cursos | Novo, Editar, Eliminar, CSV (a Secretaria e o Coordenador só consultam) | Direcção, Secretaria, Coordenador |
| Pagamentos | Registar, Recibo, Anular, CSV, PDF; seis filtros | Direcção, Secretaria, Financeiro |
| Devedores | Ver, Pagar, WhatsApp, CSV | Direcção, Secretaria, Financeiro |
| Fecho de Caixa | Imprimir, PDF; **Guardar fecho só a Direcção**; Eliminar só o Director-Geral | Direcção, Secretaria, Financeiro |
| MIDAS 2026 | Estágios (mapa, CSV, colocar); Aptidão para Defesa (critérios, ver) | Direcção |
| CRM WhatsApp | Leads, Funil (10 estados), Mensagens, Dashboard; importar contactos; abrir o WhatsApp; converter em matrícula | Direcção, Secretaria |
| Relatórios | 16 tipos em PDF, Word, Excel e CSV | Direcção, Financeiro |
| Importar Excel | Modelo oficial, pré-visualizar, importar, anular lote; 10 categorias | Direcção, Secretaria |
| Configurações | Instituição (18 campos), Aparência, Emolumentos, Listas, Conta, Utilizadores, Auditoria, Dados | Direcção (Utilizadores e Auditoria: só o Director-Geral) |

| Académico | Botões | Quem escreve |
|---|---|---|
| Confirmar pagamentos | Confirmar; Ligar ou desligar a confirmação obrigatória | Direcção |
| Turmas | Criar, Editar, Remover | Direcção, Secretaria, Coordenador |
| Situação | Lembrar, Avisar (WhatsApp) | Direcção, Secretaria |
| Estágios | Hospital: novo, editar, remover. Colocar estudante, Estado e nota, Lista para o hospital | Direcção |
| Escalas | Nova, Editar, Remover | Direcção |
| Presenças | Guardar | Aula: Direcção e delegado. Estágio: Direcção e coordenadores |
| Aulas práticas | Registar | Direcção e coordenadores |
| Notas e provas | Abrir pauta, Guardar; Publicar e Marcar prova | Notas: Direcção e professor. Publicar e provas: Direcção |
| Documentos | Novo documento, mudar estado | Direcção, Secretaria |
| Avisos · Excepções · Regras e preços | Criar, editar, guardar | Direcção |

| Finanças | Botões | Quem escreve |
|---|---|---|
| Caixa | Exportar; entradas, saídas e por confirmar | Consulta |
| Pagamentos e anulações | Ver, Anular | Direcção, Secretaria |
| Despesas | Registar despesa | Direcção, Secretaria, Financeiro |
| Devoluções | Autorizar devolução | Direcção |
| Indicações | Registar; Marcar como pago | Registar: Direcção e Secretaria. Pagar: Direcção |
| Stock | Novo artigo, Entrada ou saída | Direcção, Secretaria |
| Preços | Definir, Mudar, Novo preço, Bolsa, Meses por módulo, Simular, Histórico | Direcção (os outros consultam) |
| Acessos | Consulta | Direcção |

| Operação | Botões | Quem escreve |
|---|---|---|
| Alertas · Resumo semanal | Abrir; criar o da semana passada, PDF, Word, Excel | Direcção |
| Listas e relatórios | 12 listas em PDF, Word, Excel | Consulta, conforme o perfil |
| Disciplinas · Horários | Criar, editar, remover | Direcção, Secretaria, Coordenador |
| Professores · Calendário | Criar, editar, remover | Direcção |
| Passagem de módulo | Passar, um estudante de cada vez | Direcção |
| Transferências | Pedir; decidir | Pedir: Secretaria. Decidir: Direcção |
| Entrada dos estudantes | Activar e redefinir a senha | Direcção, Secretaria |

Portal do estudante (só consulta): Pagamentos, Estágio, Aulas práticas, Notas e provas, Documentos, Avisos, Os meus dados.

## 4. O que já é automático

| Automatização | Onde | Nível |
|---|---|---|
| Número de matrícula, talão, recibo, fecho, declaração e estágio | Base (`atribui_numero`) | 5 |
| Recusa de pagamento repetido, de dia fechado e acima da tabela | Base (`valida_pagamento`, `confere_preco`) | 5 |
| Pagamento novo nasce por confirmar | Base (`guarda_confirmacao`) | 5 |
| Fecho recusado com pagamentos por confirmar ou total diferente | Base (`guarda_fecho`) | 5 |
| Multa depois do dia 10; bloqueio aos dois meses | `js/cobranca.js`, `js/regras.js` | 5 |
| Nova matrícula e pagamento bloqueados com o caixa de ontem aberto | `js/views.js:988` | 5 |
| Registo de quem mudou o quê | Base (`fn_auditoria`, 13 tabelas) | 5 |
| Contacto passa a «Matriculado» ao converter | `js/app.js:857` | 4 |
| Resumo semanal e alertas | `js/operacao.js` | 5 |
| Cópia interna às 03h15 | Base | 5 |
| Cópia externa | `midas-copias` | 4: só a pedido; o horário não arrancou |
| Mudar o nome de um curso, turma ou unidade actualiza tudo | Base (017) | 5 |

## 5. Ligações à base de dados

Tabelas: `estudantes`, `pagamentos`, `fechos`, `cursos`, `emolumentos`, `estagios`, `registos`, `leads`, `mensagens`, `configuracoes`, `unidades`, `perfis`, `transferencias`, `impressoes`, `resumos_semanais`, `numeracao`, `contadores`, `lixo`, `auditoria`. Funções do servidor: `admin-users`, `midas-acesso`, `lead-submit`, `verificar`, `qr`, `copia-ficheiros`.

A tabela `registos` guarda 24 tipos de informação diferentes, entre eles turmas, notas, presenças, despesas, stock, documentos e preços (`js/academico-data.js:17`). Funciona, mas é a razão de várias ligações entre áreas ainda serem por nome e não por identificador.
