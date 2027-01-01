# MIDAS Design System

Uma só paleta, igual em todos os computadores. Não há escolha de cores no sistema; só modo dia ou noite, barra lateral e densidade.

| Uso | Cor |
|---|---|
| Acção principal, estado positivo, separador activo | Verde `#008F00` |
| Barra lateral, títulos, cabeçalhos de documentos | Azul-marinho `#053565` |
| Cartões e documentos | Branco `#FFFFFF` |
| Fundo | `#F5F7FA` |
| Texto | `#172033` |
| Linhas | `#E2E8F0` |

- Letra: Inter. Ícones: traço simples, no estilo Lucide.
- Vermelho só para dívida vencida, recusa e eliminação. Amarelo só para o que espera confirmação ou configuração.
- Valores em Kz não se partem em duas linhas.
- Onde se muda: `css/midas-os.css` (ecrã), `css/styles.css` (base e papel), `css/portal.css` (portal).
- **Logótipo:** o original do Director, recebido a 1 Jan 2027. Completo em `assets/logo.png` (documentos); símbolo em `assets/simbolo-192.png` e `simbolo-512.png` (ecrãs). Não se redesenha nem se mudam as cores; sobre o menu azul leva base branca.
- **Modo noite:** cada cor de ecrã sai de uma variável com valor de dia e de noite. Um teste recusa variáveis sem definição. É preferência de cada computador; não muda o ecrã dos outros.
- **Lista vazia:** ícone de traço e uma frase, nunca um círculo em branco.
- **Revisão de 1 Jan 2027 (v48):** 17 ecrãs e os separadores, a 1366 px, 375 px e em modo noite. Só Inter; nenhum ecrã mais largo do que o telemóvel.
