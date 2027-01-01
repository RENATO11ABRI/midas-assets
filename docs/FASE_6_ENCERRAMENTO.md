# Encerramento da Fase 6

Fechada a 1 Jan 2027 pela Frente 01, por ordem do Director. Referência estável: ramo **`fase6/v55-estavel`**, que não recebe mais commits. Código validado: `d10f15a`; desde então só mudaram documentos, testes e ficheiros SQL já aplicados ou ensaiados. Nada foi publicado: `midas26.com` continua no `main`, v31.

## O que fica consolidado

| Assunto | Resultado | Onde está a prova |
|---|---|---|
| Funcionalidades | 44 de 44 no nível 4 (validadas entre sessões e perfis). Nenhuma no 5 ou no 6 | `PAINEL_POR_NIVEIS.md` |
| Falhas da auditoria | 38 de 38 corrigidas no ramo; nenhuma correcção de ecrã publicada | `qualidade/AUDITORIA_GERAL.md` |
| Falhas novas, achadas na integração | 32 corrigidas. 31 confirmadas; a N-30 (WhatsApp incompleto) só tem teste automático | `qualidade/AUDITORIA_GERAL.md` |
| Validação da Frente 02 na v55 | 300 verificações em base nova, com 010 e 011; nenhuma falha em aberto | `qualidade/TESTES.md` |
| Testes pela internet | 15 de 15 no `midas-staging`, com 001 a 011 | `qualidade/TESTES.md` |
| Testes automáticos | 154 de 154 | `node --test` |
| Cópia externa | Três feitas e repostas iguais a 1 Jan: 16h11 (16 tabelas, 187 linhas), a seguinte às 006 a 009 (19 tabelas, 202 linhas) e 16h26 | `COPIAS_DE_SEGURANCA.md`, `qualidade/EVIDENCIAS.md` |
| Aspecto | Aprovado pelo Director às 15h30 | `DECISOES_DA_DIRECCAO.md` |

Os conjuntos de verificações repetem-se em parte e **não se somam**.

## Estado da base oficial

| Alteração | Estado |
|---|---|
| 001 a 009 e 14 preços | Aplicadas (006 a 009 às 16h18) |
| 011 | Aplicada às 16h26m31, com autorização das 16h24 |
| `midas-acesso`, `admin-users`, `verificar` | Instalada e actualizadas entre as 16h26m45 e as 16h26m59 |
| 010 | **Por aplicar.** Fica para a janela de publicação |

A ordem de verificar primeiro a compatibilidade com o site publicado é das 16h26m54, já depois da 011. A verificação fez-se a seguir, e está abaixo.

## Compatibilidade com o site publicado (v31)

Ensaiada em réplica com o código do `main`, 12 situações por perfil.

| Perfil | 005 | 006 a 009 | 006 a 009 e 011 |
|---|---|---|---|
| Director | 12 | 11 | 11, iguais |
| Directora | 12 | 11 | 11, iguais |
| Secretaria | 8 | 7 | 7, iguais |
| Coordenador | não ensaiado | 4 | 4, iguais |
| Financeiro | não ensaiado | 4 | 4, iguais |

- **011: compatível.** Não muda nenhum resultado, e o `main` não usa a tabela `registos`. As situações que os outros perfis não passam são, na maioria, acções que não lhes cabem.
- **006 a 009: uma mudança para a Direcção.** Eliminar um recibo parece funcionar, mas o recibo volta. A Secretaria deixa também de fechar o caixa com pagamentos por confirmar. Na base oficial só há uma conta, a da Direcção, e nenhum pagamento.
- **010: incompatível.** O site publicado pede números a `proximo_contador`, e a 010 responde «Esta página está desactualizada». O site segue com um número calculado no navegador, o que pode repetir recibos entre computadores.
- **Funções do servidor:** comparadas linha a linha com o que o `main` envia e lê; os pedidos e as respostas que ele usa não mudaram. Não foram executadas com sessão a partir do site publicado.

## A v55 com a base oficial tal como está (sem a 010)

Ensaiada em réplica, cinco blocos: 91 de 92. Sem a 010, declarações, processos de estágio, talões, matrículas e fechos **não recebem número**. Por isso a 010 tem de entrar na mesma janela em que se publica a v55, logo a seguir aos ecrãs: ver `PUBLICACAO.md`.

## O que passa para a Fase 7

1. Fotografias, comprovativos e documentos na cópia externa, com recuperação completa.
2. Observar a primeira cópia automática, às 03h40.
3. Simulação de sete dias com perfis individuais.
4. Verificação final de segurança.
5. Telemóvel físico, Safari, Edge, impressora e WhatsApp verdadeiro.
6. Decisões do Director: práticas por módulo, preços de sete cursos curtos, cinco valores de Junho de 2026, número de matrícula na renovação, contabilista.

## Como voltar a esta versão

`git checkout fase6/v55-estavel`. O GitHub não aceitou uma etiqueta a partir deste ambiente; quem tiver acesso directo pode criá-la sobre o mesmo commit. Nenhum ramo foi apagado e o histórico não foi reescrito.
