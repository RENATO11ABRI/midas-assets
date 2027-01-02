# Fascículos de estudo — III.º Módulo — Centro de Formação Técnica em Saúde (Grupo Midas Angola)

Cada agente escreve UM ficheiro JSON com o conteúdo das disciplinas que lhe foram atribuídas.
O JSON é consumido por um gerador que produz o fascículo em Word. Não escreva Word, HTML nem Markdown: só o JSON.

## Regras de redacção (obrigatórias)

1. **Português de Angola, ortografia anterior ao Acordo de 1990.** Escreva sempre: lectivo, objectivo, efectivo, efectuar,
   infecção, injecção, colectivo, respectivo, actividade, direcção, acção, acto, actual, actuação, facto, aspecto, característica,
   contacto, correcto, detectar, exacto, excepto, projecto, selecção, secção, sector, óptimo, adoptar, afectar, aceitação,
   recepção, redacção, protecção, desinfecção, colecção, espectro, baptismo, óptico, eléctrico, dieléctrico, reacção, fracção,
   subscrição, inspecção, perspectiva, afecto, efeito (mantém-se), amígdala, húmido, pára (verbo), pêlo, Egipto.
   Nunca escreva: letivo, objetivo, efetivo, infeção, coletivo, respetivo, atividade, direção, ação, ato, atual, fato (por facto),
   aspeto, contato, correto, detetar, exato, exceto, projeto, seleção, seção, setor, ótimo, adotar, afetar, receção, proteção,
   desinfeção, reação, fração, inspeção, perspetiva, úmido.
2. **Não inventar legislação angolana, decretos, despachos, números de diploma, normas numeradas nem valores epidemiológicos
   precisos de Angola.** Se for indispensável aludir a um enquadramento legal ou a um dado nacional, escreva «[a confirmar]»
   logo a seguir. Pode referir orientações da Organização Mundial da Saúde e princípios internacionais sem citar números de documento.
3. **Perfil do técnico.** O conteúdo forma Técnicos (de Enfermagem, de Farmácia ou de Análises Clínicas). Nunca apresente como
   competência autónoma do técnico: prescrever, diagnosticar, interpretar clinicamente resultados para o utente, alterar terapêutica,
   realizar actos médicos. Onde relevante, escreva «sob prescrição médica», «por indicação do farmacêutico» ou «para validação
   pelo responsável do laboratório».
4. **Sem preços, promoções, chamadas comerciais, hashtags, nomes de outras áreas do Grupo Midas Angola.**
5. **Verbos de aprendizagem observáveis** (identificar, descrever, executar, calcular, registar, aplicar, distinguir, preparar,
   verificar, comunicar, classificar, explicar). Nunca «conhecer», «saber», «perceber», «compreender» em objectivos.
6. **Rigor técnico.** Conteúdo correcto, actual e ao nível de um técnico de saúde de nível médio em Angola: recursos limitados,
   hospital distrital e centro de saúde, doenças prevalentes em África subsariana (malária, tuberculose, VIH, diarreias, infecções
   respiratórias, hipertensão, diabetes, anemias, malnutrição, febre tifóide, cólera) sempre que a disciplina o justifique.
   Doses, valores de referência e técnicas só quando forem padrão internacional consolidado; caso contrário, descreva o
   procedimento sem número e remeta para «o protocolo da unidade».
7. **Estilo.** Didáctico, directo, frases curtas, terceira pessoa («o técnico», «o formando»). Sem tom de marketing, sem
   adjectivos vazios, sem listas de palavras soltas. Cada parágrafo ensina uma coisa. Não use travessões «—» no meio de frases;
   use vírgulas ou dois pontos. Não use emojis. Não repita o título dentro do texto. Não escreva «neste fascículo» a toda a hora.
8. **Nunca mencionar inteligência artificial, modelos de linguagem ou ferramentas de geração.**

## Estrutura do JSON (por disciplina)

```json
{
 "sigla": "EMC",
 "nome": "Enfermagem Médico-Cirúrgica e Cuidados ao Adulto",
 "docente": "Prof. Manuel Jorge Weber",          // ou "[a confirmar]"
 "carga": "59 h",                                  // ou "[a confirmar]"
 "apresentacao": "2 parágrafos: para que serve a disciplina no exercício do técnico e como se liga às outras.",
 "objectivos_gerais": ["4 a 6 frases com verbo observável"],
 "unidades": [
  {
   "n": "I",
   "titulo": "Título da unidade",
   "horas": 10,                                    // número ou null
   "objectivos": ["3 a 4 objectivos específicos da unidade"],
   "conteudo": [
     {"h": "Subtítulo 1", "p": ["parágrafo", "parágrafo"]},
     {"h": "Subtítulo 2", "p": ["parágrafo", "parágrafo", "parágrafo"]},
     {"h": "Subtítulo 3", "p": ["parágrafo"]}
   ],
   "passos": {"titulo": "Procedimento: ...", "itens": ["passo 1", "passo 2", "..."]},   // opcional; só quando há um procedimento concreto
   "pontos_chave": ["4 a 6 frases curtas que resumem o essencial"],
   "actividades": [
     {"tipo": "Individual", "texto": "..."},
     {"tipo": "Em grupo", "texto": "..."},
     {"tipo": "Prática", "texto": "..."}          // 2 a 3 actividades; «Prática» só onde fizer sentido
   ],
   "autoavaliacao": [
     {"p": "pergunta", "r": "resposta curta e completa (1 a 3 frases)"}   // 4 perguntas por unidade
   ]
  }
 ],
 "glossario": [["termo", "definição numa frase"]],   // 10 a 14 termos da disciplina
 "bibliografia": ["3 a 5 referências REAIS e verificáveis: manuais da OMS, livros de texto clássicos da área, guias internacionais. Sem leis angolanas. Formato: Autor/Entidade. Título. Edição ou ano."]
}
```

Dimensão de cada unidade: 3 a 4 subtítulos, 7 a 10 parágrafos no total, cada parágrafo com 3 a 6 frases (450 a 700 palavras de conteúdo por unidade, sem contar actividades e auto-avaliação).

## Ficheiro de saída

Um único ficheiro JSON com a forma `{"disciplinas": [ ...uma entrada por disciplina... ]}`.
Escreva o ficheiro com a ferramenta Write no caminho indicado na sua tarefa e valide-o no fim com
`python3 -c "import json;json.load(open('<caminho>'))"`. Verifique também a ortografia com:
`grep -nE "letivo|objetivo|efetivo|infeção|coletiv|respetiv|atividade|direção|\bação\b|\bato\b|atual|aspeto|contato|correto|detetar|exato|exceto|projeto|seleção|seção|setor|ótimo|adotar|afetar|receção|proteção|desinfeção|reação|fração|inspeção|perspetiva|úmido|—" <caminho>`
e corrija até não haver ocorrências (o travessão «—» também não pode aparecer).
