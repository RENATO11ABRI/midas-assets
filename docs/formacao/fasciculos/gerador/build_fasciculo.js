// Gera um fascículo de estudo em Word a partir de cursos.json e dos ficheiros de conteúdo JSON.
//   node build_fasciculo.js enfermagem|farmacia|analises [pasta-de-saída]
const fs=require('fs'), path=require('path');
const D=require('docx');
const {Document,Packer,Paragraph,TextRun,HeadingLevel,AlignmentType,Table,TableRow,TableCell,ImageRun,
 WidthType,ShadingType,BorderStyle,PageBreak,Header,Footer,PageNumber,TableOfContents,LevelFormat,VerticalAlign}=D;

const HERE=__dirname;
const key=process.argv[2]; const OUT=process.argv[3]||path.resolve(HERE,'..');
const CFG=JSON.parse(fs.readFileSync(path.join(HERE,'cursos.json'),'utf8'));
const CUR=CFG.cursos[key]; if(!CUR){console.error('curso desconhecido: '+key);process.exit(1)}
const DISC=CUR.conteudos.flatMap(f=>JSON.parse(fs.readFileSync(path.join(HERE,f),'utf8')).disciplinas);

const C={navy:'0F3A63',navy2:'1B4E7F',green:'0B7A20',rule:'B7C4CF',zebra:'F2F6F9',box:'EEF3F7',key:'E8F3EA',act:'FFF6DC',ink:'1A1A1A',mute:'5A6570'};
const F='Calibri', FS='Cambria';
const W=9026; // largura útil A4 com margens de 2 cm
const thin=c=>({style:BorderStyle.SINGLE,size:4,color:c||C.rule});
const allThin=c=>({top:thin(c),bottom:thin(c),left:thin(c),right:thin(c)});
const noB={top:{style:BorderStyle.NONE},bottom:{style:BorderStyle.NONE},left:{style:BorderStyle.NONE},right:{style:BorderStyle.NONE}};

function P(text,o={}){return new Paragraph({alignment:o.al,keepNext:o.kn,spacing:{before:o.sb??0,after:o.sa??120,line:o.line??270},
 indent:o.ind,pageBreakBefore:o.pb||false,shading:o.fill?{type:ShadingType.CLEAR,fill:o.fill,color:'auto'}:undefined,
 children:[new TextRun({text:text||'',bold:o.b,italics:o.i,size:o.sz??21,font:o.f||F,color:o.c||C.ink,allCaps:o.caps,characterSpacing:o.cs})]});}
function runs(parts,o={}){return new Paragraph({spacing:{before:o.sb??0,after:o.sa??120,line:o.line??270},alignment:o.al,keepNext:o.kn,
 children:parts.map(p=>new TextRun({text:p.t,bold:p.b,italics:p.i,size:p.sz??o.sz??21,font:p.f||F,color:p.c||C.ink}))});}
function H(text,lvl,o={}){return new Paragraph({heading:lvl,pageBreakBefore:o.pb||false,keepNext:true,spacing:{before:o.sb??280,after:o.sa??120},
 children:[new TextRun({text,font:FS,bold:true,size:o.sz,color:o.c||C.navy})]});}
function bullets(items,ref,o={}){return items.map(t=>new Paragraph({numbering:{reference:ref||'pontos',level:0},spacing:{after:60,line:260},
 children:[new TextRun({text:t,size:o.sz??20,font:F,color:C.ink})]}));}
function numbered(items,ref,o={}){return items.map(t=>new Paragraph({numbering:{reference:ref,level:0},spacing:{after:60,line:260},
 children:[new TextRun({text:t,size:o.sz??20,font:F,color:C.ink})]}));}
function cell(children,o={}){return new TableCell({width:{size:o.w,type:WidthType.DXA},columnSpan:o.cs,verticalAlign:o.va||VerticalAlign.TOP,
 shading:o.fill?{type:ShadingType.CLEAR,fill:o.fill,color:'auto'}:undefined,borders:o.borders||allThin(),
 margins:{top:o.mt??60,bottom:o.mb??60,left:100,right:100},children:Array.isArray(children)?children:[children]});}
