# MIDAS — Acompanhamento central da implementação

> **Documento histórico (fases 1 a 5).** Não descreve o estado actual. Estado actual: `MIDAS_CENTRAL.md`.

Última actualização: 1 Jan 2027, 11h20 (Luanda). Ramo de trabalho: `claude/estagios-portal`.

Estados: 🔴 Bloqueado · 🟠 Em execução · 🟡 Implementado, por testar · 🟢 Testado e validado · 🔵 Dependente da Direcção

Distinção usada na coluna Estado: "escrito" (código ou SQL existe), "aplicado" (está na base ou no ramo),
"testado" (há evidência), "publicado" (está no site em uso). Nada desta fase está publicado no site em uso,
salvo onde se diz.

> **Actualização de 1 Jan 2027 (tarde).** Depois de escrita a tabela abaixo foram aplicadas na base as migrações 001 a 004.
> Onde a tabela disser "por aplicar" para cópias de segurança, funções internas, perfis e unidades, confirmação de
> pagamentos, histórico e tabela `registos`, ler "aplicado e validado": ver `COPIAS_DE_SEGURANCA.md`,
> `VALIDACAO_PERMISSOES.md` e `RAMOS.md`. Continua por fazer tudo o que depende de ecrãs novos, de contas reais ou do dono.

## 1. Os 26 problemas do relatório de 1 Jan 2027

| ID | Problema | Prior. | Estado | Solução | Teste | Evidência |
|---|---|---|---|---|---|---|
| 1 | Qualquer conta com sessão lê todos os estudantes e pagamentos | P0 | 🔵 escrito, por aplicar | `supabase/migracoes/002_seguranca_p0.sql`: leitura por perfil e por unidade | Por fazer, com contas de teste | A aplicação da migração pediu confirmação ao Director e ficou sem resposta |
| 2 | Função dos números de recibo aberta a quem não tem sessão | P0 | 🔵 escrito, por aplicar | 002: `proximo_contador` só com sessão e só para quem regista | Por fazer | Idem |
| 3 | Outras funções internas abertas sem sessão | P0 | 🔵 escrito, por aplicar | 002: retira a execução pública das funções de gatilho e da função antiga | Por fazer | Idem |
| 4 | Protecção contra senhas comprometidas desligada | P1 | 🔵 | Liga-se no painel do Supabase (Authentication → Passwords). Não há ferramenta para o fazer daqui; falta confirmar se o plano gratuito a inclui | — | Relatório de segurança do Supabase, 1 Jan 2027 |
| 5 | Contas da Direcção só com senha | P1 | 🔵 | Decisão da Direcção: sem código extra. O Supabase permite ligá-lo mais tarde | — | Decisão registada |
| 6 | Administrador único | P1 | 🔵 | Criar a conta da Dra. Gaudência (privilégio a pessoa real: precisa de autorização) | — | `perfis` tem 1 linha |
| 7 | Base de dados parou por falta de uso | P0 | 🟢 | Tarefa `Manter a base de dados acordada`, 2 vezes por dia, no GitHub | 3 execuções com sucesso (2 no ramo antigo, 1 no `main`) | Execução de 1 Jan 2027, 10:16 UTC, ramo `main`: sucesso |
| 8 | Sem cópias de segurança | P0 | 🔵 escrito, por aplicar | `001_copias_de_seguranca_internas.sql`: instantâneo diário dentro da base, com retenção e teste de recuperação. Cópia fora da base: ver secção 3 | Por fazer | A aplicação pediu confirmação e ficou sem resposta |
| 9 | Tabelas do sistema novo não existem | P0 | 🔵 escrito, por aplicar | `003_registos_academicos.sql` | Por fazer | — |
| 10 | Estudantes e pagamentos a zero | P0 | 🔵 | Faltam os Excel. Importador por construir | — | `estudantes` = 0, `pagamentos` = 0 |
| 11 | Ramo principal do GitHub é um ramo antigo | P1 | 🔴 | Mudar para `main` em GitHub → Settings → General → Default branch | — | A plataforma recusou: "Repository settings writes are not permitted through this proxy". Contornado: a tarefa agendada está nos dois ramos |
| 12 | `escola.html` nunca publicada | P2 | 🟠 | Está no ramo antigo. Por comparar com o `main` e preparar demonstração | — | — |
| 13 | GitHub desliga tarefas agendadas após 60 dias sem alterações | P2 | 🟡 | A vigiar; o trabalho em curso mantém o repositório activo | — | — |
| 14 | Unidades erradas | P1 | 🟢 aplicado na base | Configuração passou a Zango 2, Viana, Cazenga. Bita fora (fechou a 25 Nov 2026). Os 31 cursos deixaram de apontar para "Polo Sede" | Leitura depois de gravar | Resposta da base: `["Zango 2","Viana","Cazenga"]`, 31 cursos actualizados |
| 15 | Fisioterapia e outros cursos com mensalidade 0 | P1 | 🔵 | Não se inventam preços. Cursos com 0: Técnico de Fisioterapia, Flebotomia Avançado, Tratamento de Feridas, Primeiros Socorros, Urgência e Emergência, Recepcionista Hospitalar, Enfermagem do Trabalho, Logística | — | Consulta à base, 1 Jan 2027 |
| 16 | Painel conta cursos como turmas | P2 | 🟡 no ramo | `js/views.js`: conta turmas com estudantes | Teste automático `test/turmas-dashboard.test.js` | 77 testes a passar |
| 17 | Aviso "dados só no navegador" | P2 | 🟢 | Já não existe no código | Pesquisa no código | Sem ocorrências em `js/` |
| 18 | Emolumento Declaração 10.000 Kz activo | P1 | 🟢 aplicado na base | Passou a inactivo, com nota; histórico preservado | Leitura depois de gravar | 1 emolumento desactivado |
| 19 | Nunca testado com conta de Secretaria | P1 | 🔵 | Depende da 002 (unidade no perfil) e de contas de teste | — | — |
| 20 | Correcções de 10 e 16 Dez não testadas de novo | P1 | 🟠 | Repetir os testes no navegador | — | — |
| 21 | Tudo depende do Director e da Directora Administrativa | — | 🟢 preservado | Decisão da Direcção | — | `docs/decisoes-estagios-portal.md` |
| 22 | "Tudo junto no fim" | — | 🟢 preservado | Nada do sistema novo foi publicado no site em uso | — | `main` sem os módulos novos |
| 23 | Falta justificada conta e paga | — | 🟢 preservado | `js/regras.js` | Teste automático | `test/regras.test.js` |
| 24 | Sessão de 15 minutos | P1 | 🟠 | Por construir | — | — |
| 25 | Coordenador só regista presenças e práticas | — | 🟢 preservado | Permissões no ecrã e na 003 | Teste no navegador de 31 Dez | — |
| 26 | Delegado não regista a assiduidade do professor | — | 🟢 preservado | Não existe esse registo | — | — |

