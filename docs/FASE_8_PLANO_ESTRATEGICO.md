# Fase 8: integração, reorganização e automação (plano estratégico)

Proposta de 2 Jan 2027, pedida pelo Director às 12h08 (MIDAS-REL-023). **Só planeamento. Nada daqui se desenvolve sem autorização expressa da Direcção-Geral.** Base: `auditoria/INVENTARIO_FUNCIONAL.md` e `auditoria/AUDITORIA_INTEGRACAO.md`.

## 1. Resumo

O MIDAS OS não precisa de ser refeito. O essencial existe. A Fase 8 liga o que trabalha isolado, arruma 17 menus em 11 departamentos e tira à Direcção o trabalho diário que outra pessoa pode fazer com limites.

| Etapa | Objectivo | Começa quando | Acaba quando |
|---|---|---|---|
| Fase 7 | Estabilidade e validação | Em curso | Correcções abertas validadas e publicadas, com ordem |
| Piloto | Uma unidade, com dados reais | 12 condições de `PLANO_DO_PILOTO.md` e ordem do Director | 10 dias úteis seguidos dentro dos critérios |
| Fase 8 | Integração, reorganização, automação | Piloto aprovado e ordem do Director | Critérios da secção 6 |
| Fase 9 | Inteligência de gestão e expansão | Um trimestre de dados reais das três unidades | A definir |

## 2. Arquitectura futura

Mantém-se a tecnologia actual: o mesmo site, a mesma base de dados e as mesmas regras de acesso. Muda a arrumação e a ligação entre áreas.

| Departamento | Reúne o que hoje está em | Recebe de | Entrega a |
|---|---|---|---|
| 1. Painel Executivo | Painel, Alertas, Resumo semanal | Todos | Direcção |
| 2. Comercial e CRM | CRM, pré-matrícula, Indicações | Site, WhatsApp | Secretaria |
| 3. Secretaria | Matrícula, Recibos, Transferências, Entrada dos estudantes | Comercial | Académica, Financeira |
| 4. Gestão Académica | Turmas, Académico, Disciplinas, Horários, Calendário, Módulos | Secretaria | Estágios, Finalistas |
| 5. Gestão de Estágios | MIDAS 2026 › Estágios, Hospitais, Escalas, Presenças | Académica, Financeira | Finalistas |
| 6. Gestão Financeira | Pagamentos, Confirmar, Devedores, Fecho, Finanças, Preços | Secretaria, banco | Painel, Relatórios |
| 7. Património e Stock | Finanças › Stock | Financeira | Secretaria |
| 8. Finalistas e Certificação | Aptidão para Defesa, Documentos | Académica, Estágios, Financeira | Portal |
| 9. Relatórios e Auditoria | Relatórios, Listas, Auditoria, Acessos | Todos | Direcção |
| 10. Administração | Configurações, Professores, Importação | Direcção | Todos |
| 11. Portal do Estudante | Portal | Académica, Financeira, Finalistas | Estudante |

**Regras da arquitectura**
1. Cada informação escreve-se uma vez, num só sítio. Os outros lêem.
2. A base de dados impõe as regras do dinheiro; o ecrã só ajuda.
3. Quem regista não confirma.
4. Cada perfil vê no máximo cinco entradas de menu, pelo trabalho que faz.
5. Nada se apaga: anula-se, com motivo e autor.
6. Uma mudança de menu não altera dados, endereços dos recibos nem números.

## 3. Prioridades

Ordem proposta: proteger o dinheiro, libertar a Direcção, arrumar, automatizar. O piloto pode mudar esta ordem.

| Ordem | Pacote | O que inclui | Resolve |
|---|---|---|---|
| 8.1 | Controlo do dinheiro | Reconciliação com banco e TPA; fecho com despesas e devoluções; aprovação, limite, anexo e anulação de despesas; segunda pergunta nos botões perigosos | AUD-02 a 05, 08, 12 |
| 8.2 | Autonomia com limites | Confirmação e fecho delegados por unidade, com valor máximo, prazo e registo; substituto em férias; quem recebe passa a ser a conta que entrou | AUD-01, 09 |
| 8.3 | Uma só fonte | Um sítio para preços; funcionário ligado à conta; disciplina escolhida do cadastro; unidade de lista no CRM | Informação repetida |
| 8.4 | Menus por departamento | 17 menus para 11 departamentos; listas de tarefas por perfil; atalhos antigos a funcionar durante um mês | Menus duplicados |
| 8.5 | Ligações automáticas | Uniforme pago cria entrega e baixa; matrícula cria indicação; passagem de módulo por turma; presença pelo professor | AUD-10, 11 |
| 8.6 | Finalistas e Certificação | Processo do finalista, defesa, júri, nota final, certificado numerado e verificável por QR | AUD-14, 15 |
| 8.7 | Comercial | Próximo contacto, avisos de parados, origem do candidato até à matrícula | AUD-07, 16 |
| 8.8 | Auditoria e painel | Antes e depois de cada mudança; metas por unidade; quadro único de receita, dívida e matrículas | AUD-13 |
| 8.9 | Portal | Enviar comprovativo e pedir documentos, sempre sujeitos a confirmação | Filas na Secretaria |

