# Validação das permissões — 1 Jan 2027

Teste feito na base real com 7 contas fictícias e 2 estudantes fictícios, tudo dentro de uma operação que foi
desfeita no fim. Depois do teste: 0 estudantes, 0 pagamentos, 1 conta, contador de recibos em 0 (confirmado).
O resultado completo ficou guardado em `copias_teste.validacao_perfis`.

| Quem | O que se tentou | Resultado |
|---|---|---|
| Direcção (admin) | Ver cursos, estudantes, pagamentos, contas, histórico | Vê tudo (31 cursos, 2 estudantes, 2 pagamentos, 8 contas) |
| Direcção (admin) | Gerar n.º de recibo, confirmar pagamento, alterar configurações | Permitido |
| Secretaria Zango 2 | Ver estudantes e pagamentos | Só os de Zango 2 (1 de 2) |
| Secretaria Zango 2 | Inscrever em Zango 2 / em Viana | Permitido / Recusado |
| Secretaria Zango 2 | Apagar estudante, apagar pagamento | Nada apagado |
| Secretaria Zango 2 | Registar pagamento já "confirmado" | Fica por confirmar |
| Secretaria Zango 2 | Confirmar pagamento | Recusado ("Só o Director ou a Directora Administrativa confirmam pagamentos.") |
| Secretaria Zango 2 | Tornar-se admin, alterar configurações, ver histórico, ver outras contas | Recusado (0 linhas; vê só a própria conta) |
| Secretaria Zango 2 | Registar documento de matrícula / colocar em estágio | Permitido / Recusado |
| Secretaria Viana | Ver ou alterar estudantes e pagamentos de Zango 2; mudar um estudante seu para outra unidade | Não vê; nada alterado; recusado |
| Financeiro | Ver estudantes e pagamentos / inscrever estudante | Vê todos / Recusado |
| Coordenador | Ver estudantes / ver pagamentos / presença de estágio / gerar recibo | Vê / 0 / Permitido / Recusado |
| Professor | Ver estudantes, pagamentos, fechos | 0, 0, 0 |
| Professor | Lançar nota / publicar nota (directo ou por alteração) / marcar presença / registar pagamento | Permitido / Recusado / Recusado / Recusado |
| Delegado | Presença de aula / lançar nota / registar pagamento / ver pagamentos | Permitido / Recusado / Recusado / 0 |
| Conta desactivada | Ver cursos, estudantes, pagamentos; gerar recibo | 0, 0, 0; recusado |
| Sem sessão (público) | Ver cursos, estudantes, pagamentos, configurações; gerar recibo; função antiga | 0, 0, 0, 0; recusado; recusado |

Verificação de fora, sem sessão, com a chave pública do site: cursos, estudantes, configurações, registos e
contas respondem 200 com lista vazia; `proximo_contador` responde 401.

## O que este teste não cobre
- Entrada real pelo ecrã com cada perfil (só existe a conta da Direcção).
- `lista_turma()` (lista sem telefone, BI nem valores para professores e delegados): aplicada, ainda sem teste
  por perfil e sem ligação ao ecrã.