function tbl(widths,rows){return new Table({columnWidths:widths,width:{size:widths.reduce((a,b)=>a+b,0),type:WidthType.DXA},layout:'fixed',rows});}
function headRow(labels,widths){return new TableRow({tableHeader:true,children:labels.map((l,i)=>cell(P(l,{b:true,sz:16,c:'FFFFFF',caps:true,cs:8,sa:0}),{w:widths[i],fill:C.navy}))});}
function dataRow(cells,widths,i,o={}){return new TableRow({children:cells.map((t,j)=>cell(Array.isArray(t)?t:P(String(t),{sz:o.sz??18,sa:0,al:o.al&&o.al[j],b:o.b&&o.b[j]}),{w:widths[j],fill:(i%2===1)?C.zebra:undefined}))});}
// caixa de uma célula com fundo
function box(children,fill,edge){return tbl([W],[new TableRow({children:[cell(children,{w:W,fill,borders:{top:thin(edge||C.rule),bottom:thin(edge||C.rule),left:{style:BorderStyle.SINGLE,size:24,color:edge||C.navy},right:thin(edge||C.rule)},mt:110,mb:90})]})]);}

/* ---------------- numeração ---------------- */
let numId=0; const numbering={config:[]};
function newNum(fmt,text){const ref='n'+(++numId);numbering.config.push({reference:ref,levels:[{level:0,format:fmt,text,alignment:AlignmentType.LEFT,style:{paragraph:{indent:{left:420,hanging:300}}}}]});return ref;}
numbering.config.push({reference:'pontos',levels:[{level:0,format:LevelFormat.BULLET,text:'•',alignment:AlignmentType.LEFT,style:{paragraph:{indent:{left:420,hanging:260}}}}]});

/* ---------------- capa ---------------- */
const LOGO=[process.env.MIDAS_LOGO,path.resolve(HERE,'..','..','..','..','assets','logo-midas26.png'),path.resolve(HERE,'logo-midas26.png'),
 path.resolve(HERE,'..','logo-midas26.png')].filter(Boolean).find(x=>fs.existsSync(x));
const body=[];
if(LOGO)body.push(new Paragraph({spacing:{before:600,after:160},alignment:AlignmentType.CENTER,children:[new ImageRun({type:'png',data:fs.readFileSync(LOGO),
 transformation:{width:140,height:140},altText:{name:'MIDAS 26',description:'Logótipo MIDAS 26',title:'MIDAS 26'}})]}));
body.push(new Paragraph({spacing:{before:LOGO?0:1200,after:0},alignment:AlignmentType.CENTER,children:[new TextRun({text:CFG.grupo.toUpperCase(),font:F,size:20,bold:true,color:C.green,characterSpacing:60})]}));
body.push(new Paragraph({spacing:{before:60,after:700},alignment:AlignmentType.CENTER,children:[new TextRun({text:CFG.inst.toUpperCase(),font:F,size:18,color:C.navy2,characterSpacing:50})]}));
body.push(new Paragraph({alignment:AlignmentType.CENTER,spacing:{before:0,after:0},border:{top:thin(C.navy),bottom:thin(C.navy)},children:[new TextRun({text:'',size:8})]}));
body.push(new Paragraph({spacing:{before:420,after:80},alignment:AlignmentType.CENTER,children:[new TextRun({text:'FASCÍCULO DE ESTUDO',font:FS,size:30,bold:true,color:C.navy2})]}));
body.push(new Paragraph({spacing:{before:120,after:80},alignment:AlignmentType.CENTER,children:[new TextRun({text:'Curso de '+CUR.curso,font:FS,size:46,bold:true,color:C.navy})]}));
body.push(new Paragraph({spacing:{before:40,after:360},alignment:AlignmentType.CENTER,children:[new TextRun({text:CUR.modulo,font:FS,size:34,color:C.navy2})]}));
body.push(new Paragraph({alignment:AlignmentType.CENTER,spacing:{before:0,after:0},border:{top:thin(C.navy),bottom:thin(C.navy)},children:[new TextRun({text:'',size:8})]}));
body.push(P(CUR.turmas+(CUR.turmas_nota?' '+CUR.turmas_nota:''),{al:AlignmentType.CENTER,sz:24,sb:420,sa:60,c:C.navy2}));
body.push(P(`${CFG.unidade} · Ano lectivo ${CFG.ano}`,{al:AlignmentType.CENTER,sz:22,sa:60,c:C.mute}));
body.push(P(`${DISC.length} disciplinas · ${DISC.reduce((a,d)=>a+d.unidades.length,0)} unidades de estudo`,{al:AlignmentType.CENTER,sz:20,sa:900,c:C.mute}));
body.push(P(CFG.edicao,{al:AlignmentType.CENTER,sz:18,c:C.mute,sa:40}));
body.push(P('Uso exclusivo dos formandos inscritos. Não substitui a frequência das aulas nem a prática supervisionada.',{al:AlignmentType.CENTER,sz:16,c:C.mute,i:true}));

