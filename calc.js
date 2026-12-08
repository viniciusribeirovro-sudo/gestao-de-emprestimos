/* Motor de cálculo do app de empréstimos. Funções puras (sem tela, sem Firebase), testáveis em Node.
   Datas em texto ISO "AAAA-MM-DD". Valores em reais, arredondados a centavos. */
export const r2=x=>Math.round((Number(x)+Number.EPSILON)*100)/100;
const EPS=0.005;
export const dn=iso=>{const p=String(iso).split("-");return Math.round(Date.UTC(+p[0],+p[1]-1,+p[2])/864e5)};
export const fromDn=n=>new Date(n*864e5).toISOString().slice(0,10);
export const dias=(a,b)=>dn(b)-dn(a);
export function addMonths(iso,k){const p=iso.split("-").map(Number),y=p[0],m=p[1]-1+k,d=p[2];const ty=y+Math.floor(m/12),tm=((m%12)+12)%12;const last=new Date(Date.UTC(ty,tm+1,0)).getUTCDate();return fromDn(Math.round(Date.UTC(ty,tm,Math.min(d,last))/864e5))}
export const hojeISO=()=>{const d=new Date();return d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")+"-"+String(d.getDate()).padStart(2,"0")};
export const fmt=x=>Number(x||0).toLocaleString("pt-BR",{minimumFractionDigits:2,maximumFractionDigits:2});
export const brd=iso=>{const p=String(iso||"").split("-");return p.length===3?p[2]+"/"+p[1]+"/"+p[0]:""};
export function num(s){if(typeof s==="number")return s;s=String(s==null?"":s).trim().replace(/[^\d.,-]/g,"");if(!s)return NaN;if(s.indexOf(",")>=0)s=s.replace(/\./g,"").replace(",",".");else if((s.match(/\./g)||[]).length>1)s=s.replace(/\./g,"");return Number(s)}

/* Parcela fixa (Tabela Price). taxa em % ao mês. */
export function pmtPrice(P,taxa,n){const i=taxa/100;if(!i)return P/n;return P*i/(1-Math.pow(1+i,-n))}

/* Plano de parcelas para parcelado e fiado. ct: {tipo,principal,taxa,n,venc1,metodo} */
export function plano(ct){const n=Math.max(1,Math.floor(ct.n||1)),P=Number(ct.principal),t=Number(ct.taxa||0);
 let total,unit;
 if(ct.tipo==="fiado"||!t){total=r2(P);unit=r2(P/n)}
 else if(ct.metodo==="simples"){total=r2(P*(1+t/100*n));unit=r2(total/n)}
 else{unit=r2(pmtPrice(P,t,n));total=r2(unit*n)}
 const out=[];let acc=0;
 for(let k=1;k<=n;k++){const v=k===n?r2(total-acc):unit;acc=r2(acc+v);out.push({n:k,venc:addMonths(ct.venc1,k-1),valor:v})}
 return out}

/* Estado do contrato na data `hoje`, derivado só do contrato e da lista de pagamentos (pode apagar um pagamento e tudo se recalcula).
   Pagamento: {id,data,val,enc,ts}. enc = parte do valor que foi multa/mora; o resto abate parcela/juros/principal. */
export function estado(ct,pags,hoje){
 const ps=(pags||[]).slice().sort((a,b)=>a.data<b.data?-1:a.data>b.data?1:(a.ts||0)-(b.ts||0));
 const saldoTipo=ct.tipo==="saldo";
 let itens=[],saldo=Number(ct.principal),k=0,sobra=0,encPago=0,nomPago=0;
 const taxa=Number(ct.taxa||0)/100;
 if(!saldoTipo)itens=plano(ct).map(x=>({n:x.n,venc:x.venc,valor:x.valor,pago:0,rem:x.valor,multaCob:false,moraDe:null}));
 const accrue=ate=>{if(!saldoTipo)return;while(saldo>EPS){const d=addMonths(ct.venc1,k);if(d>ate)break;k++;const j=r2(saldo*taxa);itens.push({n:k,venc:d,valor:j,pago:0,rem:j,multaCob:false,moraDe:null,juros:true})}};
 /* no tipo "saldo", venc1 é o primeiro vencimento de juros; ciclo 1 = venc1 */
 for(const p of ps){
  accrue(p.data);
  const enc=Math.min(Number(p.enc||0),Number(p.val));
  encPago=r2(encPago+enc);
  itens.forEach(it=>{if(it.venc<p.data&&it.rem>EPS){it.multaCob=true;it.moraDe=p.data}});
  let nom=r2(Number(p.val)-enc);nomPago=r2(nomPago+nom);
  for(const it of itens){if(nom<=EPS)break;if(it.rem<=EPS)continue;const a=Math.min(it.rem,nom);it.pago=r2(it.pago+a);it.rem=r2(it.rem-a);nom=r2(nom-a)}
  if(nom>EPS){if(saldoTipo){const a=Math.min(saldo,nom);saldo=r2(saldo-a);nom=r2(nom-a)}if(nom>EPS)sobra=r2(sobra+nom)}
 }
 accrue(hoje);
 return{itens,saldo:saldoTipo?saldo:null,sobra,encPago,nomPago,totalPago:r2(encPago+nomPago)};
}

/* Encargos sugeridos de uma parcela/ciclo em atraso na data d (multa uma vez + mora proporcional por dia). */
export function encItem(ct,it,d){if(!(it.venc<d)||it.rem<=EPS)return{multa:0,mora:0,total:0,dias:0};
 const multa=it.multaCob?0:r2(it.rem*Number(ct.multa||0)/100),from=it.moraDe&&it.moraDe>it.venc?it.moraDe:it.venc,dd=dias(from,d),mora=r2(it.rem*(Number(ct.mora||0)/100/30)*dd);
 return{multa,mora,total:r2(multa+mora),dias:dias(it.venc,d)}}

export function resumo(ct,pags,hoje){
 const e=estado(ct,pags,hoje),abertos=e.itens.filter(i=>i.rem>EPS),atras=abertos.filter(i=>i.venc<hoje);
 let enc=0;atras.forEach(i=>{enc=r2(enc+encItem(ct,i,hoje).total)});
 const jurosAberto=r2(abertos.reduce((s,i)=>s+i.rem,0)),atrasado=r2(atras.reduce((s,i)=>s+i.rem,0));
 const saldoTipo=ct.tipo==="saldo";
 const aReceber=saldoTipo?r2(e.saldo+jurosAberto):jurosAberto;
 const quitado=saldoTipo?(e.saldo<=EPS&&jurosAberto<=EPS):aReceber<=EPS;
 let prox=abertos.filter(i=>i.venc>=hoje)[0]||null,proxSaldo=null;
 if(saldoTipo&&!quitado&&!prox){const d=addMonths(ct.venc1,e.itens.length);proxSaldo={venc:d,valor:r2(e.saldo*Number(ct.taxa||0)/100)}}
 const diasAtraso=atras.length?dias(atras[0].venc,hoje):0;
 return{...e,aReceber,atrasado,encargos:enc,nAtrasadas:atras.length,diasAtraso,quitado,prox,proxSaldo,jurosAberto,
  status:ct.status==="cancelado"?"cancelado":quitado?"quitado":atras.length?"atrasado":"em dia"};
}

/* Total do contrato (só parcelado/fiado) e total de juros. */
export function totais(ct){if(ct.tipo==="saldo")return{total:null,juros:null,parcela:r2(Number(ct.principal)*Number(ct.taxa||0)/100)};const p=plano(ct),t=r2(p.reduce((s,x)=>s+x.valor,0));return{total:t,juros:r2(t-Number(ct.principal)),parcela:p[0].valor}}

/* Sugestão para o botão "Receber": quanto cobrar hoje do que está vencido + (opcional) a próxima parcela. */
export function sugestao(ct,pags,hoje,incluirProx){
 const e=estado(ct,pags,hoje);let nom=0,enc=0;
 const abertos=e.itens.filter(i=>i.rem>EPS);
 abertos.filter(i=>i.venc<hoje).forEach(i=>{nom=r2(nom+i.rem);enc=r2(enc+encItem(ct,i,hoje).total)});
 if(incluirProx||nom<=EPS){const p=abertos.filter(i=>i.venc>=hoje)[0];if(p)nom=r2(nom+p.rem)}
 return{nom,enc,total:r2(nom+enc)};
}
/* Quitação hoje: tudo o que falta (e, no tipo saldo, o principal) mais encargos dos vencidos. */
export function quitacao(ct,pags,hoje){const r=resumo(ct,pags,hoje);const nom=r.aReceber;return{nom,enc:r.encargos,total:r2(nom+r.encargos)}}

/* Caixa: saiu (principal dos contratos com saiu=true) x voltou (pagamentos), no período [de, ate] (ISO, inclusive; vazio = sem limite). */
export function caixa(cts,pags,de,ate){const inP=d=>(!de||d>=de)&&(!ate||d<=ate);let saiu=0,voltou=0,enc=0;
 cts.forEach(c=>{if(c.status!=="cancelado"&&c.saiu&&inP(c.inicio))saiu=r2(saiu+Number(c.principal))});
 pags.forEach(p=>{if(inP(p.data)){voltou=r2(voltou+Number(p.val));enc=r2(enc+Math.min(Number(p.enc||0),Number(p.val)))}});
 return{saiu,voltou,encargos:enc,saldo:r2(voltou-saiu)}}

/* Modelos de mensagem. Campos: {nome} {parcela} {valor} {venc} {quando} {atualizado} {pix} {dias} */
export const MSG_PADRAO={lembrete:"Olá, {nome}! Lembrete: {parcela}, no valor de R$ {valor}, vence {quando}. Chave Pix: {pix}. Obrigado!",atraso:"Olá, {nome}! A {parcela}, de R$ {valor}, venceu em {venc}. Se já pagou, pode desconsiderar. Valor atualizado hoje: R$ {atualizado}. Chave Pix: {pix}. Qualquer dúvida, é só responder."};
export function quando(venc,hoje){const d=dias(hoje,venc);return d===0?"hoje":d===1?"amanhã":d>1?"em "+brd(venc):"em "+brd(venc)}
export function nomeParcela(ct,it){return it.juros?"cobrança de juros do mês "+it.n:"parcela "+it.n+"/"+ct.n}
export function mensagem(modelo,cli,ct,it,hoje,pix){
 const en=encItem(ct,it,hoje),vars={nome:String(cli&&cli.nome||"").split(" ")[0]||"tudo bem",parcela:nomeParcela(ct,it),valor:fmt(it.rem),venc:brd(it.venc),quando:quando(it.venc,hoje),atualizado:fmt(r2(it.rem+en.total)),pix:pix||"(informe sua chave Pix)",dias:String(en.dias)};
 return String(modelo).replace(/\{(\w+)\}/g,(m,k)=>k in vars?vars[k]:m)}
