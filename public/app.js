// Minha Biblioteca — tela do app. Dados em /api/dados, fotos de capa em /api/capa, busca em /api/livros.
(async () => {
"use strict";
const $=(s,e=document)=>e.querySelector(s),$$=(s,e=document)=>[...e.querySelectorAll(s)];
/* ---------- capas desenhadas ---------- */
const PAL = [["#FF4B2B", "#1F0B3D", "#FFB81C", "#1F0B3D"], ["#6D3DF2", "#FFFFFF", "#FF9CCB", "#FFB81C"], ["#FFB81C", "#1F0B3D", "#FF4B2B", "#6D3DF2"], ["#1F0B3D", "#FFFFFF", "#6D3DF2", "#FF9CCB"], ["#FF9CCB", "#1F0B3D", "#FF4B2B", "#FFFFFF"], ["#1A7A62", "#FFFFFF", "#FFB81C", "#1F0B3D"], ["#CFB8FF", "#1F0B3D", "#6D3DF2", "#FF4B2B"]];
const MOT = [
  ['M8 100V54A42 42 0 0 1 92 54V100Z', 'M32 100V58A18 18 0 0 1 68 58V100Z'],
  ['M50 6A30 30 0 1 1 49.9 6Z', 'M0 60Q12.500 46 25 60T50 60T75 60T100 60V100H0Z'],
  ['M0 56Q50 -4 100 56Q50 116 0 56Z', 'M50 34A22 22 0 1 1 49.9 34Z'],
  ['M-6 100L32 24L70 100Z', 'M34 100L72 8L110 100Z'],
  ['M34 4H66V13Q61 20 66 29Q95 44 84 72Q75 90 61 95V100H39V95Q25 90 16 72Q5 44 34 29Q39 20 34 13Z', 'M12 48H88V62H12Z'],
  ['M0 0H50A50 50 0 0 1 0 50ZM50 50H100A50 50 0 0 1 50 100Z', 'M50 0H100V50A50 50 0 0 1 50 0ZM0 50A50 50 0 0 1 50 100H0Z'],
  ['M50 4L98 34H2ZM8 40H22V90H8ZM32 40H46V90H32ZM56 40H70V90H56ZM80 40H94V90H80Z', 'M0 90H100V100H0ZM50 14A8 8 0 1 1 49.9 14Z'],
  ['M8 90L0 26L28 52L50 10L72 52L100 26L92 90Z', 'M8 82H92V100H8Z'],
  ['M22 6Q8 50 26 78Q50 104 74 78Q92 50 78 6L66 10Q76 48 62 66Q50 76 38 66Q24 48 34 10Z', 'M44 20H47V74H44ZM53 20H56V74H53ZM24 18H76V26H24Z']
];
const DES={'Romance e conto':1,'Política e economia':0,'História':6,'Fantasia, FC e terror':2,'Feminismo e gênero':5,'Quadrinhos':3,'Clássicos antigos e medievais':4,'Poesia e teatro':8,'Policial e true crime':7};
const h=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const norm=x=>String(x??'').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'');
const plu=(n,a,b)=>n+' '+(n===1?a:b);
const guarda=(k,v)=>{try{v==null?localStorage.removeItem(k):localStorage.setItem(k,typeof v==='string'?v:JSON.stringify(v))}catch(e){}};
const pega=k=>{try{return localStorage.getItem(k)}catch(e){return null}};
const pegaJ=(k,d)=>{try{return JSON.parse(pega(k))??d}catch(e){return d}};
const calmo=matchMedia('(prefers-reduced-motion:reduce)').matches;

let P={},CH=[],KEY={};
const VAZIO=()=>({livros:{},leitura:{},diario:{},perfil:{}});
let D=VAZIO(),B=[],token=pega('mb-token')||'',carregou=false,ultima=0;
const S={tela:'agora',atual:'',mao:[],mcat:'',cat:'',q:'',filtro:'todos',ordem:'',lista:false,marca:false,memo:{},form:null,planoAberto:false,missaoAberta:false,notaAberta:false,fr:'tudo',de:'agora'};

/* ---------- servidor ---------- */
class Sessao extends Error{}
async function api(cam,corpo){
  const r=await fetch('/api/'+cam,{method:corpo?'POST':'GET',headers:{...(token?{authorization:'Bearer '+token}:{}),...(corpo?{'content-type':'application/json'}:{})},body:corpo?JSON.stringify(corpo):undefined,cache:'no-store'});
  const j=await r.json().catch(()=>({}));
  if(r.status===401&&cam!=='sessao'){if(token){sai();aviso('Sua sessão acabou. Entre de novo.')}throw new Sessao('sessão')}
  if(!r.ok){const e=new Error(j.erro||'HTTP '+r.status);e.status=r.status;throw e}
  return j}
function monta(){conta=null;B=Object.entries(D.livros).map(([id,v])=>({id,t:v.t||'Sem título',a:v.a||'',c:v.c||'Outros',capa:v.capa||'',img:v.img||0,ed:v.ed||'',isbn:v.isbn||'',apagado:v.apagado||0})).map(b=>({...b,x:norm([b.t,b.a,b.ed,b.isbn].join(' '))}))}
async function busca(){const j=await api('dados');if(j._sessao){token=j._sessao.token;guarda('mb-token',token)}D={livros:j.livros||{},leitura:j.leitura||{},diario:j.diario||{},perfil:j.perfil||{}};carregou=true;ultima=Date.now();monta();guarda('mb-dados',D)}
let fila=Promise.resolve();
/* muda na tela na hora; se o servidor recusar, desfaz e avisa */
function grava(coll,id,v){
  if(!carregou){aviso('Sem conexão com a biblioteca. Nada foi alterado.');busca().then(refaz).catch(()=>{});return Promise.resolve(false)}
  conta=null;const old=D[coll][id];if(v===null)delete D[coll][id];else D[coll][id]=v;if(coll==='livros')monta();
  const p=fila.then(()=>api('dados',{coll,id,value:v})).then(()=>{guarda('mb-dados',D);return true}).catch(e=>{
    conta=null;if(old===undefined)delete D[coll][id];else D[coll][id]=old;if(coll==='livros')monta();
    if(!(e instanceof Sessao)){aviso('Não consegui salvar. Confira a internet e tente de novo.');refaz()}return false});
  fila=p;return p}

/* ---------- consultas ---------- */
const kd=c=>KEY[c]||'base';
const vivos=()=>B.filter(b=>!b.apagado),por=id=>B.find(b=>b.id===id);
const est=b=>{const s=D.leitura[b.id]?.s||'';return s==='nao'?'':s},NOME={lido:'Lido',lendo:'Lendo',pausado:'Pausado',largado:'Não continuei'},lido=b=>est(b)==='lido';
const lidos=()=>vivos().filter(lido).sort((a,b)=>(D.leitura[b.id].quando||'').localeCompare(D.leitura[a.id].quando||'')||a.t.localeCompare(b.t,'pt-BR'));
const lendo=()=>vivos().filter(b=>est(b)==='lendo').sort((a,b)=>{const q=x=>D.leitura[x.id].ini||D.leitura[x.id].quando||'';return q(b).localeCompare(q(a))});
const pausados=()=>vivos().filter(b=>est(b)==='pausado').sort((a,b)=>(D.leitura[b.id].quando||'').localeCompare(D.leitura[a.id].quando||''));
const porCat=()=>{const n={};for(const b of vivos())n[b.c]=(n[b.c]||0)+1;return n};
const cats=()=>{const n=porCat();return Object.keys(n).sort((a,b)=>n[b]-n[a])};
const catsLidas=()=>new Set(vivos().filter(lido).map(b=>kd(b.c)).filter(k=>k!=='base'));
/* livros que podem ser sorteados: não lidos, sem títulos repetidos e sem revistas */
function monte(c){const T=new Set(vivos().filter(est).map(b=>norm(b.t))),v=new Set();return vivos().filter(b=>{const t=norm(b.t);if(est(b)||T.has(t)||v.has(t)||b.c==='Revistas'||(c&&b.c!==c))return false;v.add(t);return true})}
const mist=a=>{a=[...a];for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a};
/* ---------- datas ---------- */
const iso=d=>d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
const dia=n=>{const d=new Date();d.setHours(12,0,0,0);d.setDate(d.getDate()+n);return d};
const diaSem=(d=new Date())=>(d.getDay()+6)%7;
const SEM=['seg','ter','qua','qui','sex','sáb','dom'],SEML=['segunda','terça','quarta','quinta','sexta','sábado','domingo'];
const curta=q=>new Date(q).toLocaleDateString('pt-BR',{day:'numeric',month:'long',...(new Date(q).getFullYear()!==new Date().getFullYear()?{year:'numeric'}:{})});
/* dias em que ela leu um livro (o dia guarda quais livros) */
const leuNo=(id,d)=>{const x=D.diario[d];return!!x&&(x.l?x.l.includes(id):false)};
const diasDe=id=>Object.keys(D.diario).filter(d=>leuNo(id,d));
function comDia(id,d,liga){const x=D.diario[d],l=new Set(x?.l||[]);liga?l.add(id):l.delete(id);return l.size?{d:1,l:[...l]}:null}
const notas=id=>D.leitura[id]?.notas||[];
const agoraISO=()=>new Date().toISOString();

/* ---------- desenho ---------- */
const tin=c=>['#6d3df2','#1a7a62','#1f0b3d'].includes(c)?'#fff':'#1f0b3d',cor=c=>`background:${c};color:${tin(c)}`;
const bot=k=>P[k].r==='#1f0b3d'?'m':'';
const hash=s=>{let n=2166136261;for(const c of s)n=Math.imul(n^c.charCodeAt(0),16777619);n^=n>>>15;return Math.imul(n,2654435761)>>>0};
function desenho(b,evita=''){const n=hash(b.id||'novo');let i=n%PAL.length;for(let j=0;j<7&&evita.includes(PAL[i][0].toLowerCase());j++)i=(i+3)%PAL.length;
  const[bg,fg,m1,m2]=PAL[i],[d1,d2]=MOT[DES[b.c]??(n>>>8)%MOT.length],t=b.t.split(/\s*[(:;]/)[0]||b.t||'Título',m=Math.max(...t.split(/[\s-]+/).map(x=>x.length),1),l=t.length;
  return`<span class="c" style="background:${bg};color:${fg}"><span class="f" style="--z:${Math.min(l>44?10.5:l>30?12:l>20?14:l>11?17:22,190/m)}cqw"><b>${h(t)}</b><em>${h(b.a)}</em><svg viewBox="0 0 100 100" preserveAspectRatio="xMidYMax meet" aria-hidden="true"><path d="${d1}" fill="${m1}"/><path d="${d2}" fill="${m2}"/></svg></span></span>`}
const FOTO=new Map();
function capa(b,evita=''){
  const src=b.foto||(b.img&&FOTO.get(b.id+b.img))||b.capa;
  if(src)return`<span class="c" style="background:#1f0b3d"><img src="${h(src)}" alt="" width="200" height="300" loading="lazy" decoding="async" referrerpolicy="no-referrer" data-de="${h(b.id)}"></span>`;
  if(b.img)return desenho(b,evita).replace('class="c"',`class="c" data-foto="${h(b.id)}"`);
  return b.id&&b.id!=='novo'&&!b.capa?desenho(b,evita).replace('class="c"',`class="c" data-auto="${h(b.id)}"`):desenho(b,evita)}
/* foto enviada: fica no servidor e chega depois que a tela aparece */
const pedindo=new Set();
async function chamaFotos(){
  if(!carregou)return;const ids=[...new Set($$('[data-foto]').map(e=>e.dataset.foto))].filter(id=>!pedindo.has(id));
  ids.forEach(id=>pedindo.add(id));
  const um=async()=>{while(ids.length&&token){const id=ids.shift(),b=por(id);if(!b)continue;try{const{img}=await api('capa?id='+encodeURIComponent(id));if(img){FOTO.set(id+b.img,img);$$('[data-foto]').filter(e=>e.dataset.foto===id).forEach(e=>e.outerHTML=capa(b))}}catch(e){pedindo.delete(id);if(e instanceof Sessao)return}}};
  await Promise.all([um(),um(),um(),um()])}
let tF;new MutationObserver(()=>{clearTimeout(tF);tF=setTimeout(()=>{chamaFotos();autoCapas()},60)}).observe(document.body,{childList:true,subtree:true});
/* capa que não abre: volta para a capa desenhada */
addEventListener('error',e=>{const i=e.target;if(i?.tagName==='IMG'&&i.dataset.de!==undefined){const b=por(i.dataset.de)||S.form;if(b)i.closest('.c').outerHTML=desenho({...b,id:i.dataset.de})}},true);
const mao=l=>`<svg class="mao ${l}" viewBox="0 0 54 70" aria-hidden="true"><path d="M0 14Q22 0 42 6Q56 12 50 22Q58 28 50 36Q56 44 46 50Q48 60 34 60Q14 66 0 58Z" fill="#ff9ccb"/><path d="M26 22H49M26 36H49M24 50H45" stroke="#f0679f" stroke-width="3" stroke-linecap="round"/><path d="M-2 8H9V66H-2Z" fill="#ff4b2b"/></svg>`;
/* a personagem ganha um detalhe com 3, 7 e 15 livros lidos da categoria */
const NIVEIS=[3,7,15],DET=['uma presilha de estrela','uma presilha de flor','óculos dourados'];
let conta=null;const lidosC=k=>{if(!conta){conta={};vivos().filter(lido).forEach(b=>{const x=kd(b.c);conta[x]=(conta[x]||0)+1})}return conta[k]||0};
const nivel=k=>k==='base'?0:NIVEIS.filter(n=>lidosC(k)>=n).length;
const estrela='<path class="det" d="M0-25L7-8 25-7 11 5 16 23 0 13-16 23-11 5-25-7-7-8Z" transform="translate(88 320) rotate(-12) scale(1.25)" fill="#ffb81c" stroke="#1f0b3d" stroke-width="4" stroke-linejoin="round"/>';
const flor='<g class="det" transform="translate(326 322) scale(1.15)"><g fill="#fff" stroke="#1f0b3d" stroke-width="3"><circle cx="0.0" cy="-13.0" r="10"/><circle cx="12.4" cy="-4.0" r="10"/><circle cx="7.6" cy="10.5" r="10"/><circle cx="-7.6" cy="10.5" r="10"/><circle cx="-12.4" cy="-4.0" r="10"/></g><circle r="9" fill="#ff4b2b"/></g>';
const OCULOS=/<circle[^>]*r="42"[^>]*>|<path d="M196 218[^>]*>/g;
function figura(k,n=nivel(k)){let v=P[k].svg;if(n>2)v=v.replace(OCULOS,m=>m.replace(/#ff4b2b/gi,'#ffb81c'));return n?v.replace(/<\/svg>\s*$/,(n>0?estrela:'')+(n>1?flor:'')+'</svg>'):v}
/* fitas marcadoras: aparecem com 3, 7 e 14 dias de leitura do mesmo livro */
const FITAS=[3,7,14],fitas=b=>{const n=b?.id&&D.leitura[b.id]?FITAS.filter(x=>diasDe(b.id).length>=x).length:0;return n?`<span class="fitas" aria-hidden="true">${'<i></i>'.repeat(n)}</span>`:''};
const moca=(k,b,ex='',n)=>`<div class="moca">${figura(k,n)}${b?`<div class="seg">${fitas(b)}${capa(b,P[k].b+P[k].r)}${ex}${mao('e')}${mao('d')}</div>`:''}</div>`;

/* ---------- animação ---------- */
const mola='cubic-bezier(.34,1.56,.64,1)',sai_='cubic-bezier(.23,1,.32,1)';
const an=(e,q,o)=>{if(!e||calmo||!e.animate)return Promise.resolve();return e.animate(q,{fill:'backwards',easing:sai_,duration:400,...o}).finished.catch(()=>{})};
const espera=ms=>new Promise(r=>setTimeout(r,calmo?0:ms));
const chapeu=(m,d=0)=>m&&an($('.topo',m),[{transform:'translateY(-420px) rotate(-24deg)'},{transform:'translateY(14px) rotate(5deg)',offset:.6,easing:'ease-out'},{transform:'translateY(-12px) rotate(-3deg)',offset:.8},{transform:'none'}],{duration:720,delay:d,easing:'cubic-bezier(.5,0,.8,.5)'});
const sobe=(m,d=0)=>an(m,[{transform:'translateY(70%)'},{transform:'none'}],{duration:520,delay:d});
function pecas(n=34){if(calmo)return;const w=document.createElement('div');w.className='pecas';w.setAttribute('aria-hidden','true');document.body.append(w);const W=w.clientWidth,H=w.clientHeight,C=['#6d3df2','#cfb8ff','#ff4b2b','#ffb81c','#ff9ccb','#fff'],F=['50%','0','50% 50% 0 0','0 100% 0 0'];
  for(let i=0;i<n;i++){const e=document.createElement('i'),s=12+Math.random()*20,dx=(Math.random()-.5)*Math.min(W,760)*1.2,up=-(H*.25+Math.random()*H*.4);e.style.cssText=`width:${s}px;height:${s}px;left:${W/2}px;top:${H*.55}px;background:${C[i%6]};border-radius:${F[i%4]}`;w.append(e);
    e.animate([{transform:'translate(0,0) rotate(0)',easing:'cubic-bezier(.1,.7,.4,1)'},{transform:`translate(${dx*.7}px,${up}px) rotate(${200*Math.random()}deg)`,offset:.38,easing:'cubic-bezier(.5,0,.9,.6)'},{transform:`translate(${dx}px,${H*.6}px) rotate(${700*Math.random()}deg)`}],{duration:1500+Math.random()*900,fill:'forwards'})}
  setTimeout(()=>w.remove(),2500)}
let tA;function aviso(t,desfaz){$('.aviso')?.remove();const e=document.createElement('div');e.className='aviso';e.setAttribute('role','status');const s=document.createElement('span');s.textContent=t;e.append(s);if(desfaz){const b=document.createElement('button');b.textContent='Desfazer';b.onclick=()=>{e.remove();desfaz()};e.append(b)}document.body.append(e);an(e,[{transform:'translateY(30px)',opacity:0},{transform:'none',opacity:1}],{duration:240});clearTimeout(tA);tA=setTimeout(()=>e.remove(),desfaz?8000:3200)}
function olha(e){for(const m of $$('.moca')){const r=m.getBoundingClientRect();if(!r.width||r.bottom<0||r.top>innerHeight)continue;const dx=e.clientX-(r.left+r.width/2),dy=e.clientY-(r.top+r.height*.52),d=Math.hypot(dx,dy)||1,f=Math.min(1,d/120);$$('.pup',m).forEach(p=>p.style.translate=`${dx/d*13*f-4}px ${dy/d*9*f}px`)}}
addEventListener('pointermove',olha,{passive:true});addEventListener('pointerdown',olha,{passive:true});

/* ---------- missões: 3 opções que trocam a cada 4 semanas; ela escolhe 1 ---------- */
const MARCO=new Date(2026,11,21,12),PER=28;
const periodo=(d=new Date())=>Math.floor((new Date(d.getFullYear(),d.getMonth(),d.getDate(),12)-MARCO)/864e5/PER+1e-3);
const iniP=p=>{const d=new Date(MARCO);d.setDate(d.getDate()+p*PER);return d};
const noP=(q,p)=>!!q&&periodo(new Date(q))===p;
const terminados=p=>vivos().filter(b=>{const l=D.leitura[b.id];return l?.s==='lido'&&l.jogo&&noP(l.quando,p)});
/* maior número de dias lidos, no período, de um livro começado por aquele caminho */
const diasVia=(p,via)=>Math.max(0,...Object.entries(D.leitura).filter(([,l])=>l.via===via&&noP(l.ini,p)).map(([id])=>diasDe(id).filter(d=>periodo(new Date(d+'T12:00:00'))===p).length));
const diasP=p=>Object.keys(D.diario).filter(x=>periodo(new Date(x+'T12:00:00'))===p);
const semanaCheia=p=>{const n={};diasP(p).forEach(x=>{const d=new Date(x+'T12:00:00');d.setDate(d.getDate()-diaSem(d));n[iso(d)]=(n[iso(d)]||0)+1});return Math.max(0,...Object.values(n))};
const inedito=b=>{const k=kd(b.c),q=D.leitura[b.id].quando||'';return k!=='base'&&!vivos().some(o=>o.id!==b.id&&kd(o.c)===k&&lido(o)&&(D.leitura[o.id].quando||'')<q)};
const MIS={
  semana:{k:'fem',t:'Ler em 4 dias da mesma semana',de:4,n:semanaCheia},
  termina:{k:'rom',t:'Terminar um livro',de:1,n:p=>terminados(p).length},
  nova:{k:'his',t:'Terminar um livro de uma categoria que falta na coleção',de:1,n:p=>terminados(p).filter(inedito).length},
  duelo:{k:'fan',t:'Ler em 3 dias o livro que ganhou um duelo',de:3,n:p=>diasVia(p,'duelo')},
  frase:{k:'poe',t:'Terminar um livro e escrever uma frase sobre ele',de:1,n:p=>terminados(p).filter(b=>D.leitura[b.id].frase).length},
  oito:{k:'cla',t:'Ler em 8 dias destas 4 semanas',de:8,n:p=>diasP(p).length},
  carta:{k:'qua',t:'Ler em 3 dias um livro escondido por uma personagem',de:3,n:p=>diasVia(p,'carta')},
  sombra:{k:'det',t:'Ler em 3 dias um livro achado nas sombras da coleção',de:3,n:p=>diasVia(p,'sombra')},
  plano:{k:'edu',t:'Ter um plano de leitura e ler em 3 dias',de:3,n:p=>D.perfil.plano?diasP(p).length:0},
  notas:{k:'fil',t:'Anotar onde parou em 3 dias',de:3,n:p=>new Set(vivos().flatMap(b=>notas(b.id)).filter(n=>noP(n.em,p)).map(n=>iso(new Date(n.em)))).size},
  volta:{k:'cie',t:'Retomar um livro pausado e ler em 3 dias',de:3,n:p=>diasVia(p,'volta')},
  outro:{k:'pol',t:'Terminar mais um livro de uma categoria da sua coleção',de:1,n:p=>terminados(p).filter(b=>kd(b.c)!=='base'&&!inedito(b)).length}};
const GRUPOS=[['semana','termina','nova'],['duelo','frase','oito'],['carta','sombra','plano'],['notas','volta','outro']];
const opcoes=p=>GRUPOS[((p%4)+4)%4];
const missao=()=>{const p=periodo(),m=D.perfil.missao;return m&&m.p===p&&MIS[m.k]?m.k:''};
const estadoM=()=>{const k=missao();return k?Math.min(MIS[k].de,MIS[k].n(periodo())):0};
/* avisa quando uma ação completa a missão escolhida */
function comMissao(f){const k=missao(),a=estadoM(),r=f(),b=estadoM();return{r,feita:!!k&&a<MIS[k].de&&b>=MIS[k].de}}

/* ---------- telas ---------- */
function semana(){const t=diaSem();return`<ol class="dias" aria-label="Dias desta semana em que você leu este livro">${SEM.map((n,i)=>{const id=iso(dia(i-t)),ok=leuNo(S.atual,id);return`<li class="${ok?'ok':''}"><button data-a="dia" data-id="${id}" data-i="${i}" aria-pressed="${ok}" aria-label="${i===t?'Hoje':SEML[i]}" ${i>t?'disabled':''}><i><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 13l5 5 9-11"/></svg></i>${i===t?'hoje':n}</button></li>`}).join('')}</ol>`}
const hojeLeu=()=>leuNo(S.atual,iso(new Date()));
/* perguntas que trocam a cada anotação */
const PERG=['O que acabou de acontecer?','O que você quer descobrir na próxima vez?','Que trecho você quer guardar?','Com o que você não concordou?','O que esta parte lembrou?','Qual ideia você contaria para alguém?'];
const PFIM=['O que ficou deste livro para você?','Para quem você indicaria este livro, e por quê?','O que você pensa diferente depois deste livro?'];
const pfim=id=>PFIM[hash(id)%PFIM.length];
function parou(b){const N=notas(b.id),n=N[N.length-1],k=kd(b.c),q=PERG[N.length%PERG.length];
  if(S.notaAberta)return`<form class="parou" data-f="nota" data-id="${h(b.id)}"><label>Onde você parou?<input class="campo" id="no" maxlength="80" placeholder="Página 84, capítulo 5…" autocomplete="off"></label><label>${q}<textarea class="campo area" id="nx" maxlength="500" rows="3" data-p="${h(q)}"></textarea></label><p>Salvar também marca a leitura de hoje.</p><button class="btn wide ${bot(k)}">Salvar</button><button class="btn o wide" type="button" data-a="notaFecha">Cancelar</button></form>`;
  return`${n?`<div class="parou"><b>${n.onde?`Você parou em: ${h(n.onde)}`:'Sua última anotação'}</b>${n.texto?`<p class="cita">${h(n.texto)}</p>`:''}<small>${curta(n.em)}</small>${N.length>1?`<button class="lig" data-a="frases" data-fr="${h(b.id)}">Ver as ${N.length} anotações</button>`:''}</div>`:''}`}
/* uma frase antiga por dia */
function destaque(){const L=vivos().flatMap(b=>[...(D.leitura[b.id]?.frase?[{b,t:D.leitura[b.id].frase,q:D.leitura[b.id].quando}]:[]),...(b.id===S.atual?[]:notas(b.id).filter(n=>n.texto).map(n=>({b,t:n.texto,q:n.em})))]);
  if(!L.length)return`<section class="sec destaque" style="${cor('#6d3df2')}"><h2>Minhas frases</h2><p>O que você escrever sobre os livros volta a aparecer aqui, uma frase por dia.</p></section>`;
  const x=L.sort((a,b)=>(a.q||'').localeCompare(b.q||'')||a.b.id.localeCompare(b.b.id))[hash(iso(new Date()))%L.length];
  return`<section class="sec destaque" style="${cor('#6d3df2')}"><h2>Você escreveu</h2><div class="lembra"><button data-a="ficha" data-id="${h(x.b.id)}" aria-label="Abrir ${h(x.b.t)}">${capa(x.b)}</button><div><p class="t dito">${h(x.t)}</p><p>Sobre ${h(x.b.t)}</p></div></div><button class="btn w wide" data-a="frases" data-fr="tudo">Ver minhas frases</button></section>`}
function plano(){const p=D.perfil.plano,k=S.atual?kd(por(S.atual).c):'base';
  if(S.planoAberto)return`<form class="parou plano" data-f="plano"><label>Quando eu…<input class="campo" id="pq" maxlength="120" placeholder="terminar o jantar" value="${h(p?.quando)}" autocomplete="off"></label><label>vou ler…<input class="campo" id="po" maxlength="120" placeholder="10 minutos no sofá" value="${h(p?.oque)}" autocomplete="off"></label><button class="btn wide ${bot(k)}">Salvar plano</button><div class="dupla"><button type="button" class="btn o" data-a="planoFecha">Cancelar</button>${p?'<button type="button" class="btn o" data-a="planoTira">Tirar o plano</button>':''}</div></form>`;
  return p?`<p class="meuplano"><b class="dito2">Quando eu ${h(p.quando)}, vou ler ${h(p.oque)}.</b> <button class="lig" data-a="planoAbre">Mudar</button></p>`:`<button class="lig" data-a="planoAbre">Escrever meu plano de leitura</button>`}
function missoes(){const p=periodo(),k=missao(),ate=iniP(p+1);ate.setDate(ate.getDate()-1);
  const li=(x,b)=>{const m=MIS[x],n=Math.min(m.de,m.n(p)),f=n>=m.de;return`<li class="${b&&f?'feita':''}">${b?'':`<button data-a="missao" data-k="${x}">`}<span class="q" style="background:${P[m.k].b}">${moca(m.k)}</span><b>${m.t}</b><span class="n">${b?(f?'Feita':n+' de '+m.de):'Escolher'}</span>${b?'':'</button>'}</li>`};
  const abre=!k||S.missaoAberta;
  return`<section class="sec" id="missoes" style="${cor('#1a7a62')}"><h2>Missão</h2><p>${abre?'Escolha uma, se quiser.':'Vale até '+ate.toLocaleDateString('pt-BR',{day:'numeric',month:'long'})+'. Depois chegam três novas.'}</p><ul class="miss">${abre?opcoes(p).map(x=>li(x,0)).join(''):li(k,1)}</ul>${k?`<button class="btn o wide" data-a="missaoAbre">${abre?'Manter a atual':'Trocar de missão'}</button>`:''}</section>`}
function agora(){const E=lendo(),b=E.find(x=>x.id===S.atual)||E[0],k=b?kd(b.c):'base',p=P[k],C=cats().filter(c=>c!=='Revistas');S.atual=b?.id||'';
  return`<div class="duas"><div class="esq" style="background:${p.r}"><section class="palco ${b?'mostra':''}" style="${cor(p.b)};--r:${p.r}"><h1>${b?'Lendo agora':'Minha biblioteca'}</h1>${moca(k,b)}</section>
  <section class="fala" style="${cor(p.r)}">${b?`<h2><button data-a="ficha" data-id="${h(b.id)}">${h(b.t)}</button></h2><p>${h(b.a||'Autor a completar')}</p><p class="cat">${h(b.c)}</p>
  ${parou(b)}${plano()}
  <button class="btn wide ${bot(k)}" id="li" data-a="li">${hojeLeu()?'Lido hoje':'Hoje eu li'}</button>${semana()}
  ${S.notaAberta?'':'<button class="btn wide o" data-a="notaAbre">Anotar onde parei</button>'}<button class="btn wide o" data-a="fim">Terminei</button>
  <div class="dupla"><button class="btn o" data-a="pausa">Pausar</button><button class="btn o" data-a="larga">Não quero continuar</button></div>
  ${E.length>1?`<p class="cat">Também lendo</p><div class="tambem">${E.filter(x=>x.id!==b.id).map(x=>`<button data-a="atual" data-id="${h(x.id)}" aria-label="Mostrar ${h(x.t)}">${capa(x)}</button>`).join('')}</div>`:''}`:`<h2>Qual vem agora?</h2><p>Veja o que as personagens trouxeram ou faça um duelo.</p>`}</section></div>
  <div class="dir"><section class="sec" id="depois" style="${cor('#ff9ccb')}"><h2>${b?'E depois?':'Três livros'}</h2><p>Cada personagem esconde um livro que você tem e não leu. Toque para ver.</p><div class="tres" id="mao"></div>
  <label class="esc">Sortear de<select class="campo" id="mcat"><option value="">todas as categorias</option>${C.map(c=>`<option ${c===S.mcat?'selected':''}>${h(c)}</option>`).join('')}</select></label>
  <button class="btn w wide" data-a="sorteia">Trocar as três</button><button class="btn wide" data-a="duelo">Fazer um duelo de livros</button></section>
  ${pausados().length?`<section class="sec pausados" style="${cor('#cfb8ff')}"><h2>Pausados</h2><p>Suas anotações continuam guardadas.</p><div class="linhaP">${pausados().map(x=>{const n=notas(x.id).slice(-1)[0];return`<div><button data-a="ficha" data-id="${h(x.id)}" aria-label="Abrir ${h(x.t)}">${capa(x)}</button><div><b>${h(x.t)}</b>${n?.onde?`<span>Parou em: ${h(n.onde)}</span>`:''}<button class="btn" data-a="ler" data-via="volta" data-id="${h(x.id)}" aria-label="Retomar ${h(x.t)}">Retomar</button></div></div>`}).join('')}</div></section>`:''}
  ${destaque()}${missoes()}
  <section class="nota"><p>Conta</p><button class="btn o" data-a="autoCapas" aria-pressed="${AUTO()}">Capas automáticas: ${AUTO()?'ligadas':'desligadas'}</button><button class="btn o" data-a="exporta">Baixar cópia dos dados</button><button class="btn o" data-a="importa">Restaurar de uma cópia</button><div class="dupla"><button class="btn o" data-a="sair">Sair</button><button class="btn o" data-a="sairTodos">Sair de todos os aparelhos</button></div></section></div></div>`}
const cartaH=(c,i)=>{const b=por(c.id);if(!b)return'';const k=kd(b.c);return c.v?`<button class="sorte" data-a="ficha" data-id="${h(b.id)}" data-via="carta" aria-label="Ver ${h(b.t)}">${capa(b)}</button><b>${h(b.t)}</b><button class="btn" data-a="ler" data-via="carta" data-id="${h(b.id)}" aria-label="Ler ${h(b.t)}">Ler</button>`:`<button class="sorte" data-a="vira" data-i="${i}" style="background:${P[k].b}" aria-label="Ver o livro escondido de ${h(b.c)}">${moca(k)}</button><b>${h(b.c)}</b>`};
function sorteia(){const antes=new Set(S.mao.map(c=>c.id)),M=monte(S.mcat);let F=mist(M.filter(b=>!antes.has(b.id)));if(F.length<3)F=[...F,...mist(M.filter(b=>antes.has(b.id)))];
  const v=new Set(),o=[];for(const b of F){if(!S.mcat&&v.has(b.c))continue;v.add(b.c);o.push({id:b.id,v:0});if(o.length===3)break}S.mao=o;guarda('mb-mao',{mao:S.mao,mcat:S.mcat})}
function poeMao(){const m=$('#mao');if(!m)return;const ok=S.mao.filter(c=>{const b=por(c.id);return b&&!b.apagado&&!est(b)});if(ok.length!==S.mao.length||!ok.length){const t=new Set(ok.map(c=>c.id));const n=monte(S.mcat).filter(b=>!t.has(b.id));S.mao=[...ok,...mist(n).slice(0,3-ok.length).map(b=>({id:b.id,v:0}))];guarda('mb-mao',{mao:S.mao,mcat:S.mcat})}
  m.innerHTML=S.mao.map((c,i)=>`<div>${cartaH(c,i)}</div>`).join('')||'<p style="grid-column:1/-1;font-weight:700">Não há livros não lidos nesta escolha.</p>'}

/* todas as palavras, em qualquer ordem: título, autoria, editora, tradução ou ISBN. Sem resultado, aceita 1 letra errada. */
const partes=q=>norm(q).split(/[^a-z0-9]+/).filter(Boolean);
function umaLetra(a,b){if(Math.abs(a.length-b.length)>1)return false;let i=0,j=0,e=0;while(i<a.length&&j<b.length){if(a[i]===b[j]){i++;j++;continue}if(++e>1)return false;if(a.length>b.length)i++;else if(a.length<b.length)j++;else{i++;j++}}return e+(a.length-i)+(b.length-j)<=1}
let cA={q:null};
function acha(q){const c=isbnDe(q);const P=c?[c]:partes(q),V=vivos();if(!P.length)return new Set(V.map(b=>b.id));
  const L=V.filter(b=>P.every(p=>b.x.includes(p)));if(L.length||c)return new Set(L.map(b=>b.id));
  return new Set(V.filter(b=>{const W=partes(b.x);return P.every(p=>b.x.includes(p)||p.length>4&&W.some(w=>umaLetra(p,w)))}).map(b=>b.id))}
function lista(){const q=norm(S.q.trim()),A=q?acha(S.q):null,az=(a,b)=>a.t.localeCompare(b.t,'pt-BR');
  const L=vivos().filter(b=>(!S.cat||b.c===S.cat)&&(!A||A.has(b.id))&&(S.filtro==='todos'||(S.filtro==='lidos'?lido(b):S.filtro==='parados'?['pausado','largado'].includes(est(b)):!est(b))));
  if(S.ordem==='c')return L.sort((a,b)=>a.c.localeCompare(b.c,'pt-BR')||az(a,b));if(S.ordem==='a')return L.sort((a,b)=>(a.a||'zz').localeCompare(b.a||'zz','pt-BR')||az(a,b));
  if(S.ordem==='t'||q||S.lista)return L.sort(az);const f=b=>b.img||b.capa?1:0;return L.sort((a,b)=>f(b)-f(a)||hash(a.id)-hash(b.id))}
let lim=48;
const selo=b=>est(b)?`<span class="selo">${NOME[est(b)]}</span>`:'';
const capaB=b=>`<button class="capa" data-a="${S.marca?'marca':'ficha'}" data-id="${h(b.id)}" ${S.marca?`aria-pressed="${lido(b)}"`:''} aria-label="${h([b.t,b.a,NOME[est(b)]||'não lido'].filter(Boolean).join(', '))}">${capa(b)}${selo(b)}</button>`;
function grade(){const L=lista(),q=S.q.trim();document.body.classList.toggle('buscando',!!q&&!S.marca);
  const r=q?`<h2 class="resp" role="status">${L.length?`Sim. Você tem ${plu(L.length,'livro','livros')}.`:S.cat||S.filtro!=='todos'?'Nada com estes filtros.':'Não. Você não tem.'}</h2>${L.length&&(S.cat||S.filtro!=='todos')?'<div class="nada"><button class="btn o" data-a="limpaF">Buscar em todos os livros</button></div>':''}`:'';
  const fim=q&&!S.marca?lojasH(q,L.length):'';
  if(!L.length)return`${r}<div class="nada"><p>${q&&(S.cat||S.filtro!=='todos')?'A busca olhou só os filtros marcados acima.':q?`Entre os seus livros, não há “${h(q)}”.`:'Nenhum livro aqui.'}</p>${S.cat||S.filtro!=='todos'?'<button class="btn o" data-a="limpaF">Tirar os filtros</button>':''}${q?'':'<button class="btn" data-a="addQ">Adicionar um livro</button>'}</div>${fim}`;
  if(S.lista&&!S.marca)return`${r}<ul class="linhas">${L.slice(0,lim*2).map(b=>`<li><button data-a="ficha" data-id="${h(b.id)}"><b>${h(b.t)}</b><span>${h(b.a||'Autor a completar')}</span>${est(b)?`<em>${NOME[est(b)]}</em>`:''}</button></li>`).join('')}</ul>${fim}`;
  return`${r}<div class="grade">${L.slice(0,lim).map(capaB).join('')}</div>${fim}`}
/* a mesma busca, nas livrarias: sozinha quando ela não tem o livro; pelo botão quando tem */
let LOJ={q:'',res:null,msg:''},tL=0;
function lojasH(q,tem){const eh=LOJ.q===q;
  if(!eh&&!tem&&q.length>2){clearTimeout(tL);tL=setTimeout(()=>procuraLojas(q),700)}
  return`<section class="lojas" id="lojas" aria-live="polite"><h2>Nas livrarias</h2>${eh?`${LOJ.msg?`<p>${h(LOJ.msg)}</p>`:''}${LOJ.res?.length?edicoesH(LOJ.res,'pegaLoja'):''}`:tem?'<button class="btn o" data-a="lojas">Procurar edições nas livrarias</button>':'<p>Buscando edições…</p>'}${eh&&LOJ.res?'<button class="btn o" data-a="addQ">Preencher à mão</button>':''}</section>`}
const poeLoj=()=>{const e=$('#lojas'),q=S.q.trim();if(e&&S.tela==='tenho')e.outerHTML=lojasH(q,lista().length)};
async function procuraLojas(q){if(S.tela!=='tenho'||S.q.trim()!==q)return;LOJ={q,res:null,msg:'Buscando edições…'};poeLoj();const r=await pedeEd(q);if(!r||LOJ.q!==q)return;LOJ={q,...r};poeLoj()}
function contas(){const V=vivos(),l=V.filter(lido).length,e=V.filter(b=>est(b)==='lendo').length;const p=pausados().length;return`${plu(l,'lido','lidos')}<br>${e} lendo${p?`<br>${plu(p,'pausado','pausados')}`:''}`}
function tenho(){const n=porCat(),ap=B.filter(b=>b.apagado).length;
  return`<section class="topo-n"><div class="l"><h1 id="total">${vivos().length}</h1><p id="contas">${contas()}</p></div><h2>livros meus</h2><input class="campo" id="q" type="search" enterkeyhint="search" autocomplete="off" aria-label="Buscar nos meus livros" placeholder="Título, autora, editora ou ISBN" value="${h(S.q)}"></section>
  <section class="sec filtros"><h2>Categorias</h2><div class="rola">${cats().map(c=>`<button class="catb" data-a="cat" data-c="${h(c)}" aria-pressed="${S.cat===c}"><span class="q" style="background:${P[kd(c)].b}">${moca(kd(c))}</span><span>${h(c)}</span><span>${plu(n[c],'livro','livros')}</span></button>`).join('')}</div>
  <div class="linha">${[['todos','Todos'],['nao','Não lidos'],['lidos','Lidos'],...(vivos().some(b=>['pausado','largado'].includes(est(b)))?[['parados','Pausados e não continuados']]:[])].map(([k,t])=>`<button class="btn ${S.filtro===k?'':'o'}" data-a="filtro" data-k="${k}" aria-pressed="${S.filtro===k}">${t}</button>`).join('')}</div>
  <div class="linha"><select class="campo" id="ordem" aria-label="Ordem dos livros">${[['','Misturados'],['t','Por título'],['a','Por autor'],['c','Por categoria']].map(([v,t])=>`<option value="${v}" ${S.ordem===v?'selected':''}>${t}</option>`).join('')}</select><button class="btn o" data-a="modo">${S.lista?'Ver capas':'Ver lista'}</button></div>
  <div class="linha"><button class="btn o" data-a="marcar">Marcar vários lidos</button>${ap?`<button class="btn o" data-a="apagados">Apagados (${ap})</button>`:''}</div></section>
  ${S.marca?'<div class="barra" role="status"><b>Toque nas capas dos livros que você já leu. Toque de novo para desfazer.</b><button class="btn m" data-a="pronto">Pronto</button></div>':''}<div id="g">${grade()}</div>`}

function colecao(){const T=catsLidas(),n=porCat(),g=CH.filter(k=>T.has(k)),f=CH.filter(k=>!T.has(k)&&n[P[k].n]),L=lidos();
  return`<section class="sec cab" style="${cor('#6d3df2')}"><h1>${g.length} de ${CH.length}</h1><h2>personagens na coleção</h2><p>Termine um livro de uma categoria e a personagem dela entra aqui, com o livro na mão. Com mais livros da mesma categoria, ela ganha detalhes novos.</p></section>
  <section class="par">${g.map((k,i)=>`<button class="ganha ${g.length%2&&i===g.length-1?'larga':''}" data-a="verCat" data-c="${h(P[k].n)}" style="--r:${P[k].r};${cor(P[k].b)}"><span><span class="t">${h(P[k].n)}</span>${plu(lidosC(k),'lido','lidos')}${nivel(k)<3?`<span>${DET[nivel(k)][0].toUpperCase()+DET[nivel(k)].slice(1)} com ${NIVEIS[nivel(k)]} lidos</span>`:''}</span>${moca(k,L.find(b=>kd(b.c)===k))}</button>`).join('')}</section>
  ${f.length?`<section class="sec"><h2>Nas sombras</h2><p>Toque em uma sombra para sortear um livro dessa categoria.</p><div class="falta">${f.map(k=>`<button data-a="quero" data-k="${k}"><span class="q">${moca(k,null,'',0)}</span>${h(P[k].n)}</button>`).join('')}</div></section>`:''}
  <section class="sec" style="${cor('#ffb81c')}"><h2>Já li</h2><p>${L.length?`${plu(L.length,'livro lido','livros lidos')}.`:'Nenhum livro marcado como lido.'}</p><button class="btn w wide" data-a="frases" data-fr="tudo">Ver minhas frases</button><button class="btn wide" data-a="marcar">Marcar livros que já li</button></section>
  <div class="grade lidos">${L.map(b=>`<button class="capa" data-a="ficha" data-id="${h(b.id)}" aria-label="${h(b.t)}, ${h(b.a)}">${capa(b)}</button>`).join('')}</div>`}

function frases(){const f=S.fr,um=f!=='tudo'&&f!=='fim'&&f!=='meio'?por(f):null;
  const L=vivos().filter(b=>!um||b.id===um.id).flatMap(b=>[...(D.leitura[b.id]?.frase&&f!=='meio'?[{b,t:D.leitura[b.id].frase,q:D.leitura[b.id].quando,fim:1}]:[]),...(f==='fim'?[]:notas(b.id).map((n,i)=>({b,i,t:n.texto,onde:n.onde,p:n.p,q:n.em})))]).sort((a,b)=>(b.q||'').localeCompare(a.q||''));
  return`<section class="sec cab" style="${cor('#6d3df2')}"><button class="lig" data-a="voltaF">Voltar</button><h1 class="hf">Minhas frases</h1><p>${um?`Anotações de ${h(um.t)}.`:'O que você escreveu durante e depois dos livros.'}</p><div class="linha">${[['tudo','Tudo'],['fim','Ao terminar'],['meio','Durante a leitura']].map(([k,t])=>`<button class="btn ${f===k?'m':'o'}" data-a="fr" data-k="${k}" aria-pressed="${f===k}">${t}</button>`).join('')}</div></section>
  <section class="sec">${L.length?`<ul class="escritos">${L.map(x=>`<li><button data-a="ficha" data-id="${h(x.b.id)}" aria-label="Abrir ${h(x.b.t)}">${capa(x.b)}</button><div>${x.p&&x.t?`<small>${h(x.p)}</small>`:''}${x.t?`<p class="t">${h(x.t)}</p>`:''}${x.onde?`<p>Parou em: ${h(x.onde)}</p>`:''}<small>${h(x.b.t)}${x.q?', '+curta(x.q):''}</small>${x.fim?'':`<button class="lig" data-a="notaEdita" data-id="${h(x.b.id)}" data-i="${x.i}" aria-label="Editar anotação de ${h(x.b.t)}">Editar</button>`}</div></li>`).join('')}</ul>`:`<p>Nada escrito ainda. Toque em “Anotar onde parei” durante uma leitura.</p>`}</section>`}
const formVazio=(t='')=>({id:'',t,a:'',c:cats()[0]||'Romance e conto',capa:'',img:0,foto:'',ed:'',isbn:''});
function previa(){const f=S.form;return{...f,id:f.id||'novo',img:f.foto||f.capa?0:f.img}}
function novo(){const f=S.form||=formVazio(),k=kd(f.c),tem=f.foto||f.capa||f.img;
  return`<div class="duas"><div class="esq" style="background:${P[k].r}"><section class="palco mostra" style="${cor(P[k].b)};--r:${P[k].r}"><h1>${f.id?'Editar livro':'Livro novo'}</h1>${moca(k,previa())}</section><div class="fala vazia" style="${cor(P[k].r)}"></div></div>
  <form class="sec novo" data-f="livro" style="${cor(P[k].r)}" novalidate>
  <div class="grupo procura"><b>${f.id?'Procurar outra edição':'Procurar o livro'}</b><button class="btn w" type="button" data-a="scan">Ler código de barras</button>
  <div id="scan" hidden><video id="scan-v" playsinline muted autoplay></video><p id="scan-msg" role="status"></p><button class="btn o wide" type="button" data-a="scanPara">Cancelar leitura</button></div>
  <label for="eq">Título, autoria, editora, tradução ou ISBN</label><div class="junto"><input class="campo" id="eq" type="search" maxlength="120" enterkeyhint="search" autocomplete="off" value="${h(f.eq??(f.t?(f.t.split(/[(:;/]/)[0].trim()+(/^(an[oô]nimo|v[aá]rios)/i.test(f.a)?'':' '+f.a.split(/[,;(]/)[0])).trim():''))}"><button class="btn w" type="button" data-a="buscaEd">Buscar</button></div><div id="achadas" aria-live="polite">${achadasH()}</div></div>
  <label>Título<input class="campo" id="nt" maxlength="300" value="${h(f.t)}" autocomplete="off" aria-describedby="erro"></label><p id="erro" class="erro" role="alert" hidden></p><label>Autor<input class="campo" id="na" maxlength="200" value="${h(f.a)}" autocomplete="off"></label><label>Edição<input class="campo" id="ne" maxlength="200" value="${h(f.ed)}" placeholder="Editora, ano, tradução" autocomplete="off"></label>
  <div class="grupo"><b>Capa</b><button class="btn w" type="button" data-a="fotoCapa">Usar uma foto</button>${tem?'<button class="btn o" type="button" data-a="tiraCapa">Tirar esta capa</button>':''}</div>
  <label>Categoria<input class="campo" id="nc" maxlength="60" value="${h(f.c)}" list="lc" autocomplete="off"><datalist id="lc">${[...new Set([...CH.map(x=>P[x].n),...cats()])].map(c=>`<option value="${h(c)}">`).join('')}</datalist></label>
  <div class="bolas">${CH.map(x=>`<button type="button" data-a="ncat" data-k="${x}" aria-label="${h(P[x].n)}" aria-pressed="${x===k}" style="background:${P[x].b}">${moca(x)}</button>`).join('')}</div>
  <button class="btn wide ${bot(k)}" id="salvar">${f.id?'Salvar alterações':'Salvar livro'}</button>${f.id?'<button class="btn wide o" type="button" data-a="cancela">Cancelar</button>':''}</form></div>`}
function lerForm(){if(S.form&&$('#nt')){S.form.t=$('#nt').value;S.form.a=$('#na').value;S.form.ed=$('#ne').value;S.form.eq=$('#eq').value;S.form.c=$('#nc').value.trim()||'Outros'}}

function entrar(erro=''){return`<div class="porta"><section class="palco" style="${cor('#6d3df2')};--r:#ffb81c"><h1>Minha biblioteca</h1>${moca('base')}</section><form class="fala" data-f="entrar" style="${cor('#ffb81c')}"><input type="text" name="username" value="biblioteca" autocomplete="username" hidden><label>Senha<input class="campo" id="senha" type="password" name="password" autocomplete="current-password" required></label><p class="erro" role="alert" ${erro?'':'hidden'}>${h(erro)}</p><button class="btn wide">Entrar</button></form></div>`}
function vazia(){return`<div class="porta"><section class="palco" style="${cor('#ff9ccb')};--r:#1f0b3d"><h1>Biblioteca vazia</h1>${moca('base')}</section><section class="fala" style="${cor('#1f0b3d')}"><h2>Traga seus livros</h2><p>Escolha o arquivo com a cópia dos seus dados.</p><button class="btn m wide" data-a="importa">Escolher o arquivo</button><button class="btn o wide" data-a="comeca0">Adicionar um livro à mão</button><button class="btn o wide" data-a="sair">Sair</button></section></div>`}

/* ---------- navegação ---------- */
const TELAS={frases,agora,tenho,colecao,novo,entrar:()=>entrar(),vazia};
function vai(t,topo=true){
  if(scan)paraScan();
  if(token&&carregou&&!B.length&&t!=='novo')t='vazia';
  S.tela=t;document.body.dataset.tela=t;const y=scrollY,f=document.activeElement,sel=f?.dataset?.a&&$('#main').contains(f)?`[data-a="${f.dataset.a}"]`+['id','k','i'].map(x=>f.dataset[x]?`[data-${x}="${CSS.escape(f.dataset[x])}"]`:'').join(''):f?.id?'#'+CSS.escape(f.id):'';
  if(topo)lim=48;$('#main').innerHTML=TELAS[t]();$('#nav').hidden=t==='entrar'||t==='vazia';
  $$('#nav button').forEach(b=>b.dataset.t===t?b.setAttribute('aria-current','page'):b.removeAttribute('aria-current'));
  if(t==='agora')poeMao();
  if(topo)scrollTo(0,0);else{scrollTo(0,y);if(sel)$('#main '+sel)?.focus({preventScroll:true})}}
const refaz=()=>{if(S.tela==='entrar')return;if(S.tela==='novo'){lerForm()}vai(S.tela==='vazia'?'agora':S.tela,false)};
function entra(){const m=$('.palco .moca');if(!m)return;sobe(m);chapeu(m,380);an($('.palco h1'),[{transform:'translateY(-120%)'},{transform:'none'}],{duration:420})}
const cascata=()=>$$('#g .capa').slice(0,12).forEach((c,i)=>an(c,[{transform:'translateY(26px)',opacity:0},{transform:'none',opacity:1}],{duration:260,delay:i*22}));
const poeG=()=>{const g=$('#g');if(g)g.innerHTML=grade()};

/* ---------- camadas ---------- */
let volta=null;
function camada(html,cls,rotulo){fecha(false);volta=document.activeElement;const e=document.createElement('div');e.className='cam '+cls;e.setAttribute('role','dialog');e.setAttribute('aria-modal','true');e.setAttribute('aria-label',rotulo);e.tabIndex=-1;e.innerHTML=html;document.body.append(e);document.documentElement.classList.add('preso');$('#main').inert=$('#nav').inert=true;e.focus({preventScroll:true});return e}
function fecha(foco=true){const L=$$('.cam');if(!L.length)return;L.forEach(e=>e.remove());U=null;document.documentElement.classList.remove('preso');$('#main').inert=$('#nav').inert=false;if(foco&&volta?.isConnected)volta.focus({preventScroll:true})}

/* ---------- leitura ---------- */
const guardado=id=>{const l=D.leitura[id]||{};return{...(l.frase?{frase:l.frase}:{}),...(l.notas?.length?{notas:l.notas}:{})}};
async function comeca(id,via=''){fecha(false);const b=por(id);if(!b)return;
  const{r,feita}=comMissao(()=>grava('leitura',id,{...guardado(id),s:'lendo',quando:agoraISO(),ini:agoraISO(),...(via?{via}:{})}));
  S.atual=id;S.mao=S.mao.filter(c=>c.id!==id);vai('agora');const p=$('.palco'),m=$('.moca',p);an(p,[{clipPath:'circle(0 at 50% 100%)'},{clipPath:'circle(150% at 50% 100%)'}],{duration:560,easing:'cubic-bezier(.77,0,.175,1)'});sobe(m,160);chapeu(m,560);an($('.seg',m),[{transform:'translateY(60%) scale(.5)'},{transform:'none'}],{duration:460,delay:620,easing:mola});
  if(await r)aviso(feita?'Missão feita':'Boa leitura');if(feita)pecas(24)}
async function fim(){const b=por(S.atual);if(!b||fim.t)return;fim.t=1;const k=kd(b.c),ined=k!=='base'&&!catsLidas().has(k),l=D.leitura[b.id];
  try{await an($('.palco .seg'),[{transform:'none'},{transform:'translateY(8%)',offset:.2},{transform:'translateY(-75%) rotate(-8deg)',offset:.62,easing:'ease-in'},{transform:'none'}],{duration:680,easing:'ease-out'});
  const{r,feita}=comMissao(()=>grava('leitura',b.id,{...l,s:'lido',quando:agoraISO(),jogo:true}));vai('agora');festa(b,k,ined,feita);
  if(!await r)fecha()}finally{fim.t=0}}
async function festa(b,k,ined,feita){const p=P[k],n=catsLidas().size,n0=notas(b.id).find(x=>x.texto),primeira=n0?`<p class="parou"><b>No começo você escreveu:</b> ${h(n0.texto)}</p>`:'',det=k!=='base'?NIVEIS.indexOf(lidosC(k)):-1;
  const c=camada(`<div class="cena" style="--r:${p.r};${cor(p.b)}"><h1>${ined?'Personagem nova':'Livro terminado'}</h1>${moca(k,b,'<span class="carimbo">Lido</span>')}</div><form class="pe" data-f="festa" data-id="${h(b.id)}" style="${cor(p.r)}"><p>${ined?`${h(p.n)} entrou na sua coleção: ${n} de ${CH.length}.`:`${h(b.t)} foi para os lidos.${det>=0?` <b>A personagem ganhou ${DET[det]}.</b>`:''}`}${feita?' <b>Missão feita.</b>':''}</p>${primeira}<label>${pfim(b.id)}<textarea class="campo area" id="frase" maxlength="500" rows="2" placeholder="Uma frase, se quiser">${h(D.leitura[b.id]?.frase)}</textarea></label><button class="btn wide ${bot(k)}">Escolher o próximo</button><button class="btn wide o" type="button" data-a="vercol">Ver a coleção</button></form>`,'fim festa',ined?'Personagem nova':'Livro terminado');
  const m=$('.moca',c);an(c,[{clipPath:'circle(0 at 50% 60%)'},{clipPath:'circle(130% at 50% 60%)'}],{duration:520,easing:'cubic-bezier(.77,0,.175,1)'});
  an($('.carimbo',c),[{transform:'scale(3.2)',opacity:0},{transform:'scale(.92)',opacity:1,offset:.7},{transform:'none',opacity:1}],{duration:340,delay:1050,easing:'ease-in'});
  if(ined&&!calmo){an(m,[{filter:'brightness(0) opacity(.4)'},{filter:'brightness(0) opacity(.4)',offset:.55},{filter:'brightness(1) opacity(1)'}],{duration:900});chapeu(m,620)}else sobe(m,120);
  await espera(ined?900:500);if(c.isConnected)pecas(ined||feita?46:28)}
function para(v,t){const id=S.atual,old=D.leitura[id];if(!old)return;S.notaAberta=false;grava('leitura',id,{...old,s:v,quando:agoraISO()});vai('agora');aviso(t,()=>{grava('leitura',id,old);S.atual=id;vai('agora')})}
async function guardaFrase(){const f=$('.festa form');if(!f)return;const t=$('#frase').value.trim(),id=f.dataset.id,l=D.leitura[id];if(l&&t!==(l.frase||''))await grava('leitura',id,{...l,frase:t})}
function vira(e){const i=+e.dataset.i,c=S.mao[i],d=e.parentElement;an($('.moca',e),[{transform:'none'},{transform:'translateY(-9%)',offset:.35},{transform:'translateY(110%)'}],{duration:420,easing:'ease-in'}).then(()=>{c.v=1;guarda('mb-mao',{mao:S.mao,mcat:S.mcat});d.innerHTML=cartaH(c,i);$('.sorte',d).focus({preventScroll:true});an($('.sorte',d),[{transform:'rotateY(-85deg)'},{transform:'rotateY(12deg)',offset:.7},{transform:'none'}],{duration:420});an($('.btn',d),[{transform:'scale(.6)',opacity:0},{transform:'none',opacity:1}],{duration:260,delay:180,easing:mola})})}
/* duelo: quem ganha fica, quem perde sai; no máximo 5 rodadas */
let U=null;
const ladoH=(b,l)=>{const k=kd(b.c);return`<button class="lado" data-a="vence" data-l="${l}" style="--r:${P[k].r};${cor(P[k].b)}" aria-label="Escolher ${h(b.t)}, ${h(b.a)}">${moca(k,b)}<span class="tx"><span class="t">${h(b.t)}</span><span>${h(b.a)}</span></span></button>`};
function duelo(){const F=mist(monte(S.mcat)),o=[];for(const b of F){if(!S.mcat&&o.length&&o[o.length-1].c===b.c)continue;o.push(b);if(o.length===6)break}
  if(o.length<2){aviso('O duelo precisa de dois livros não lidos.');return}
  const c=camada(`<span class="passo" role="status">Rodada 1 de ${o.length-1}</span>${ladoH(o[0],'a')}${ladoH(o[1],'b')}<span class="ou" aria-hidden="true">ou</span><button class="fecha" data-a="fecha">Fechar</button>`,'duelo','Duelo de livros');U={o,i:2,a:o[0],b:o[1],trava:0};
  const L=$$('.lado',c);an(L[0],[{transform:'translateX(-100%)'},{transform:'none'}],{duration:460});an(L[1],[{transform:'translateX(100%)'},{transform:'none'}],{duration:460});an($('.ou',c),[{transform:'scale(0) rotate(-180deg)'},{transform:'none'}],{duration:420,delay:300,easing:mola})}
async function vence(l){if(!U||U.trava)return;const J=U;U.trava=1;const c=$('.duelo'),g=$(`.lado[data-l=${l}]`,c),o=l==='a'?'b':'a',p=$(`.lado[data-l=${o}]`,c),w=U[l];
  an($('.moca',g),[{transform:'none'},{transform:'translateY(-9%) scale(1.04)'},{transform:'none'}],{duration:380});await an(p,[{transform:'none'},{transform:`translateX(${o==='a'?-105:105}%)`}],{duration:320,easing:'cubic-bezier(.5,0,.8,.4)',fill:'both'});if(U!==J)return;
  if(J.i>=J.o.length){const k=kd(w.c),q=P[k],f=camada(`<button class="fecha" data-a="fecha">Fechar</button><div class="cena" style="--r:${q.r};${cor(q.b)}"><h1>Ganhou o duelo</h1>${moca(k,w)}</div><div class="pe" style="${cor(q.r)}"><h2>${h(w.t)}</h2><p>${h(w.a)}</p><button class="btn wide ${bot(k)}" data-a="ler" data-via="duelo" data-id="${h(w.id)}">Ler agora</button><button class="btn wide o" data-a="duelo">Fazer outro duelo</button></div>`,'fim','Ganhou o duelo');sobe($('.moca',f));chapeu($('.moca',f),380);await espera(700);if(f.isConnected)pecas(24);return}
  U[o]=U.o[U.i++];const t=document.createElement('template');t.innerHTML=ladoH(U[o],o);const n=t.content.firstChild;p.replaceWith(n);$('.passo',c).textContent=`Rodada ${U.i-1} de ${U.o.length-1}`;await an(n,[{transform:`translateX(${o==='a'?-100:100}%)`},{transform:'none'}],{duration:380});if(U===J)J.trava=0}

/* ---------- ficha ---------- */
function fichaH(b,via,ap){const k=kd(b.c),p=P[k],s=est(b),l=D.leitura[b.id];
  return`<button class="fecha" data-a="fecha">Fechar</button><div class="cena" style="--r:${p.r};${cor(p.b)}">${moca(k,b)}</div><div class="pe" style="${cor(p.r)}"><h2>${h(b.t)}</h2><p>${h(b.a||'Autor a completar')}</p><p class="cat">${h(b.c)}</p>
  <div class="tri" role="group" aria-label="Situação da leitura">${[['','Não lido'],['lendo','Lendo'],['lido','Lido'],['pausado','Pausado'],['largado','Não continuei']].map(([v,t])=>`<button data-a="situacao" data-k="${v||'nao'}" data-id="${h(b.id)}" aria-pressed="${s===v}">${t}</button>`).join('')}</div>
  ${b.ed?`<p>${h(b.ed)}</p>`:''}${s===''||s==='pausado'?`<button class="btn wide ${bot(k)}" data-a="ler" data-via="${s?'volta':h(via)}" data-id="${h(b.id)}">${s?'Retomar a leitura':'Começar a ler'}</button>`:''}${notas(b.id).length?`<button class="btn wide o" data-a="frases" data-fr="${h(b.id)}">${plu(notas(b.id).length,'Ver 1 anotação','Ver as '+notas(b.id).length+' anotações').replace(/^\d+ /,'')}</button>`:''}
  ${s==='lido'?`<form data-f="frase" data-id="${h(b.id)}" class="ffrase"><label>${pfim(b.id)}<textarea class="campo area" id="ffrase" maxlength="500" rows="2">${h(l?.frase)}</textarea></label><button class="btn w">Salvar frase</button></form>`:''}
  ${ap?`<p><b>Apagar este livro?</b> Ele vai para “Apagados”, de onde você pode trazer de volta.</p><div class="dupla"><button class="btn w" data-a="apagaSim" data-id="${h(b.id)}">Apagar livro</button><button class="btn o" data-a="apagaNao" data-id="${h(b.id)}">Não apagar</button></div>`:`<div class="dupla"><button class="btn o" data-a="edita" data-id="${h(b.id)}">Editar</button><button class="btn o" data-a="apaga" data-id="${h(b.id)}">Apagar</button></div>`}</div>`}
function ficha(id,via=''){const b=por(id);if(!b)return;const c=camada(fichaH(b,via),'fim ficha',b.t);c.dataset.id=id;c.dataset.via=via;an(c,[{transform:'translateY(100%)'},{transform:'none'}],{duration:380,easing:'cubic-bezier(.32,.72,0,1)'});chapeu($('.moca',c),300)}
function reficha(ap){const c=$('.ficha');if(!c)return;const y=c.scrollTop,a=document.activeElement?.dataset;c.innerHTML=fichaH(por(c.dataset.id),c.dataset.via,ap);c.scrollTop=ap?c.scrollHeight:y;(ap?$('[data-a=apagaNao]',c):a?.k&&$(`[data-a=situacao][data-k=${a.k}]`,c)||c).focus({preventScroll:true})}
function situacao(id,v){const old=D.leitura[id];if(est(por(id))===v)return;const g=guardado(id);
  grava('leitura',id,v?{...(old||{}),s:v,quando:agoraISO(),...(v==='lendo'?{ini:agoraISO(),jogo:false}:{}),...(v==='lido'&&old?.s==='lendo'?{jogo:true}:{})}:Object.keys(g).length?{...g,s:'nao'}:null).then(ok=>{if(!ok)reficha()});
  if(v==='lendo')S.atual=id;reficha();vai(S.tela,false);aviso('Marcado como: '+(NOME[v]||'Não lido').toLowerCase(),()=>{grava('leitura',id,old||null);reficha();vai(S.tela,false)})}

/* ---------- cadastro ---------- */
async function reduz(arq){const u=URL.createObjectURL(arq);try{const i=new Image;i.src=u;await i.decode();const e=Math.min(1,420/i.naturalWidth,640/i.naturalHeight),c=document.createElement('canvas');c.width=Math.round(i.naturalWidth*e);c.height=Math.round(i.naturalHeight*e);const x=c.getContext('2d');x.fillStyle='#fff';x.fillRect(0,0,c.width,c.height);x.drawImage(i,0,0,c.width,c.height);return c.toDataURL('image/jpeg',.82)}finally{URL.revokeObjectURL(u)}}
function escolheArquivo(tipo,f){const i=document.createElement('input');i.type='file';i.accept=tipo;i.hidden=true;i.dataset.escolhe='1';i.onchange=()=>{const a=i.files[0];i.remove();if(a)f(a)};$$('input[data-escolhe]').forEach(x=>x.remove());document.body.append(i);i.click()}
const slug=t=>norm(t).replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'').slice(0,70)||'livro';
async function salva(){lerForm();const f=S.form,er=$('#erro'),b=$('#salvar');if(!f.t.trim()){er.textContent='Escreva o título do livro.';er.hidden=false;$('#nt').setAttribute('aria-invalid','true');$('#nt').focus();return}
  if(!f.id&&!f.ok){const ig=vivos().find(x=>norm(x.t)===norm(f.t.trim())&&(!f.a.trim()||!x.a||norm(x.a)===norm(f.a.trim())));if(ig){f.ok=1;er.textContent=`Você já tem “${ig.t}”. Toque em Salvar de novo para ter outro exemplar.`;er.hidden=false;er.scrollIntoView({block:'center'});return}}
  if(b.disabled)return;b.disabled=true;b.textContent='Salvando…';const nova=!f.id,id=f.id||slug(f.t)+'-'+Date.now().toString(36);let img=f.capa?0:f.img;
  try{if(f.foto){await api('capa',{id,img:f.foto});img=Date.now();FOTO.set(id+img,f.foto)}else if(!nova&&!img&&por(id)?.img)await api('capa',{id,img:null})}
  catch(e){b.disabled=false;b.textContent='Salvar';if(!(e instanceof Sessao))aviso('Não consegui salvar a foto. Tente de novo.');return}
  const ok=await grava('livros',id,{t:f.t.trim(),a:f.a.trim(),c:f.c,capa:f.foto?'':f.capa,img,ed:f.ed.trim(),isbn:f.isbn,...(!f.capa&&!f.foto&&!img&&(f.semCapa||D.livros[id]?.semCapa)?{semCapa:2}:{}),...(D.livros[id]?.apagado?{apagado:D.livros[id].apagado}:{})});
  if(!ok){if($('#salvar')){$('#salvar').disabled=false;$('#salvar').textContent='Salvar'}return}
  const de=f.de;S.form=null;ACH={msg:'',res:null,todas:false};if(nova){S.q=por(id).t;S.cat='';S.filtro='todos';S.marca=false;vai('tenho');an($('#total'),[{transform:'scale(.8)'},{transform:'scale(1.08)',offset:.6},{transform:'none'}],{duration:480});aviso('Livro adicionado. Agora são '+vivos().length)}else{vai(de||'tenho');ficha(id);aviso('Alterações salvas')}}
/* Edições: a mesma busca do Pinakes (/api/livros): uma linha por edição, com as brasileiras primeiro. */
const isIsbn=c=>{c=String(c||'').replace(/\D/g,'');if(!/^97[89]\d{10}$/.test(c))return false;let t=0;for(let i=0;i<12;i++)t+=+c[i]*(i%2?3:1);return(10-t%10)%10===+c[12]};
const isbnDe=v=>{const c=String(v||'').replace(/[^\dXx]/g,'');if(isIsbn(c))return c;if(/^\d{9}[\dXx]$/.test(c)){const b='978'+c.slice(0,9);let t=0;for(let i=0;i<12;i++)t+=+b[i]*(i%2?3:1);return b+(10-t%10)%10}return''};
let nB=0,ACH={msg:'',res:null,todas:false};
const edicoesH=(V,acao,L=V)=>`<ul class="edicoes">${V.map(x=>`<li><button type="button" data-a="${acao}" data-i="${L.indexOf(x)}">${x.capa?`<img src="${h(x.capa)}" alt="" loading="lazy" referrerpolicy="no-referrer">`:'<span class="semcapa">Sem capa</span>'}<span><b>${h(x.ti)}</b><span>${h(x.au||'Autoria não informada')}</span>${x.ed?`<span>${h(x.ed)}</span>`:''}${x.isbn?`<span>ISBN ${h(x.isbn)}</span>`:''}${x.br?'<em>Edição brasileira</em>':x.pt?'<em>Em português</em>':''}</span></button></li>`).join('')}</ul>`;
/* pede ao servidor: por ISBN ou por palavras. Devolve null se a sessão acabou. */
async function pedeEd(q){const c=isbnDe(q);
  try{if(c){const j=await api('livros?isbn='+c);return j.livro?{res:[j.livro],msg:'',isbn:c}:{res:[],msg:j.semResposta?'As livrarias não responderam. Tente de novo.':'Não encontrei este ISBN. Tente pelo título ou preencha à mão.'}}
    const j=await api('livros?q='+encodeURIComponent(q.slice(0,120))),res=j.itens||[];
    return{res,msg:res.length?(res.some(x=>x.exato!==false)?'':`Não achei exatamente “${q}”. Estes são parecidos:`):j.tudoFalhou?'As livrarias não responderam. Tente de novo.':'Nenhuma edição encontrada. Tente só o título, só o sobrenome da autora ou o ISBN.'}}
  catch(e){return e instanceof Sessao?null:{res:[],msg:'A busca não funcionou. Confira a internet e tente de novo.'}}}
function achadasH(){const L=ACH.res||[],pt=L.filter(x=>x.br||x.pt),V=ACH.todas||!pt.length?L:pt;
  return`${ACH.msg?`<p>${h(ACH.msg)}</p>`:''}${V.length?`<p><b>Toque na sua edição</b>${pt.length&&!ACH.todas?', em português':''}</p>${edicoesH(V,'pegaEd',L)}${V.length<L.length?`<button class="btn o wide" type="button" data-a="todasEd">Mostrar também ${plu(L.length-V.length,'edição','edições')} em outras línguas</button>`:''}`:''}`}
const poeAch=o=>{ACH={todas:false,...o};const x=$('#achadas');if(x)x.innerHTML=achadasH()};
async function buscaEd(q){lerForm();q=String(q??S.form.eq??'').trim().slice(0,120);if(q.length<2){poeAch({msg:'Escreva pelo menos 2 letras.'});$('#eq')?.focus();return}
  const n=++nB;poeAch({msg:'Buscando edições…'});const r=await pedeEd(q);
  if(!r||n!==nB||S.tela!=='novo')return;poeAch(r);if(r.isbn&&r.res.length===1)pegaEd(0)}
function pegaEd(i){const x=ACH.res?.[i],f=S.form;if(!x||!f)return;lerForm();if(!f.id||!f.t.trim()){f.t=x.ti;f.a=x.au||f.a}f.ed=x.ed||'';f.isbn=x.isbn||'';if(x.capa){f.capa=x.capa;f.foto=''}f.ok=0;f.eq=$('#eq').value;ACH={msg:x.capa?'Edição escolhida. Confira os dados abaixo e salve.':'Edição escolhida, mas ela veio sem capa. Você pode usar uma foto.',res:null,todas:false};vai('novo',false);$('#nt').scrollIntoView({block:'center',behavior:calmo?'auto':'smooth'})}
/* código de barras */
let scan=null,zx=null;
const chamaZX=()=>zx||(zx=new Promise((ok,no)=>{const e=document.createElement('script');e.src='https://cdn.jsdelivr.net/npm/@zxing/library@0.21.3/umd/index.min.js';e.integrity='sha384-BzBxP10ZE72aitqj5UMmUsbKFliP/DZqA8Wq+BNNhlIJDGoEd1tpkMYXOg9+n6sB';e.crossOrigin='anonymous';e.onload=()=>window.ZXing?ok():no();e.onerror=()=>{zx=null;no()};document.head.append(e)}));
function paraScan(){try{scan?.stop()}catch(e){}scan=null;if($('#scan'))$('#scan').hidden=true;if($('[data-a=scan]'))$('[data-a=scan]').hidden=false}
function achou(c){navigator.vibrate?.(60);paraScan();$('#eq').value=c;buscaEd(c)}
async function abreScan(){if(!navigator.mediaDevices?.getUserMedia){aviso('Este navegador não abre a câmera. Digite o ISBN.');return}
  $('#scan').hidden=false;$('[data-a=scan]').hidden=true;const v=$('#scan-v'),m=$('#scan-msg'),cam={video:{facingMode:{ideal:'environment'}},audio:false};m.textContent='Abrindo a câmera…';
  try{let nat=false;if('BarcodeDetector'in window)try{nat=(await BarcodeDetector.getSupportedFormats()).includes('ean_13')}catch(e){}
    if(nat){const st=await navigator.mediaDevices.getUserMedia(cam),pare=()=>st.getTracks().forEach(t=>t.stop());if(!v.isConnected||$('#scan').hidden){pare();return}v.srcObject=st;await v.play();const det=new BarcodeDetector({formats:['ean_13']}),eu=scan={stop:pare};(async function roda(){if(scan!==eu)return;if(!v.isConnected){paraScan();return}try{const c=(await det.detect(v)).map(x=>x.rawValue).find(isIsbn);if(c){achou(c);return}}catch(e){}setTimeout(roda,180)})()}
    else{await chamaZX();if(!v.isConnected||$('#scan').hidden)return;const rd=new ZXing.BrowserMultiFormatReader(new Map([[ZXing.DecodeHintType.POSSIBLE_FORMATS,[ZXing.BarcodeFormat.EAN_13]]]),250),eu=scan={stop:()=>rd.reset()};await rd.decodeFromConstraints(cam,v,r=>{if(r&&scan===eu&&isIsbn(r.getText()))achou(r.getText())});if(scan!==eu||!v.isConnected){rd.reset();return}}
    m.textContent='Aponte para o código de barras do livro.'}
  catch(e){paraScan();aviso(e?.name==='NotAllowedError'?'Permita a câmera nas configurações do navegador.':'Não consegui abrir a câmera. Digite o ISBN.')}}
/* capas automáticas: procura, uma por vez, a edição em português dos livros sem capa que estão na tela */
const AUTO=()=>pega('mb-auto')!=='0';let rodando=false;const tentou=new Set();
const MIU=new Set('a o as os e de da do das dos em no na nos nas um uma para por com ao the of and'.split(' ')),RUIDO=new Set('vol volume livro edicao ed bolso pocket luxo nova capa dura brochura texto integral 1 i'.split(' '));
function combina(b,x){if(!x.capa||!(x.br||x.pt))return false;const au=new Set(partes(b.a+' '+x.au)),tk=t=>partes(t).filter(w=>!MIU.has(w)),caixa=/\bbox\b/i;if(caixa.test(b.t)!==caixa.test(x.ti)||/graphic|quadrinhos|mang[aá]|\bhq\b|audiolivro|adapta/i.test(x.ti)&&!/quadrinhos|\bhq\b|graphic|mang/i.test(b.t+' '+b.c))return false;
  const t=tk(b.t.split(/[(:;/]/)[0]),u=tk(x.ti.split(/[(:;/]/)[0].split(/\s[-–]\s/)[0]),U=tk(x.ti.split(/[(:;/]/)[0]),igual=(p,q)=>p.length===q.length&&p.every((w,i)=>w===q[i]);if(!t.length)return false;
  const sobra=U.slice(t.length).every(w=>RUIDO.has(w)||au.has(w)),bate=igual(t,U)||igual(t,u)&&!/\bvol|\d/i.test(x.ti.slice(x.ti.search(/\s[-–]\s/)))||igual(t,U.slice(0,t.length))&&sobra;if(!bate)return false;
  if(!b.a||/^(v[aá]rios|an[oô]nimo)/i.test(b.a))return igual(t,U);const nx=new Set(partes(x.au));return partes(b.a.split(/[,;(]| e /)[0]).filter(w=>w.length>3).slice(-1).some(w=>nx.has(w))}
async function autoCapas(){if(rodando||!AUTO()||!carregou||!token)return;rodando=true;let ruins=0;
  try{while(AUTO()&&token&&carregou&&!document.hidden&&['agora','tenho','colecao','frases'].includes(S.tela)&&ruins<3){
      const vis=$$('[data-auto]').filter(e=>{const r=e.getBoundingClientRect();return r.width&&r.bottom>-400&&r.top<innerHeight+900}).map(e=>e.dataset.auto),b=vis.map(por).find(b=>b&&!b.capa&&!b.img&&!tentou.has(b.id)&&!(D.livros[b.id].semCapa>1));if(!b)break;tentou.add(b.id);
      try{const q=(b.t.split(/[(:;/]/)[0].trim()+(/^(v[aá]rios|an[oô]nimo)/i.test(b.a)?'':' '+b.a.split(/[,;(]/)[0])).trim().slice(0,120),j=await api('livros?q='+encodeURIComponent(q));if(j.tudoFalhou){ruins++;tentou.delete(b.id);await new Promise(r=>setTimeout(r,3e3));continue}
        ruins=0;const x=(j.itens||[]).find(x=>combina(b,x)),v=D.livros[b.id];if(!v||v.capa||v.img||S.form?.id===b.id)continue;if(!x&&(j.falhas||[]).some(f=>/Livraria|Martins/.test(f)))continue; // a livraria não respondeu: tenta em outro dia
        
        if(await grava('livros',b.id,x?{...v,semCapa:0,capa:x.capa,auto:1,...(v.ed||!x.ed?{}:{ed:x.ed}),...(v.isbn||!x.isbn?{}:{isbn:x.isbn})}:{...v,semCapa:2})&&x)$$('[data-auto]').filter(e=>e.dataset.auto===b.id).forEach(e=>{e.outerHTML=capa(por(b.id))})}
      catch(e){if(e instanceof Sessao)break;ruins++}
      await new Promise(r=>setTimeout(r,350))}}finally{rodando=false}}
/* ---------- cópia dos dados ---------- */
async function exporta(){aviso('Preparando a cópia…');try{await busca();const capas={},L=B.filter(b=>b.img);for(let i=0;i<L.length;i+=4)await Promise.all(L.slice(i,i+4).map(async b=>{const v=FOTO.get(b.id+b.img)||(await api('capa?id='+encodeURIComponent(b.id))).img;if(v)capas[b.id]=v}));
  const u=URL.createObjectURL(new Blob([JSON.stringify({minhaBiblioteca:1,...D,capas})],{type:'application/json'})),a=document.createElement('a');a.href=u;a.download=`minha-biblioteca-${iso(new Date())}.json`;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),6e4);aviso('Cópia pronta')}catch(e){if(!(e instanceof Sessao))aviso('Não consegui preparar a cópia. Tente de novo.')}}
let IMP=null;
async function leCopia(arq){let j;try{j=JSON.parse(await arq.text())}catch(e){}if(!j||!j.minhaBiblioteca||!j.livros){aviso('Este arquivo não é uma cópia da biblioteca.');return}
  IMP=j;const n=Object.keys(j.livros).length,l=Object.values(j.leitura||{}).filter(x=>x.s==='lido').length,f=Object.keys(j.capas||{}).length,tem=B.length;
  camada(`<div class="cena simples" style="${cor('#ff9ccb')}"><h1>Trazer estes dados?</h1></div><div class="pe" style="${cor('#1f0b3d')}"><p>O arquivo tem ${plu(n,'livro','livros')}, ${plu(l,'lido','lidos')} e ${plu(f,'foto de capa','fotos de capa')}.</p>${tem?'<p>Os livros do arquivo substituem os que já estão aqui com o mesmo código. Os outros continuam.</p>':''}<button class="btn m wide" data-a="importaSim">Trazer para a biblioteca</button><button class="btn o wide" data-a="fecha">Cancelar</button></div>`,'fim','Trazer estes dados?')}
async function importaSim(e){const j=IMP;if(!j)return;e.disabled=true;$('.cam [data-a=fecha]').disabled=true;const cap=Object.entries(j.capas||{});let feitas=0,falhas=0;
  try{e.textContent='Trazendo os livros…';for(const c of['livros','leitura','diario','perfil']){const T=Object.entries(j[c]||{});for(let i=0;i<T.length;i+=400)await api('dados',{importar:{[c]:Object.fromEntries(T.slice(i,i+400))}})}
    const um=async()=>{while(cap.length){const[id,img]=cap.shift();try{await api('capa',{id,img})}catch(x){if(x instanceof Sessao)throw x;falhas++}e.textContent=`Trazendo as capas: ${++feitas}`}};await Promise.all([um(),um(),um()]);
    IMP=null;await busca();fecha(false);vai('tenho');entra();pecas(30);aviso(falhas?`Pronto, mas ${plu(falhas,'capa falhou','capas falharam')}.`:'Pronto. '+plu(vivos().length,'livro','livros')+' na biblioteca')}
  catch(x){if(!(x instanceof Sessao)){e.disabled=false;$('.cam [data-a=fecha]').disabled=false;e.textContent='Tentar de novo';aviso('A cópia não terminou. Você pode tentar de novo.')}}}
function sai(){token='';carregou=false;D=VAZIO();B=[];FOTO.clear();pedindo.clear();S.form=null;S.mao=[];['mb-token','mb-dados','mb-mao'].forEach(k=>guarda(k,null));fecha(false);vai('entrar')}

/* ---------- ações ---------- */
const fitaN=id=>FITAS.filter(x=>diasDe(id).length>=x).length;
async function marcaDia(id,i){const liv=S.atual,n0=fitaN(liv),tinha=leuNo(liv,id),{r,feita}=comMissao(()=>grava('diario',id,comDia(liv,id,!tinha))),li=$$('.dias li')[i];
  li.classList.toggle('ok',!tinha);$('button',li).setAttribute('aria-pressed',!tinha);$('#li').textContent=hojeLeu()?'Lido hoje':'Hoje eu li';$('#missoes').outerHTML=missoes();const nova=fitaN(liv)>n0;$('.palco .fitas')?.remove();$('.palco .seg').insertAdjacentHTML('afterbegin',fitas(por(liv)));if(nova)an($('.palco .fitas i:last-child'),[{transform:'translateY(100%)'},{transform:'none'}],{duration:500,easing:mola});
  if(!tinha){an($('i',li),[{transform:'scale(.4)'},{transform:'scale(1.25)',offset:.6},{transform:'none'}],{duration:380});const m=$('.palco .moca');an($('.topo',m),[{transform:'none'},{transform:'translateY(-46px) rotate(9deg)'},{transform:'none'}],{duration:460});an($('.seg',m),[{transform:'none'},{transform:'translateY(-7%) rotate(-3deg)'},{transform:'none'}],{duration:420})}
  if(await r&&!tinha){aviso(feita?'Missão feita':nova?`O livro ganhou uma fita: ${FITAS[n0]} dias de leitura`:'Leitura marcada');if(feita||nova)pecas(24)}}
const A={
  li(){marcaDia(iso(new Date()),diaSem())},dia(e){marcaDia(e.dataset.id,+e.dataset.i)},fim,atual(e){S.atual=e.dataset.id;vai('agora');entra()},
  pausa(){para('pausado','Pausado. Suas anotações ficam guardadas')},larga(){para('largado','Registrado como não continuado')},
  lojas(){procuraLojas(S.q.trim())},pegaLoja(e){const x=LOJ.res?.[+e.dataset.i];if(!x)return;ACH={msg:'Edição escolhida. Escolha a categoria e salve.',res:null,todas:false};S.form={...formVazio(x.ti),a:x.au||'',ed:x.ed||'',isbn:x.isbn||'',capa:x.capa||'',eq:S.q};if(S.cat)S.form.c=S.cat;vai('novo');entra()},
  notaAbre(){S.notaAberta=true;vai('agora',false);$('#no').focus({preventScroll:true});$('.parou').scrollIntoView({block:'center'})},notaFecha(){S.notaAberta=false;vai('agora',false)},
  frases(e){fecha(false);if(S.tela!=='frases')S.de=S.tela;S.fr=e.dataset.fr||'tudo';vai('frases')},voltaF(){vai(S.de==='frases'?'agora':S.de)},fr(e){S.fr=e.dataset.k;vai('frases',false)},
  notaEdita(e){const b=por(e.dataset.id),i=+e.dataset.i,n=notas(b.id)[i];if(!n)return;camada(`<button class="fecha" data-a="fecha">Fechar</button><div class="cena simples" style="${cor('#cfb8ff')}"><h1>Anotação</h1></div><form class="pe" data-f="notaEdita" data-id="${h(b.id)}" data-i="${i}" style="${cor('#1f0b3d')}"><p>${h(b.t)}</p><label>Onde você parou?<input class="campo" id="mo" maxlength="80" value="${h(n.onde)}" autocomplete="off"></label><label>${h(n.p||'Sua anotação')}<textarea class="campo area" id="mx" maxlength="500" rows="4">${h(n.texto)}</textarea></label><button class="btn m wide">Salvar</button><button class="btn o wide" type="button" data-a="notaApaga" data-id="${h(b.id)}" data-i="${i}">Apagar anotação</button></form>`,'fim','Anotação')},
  async notaApaga(e){const id=e.dataset.id,old=D.leitura[id],r=grava('leitura',id,{...old,notas:old.notas.filter((_,j)=>j!==+e.dataset.i)});fecha(false);vai(S.tela,false);if(await r)aviso('Anotação apagada',()=>{grava('leitura',id,old);vai(S.tela,false)})},
  scan(){abreScan()},scanPara(){paraScan()},buscaEd(){buscaEd()},pegaEd(e){pegaEd(+e.dataset.i)},todasEd(){poeAch({...ACH,todas:true})},
  autoCapas(e){guarda('mb-auto',AUTO()?'0':null);vai('agora',false);aviso(AUTO()?'Capas automáticas ligadas':'Capas automáticas desligadas')},
  async sorteia(){await Promise.all($$('#mao>div').map((d,i)=>an(d,[{transform:'none'},{transform:'translateY(40px) scale(.8)',opacity:0}],{duration:200,delay:i*50,fill:'both'})));sorteia();poeMao();$$('#mao>div').forEach((d,i)=>{an(d,[{transform:'translateY(60px)',opacity:0},{transform:'none',opacity:1}],{duration:360,delay:i*80});sobe($('.moca',d),i*80+120)})},
  vira,ler(e){comeca(e.dataset.id,e.dataset.via)},duelo(){duelo()},vence(e){vence(e.dataset.l)},fecha(){fecha()},ficha(e){ficha(e.dataset.id,e.dataset.via)},
  async vercol(){await guardaFrase();fecha(false);vai('colecao');entraCol()},
  situacao(e){situacao(e.dataset.id,e.dataset.k==='nao'?'':e.dataset.k)},
  apaga(){reficha(true)},apagaNao(){reficha()},
  async apagaSim(e){const id=e.dataset.id,old=D.livros[id];fecha(false);const r=grava('livros',id,{...old,apagado:Date.now()});vai(S.tela,false);if(await r)aviso('Livro apagado',()=>{grava('livros',id,old);vai(S.tela,false)})},
  edita(e){const b=por(e.dataset.id),de=S.tela;fecha(false);ACH={msg:'',res:null,todas:false};S.form={id:b.id,t:b.t,a:b.a,c:b.c,capa:b.capa,img:b.img,ed:b.ed,isbn:b.isbn,foto:'',de};vai('novo')},
  cancela(){const f=S.form;S.form=null;vai(f?.de||'tenho')},
  apagados(){const L=B.filter(b=>b.apagado).sort((a,b)=>b.apagado-a.apagado);camada(`<button class="fecha" data-a="fecha">Fechar</button><div class="cena simples" style="${cor('#ffb81c')}"><h1>Apagados</h1></div><div class="pe" style="${cor('#fff')}"><ul class="linhas">${L.map(b=>`<li><div><b>${h(b.t)}</b><span>${h(b.a||'Autor a completar')}</span></div><button class="btn" data-a="traz" data-id="${h(b.id)}" aria-label="Trazer de volta ${h(b.t)}">Trazer de volta</button></li>`).join('')}</ul></div>`,'fim','Apagados')},
  async traz(e){const id=e.dataset.id,v={...D.livros[id]};delete v.apagado;const r=grava('livros',id,v);e.closest('li').remove();vai(S.tela,false);if(!$('.cam li'))fecha(false);if(await r)aviso('Livro de volta')},
  cat(e){S.cat=S.cat===e.dataset.c?'':e.dataset.c;$$('.catb').forEach(b=>b.setAttribute('aria-pressed',b.dataset.c===S.cat));if(S.cat)chapeu($('.moca',e));lim=48;poeG();cascata()},
  filtro(e){S.filtro=e.dataset.k;$$('[data-a=filtro]').forEach(b=>{const o=b.dataset.k===S.filtro;b.classList.toggle('o',!o);b.setAttribute('aria-pressed',o)});lim=48;poeG();cascata()},
  limpaF(){S.cat='';S.filtro='todos';vai('tenho',false)},addQ(){ACH={msg:'',res:null,todas:false};S.form=formVazio(S.q.trim());if(S.cat)S.form.c=S.cat;vai('novo');entra();if(S.form.t.length>1&&!LOJ.res)buscaEd()},
  modo(){S.lista=!S.lista;vai('tenho',false)},marcar(){S.marca=true;S.memo={};S.lista=false;S.cat=S.q='';S.filtro='todos';vai('tenho');const b=$('.barra');b&&scrollTo(0,b.offsetTop-($('#nav').offsetTop?0:$('#nav').offsetHeight))},
  pronto(){S.marca=false;vai('tenho');aviso(plu(vivos().filter(lido).length,'livro lido','livros lidos'))},
  marca(e){const b=por(e.dataset.id),old=D.leitura[b.id];if(lido(b)){const v=S.memo[b.id]??null;S.memo[b.id]=old;grava('leitura',b.id,v?.s==='lido'?null:v)}else{const m=S.memo[b.id];S.memo[b.id]=old||null;grava('leitura',b.id,m?.s==='lido'?m:{s:'lido',quando:agoraISO(),...(old?.frase?{frase:old.frase}:{})})}
    $('.selo',e)?.remove();e.insertAdjacentHTML('beforeend',selo(b));e.setAttribute('aria-pressed',lido(b));$('#contas').innerHTML=contas();an(e,[{transform:'scale(.94)'},{transform:'none'}],{duration:180})},
  verCat(e){S.cat=e.dataset.c;S.filtro='lidos';S.q='';S.marca=false;vai('tenho');$('#g').scrollIntoView({block:'center'})},
  quero(e){const k=e.dataset.k,b=mist(monte(P[k].n))[0];an($('.moca',e),[{transform:'none'},{transform:'translateX(-6%)'},{transform:'translateX(6%)'},{transform:'none'}],{duration:260}).then(()=>b?ficha(b.id,'sombra'):aviso('Não há livros não lidos nesta categoria.'))},
  ncat(e){lerForm();S.form.c=P[e.dataset.k].n;const x=$('.bolas').scrollLeft;vai('novo',false);$('.bolas').scrollLeft=x;chapeu($('.palco .moca'))},
  fotoCapa(){lerForm();escolheArquivo('image/*',async a=>{try{S.form.foto=await reduz(a);S.form.capa='';vai('novo',false);aviso('Foto escolhida. Falta salvar')}catch(e){aviso('Não consegui abrir esta foto.')}})},
  tiraCapa(){lerForm();Object.assign(S.form,{foto:'',capa:'',img:0,semCapa:2});vai('novo',false)},
  planoAbre(){S.planoAberto=true;vai('agora',false);$('#pq').focus({preventScroll:true})},planoFecha(){S.planoAberto=false;vai('agora',false)},
  planoTira(){const old=D.perfil.plano;grava('perfil','plano',null);vai('agora',false);aviso('Plano tirado',()=>{grava('perfil','plano',old);vai('agora',false)})},
  missaoAbre(){S.missaoAberta=!S.missaoAberta;vai('agora',false)},
  async missao(e){S.missaoAberta=false;const r=grava('perfil','missao',{p:periodo(),k:e.dataset.k});vai('agora',false);an($('#missoes li'),[{transform:'scale(.94)'},{transform:'none'}],{duration:260,easing:mola});if(await r)aviso('Missão escolhida')},
  exporta,importa(){escolheArquivo('.json,application/json',leCopia)},importaSim,comeca0(){S.form=formVazio();vai('novo')},
  sair(){sai()},async sairTodos(){try{await api('sessao',{sairTodos:true});sai();aviso('Você saiu de todos os aparelhos')}catch(e){aviso('Não consegui sair dos outros aparelhos. Tente de novo.')}}};
const entraCol=()=>$$('.ganha').forEach((g,i)=>{sobe($('.moca',g),i*90);chapeu($('.moca',g),420+i*120)});
const F={
  async entrar(){const b=$('.porta .btn'),s=$('#senha').value;if(!s||b.disabled)return;b.disabled=true;b.textContent='Entrando…';
    try{const j=await api('sessao',{senha:s});token=j.token;guarda('mb-token',token);await busca();vai('agora');entra()}
    catch(e){if(S.tela!=='entrar')return;$('#main').innerHTML=entrar(e.status===401?'Senha incorreta.':e.status===429?'Muitas tentativas. Espere 15 minutos.':e.status===500?'O servidor ainda não está configurado: '+e.message+'.':'Sem conexão. Tente de novo.');$('#senha').focus()}},
  livro(){salva()},
  async festa(){await guardaFrase();fecha(false);vai('agora');entra();setTimeout(()=>$('#depois')?.scrollIntoView({behavior:calmo?'auto':'smooth'}),calmo?0:900)},
  async frase(f){const l=D.leitura[f.dataset.id];if(await grava('leitura',f.dataset.id,{...l,frase:$('#ffrase').value.trim()}))aviso('Frase salva')},
  async nota(f){const id=f.dataset.id,onde=$('#no').value.trim(),texto=$('#nx').value.trim(),l=D.leitura[id];if(!onde&&!texto){aviso('Escreva onde parou ou uma anotação');$('#no').focus();return}
    S.notaAberta=false;const hoje=iso(new Date()),n0=fitaN(id),{r,feita}=comMissao(()=>{const a=grava('leitura',id,{...l,notas:[...(l.notas||[]),{em:agoraISO(),onde,texto,p:texto?$('#nx').dataset.p:''}]});return leuNo(id,hoje)?a:Promise.all([a,grava('diario',hoje,comDia(id,hoje,true))]).then(x=>x.every(Boolean))});vai('agora',false);if(await r){aviso(feita?'Missão feita':fitaN(id)>n0?'O livro ganhou uma fita':'Anotação salva');if(feita||fitaN(id)>n0)pecas(24)}},
  async notaEdita(f){const id=f.dataset.id,l=D.leitura[id],i=+f.dataset.i,onde=$('#mo').value.trim(),texto=$('#mx').value.trim();if(!onde&&!texto){aviso('A anotação está vazia. Para tirar, toque em Apagar.');return}const r=grava('leitura',id,{...l,notas:l.notas.map((n,j)=>j===i?{...n,onde,texto}:n)});fecha(false);vai(S.tela,false);if(await r)aviso('Anotação salva')},
  async plano(){const q=$('#pq').value.trim().replace(/^quando eu /i,''),o=$('#po').value.trim().replace(/^vou ler /i,'').replace(/\.$/,'');if(!q||!o){$(q?'#po':'#pq').focus();aviso('Complete as duas partes do plano');return}S.planoAberto=false;const r=grava('perfil','plano',{quando:q,oque:o,em:agoraISO()});vai('agora',false);if(await r)aviso('Plano salvo')}};
document.addEventListener('click',e=>{const n=e.target.closest('#nav [data-t]');if(n){const t=n.dataset.t;if(S.tela==='novo')lerForm();if(t==='novo'&&S.form?.id)S.form=null;S.marca=false;vai(t);if(t==='agora'||t==='novo')entra();if(t==='colecao')entraCol();return}
  const a=e.target.closest('[data-a]');if(a&&A[a.dataset.a]){A[a.dataset.a](a);return}
  if(e.target.closest('.palco .moca')){const p=$('.palco');chapeu($('.moca',p));an($('.seg',p),[{transform:'none'},{transform:'translateY(-10%) rotate(5deg)'},{transform:'none'}],{duration:420})}});
document.addEventListener('submit',e=>{e.preventDefault();const f=e.target.dataset.f;if(F[f])F[f](e.target)});
document.addEventListener('input',e=>{const i=e.target.id;if(i==='q'){S.q=e.target.value;lim=48;poeG()}
  if(i==='ne'&&S.form)S.form.ed=e.target.value;
  if(['nt','na','nc'].includes(i)){const k=kd(S.form.c);lerForm();S.form.ok=0;$('#erro').hidden=true;$('#nt').removeAttribute('aria-invalid');if(i==='nc'){if(kd(S.form.c)!==k){const p=e.target.selectionStart;vai('novo',false);$('#nc').value=e.target.value;$('#nc').setSelectionRange(p,p)}}else $('.palco .seg .c').outerHTML=capa(previa(),P[k].b+P[k].r)}});
document.addEventListener('change',e=>{const i=e.target.id;if(i==='ordem'){S.ordem=e.target.value;lim=48;poeG();cascata()}if(i==='mcat'){S.mcat=e.target.value;A.sorteia()}});
addEventListener('keydown',e=>{if(e.key==='Enter'&&e.target.id==='eq'){e.preventDefault();buscaEd();return}if(e.key==='Escape'&&$('.cam')&&!$('.festa')&&!$('.cam [data-a=importaSim]:disabled'))fecha()});
let tS;addEventListener('scroll',()=>{clearTimeout(tS);tS=setTimeout(autoCapas,500)},{passive:true});
addEventListener('scroll',()=>{if(S.tela==='tenho'&&scrollY+innerHeight>document.documentElement.scrollHeight-900&&lim*(S.lista?2:1)<lista().length){const a=lim;lim+=48;if(S.lista&&!S.marca)poeG();else $('.grade')?.insertAdjacentHTML('beforeend',lista().slice(a,lim).map(capaB).join(''))}},{passive:true});
/* ao voltar para o app, busca o que mudou em outro aparelho */
document.addEventListener('visibilitychange',()=>{if(document.hidden||!token||Date.now()-ultima<6e4||$('.cam')||S.tela==='novo'||S.planoAberto||S.notaAberta||S.marca||document.activeElement?.id==='q')return;fila.then(busca).then(refaz).catch(()=>{})});
addEventListener('online',()=>{if(token&&!carregou)busca().then(refaz).catch(()=>{})});

/* ---------- início ---------- */
P=await(await fetch('/pers.json')).json();CH=Object.keys(P).filter(k=>k!=='base');KEY=Object.fromEntries(CH.map(k=>[P[k].n,k]));
const m0=pegaJ('mb-mao',{});S.mao=Array.isArray(m0.mao)?m0.mao:[];S.mcat=typeof m0.mcat==='string'?m0.mcat:'';
if('serviceWorker'in navigator&&location.protocol==='https:')navigator.serviceWorker.register('/sw.js').catch(()=>{});
if(!token)vai('entrar');
else{const c=pegaJ('mb-dados',null);if(c?.livros&&Object.keys(c.livros).length){D={...VAZIO(),...c};monta();vai('agora');entra()}
  try{await busca();if(c)refaz();else{vai('agora');entra()}}catch(e){if(!(e instanceof Sessao)){if(c)aviso('Sem conexão. Você está vendo a última cópia.');else $('#main').innerHTML='<div class="nada"><p>Não consegui abrir a biblioteca. Confira a internet e abra de novo.</p></div>'}}}
})();