/* ---------------- ficha técnica ---------------- */
body.push(H('Ficha técnica',HeadingLevel.HEADING_1,{pb:true,sb:0}));
const docentes=[...new Set(DISC.map(d=>d.docente).filter(Boolean))];
const ft=[['Obra','Fascículo de estudo · Curso de '+CUR.curso+' · '+CUR.modulo],['Destinatários',CUR.turmas+(CUR.turmas_nota?' '+CUR.turmas_nota:'')+' · formandos do curso de '+CUR.tecnico],
 ['Entidade',CFG.grupo+' · '+CFG.inst+' · '+CFG.unidade],['Ano lectivo',CFG.ano],['Docentes',docentes.join(' · ')],['Direcção',CFG.director],['Coordenação pedagógica','[a confirmar]'],
 ['Edição',CFG.edicao],['Base',key==='enfermagem'?'Programa de Formação em Enfermagem Geral, III.º Módulo, turma NOV-A, versão 1.0':'Plano de disciplinas proposto para o III.º Módulo, a confirmar pela Direcção']];
body.push(tbl([2200,W-2200],ft.map((r,i)=>new TableRow({children:[cell(P(r[0],{b:true,sz:18,sa:0,c:C.navy2}),{w:2200,fill:C.box}),cell(P(r[1],{sz:18,sa:0}),{w:W-2200})]}))));
body.push(P('Convenções',{b:true,sz:20,sb:300,sa:80,c:C.navy}));
body.push(P('Os conteúdos marcados «[a confirmar]» aguardam decisão da Direcção. Onde o texto remete para «o protocolo da unidade», prevalece sempre o procedimento escrito da unidade sanitária em que o formando se encontra. Doses, valores de referência e esquemas terapêuticos são apresentados a título formativo e não dispensam a prescrição médica, a validação do farmacêutico ou do responsável do laboratório.',{sz:19}));
body.push(P('Grafia conforme a norma ortográfica em uso em Angola.',{sz:19}));

/* ---------------- índice ---------------- */
body.push(H('Índice',HeadingLevel.HEADING_1,{pb:true,sb:0}));
body.push(new TableOfContents('Índice',{hyperlink:true,headingStyleRange:'1-2'}));
body.push(P('O índice actualiza-se ao abrir o documento no Word (responda «Sim» quando o programa perguntar se quer actualizar os campos).',{sz:16,i:true,c:C.mute,sb:120}));

/* ---------------- apresentação e modo de uso ---------------- */
body.push(H('Apresentação',HeadingLevel.HEADING_1,{pb:true,sb:0}));
CUR.apresentacao.forEach(t=>body.push(P(t,{sz:21,sa:140})));
body.push(H('Como usar este fascículo',HeadingLevel.HEADING_2));
body.push(tbl([2000,W-2000],[headRow(['Secção','Para que serve'],[2000,W-2000]),...CFG.como_usar.map((r,i)=>dataRow([[P(r[0],{b:true,sz:18,sa:0,c:C.navy2})],r[1]],[2000,W-2000],i))]));
body.push(H('Plano do módulo',HeadingLevel.HEADING_2));
const wp=[1000,4000,2200,1000,826];
body.push(tbl(wp,[headRow(['Sigla','Disciplina','Docente','Carga','Unid.'],wp),...DISC.map((d,i)=>dataRow([d.sigla,d.nome,d.docente||'[a confirmar]',d.carga||'[a confirmar]',String(d.unidades.length)],wp,i,{al:[AlignmentType.CENTER,undefined,undefined,AlignmentType.CENTER,AlignmentType.CENTER],b:[true]}))]));

