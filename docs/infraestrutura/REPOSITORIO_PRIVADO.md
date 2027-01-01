# MIDAS-INF-001 — Passar o repositório a privado

Verificado a 1 Jan 2027, só leitura. **Nada foi mudado.** A mudança é do Director.

## Resultado

Pode passar a privado sem perder código nem histórico, mas **duas coisas partem** e têm de ser resolvidas antes.

| Dependência | O que acontece | O que fazer antes |
|---|---|---|
| Vercel (`midas26.com`) | O site actual continua no ar. As **novas versões deixam de sair**: no plano gratuito (Hobby), o Vercel só publica commits de um repositório privado se o autor for o dono da conta. Aqui os commits têm como autor «Claude» | Escolher: assinar os commits que se publicam com a conta GitHub do Director (sem custo), ou plano Pro (pago, não recomendado agora). Testar numa pré-visualização logo após a mudança |
| GitHub Pages (`renato11abri.github.io/midas-assets`) | **Sai do ar**: o GitHub Free não publica Pages de repositórios privados | Confirmar que nenhuma Secretaria usa esse endereço; usar `midas26.com`. O README do ramo principal ainda aponta para lá |
| Automatizações (testes e «manter a base acordada») | Continuam. Passam a contar para os minutos mensais do plano gratuito | Ver o consumo em Settings › Billing ao fim de uma semana |
| Claude | Continua, desde que a aplicação do Claude mantenha acesso ao repositório | Confirmar em GitHub › Settings › Applications |
| ChatGPT | Se lê o repositório por ser público, **deixa de o ver** | Ligar o conector do GitHub no ChatGPT e autorizar este repositório |
| Imagens usadas por outros projectos | Não encontrei nenhuma. Nenhum ramo, nem os três sites Lovable editados depois da criação do repositório, apontam para ficheiros daqui. Há 77 imagens do Facebook no ramo `claude/fotos-facebook` | Publicações já agendadas no Facebook: não verificável a partir daqui |
| Cópias de terceiros | 0 bifurcações (forks) | — |

Não foi possível ler as definições do Pages, os webhooks nem a lista de colaboradores: a ferramenta não dá acesso.

## Motivos para avançar

- O README do ramo principal do GitHub mostra um utilizador e uma palavra-passe iniciais do sistema antigo. Se foram reutilizados nalgum lado, devem ser mudados já.
- Um nome e um telefone reais continuam em dois commits antigos (`LIMPEZA_DO_HISTORICO.md`).
- No histórico só foi encontrada a chave pública do Supabase (`anon`), que é feita para ser pública. Nenhuma chave secreta.
- Passar a privado não apaga o que alguém já tenha copiado.

## Ramo principal do GitHub

Confirmado: é `claude/loving-bohr-gV34q`, não `main`. Está 143 commits atrás de `main` e tem 1 commit próprio (a tarefa que mantém a base acordada, que `main` também tem).

- Não afecta o site: o domínio publica a partir de `main`.
- As tarefas agendadas do GitHub só correm a partir do ramo principal.
- Quem abre o repositório, ou o lê com o ChatGPT, vê código e README antigos.
- Os pedidos de alteração novos apontam para lá por omissão.

Recomendação: pôr `main` como ramo principal (Settings › General › Default branch). Não apaga nada e desfaz-se no mesmo sítio.

## Procedimento

1. Cópia completa: `git clone --mirror`, guardada fora do GitHub.
2. Mudar o ramo principal para `main`.
3. Resolver o autor dos commits para o Vercel.
4. Settings › General › Danger Zone › Change visibility › Make private.
5. Confirmar: `midas26.com` abre; uma pré-visualização nova sai no Vercel; os testes correm; o Claude e o ChatGPT leem o repositório.

## Reversão

1. Settings › General › Danger Zone › Change visibility › Make public.
2. Settings › Pages: voltar a escolher `main`, pasta raiz, e esperar pela publicação.
3. O Vercel volta a publicar todos os commits. O código e o histórico não mudam em nenhum dos sentidos. Perdem-se estrelas e seguidores (hoje há 0 estrelas).

Fontes: [Vercel, repositórios privados](https://vercel.com/docs/git), [GitHub, mudar a visibilidade](https://docs.github.com/en/repositories/managing-your-repositorys-settings-and-features/managing-repository-settings/setting-repository-visibility).