## 2. Outras correcções feitas a 1 Jan 2027

| O quê | Estado | Evidência |
|---|---|---|
| Formas de pagamento: Transferência, Depósito, TPA do Midas | 🟢 aplicado na base | Resposta da base depois de gravar |
| Horários: Manhã I, Manhã II, Tarde, Sábado | 🟢 aplicado na base | Idem |
| Fecho de caixa deixa de listar Dinheiro e Multicaixa Express por omissão | 🟡 no ramo | `js/views.js` |
| Demonstração protegida do Portal do Estudante, com dados fictícios | 🟢 | Artefacto privado do Director; testado sem erros |

Nota: quem tiver o sistema aberto com a configuração antiga em memória pode repô-la se carregar em
"Guardar" nas Configurações antes de recarregar a página.

## 3. Cópias de segurança — o que existe e o que falta

- Escrito: instantâneo diário dentro da base (7 diárias, 5 semanais, 12 mensais), registo de cada cópia,
  falha assinalada, teste de recuperação num esquema isolado. Por aplicar.
- Falta: cópia FORA da base. Precisa de um destino privado e de credenciais que só a Direcção pode criar
  (a palavra-passe da base ou uma chave de serviço, guardada como segredo no GitHub). Nunca num repositório
  público. O plano gratuito do Supabase não inclui cópias.
- Uma cópia só se considera validada depois de um teste de recuperação com sucesso. Ainda nenhuma foi.

## 4. Progresso por área (tarefas verificadas, não percentagens)

| Área | Total | Concluídas e testadas | Escritas, por aplicar ou testar | Por fazer | Bloqueadas ou da Direcção |
|---|---|---|---|---|---|
| Segurança | 6 | 0 | 3 | 0 | 3 |
| Base de dados | 4 | 2 | 1 | 0 | 1 |
| Cópias de segurança | 3 | 0 | 1 | 0 | 2 |
| Financeiro | 12 | 2 | 1 | 9 | 0 |
| Académico | 10 | 5 | 0 | 5 | 0 |
| Portal do estudante | 4 | 1 | 0 | 3 | 0 |
| Permissões | 4 | 1 | 2 | 1 | 0 |
| Relatórios | 6 | 0 | 0 | 6 | 0 |
| Infraestrutura | 5 | 1 | 0 | 2 | 2 |
| Testes | 25 cenários | 6 | 0 | 19 | 0 |

Financeiro concluído: motor de cobrança; regras de preços e descontos. Por fazer: talão provisório e recibo
só depois de confirmado, anulação com motivo, devoluções, fecho obrigatório, inscrição em duas linhas,
cobrança de faltas/segunda chamada/recurso/actualização, fascículo, indicações, stock.
Académico concluído (no ramo, testado no navegador com dados fictícios): estágios e colocação, escalas,
presenças, aulas práticas, notas e provas. Por fazer: campos novos da ficha, fotografia, documentos da
inscrição, transferência, trancar e desistência com motivo.

## 5. Critérios para "pronto para produção"

Nenhum está cumprido. Ver a lista em `docs/PONTO_DE_CONTINUIDADE.md`.