/* ---------------- disciplinas ---------------- */
const ROM=['I','II','III','IV','V','VI','VII','VIII','IX','X'];
DISC.forEach((d,di)=>{
 body.push(new Paragraph({pageBreakBefore:true,spacing:{before:0,after:0},children:[new TextRun({text:`DISCIPLINA ${di+1} · ${d.sigla}`,font:F,size:18,bold:true,color:C.green,characterSpacing:50})]}));
 body.push(H(d.nome,HeadingLevel.HEADING_1,{sb:60,sz:36}));
 body.push(P(`${d.docente||'Docente [a confirmar]'} · Carga ${d.carga||'[a confirmar]'} · ${d.unidades.length} unidades`,{sz:18,c:C.mute,sa:240}));
 (Array.isArray(d.apresentacao)?d.apresentacao:String(d.apresentacao).split(/\n\n+/)).forEach(t=>body.push(P(t,{sz:21,sa:140})));
 body.push(H('Objectivos gerais',HeadingLevel.HEADING_2));
 const refOG=newNum(LevelFormat.DECIMAL,'%1.');
 body.push(...numbered(d.objectivos_gerais,refOG));
 body.push(H('Mapa das unidades',HeadingLevel.HEADING_2));
 const wu=[900,W-900-1100,1100];
 body.push(tbl(wu,[headRow(['Unidade','Título','Horas'],wu),...d.unidades.map((u,i)=>dataRow([u.n,u.titulo,u.horas==null?'[a confirmar]':String(u.horas).replace('.',',')],wu,i,{al:[AlignmentType.CENTER,undefined,AlignmentType.CENTER],b:[true]}))]));

 d.unidades.forEach((u,ui)=>{
  body.push(new Paragraph({pageBreakBefore:true,spacing:{before:0,after:0},children:[new TextRun({text:`${d.sigla} · UNIDADE ${u.n}`,font:F,size:17,bold:true,color:C.green,characterSpacing:50})]}));
  body.push(H(`Unidade ${u.n}. ${u.titulo}`,HeadingLevel.HEADING_2,{sb:40,sz:28}));
  if(u.horas!=null)body.push(P(`${String(u.horas).replace('.',',')} horas`,{sz:17,c:C.mute,sa:160}));
  body.push(box([P('Objectivos da unidade',{b:true,sz:18,c:C.navy,sa:60,caps:true,cs:6}),...bullets(u.objectivos,'pontos',{sz:19})],C.box,C.navy));
  body.push(P('',{sa:80}));
  u.conteudo.forEach(s=>{body.push(H(s.h,HeadingLevel.HEADING_3,{sb:200,sa:80,sz:23}));s.p.forEach(t=>body.push(P(t,{sz:20.5,sa:120,line:276})));});
  if(u.passos&&u.passos.itens&&u.passos.itens.length){
   const ref=newNum(LevelFormat.DECIMAL,'%1.');
   body.push(P('',{sa:60}));
   body.push(box([P(u.passos.titulo||'Procedimento',{b:true,sz:18,c:C.navy,sa:80,caps:true,cs:6}),...numbered(u.passos.itens,ref,{sz:19})],'FFFFFF',C.navy2));
  }
  body.push(P('',{sa:80}));
  body.push(box([P('Pontos-chave',{b:true,sz:18,c:C.green,sa:60,caps:true,cs:6}),...bullets(u.pontos_chave,'pontos',{sz:19})],C.key,C.green));
  body.push(H('Actividades',HeadingLevel.HEADING_3,{sb:220,sa:80,sz:22}));
  u.actividades.forEach((a,i)=>body.push(runs([{t:`${i+1}. `,b:true,c:C.navy2},{t:(a.tipo?a.tipo+'. ':''),b:true},{t:a.texto}],{sz:20,sa:100})));
  body.push(H('Auto-avaliação',HeadingLevel.HEADING_3,{sb:220,sa:80,sz:22}));
  u.autoavaliacao.forEach((q,i)=>body.push(runs([{t:`${u.n}.${i+1}  `,b:true,c:C.navy2},{t:q.p}],{sz:20,sa:90})));
  body.push(P('As respostas estão na chave de correcção, no fim da disciplina.',{sz:16,i:true,c:C.mute,sb:40}));
 });

 body.push(H('Chave de correcção da auto-avaliação',HeadingLevel.HEADING_2,{pb:true,sb:0}));
 d.unidades.forEach(u=>{body.push(P(`Unidade ${u.n}. ${u.titulo}`,{b:true,sz:19,c:C.navy2,sb:160,sa:60}));
  u.autoavaliacao.forEach((q,i)=>body.push(runs([{t:`${u.n}.${i+1}  `,b:true,c:C.navy2},{t:q.r}],{sz:19,sa:70})));});
 if(d.glossario&&d.glossario.length){body.push(H('Glossário',HeadingLevel.HEADING_2,{sb:360}));
  const wg=[2600,W-2600];body.push(tbl(wg,d.glossario.map((g,i)=>dataRow([[P(g[0],{b:true,sz:18,sa:0})],g[1]],wg,i))));}
 if(d.bibliografia&&d.bibliografia.length){body.push(H('Bibliografia de apoio',HeadingLevel.HEADING_2,{sb:360}));
  d.bibliografia.forEach(b=>body.push(P(b,{sz:18,sa:70,ind:{left:400,hanging:400}})));}
});