## 4. Dependências

| Pacote | Depende de | Decisão da Direcção |
|---|---|---|
| 8.1 | Piloto concluído; formato do extracto do banco | Limite de despesa por unidade e quem aprova |
| 8.2 | 8.1, porque delegar sem reconciliação aumenta o risco | Quem confirma, até que valor |
| 8.3 | Nenhuma técnica | Nenhuma |
| 8.4 | 8.3 e respostas dos utilizadores do piloto | Aprovar o desenho antes de mudar |
| 8.5 | 8.3 | Regra de entrega de uniforme e de bónus |
| 8.6 | 8.5; notas e estágios usados com dados reais | Regulamento da defesa, júri, nota mínima, modelo do certificado, parecer legal |
| 8.7 | Pré-matrícula nova publicada | Texto e frequência dos contactos |
| 8.8 | 8.1 e 8.4 | Metas por unidade |
| 8.9 | 8.1 | Nenhuma |

Já em aberto e com efeito aqui: meses de aulas práticas por módulo; novo número de matrícula na renovação; valores de termo, júri, sala, defesa e exame prático.

## 5. Riscos

| Risco | Prob. | Impacto | Como se controla |
|---|---|---|---|
| Começar a Fase 8 antes de o piloto provar a estabilidade | Média | Alto | Ordem expressa do Director; nenhum ramo de Fase 8 antes |
| Mudar menus com a equipa ainda a aprender | Alta | Médio | 8.4 só depois do piloto; aviso, manual novo e atalhos antigos durante um mês |
| Delegar a confirmação e perder controlo | Média | Alto | Limite por valor, quem regista não confirma, relatório diário à Direcção |
| Limite gratuito do Supabase com três unidades | Média | Alto | Medir no piloto; entrar uma unidade de cada vez; plano pago é decisão do Director |
| Alterar dados reais numa migração | Média | Alto | Cópia antes, ensaio numa réplica, janela sem trabalho, uma alteração de cada vez |
| Dados pessoais dos estudantes em serviço fora de Angola | A confirmar | Alto | Parecer jurídico antes do piloto |
| Certificado emitido sem base regulamentar | Baixa | Alto | 8.6 só com regulamento e parecer legal |
| Depender de uma só pessoa técnica | Média | Médio | Documento central, manual de recuperação e acessos guardados pela Direcção |

## 6. Critérios de aceitação

Em todos os pacotes: nível 5 dado pela Frente 02, pela internet e com os perfis reais; totais financeiros iguais antes e depois; manual actualizado; regresso ensaiado; ordem do Director para publicar.

| Pacote | Está feito quando |
|---|---|
| 8.1 | 20 fechos seguidos batem com banco e TPA a 0 Kz; uma despesa acima do limite é recusada na base sem aprovação; em dia fechado nenhuma despesa muda |
| 8.2 | Uma unidade trabalha 5 dias úteis sem nenhuma acção diária da Direcção; o delegado não confirma o que registou nem passa do limite |
| 8.3 | Cada preço, pessoa e disciplina tem um único ecrã de edição; 0 campos livres para estes três |
| 8.4 | Cada perfil faz as suas cinco tarefas mais comuns em 3 toques ou menos; nenhum perfil ganha acessos novos |
| 8.5 | 10 uniformes pagos dão 10 entregas e a contagem física bate certo; o mesmo indicado não gera dois bónus |
| 8.6 | Um estudante fictício vai da última nota ao certificado sem escrever nada duas vezes; quem tem dívida ou falta de estágio é recusado |
| 8.7 | Todos os candidatos do site chegam com telefone, curso e unidade; nenhum fica 3 dias sem próximo contacto marcado |
| 8.8 | A Direcção vê quem mudou o quê, com o valor anterior, sem apoio técnico |
| 8.9 | O comprovativo enviado pelo estudante nunca conta como pago sem confirmação |

## 7. Estimativa de esforço