/* ---------------- fecho ---------------- */
body.push(H('Nota final',HeadingLevel.HEADING_1,{pb:true,sb:0}));
body.push(P('Este fascículo é um instrumento de estudo e acompanha o programa de formação em vigor. As sugestões de correcção e de melhoria devem ser entregues ao docente da disciplina ou à Secretaria da '+CFG.unidade+', para serem incorporadas na edição seguinte.',{sz:20}));
body.push(P(CFG.director,{sz:20,b:true,sb:400,sa:0}));
body.push(P(CFG.grupo+' · '+CFG.inst,{sz:18,c:C.mute}));

/* ---------------- documento ---------------- */
const header=new Header({children:[new Paragraph({alignment:AlignmentType.RIGHT,border:{bottom:thin()},spacing:{after:120},children:[
 new TextRun({text:`Curso de ${CUR.curso} · ${CUR.modulo} · Fascículo de estudo`,font:F,size:15,color:C.mute})]})]});
const footer=new Footer({children:[new Paragraph({alignment:AlignmentType.CENTER,spacing:{before:120},border:{top:thin()},children:[
 new TextRun({text:`${CFG.grupo} · ${CFG.inst}   ·   página `,font:F,size:15,color:C.mute}),new TextRun({children:[PageNumber.CURRENT],font:F,size:15,color:C.mute})]})]});
const doc=new Document({
 creator:CFG.inst,title:`Fascículo de estudo · ${CUR.curso} · ${CUR.modulo}`,description:'Fascículo de estudo do '+CUR.modulo+' do curso de '+CUR.curso,
 features:{updateFields:true},
 styles:{default:{document:{run:{font:F,size:21,color:C.ink}}},
  paragraphStyles:[
   {id:'Heading1',name:'Heading 1',basedOn:'Normal',next:'Normal',quickFormat:true,run:{font:FS,size:32,bold:true,color:C.navy},paragraph:{spacing:{before:280,after:140},outlineLevel:0}},
   {id:'Heading2',name:'Heading 2',basedOn:'Normal',next:'Normal',quickFormat:true,run:{font:FS,size:25,bold:true,color:C.navy},paragraph:{spacing:{before:260,after:110},outlineLevel:1}},
   {id:'Heading3',name:'Heading 3',basedOn:'Normal',next:'Normal',quickFormat:true,run:{font:FS,size:22,bold:true,color:C.navy2},paragraph:{spacing:{before:200,after:80},outlineLevel:2}}]},
 numbering,
 sections:[{properties:{page:{size:{width:11906,height:16838},margin:{top:1134,bottom:1134,left:1134,right:1134}}},headers:{default:header},footers:{default:footer},children:body}]});
Packer.toBuffer(doc).then(buf=>{const dest=path.join(OUT,CUR.ficheiro);fs.writeFileSync(dest,buf);
 const palavras=DISC.reduce((a,d)=>a+JSON.stringify(d).split(/\s+/).length,0);
 console.log(`Escrito ${dest} (${Math.round(buf.length/1024)} KB) · ${DISC.length} disciplinas · ${DISC.reduce((a,d)=>a+d.unidades.length,0)} unidades · ~${palavras} palavras`)});