Estimativa, não promessa. Serve de medida o que já se fez: a v59, com 36 correcções e cinco migrações, levou cerca de 16 horas corridas entre a ordem e a publicação (1 Jan, 18h04, a 2 Jan, 10h22), com três frentes ao mesmo tempo. Na Fase 8, o que mais demora não é escrever código: são as decisões, a validação com pessoas e a adaptação da equipa.

Pequeno: até 1 dia das frentes. Médio: 2 a 3 dias. Grande: 4 a 6 dias. Inclui desenvolvimento, ensaio e correcções; não inclui decisões nem formação.

| Pacote | Tamanho | Observação com utilizadores |
|---|---|---|
| 8.1 Controlo do dinheiro | Grande | 20 dias úteis, para os 20 fechos |
| 8.2 Autonomia com limites | Médio | 5 dias úteis |
| 8.3 Uma só fonte | Médio | 3 dias úteis |
| 8.4 Menus por departamento | Grande | 10 dias úteis |
| 8.5 Ligações automáticas | Médio | 5 dias úteis |
| 8.6 Finalistas e Certificação | Grande | Depende do regulamento |
| 8.7 Comercial | Médio | 5 dias úteis |
| 8.8 Auditoria e painel | Médio | 3 dias úteis |
| 8.9 Portal | Pequeno a médio | 5 dias úteis |

**Total de trabalho: 23 a 36 dias das frentes.** Com as observações em parte sobrepostas, a proposta é contar com **três a quatro meses** de calendário. Revê-se a estimativa no fim do piloto.

## 8. Benefícios operacionais

| Hoje | Depois | Mede-se por |
|---|---|---|
| A Direcção confirma e fecha em todas as unidades, todos os dias | Trata só das excepções | Acções diárias da Direcção por unidade |
| O caixa compara-se com o próprio sistema | Compara-se com o banco | Diferença diária em Kz |
| Preço em quatro sítios | Num só | Ecrãs de edição |
| Turmas, pagamentos e estágios em vários menus | Um departamento para cada assunto | Toques por tarefa |
| Stock e certificados à mão | Nascem do pagamento e da conclusão | Registos manuais por semana |
| Abrir outra unidade depende da presença da Direcção | A unidade trabalha com regras e limites | Dias autónomos seguidos |

Os valores de partida medem-se no piloto. Hoje não existem.

## 9. Impacto financeiro

**Não há receita nem perda real medida no sistema: a base oficial tem 0 estudantes e 0 pagamentos.** Os valores abaixo saem da tabela oficial de preços. Mostram o que está em jogo, não o que se vai ganhar.

| Situação | Conta | Valor |
|---|---|---|
| Valor base de um estudante em 18 meses | 17.500 + 18 × 12.500 | 242.500 Kz |
| 100 estudantes, o curso completo | 100 × 242.500 | 24.250.000 Kz |
| Mensalidades de 100 estudantes num mês | 100 × 12.500 | 1.250.000 Kz |
| Cada 5% dessas mensalidades por cobrar | 5 × 12.500 | 62.500 Kz por mês |
| Um bónus de indicação pago duas vezes | | 10.000 Kz |
| Uma inscrição aceite a metade e nunca completada | 17.500 ÷ 2 | 8.750 Kz |
| Dez uniformes entregues sem pagamento | 10 × 20.000 | 200.000 Kz |

| Custo | Valor |
|---|---|
| Serviços novos obrigatórios | 0 Kz. A Fase 8 cabe nas ferramentas actuais |
| Supabase pago | Cerca de 25 dólares por mês, já recusado pelo Director a 2 Jan. Só volta à mesa se o consumo medido no piloto o exigir |
| Envio automático por WhatsApp | Por orçamentar. Fica fora da Fase 8 até decisão |
| Leitor de QR, impressoras, Internet de reserva | Por orçamentar por unidade, depois do piloto |

**Como se decide:** no fim do piloto, junta-se o que se mediu (diferenças, dívida vencida, horas da Direcção) e calcula-se o retorno de cada pacote antes de o autorizar.

## 10. Fase 9 (só referência)

Previsão de receita e de desistências, comparação entre unidades, retorno por campanha, preparação de novas unidades. Precisa de pelo menos um trimestre de dados reais e certos. Sem isso, as previsões enganam.

## 11. Decisões que a Direcção terá de tomar

Nenhuma é precisa antes do piloto.
1. Quem pode confirmar e fechar além da Direcção, e até que valor.
2. Limite de despesa por unidade.
3. Regulamento da defesa e modelo do certificado.
4. Ordem dos pacotes depois do piloto.
