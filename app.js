import {Capacitor} from "@capacitor/core";
import {Share} from "@capacitor/share";
import {Filesystem,Directory} from "@capacitor/filesystem";
import {initializeApp} from "firebase/app";
import * as FS from "firebase/firestore";
import * as AU from "firebase/auth";
import {firebaseConfig} from "./firebase-config.js";
import * as K from "./calc.js";
const {r2,fmt,brd,num,hojeISO,addMonths,dias}=K;
const APPN="Empréstimos",APPV="1.0",EM="@emprestimos.app";
const $=i=>document.getElementById(i);
const esc=s=>String(s==null?"":s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const IC={home:'<path d="M3 11l9-8 9 8v10a1 1 0 0 1-1 1h-5v-7H9v7H4a1 1 0 0 1-1-1z"/>',doc:'<rect x="5" y="3" width="14" height="18" rx="2"/><path d="M9 8h6M9 12h6M9 16h4"/>',users:'<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.6-3.6 3.2-5.5 6.5-5.5s5.9 1.9 6.5 5.5M16 4.6a3.5 3.5 0 0 1 0 6.8M18 14.8c1.9.7 3.2 2.5 3.5 5.2"/>',bell:'<path d="M6 17V11a6 6 0 0 1 12 0v6l1.5 2h-15zM10 21h4"/>',menu:'<path d="M4 6h16M4 12h16M4 18h16"/>',plus:'<path d="M12 5v14M5 12h14"/>',back:'<path d="M15 5l-7 7 7 7"/>',search:'<circle cx="11" cy="11" r="6"/><path d="M20 20l-4.5-4.5"/>',wa:'<path d="M4 20l1.3-4.2A8 8 0 1 1 8.3 18.8z"/>'};
const ic=n=>'<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">'+IC[n]+'</svg>';
const TIPO={parcelado:"Parcelado com juros",saldo:"Juros sobre o saldo",fiado:"Fiado / venda a prazo"};
let DB={clientes:[],contratos:[],pagamentos:[]},CFG={},me=null,tab="home",Q="",FL="todos",PER="mes",unsubs=[],RS={},HOJE=hojeISO(),stack=[];
const app=initializeApp(firebaseConfig),auth=AU.getAuth(app),fdb=FS.initializeFirestore(app,{localCache:FS.persistentLocalCache({})});
const col=n=>FS.collection(fdb,n),dref=(n,id)=>FS.doc(fdb,n,id);
function toast(t){const e=$("ts");e.textContent=t;e.classList.add("on");clearTimeout(toast.t);toast.t=setTimeout(()=>e.classList.remove("on"),3200)}
const em=e=>String(e&&e.message||e||"erro desconhecido").slice(0,200);
const isCancel=e=>/cancel|abort|dismiss/i.test(String(e&&(e.message||e.name)||e));

/* ---------- Arquivos, PDF, WhatsApp (mesma ponte testada no Anelê) ---------- */
let PDFTXT="";
const cl=s=>String(s).replace(/ /g," ").replace(/[–—−]/g,"-").replace(/[^\x20-\x7e\xa1-\xff]/g,"?");
function wrapL(s,n){const r=[];s=cl(s);while(s.length>n){let k=s.lastIndexOf(" ",n);if(k<1)k=n;r.push(s.slice(0,k));s=s.slice(k).replace(/^ /,"")}r.push(s);return r}
function pdf(lines){PDFTXT=lines.map(cl).join("\n");const per=56,pg=[];for(let i=0;i<lines.length;i+=per)pg.push(lines.slice(i,i+per));if(!pg.length)pg.push([""]);
 const ob=["","<< /Type /Catalog /Pages 2 0 R >>","<< /Type /Pages /Kids ["+pg.map((_,k)=>(5+2*k)+" 0 R").join(" ")+"] /Count "+pg.length+" >>","<< /Type /Font /Subtype /Type1 /BaseFont /Courier /Encoding /WinAnsiEncoding >>"];
 pg.forEach((l,k)=>{const s="BT /F1 10 Tf 13 TL 40 800 Td\n"+l.map(x=>"("+cl(x).replace(/([\\()])/g,"\\$1")+") Tj T*").join("\n")+"\nET";
  ob[4+2*k]="<< /Length "+s.length+" >>\nstream\n"+s+"\nendstream";
  ob[5+2*k]="<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 3 0 R >> >> /Contents "+(4+2*k)+" 0 R >>"});
 let o="%PDF-1.4\n";const off=[];for(let i=1;i<ob.length;i++){off[i]=o.length;o+=i+" 0 obj\n"+ob[i]+"\nendobj\n"}
 const x=o.length;o+="xref\n0 "+ob.length+"\n0000000000 65535 f \n";for(let i=1;i<ob.length;i++)o+=("0000000000"+off[i]).slice(-10)+" 00000 n \n";
 o+="trailer\n<< /Size "+ob.length+" /Root 1 0 R >>\nstartxref\n"+x+"\n%%EOF";
 const u=new Uint8Array(o.length);for(let i=0;i<o.length;i++)u[i]=o.charCodeAt(i)&255;return u}
function b64(b){let s="";for(let k=0;k<b.length;k+=8192)s+=String.fromCharCode.apply(null,b.subarray(k,k+8192));return btoa(s)}
async function dl(name,b){const isJ=/\.json$/.test(name),isC=/\.csv$/.test(name),mime=isC?"text/csv":isJ?"application/json":"application/pdf";let err="";
 if(Capacitor.isNativePlatform()){let uri=null;
  try{const f=await Filesystem.writeFile({path:name,data:b64(b),directory:Directory.Cache});uri=f.uri}catch(e){err="Gravar o arquivo: "+em(e)}
  if(uri){const opts=[{files:[uri]},{url:uri}];let last=null;for(const o of opts){try{await Share.share(Object.assign({title:name,dialogTitle:"Compartilhar arquivo"},o));return"ok"}catch(e){if(isCancel(e))return"cancel";last=e}}err="Compartilhar o arquivo: "+em(last)}
  try{const fl=new File([b],name,{type:mime});if(navigator.canShare&&navigator.canShare({files:[fl]})){await navigator.share({files:[fl],title:name});return"ok"}}catch(e){if(isCancel(e))return"cancel";err+=(err?" | ":"")+"Navegador: "+em(e)}
  dlFail(name,b,err);return"erro"}
 try{const u=URL.createObjectURL(new Blob([b],{type:mime})),a=document.createElement("a");a.href=u;a.download=name;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),4000);toast("Arquivo gerado.");return"ok"}catch(e){dlFail(name,b,"Download: "+em(e));return"erro"}}
function dlFail(name,b,err){const isT=/\.(json|csv)$/.test(name),t=isT?new TextDecoder().decode(b).replace(/^﻿/,""):PDFTXT;
 $("sh").innerHTML='<div class="sc"><b class="h" style="font-size:1.2rem">Não foi possível enviar o arquivo</b><p class="m">O aparelho não deixou gravar ou compartilhar. Seus dados continuam salvos. Você pode enviar o conteúdo como texto.</p><p class="m" style="word-break:break-word">Detalhe técnico: '+esc(err)+'</p>'+(t?'<textarea id="bt" rows="6" readonly>'+esc(t)+'</textarea><button class="bp" data-a="sn">Compartilhar como texto</button><button class="bp ol" data-a="cp">Copiar texto</button>':"")+'<button class="bp ol" data-a="x2">Fechar</button></div>';$("sh").hidden=false}
async function shareText(t){try{if(!Capacitor.isNativePlatform()&&!navigator.share)throw new Error("compartilhamento indisponível neste navegador");await Share.share({text:t})}catch(e){if(isCancel(e))return;let ok=false;try{await navigator.clipboard.writeText(t);ok=true}catch(e2){}toast("Não abri o compartilhamento ("+em(e)+"). "+(ok?"O texto foi copiado.":"Use Copiar texto."))}}
function wa(t,tel){let n=String(tel||"").replace(/\D/g,"");if(n&&n.length<=11)n="55"+n;const u="https://wa.me/"+n+"?text="+encodeURIComponent(t);let w=null;
 if(Capacitor.isNativePlatform()){location.href=u;return}try{w=window.open(u,"_blank")}catch(e){}if(!w)shareText(t)}

/* ---------- Telas base ---------- */
function P(t,sub,body,foot){$("md").innerHTML='<div class="pg"><div class="ph"><button class="ib" data-a="x" aria-label="Voltar">'+ic("back")+'</button><div><div class="pt">'+t+'</div>'+(sub?'<div class="m">'+sub+'</div>':'')+'</div></div><div class="pb">'+body+'</div>'+(foot?'<div class="pf">'+foot+'</div>':'')+'</div>';$("md").hidden=false}
function X(){$("md").hidden=true;$("md").innerHTML="";if(stack.length){const f=stack.pop();f()}}
function X0(){stack=[];$("md").hidden=true;$("md").innerHTML=""}
function ask(msg,yes,label){window._yes=yes;$("sh").innerHTML='<div class="sc"><p>'+esc(msg)+'</p><button class="bp dg2" data-a="yes">'+esc(label||"Confirmar")+'</button><button class="bp ol" data-a="x2">Cancelar</button></div>';$("sh").hidden=false}
const pill=s=>'<span class="pill s-'+s.replace(" ","")+'">'+s+'</span>';

/* ---------- Dados ---------- */
const cliOf=id=>DB.clientes.find(c=>c.id===id)||{nome:"(cliente removido)",tel:""};
const pagsOf=id=>DB.pagamentos.filter(p=>p.ctid===id);
function recalc(){HOJE=hojeISO();RS={};DB.contratos.forEach(c=>{RS[c.id]=K.resumo(c,pagsOf(c.id),HOJE)})}
const ativos=()=>DB.contratos.filter(c=>c.status!=="cancelado");
function subs(){unsubs.forEach(u=>u());unsubs=[];
 ["clientes","contratos","pagamentos"].forEach(n=>{unsubs.push(FS.onSnapshot(col(n),s=>{DB[n]=s.docs.map(d=>({...d.data(),id:d.id}));render()},e=>toast("Erro ao ler "+n+": "+em(e))))});
 unsubs.push(FS.onSnapshot(dref("config","app"),s=>{CFG=s.exists()?s.data():{};render()},e=>toast("Erro ao ler configurações: "+em(e))))}
const pixTxt=()=>CFG.pix||"";
const tpl=k=>CFG[k==="atraso"?"msgAtraso":"msgLembrete"]||K.MSG_PADRAO[k];

/* ---------- Render ---------- */
const TABS=[["home","Início","home"],["ctr","Contratos","doc"],["cli","Clientes","users"],["cob","Cobrança","bell"],["mais","Mais","menu"]];
function render(){if(!me)return;recalc();const v={home:vHome,ctr:vCtr,cli:vCli,cob:vCob,mais:vMais}[tab]();
 const nAt=Object.values(RS).filter(r=>r.status==="atrasado").length;
 $("app").innerHTML='<header><h1>'+TABS.find(t=>t[0]===tab)[1]+'</h1><div class="m">'+esc(CFG.nome||APPN)+'</div></header><main>'+v+'</main>'+
 ((tab==="ctr"||tab==="cli")?'<button class="fab" data-a="'+(tab==="ctr"?"nct":"ncl")+'" aria-label="Novo">'+ic("plus")+'</button>':"")+
 '<nav>'+TABS.map(t=>'<button data-a="tab" data-t="'+t[0]+'" class="'+(tab===t[0]?"on":"")+'">'+ic(t[2])+t[1]+(t[0]==="cob"&&nAt?'<i class="bd">'+nAt+'</i>':"")+'</button>').join("")+'</nav>';
 const q=$("q");if(q&&document.activeElement!==q&&Q){}}
function items(){const o=[];ativos().forEach(c=>{const r=RS[c.id];if(!r)return;r.itens.filter(i=>i.rem>0.005).forEach(i=>o.push({c,i,r,cli:cliOf(c.cid)}))});return o}
function vHome(){const it=items(),h=HOJE,h7=K.fromDn(K.dn(h)+7);
 const hoje=it.filter(x=>x.i.venc===h),atr=it.filter(x=>x.i.venc<h),prox=it.filter(x=>x.i.venc>h&&x.i.venc<=h7);
 const sum=a=>r2(a.reduce((s,x)=>s+x.i.rem,0));
 let enc=0;atr.forEach(x=>{enc=r2(enc+K.encItem(x.c,x.i,h).total)});
 const aRec=r2(ativos().reduce((s,c)=>s+(RS[c.id]?RS[c.id].aReceber:0),0)),per=mesRange(0),cx=K.caixa(ativos(),DB.pagamentos,per[0],per[1]);
 const clAt=new Set(atr.map(x=>x.c.cid)).size;
 return(CFG.pix?'':'<div class="c warn tap" data-a="tab" data-t="mais">Cadastre sua chave Pix em Mais para ela aparecer nas mensagens de cobrança.</div>')+
 '<div class="gr"><div class="c"><div class="m">Vence hoje</div><div class="big">R$ '+fmt(sum(hoje))+'</div><div class="m">'+hoje.length+' parcela(s)</div></div>'+
 '<div class="c'+(atr.length?' bad':'')+'"><div class="m">Em atraso</div><div class="big">R$ '+fmt(sum(atr))+'</div><div class="m">'+atr.length+' parcela(s), '+clAt+' cliente(s)</div></div></div>'+
 '<div class="gr" style="margin-top:12px"><div class="c"><div class="m">Próximos 7 dias</div><div class="big">R$ '+fmt(sum(prox))+'</div><div class="m">'+prox.length+' parcela(s)</div></div>'+
 '<div class="c"><div class="m">Total a receber</div><div class="big">R$ '+fmt(aRec)+'</div><div class="m">contratos ativos</div></div></div>'+
 (enc>0?'<div class="m" style="margin:8px 4px">Multa e mora acumuladas nos atrasos: R$ '+fmt(enc)+'</div>':'')+
 '<h2 class="sh">Caixa deste mês</h2><div class="gr3"><div class="c"><div class="m">Saiu</div><div class="big">'+fmt(cx.saiu)+'</div></div><div class="c"><div class="m">Voltou</div><div class="big gn">'+fmt(cx.voltou)+'</div></div><div class="c"><div class="m">Saldo</div><div class="big '+(cx.saldo<0?'rd':'gn')+'">'+fmt(cx.saldo)+'</div></div></div>'+
 '<button class="bp" data-a="tab" data-t="cob">Ver cobranças</button>'}
function stPill(r,c){return pill(c.status==="cancelado"?"cancelado":r.status)}
function vCtr(){const fs=["todos","em dia","atrasado","quitado","cancelado"],q=Q.toLowerCase();
 const l=DB.contratos.filter(c=>{const r=RS[c.id],st=c.status==="cancelado"?"cancelado":r.status;return(FL==="todos"||st===FL)&&(!q||cliOf(c.cid).nome.toLowerCase().includes(q))}).sort((a,b)=>(b.ts||0)-(a.ts||0));
 return sb("Buscar por cliente")+'<div class="tb">'+fs.map(f=>'<button class="chip'+(FL===f?" on":"")+'" data-a="fl" data-f="'+f+'">'+f+'</button>').join("")+'</div>'+
 (l.length?l.map(c=>{const r=RS[c.id],cli=cliOf(c.cid);return'<div class="c tap" data-a="oct" data-id="'+c.id+'"><div class="r"><b>'+esc(cli.nome)+'</b>'+stPill(r,c)+'</div><div class="m">'+TIPO[c.tipo]+' · R$ '+fmt(c.principal)+' · '+brd(c.inicio)+'</div><div class="r" style="margin-top:6px"><span>A receber: <b>R$ '+fmt(r.aReceber)+'</b></span><span class="m">'+(r.nAtrasadas?r.diasAtraso+' dia(s) de atraso':r.prox?'próx. '+brd(r.prox.venc):r.proxSaldo?'próx. '+brd(r.proxSaldo.venc):'')+'</span></div></div>'}).join(""):'<div class="c m">Nenhum contrato aqui. Toque em + para cadastrar.</div>')}
function sb(ph){return'<div class="sb">'+ic("search")+'<input id="q" data-i="q" placeholder="'+ph+'" value="'+esc(Q)+'" autocomplete="off"></div>'}
function vCli(){const q=Q.toLowerCase(),l=DB.clientes.filter(c=>!q||c.nome.toLowerCase().includes(q)).sort((a,b)=>a.nome.localeCompare(b.nome));
 return sb("Buscar cliente")+(l.length?l.map(c=>{const cs=DB.contratos.filter(x=>x.cid===c.id&&x.status!=="cancelado"),ar=r2(cs.reduce((s,x)=>s+RS[x.id].aReceber,0)),at=cs.some(x=>RS[x.id].status==="atrasado");
  return'<div class="c tap" data-a="ocl" data-id="'+c.id+'"><div class="it"><div class="av">'+esc(c.nome.slice(0,1).toUpperCase())+'</div><div><b>'+esc(c.nome)+'</b><div class="m">'+esc(c.tel||"sem telefone")+'</div></div></div><div class="r" style="margin-top:8px"><span class="m">'+cs.length+' contrato(s) ativo(s)</span><span>'+(at?pill("atrasado")+' ':'')+'R$ '+fmt(ar)+'</span></div></div>'}).join(""):'<div class="c m">Nenhum cliente ainda. Toque em + para cadastrar.</div>')}
function cobRow(x,kind){const d=kind==="atr"?dias(x.i.venc,HOJE):dias(HOJE,x.i.venc),en=K.encItem(x.c,x.i,HOJE);
 return'<div class="c"><div class="r"><b>'+esc(x.cli.nome)+'</b><b>R$ '+fmt(x.i.rem)+'</b></div><div class="m">'+K.nomeParcela(x.c,x.i)+' · vence '+brd(x.i.venc)+(kind==="atr"?' · <span class="rd">'+d+' dia(s) de atraso</span>'+(en.total?' · atualizado R$ '+fmt(r2(x.i.rem+en.total)):''):d===0?' · hoje':' · em '+d+' dia(s)')+'</div>'+
 '<div class="r" style="margin-top:10px;gap:8px"><button class="bp wa" style="margin:0" data-a="cwa" data-c="'+x.c.id+'" data-n="'+x.i.n+'" data-k="'+kind+'">'+ic("wa")+'WhatsApp</button><button class="bp ol" style="margin:0" data-a="rec" data-id="'+x.c.id+'">Receber</button></div></div>'}
function vCob(){const it=items(),h=HOJE,h3=K.fromDn(K.dn(h)+3);
 const atr=it.filter(x=>x.i.venc<h).sort((a,b)=>a.i.venc<b.i.venc?-1:1),hj=it.filter(x=>x.i.venc===h),px=it.filter(x=>x.i.venc>h&&x.i.venc<=h3).sort((a,b)=>a.i.venc<b.i.venc?-1:1);
 const g=(t,a,k)=>a.length?'<h2 class="sh">'+t+' ('+a.length+')</h2>'+a.map(x=>cobRow(x,k)).join(""):"";
 return(atr.length+hj.length+px.length?g("Em atraso",atr,"atr")+g("Vencem hoje",hj,"lem")+g("Próximos 3 dias",px,"lem"):'<div class="c m">Nada para cobrar agora. Tudo em dia.</div>')+
 '<div class="m" style="margin:8px 4px">A mensagem é um lembrete simples e educado. Você revisa antes de enviar. Edite o texto em Mais, Mensagens.</div>'}
function vMais(){return'<div class="c tap" data-a="cx"><b>Caixa e relatórios</b><div class="m">Saiu, voltou, a receber, inadimplência, PDF</div></div>'+
 '<div class="c tap" data-a="cfg"><b>Configurações</b><div class="m">Nome, chave Pix, multa e mora padrão, sessão</div></div>'+
 '<div class="c tap" data-a="msgs"><b>Mensagens de cobrança</b><div class="m">Modelos de lembrete e de atraso</div></div>'+
 '<div class="c tap" data-a="bk"><b>Backup</b><div class="m">Salvar e restaurar seus dados</div></div>'+
 '<button class="bp ol" data-a="out">Sair</button><div class="m" style="text-align:center;margin-top:14px">'+APPN+' '+APPV+'</div>'}

/* ---------- Cliente ---------- */
function fCli(c){c=c||{};P(c.id?"Editar cliente":"Novo cliente","",
 '<label>Nome<input id="cn" value="'+esc(c.nome||"")+'" autocomplete="off"></label><label>WhatsApp (com DDD)<input id="ct" inputmode="tel" value="'+esc(c.tel||"")+'"></label><label>CPF (opcional)<input id="cd" value="'+esc(c.doc||"")+'"></label><label>Observações<textarea id="co">'+esc(c.obs||"")+'</textarea></label>',
 '<button class="bp" data-a="scl" data-id="'+esc(c.id||"")+'">Salvar</button>')}
async function sCli(id){const nome=$("cn").value.trim();if(!nome)return toast("Informe o nome.");
 const d={nome:nome.slice(0,80),tel:$("ct").value.trim().slice(0,30),doc:$("cd").value.trim().slice(0,20),obs:$("co").value.trim().slice(0,500)};
 try{if(id)await FS.updateDoc(dref("clientes",id),d);else await FS.addDoc(col("clientes"),{...d,ts:Date.now()});X0();toast("Cliente salvo.")}catch(e){toast("Não salvou: "+em(e))}}
function dCli(id){const c=cliOf(id),cs=DB.contratos.filter(x=>x.cid===id);
 P(esc(c.nome),esc(c.tel||"sem telefone"),(c.doc?'<div class="m">CPF: '+esc(c.doc)+'</div>':'')+(c.obs?'<p>'+esc(c.obs)+'</p>':'')+'<h2 class="sh">Contratos</h2>'+(cs.length?cs.map(x=>{const r=RS[x.id];return'<div class="c tap" data-a="oct" data-id="'+x.id+'"><div class="r"><b>'+TIPO[x.tipo]+'</b>'+stPill(r,x)+'</div><div class="m">R$ '+fmt(x.principal)+' · a receber R$ '+fmt(r.aReceber)+'</div></div>'}).join(""):'<div class="m">Sem contratos.</div>'),
 '<button class="bp" data-a="nct" data-id="'+id+'">Novo contrato</button><button class="bp ol" data-a="ecl" data-id="'+id+'">Editar</button>'+(c.tel?'<button class="bp ol" data-a="wcl" data-id="'+id+'">Abrir WhatsApp</button>':'')+(cs.length?'':'<button class="bp ol dg" data-a="dcl" data-id="'+id+'">Excluir cliente</button>'))}

/* ---------- Contrato ---------- */
function fCt(cid){const cl=DB.clientes.slice().sort((a,b)=>a.nome.localeCompare(b.nome));
 P("Novo contrato","",
 '<label>Cliente<select id="fc" data-i="fct"><option value="__new">+ Novo cliente</option>'+cl.map(c=>'<option value="'+c.id+'"'+(c.id===cid?" selected":"")+'>'+esc(c.nome)+'</option>').join("")+'</select></label><div id="nc"'+(cid?" hidden":"")+'><label>Nome do novo cliente<input id="nn" autocomplete="off"></label><label>WhatsApp<input id="nt" inputmode="tel"></label></div>'+
 '<label>Modalidade<select id="ft" data-i="fct">'+Object.keys(TIPO).map(k=>'<option value="'+k+'">'+TIPO[k]+'</option>').join("")+'</select></label>'+
 '<label><span id="lp">Valor emprestado (R$)</span><input id="fp" inputmode="decimal" data-i="fct" placeholder="0,00"></label>'+
 '<div id="gt"><label>Juros ao mês (%)<input id="fx" inputmode="decimal" data-i="fct" value="5"></label></div>'+
 '<div id="gn"><label>Número de parcelas<input id="fn" inputmode="numeric" data-i="fct" value="6"></label></div>'+
 '<div id="gm"><label>Tipo de cálculo<select id="fm" data-i="fct"><option value="price">Parcela fixa (Tabela Price)</option><option value="simples">Juros simples sobre o total</option></select></label></div>'+
 '<label>Data do empréstimo<input id="fi" type="date" data-i="fdt" value="'+HOJE+'"></label><label><span id="lv">Primeiro vencimento</span><input id="fv" type="date" data-i="fct" value="'+addMonths(HOJE,1)+'"></label>'+
 '<div class="gr"><label>Multa por atraso (%)<input id="fml" inputmode="decimal" value="'+esc(CFG.multa!=null?CFG.multa:2)+'"></label><label>Mora ao mês (%)<input id="fmo" inputmode="decimal" value="'+esc(CFG.mora!=null?CFG.mora:1)+'"></label></div>'+
 '<label class="ck"><input id="fs" type="checkbox" checked><span id="ls">O dinheiro saiu do meu caixa (entra em "Saiu")</span></label><label>Observações<textarea id="fo"></textarea></label><div id="pv" class="c"></div>',
 '<button class="bp" data-a="sct">Criar contrato</button>');fPrev(true)}
function fRead(){const t=$("ft").value;return{tipo:t,principal:num($("fp").value),taxa:t==="fiado"?0:num($("fx").value||0),n:t==="saldo"?1:parseInt($("fn").value,10),metodo:$("fm").value,inicio:$("fi").value,venc1:$("fv").value,multa:num($("fml").value||0),mora:num($("fmo").value||0)}}
function fPrev(init){const t=$("ft").value;$("gt").hidden=t==="fiado";$("gn").hidden=t==="saldo";$("gm").hidden=t!=="parcelado";
 $("lp").textContent=t==="fiado"?"Valor da venda (R$)":"Valor emprestado (R$)";$("lv").textContent=t==="saldo"?"Primeiro vencimento dos juros":"Primeiro vencimento";
 if(init===true)$("fs").checked=t!=="fiado";$("ls").textContent=t==="fiado"?'Contar a venda como dinheiro que saiu (se foi custo seu)':'O dinheiro saiu do meu caixa (entra em "Saiu")';
 const o=fRead();let h='<span class="m">Preencha valor, juros e parcelas para ver o resumo.</span>';
 if(o.principal>0&&o.venc1&&(o.tipo==="saldo"||o.n>0)&&!(o.taxa<0)){const T=K.totais(o);h=o.tipo==="saldo"?'Juros por mês no início: <b>R$ '+fmt(T.parcela)+'</b> (cai conforme o saldo diminui)':'<b>'+o.n+'x de R$ '+fmt(T.parcela)+'</b><br>Total: R$ '+fmt(T.total)+(T.juros>0?' · juros R$ '+fmt(T.juros):'')+'<br><span class="m">Último vencimento: '+brd(addMonths(o.venc1,o.n-1))+'</span>'}$("pv").innerHTML=h}
async function sCt(){let cid=$("fc").value;const o=fRead();
 if(cid==="__new"){const nm=$("nn").value.trim();if(!nm)return toast("Informe o nome do novo cliente.")}
 if(!(o.principal>0))return toast("Informe o valor.");if(isNaN(o.taxa)||o.taxa<0)return toast("Juros inválido.");if(o.tipo!=="saldo"&&!(o.n>=1&&o.n<=360))return toast("Número de parcelas inválido.");
 if(!o.inicio||!o.venc1)return toast("Informe as datas.");if(o.venc1<o.inicio)return toast("O primeiro vencimento não pode ser antes do empréstimo.");
 try{if(cid==="__new"){const r=await FS.addDoc(col("clientes"),{nome:$("nn").value.trim().slice(0,80),tel:$("nt").value.trim().slice(0,30),doc:"",obs:"",ts:Date.now()});cid=r.id}
  const d={cid,tipo:o.tipo,principal:r2(o.principal),taxa:o.taxa,n:o.tipo==="saldo"?0:o.n,metodo:o.tipo==="parcelado"?o.metodo:"price",inicio:o.inicio,venc1:o.venc1,multa:o.multa||0,mora:o.mora||0,saiu:$("fs").checked,obs:$("fo").value.trim().slice(0,500),status:"ativo",ts:Date.now()};
  const r=await FS.addDoc(col("contratos"),d);X0();toast("Contrato criado.");setTimeout(()=>dCt(r.id),400)}catch(e){toast("Não salvou: "+em(e))}}
function dCt(id){const c=DB.contratos.find(x=>x.id===id);if(!c)return;recalc();const r=RS[id],cli=cliOf(c.cid),T=K.totais(c),ps=pagsOf(id).sort((a,b)=>a.data<b.data?1:-1);
 const rows=r.itens.map(i=>{const late=i.rem>0.005&&i.venc<HOJE,st=i.rem<=0.005?'<span class="gn">paga</span>':late?'<span class="rd">atrasada '+dias(i.venc,HOJE)+'d</span>':i.pago>0?'parcial':'a vencer',en=late?K.encItem(c,i,HOJE).total:0;
  return'<div class="r pr"><div><b>'+(i.juros?'Juros '+i.n:i.n+'/'+c.n)+'</b> <span class="m">'+brd(i.venc)+'</span></div><div style="text-align:right">R$ '+fmt(i.valor)+(i.pago>0&&i.rem>0.005?'<div class="m">resta '+fmt(i.rem)+'</div>':'')+(en?'<div class="m rd">+ encargos '+fmt(en)+'</div>':'')+'<div class="m">'+st+'</div></div></div>'}).join("");
 const prox=c.tipo==="saldo"&&r.proxSaldo?'<div class="m">Próximo vencimento de juros: '+brd(r.proxSaldo.venc)+' (R$ '+fmt(r.proxSaldo.valor)+')</div>':'';
 P(esc(cli.nome),TIPO[c.tipo]+' · '+stPill(r,c),
 '<div class="c"><div class="r"><span>Valor</span><b>R$ '+fmt(c.principal)+'</b></div>'+(c.tipo==="saldo"?'<div class="r"><span>Saldo devedor</span><b>R$ '+fmt(r.saldo)+'</b></div><div class="r"><span>Juros</span><b>'+c.taxa+'% ao mês</b></div>':'<div class="r"><span>Total do contrato</span><b>R$ '+fmt(T.total)+'</b></div><div class="r"><span>Parcelas</span><b>'+c.n+'x R$ '+fmt(T.parcela)+'</b></div>'+(c.taxa?'<div class="r"><span>Juros</span><b>'+c.taxa+'% ao mês</b></div>':''))+
 '<div class="r"><span>Já recebido</span><b class="gn">R$ '+fmt(r.totalPago)+'</b></div><div class="r"><span>A receber</span><b>R$ '+fmt(r.aReceber)+'</b></div>'+(r.encargos?'<div class="r"><span>Multa e mora hoje</span><b class="rd">R$ '+fmt(r.encargos)+'</b></div>':'')+'<div class="m">Multa '+c.multa+'% · mora '+c.mora+'% ao mês · empréstimo em '+brd(c.inicio)+'</div>'+prox+(r.sobra>0?'<div class="m rd">Há R$ '+fmt(r.sobra)+' pagos a mais que a dívida.</div>':'')+(c.obs?'<div class="m">'+esc(c.obs)+'</div>':'')+'</div>'+
 '<h2 class="sh">'+(c.tipo==="saldo"?'Vencimentos de juros':'Parcelas')+'</h2><div class="c">'+(rows||'<span class="m">Nenhum vencimento ainda.</span>')+'</div>'+
 '<h2 class="sh">Pagamentos</h2>'+(ps.length?ps.map(p=>'<div class="c"><div class="r"><b>R$ '+fmt(p.val)+'</b><span>'+brd(p.data)+'</span></div>'+(p.enc?'<div class="m">inclui R$ '+fmt(p.enc)+' de multa/mora</div>':'')+(p.obs?'<div class="m">'+esc(p.obs)+'</div>':'')+'<button class="bp ol dg mini" data-a="dpg" data-id="'+p.id+'" data-c="'+id+'">Desfazer este pagamento</button></div>').join(""):'<div class="m">Nenhum pagamento ainda.</div>'),
 (c.status==="cancelado"?'<button class="bp" data-a="reat" data-id="'+id+'">Reativar contrato</button>':(r.quitado?'<div class="m" style="text-align:center">Contrato quitado.</div>':'<button class="bp" data-a="rec" data-id="'+id+'">Receber pagamento</button><button class="bp ol" data-a="qui" data-id="'+id+'">Quitar tudo hoje</button><button class="bp wa" data-a="cwa2" data-id="'+id+'">'+ic("wa")+'Cobrar por WhatsApp</button>'))+(c.status!=="cancelado"?'<button class="bp ol dg" data-a="cnc" data-id="'+id+'">Cancelar contrato</button>':'')+(ps.length?'':'<button class="bp ol dg" data-a="dct" data-id="'+id+'">Excluir contrato</button>'))}
function fRec(id,mode){const c=DB.contratos.find(x=>x.id===id),pg=pagsOf(id);const g=mode==="qui"?K.quitacao(c,pg,HOJE):K.sugestao(c,pg,HOJE,false);
 P("Receber pagamento",esc(cliOf(c.cid).nome),'<label>Data do pagamento<input id="rd" type="date" value="'+HOJE+'" data-i="rdt"></label><label>Valor recebido (R$)<input id="rv" inputmode="decimal" value="'+fmt(g.total)+'" data-i="rpv"></label><label>Dos quais multa e mora (R$)<input id="re" inputmode="decimal" value="'+fmt(g.enc)+'" data-i="rpv"></label><div id="rp" class="c"></div><label>Observação<input id="ro" placeholder="Pix, dinheiro..."></label>',
 '<button class="bp" data-a="srec" data-id="'+id+'">Registrar pagamento</button><button class="bp ol" data-a="rsug" data-id="'+id+'" data-m="s">Valor da parcela em aberto</button><button class="bp ol" data-a="rsug" data-id="'+id+'" data-m="q">Quitar tudo</button>');rPrev(id)}
function rPrev(id){const c=DB.contratos.find(x=>x.id===id),v=num($("rv").value),e=num($("re").value||0)||0;const d=$("rd").value||HOJE;
 if(!(v>0)){$("rp").innerHTML='<span class="m">Informe o valor recebido.</span>';return}
 const sg=K.sugestao(c,pagsOf(id),d,false),ok=e<=v;$("rp").innerHTML=ok?'Abate da dívida: <b>R$ '+fmt(r2(v-e))+'</b><br><span class="m">Sugerido para essa data: R$ '+fmt(sg.nom)+' + encargos R$ '+fmt(sg.enc)+'</span>':'<span class="rd">Multa e mora não podem ser maiores que o valor recebido.</span>'}
async function sRec(id){const c=DB.contratos.find(x=>x.id===id),v=num($("rv").value),e=num($("re").value||0)||0,d=$("rd").value;
 if(!(v>0))return toast("Informe o valor.");if(!d)return toast("Informe a data.");if(e<0||e>v)return toast("Multa e mora inválidas.");if(d<c.inicio)return toast("A data não pode ser antes do empréstimo.");
 try{await FS.addDoc(col("pagamentos"),{ctid:id,data:d,val:r2(v),enc:r2(e),obs:$("ro").value.trim().slice(0,200),ts:Date.now()});X0();toast("Pagamento registrado.");setTimeout(()=>{recalc();dCt(id)},500)}catch(er){toast("Não salvou: "+em(er))}}
function cobMsg(c,i,kind){return K.mensagem(tpl(kind==="atr"?"atraso":"lembrete"),cliOf(c.cid),c,i,HOJE,pixTxt())}
function sendWa(c,i,kind){const cli=cliOf(c.cid);if(!cli.tel)return toast("Esse cliente está sem telefone.");const m=cobMsg(c,i,kind);
 P("Revisar mensagem",esc(cli.nome),'<textarea id="wm" rows="7">'+esc(m)+'</textarea><div class="m">Você pode editar antes de enviar.</div>','<button class="bp wa" data-a="wgo" data-t="'+esc(cli.tel)+'">'+ic("wa")+'Abrir no WhatsApp</button>')}

/* ---------- Caixa e relatórios ---------- */
function mesRange(off){const d=new Date();d.setDate(1);d.setMonth(d.getMonth()+off);const y=d.getFullYear(),m=d.getMonth()+1,l=new Date(y,m,0).getDate(),p=n=>String(n).padStart(2,"0");return[y+"-"+p(m)+"-01",y+"-"+p(m)+"-"+p(l)]}
function perRange(){if(PER==="mes")return mesRange(0);if(PER==="ant")return mesRange(-1);if(PER==="ano"){const y=new Date().getFullYear();return[y+"-01-01",y+"-12-31"]}return["",""]}
function repData(){const[de,ate]=perRange(),cs=ativos(),cx=K.caixa(cs,DB.pagamentos,de,ate);let ar=0,atr=0,enc=0;cs.forEach(c=>{const r=RS[c.id];ar=r2(ar+r.aReceber);atr=r2(atr+r.atrasado);enc=r2(enc+r.encargos)});
 const inad=ar>0?Math.round(atr/ar*1000)/10:0;return{de,ate,cx,ar,atr,enc,inad,cs}}
function dCx(){const d=repData(),pn={mes:"Este mês",ant:"Mês passado",ano:"Este ano",tudo:"Tudo"};
 P("Caixa e relatórios",d.de?brd(d.de)+" a "+brd(d.ate):"Desde o início",
 '<div class="tb">'+Object.keys(pn).map(k=>'<button class="chip'+(PER===k?" on":"")+'" data-a="per" data-p="'+k+'">'+pn[k]+'</button>').join("")+'</div>'+
 '<div class="gr3"><div class="c"><div class="m">Saiu</div><div class="big">'+fmt(d.cx.saiu)+'</div></div><div class="c"><div class="m">Voltou</div><div class="big gn">'+fmt(d.cx.voltou)+'</div></div><div class="c"><div class="m">Saldo</div><div class="big '+(d.cx.saldo<0?'rd':'gn')+'">'+fmt(d.cx.saldo)+'</div></div></div>'+
 '<div class="c"><div class="r"><span>Multa e mora recebidas</span><b>R$ '+fmt(d.cx.encargos)+'</b></div><div class="r"><span>Total a receber (hoje)</span><b>R$ '+fmt(d.ar)+'</b></div><div class="r"><span>Em atraso</span><b class="rd">R$ '+fmt(d.atr)+'</b></div><div class="r"><span>Inadimplência</span><b>'+String(d.inad).replace(".",",")+'%</b></div><div class="m">Inadimplência = valor em atraso dividido pelo total a receber.</div></div>'+
 '<div class="m">"Saiu" soma os contratos marcados como dinheiro que saiu do caixa, pela data do empréstimo. "Voltou" soma os pagamentos recebidos no período.</div>',
 '<button class="bp" data-a="rpdf">Gerar PDF</button><button class="bp ol" data-a="rcsv">Exportar pagamentos (CSV)</button>')}
function repPdf(){const d=repData(),L=[],p=(a,b)=>(a+" ".repeat(40)).slice(0,34)+b;const t=CFG.nome||APPN;
 L.push(t.toUpperCase()+" - RELATORIO");L.push(d.de?"Periodo: "+brd(d.de)+" a "+brd(d.ate):"Periodo: desde o inicio");L.push("Gerado em "+brd(HOJE));L.push("");
 L.push("CAIXA");L.push(p("Saiu:","R$ "+fmt(d.cx.saiu)));L.push(p("Voltou:","R$ "+fmt(d.cx.voltou)));L.push(p("Saldo:","R$ "+fmt(d.cx.saldo)));L.push(p("Multa/mora recebidas:","R$ "+fmt(d.cx.encargos)));L.push("");
 L.push("CARTEIRA");L.push(p("Total a receber:","R$ "+fmt(d.ar)));L.push(p("Em atraso:","R$ "+fmt(d.atr)));L.push(p("Inadimplencia:",String(d.inad).replace(".",",")+"%"));L.push("");
 const at=d.cs.filter(c=>RS[c.id].status==="atrasado").sort((a,b)=>RS[b.id].diasAtraso-RS[a.id].diasAtraso);
 L.push("ATRASADOS ("+at.length+")");if(!at.length)L.push("Nenhum.");at.forEach(c=>{const r=RS[c.id];wrapL(cliOf(c.cid).nome+" - "+r.diasAtraso+" dia(s) - R$ "+fmt(r.atrasado)+" (+ encargos R$ "+fmt(r.encargos)+")",84).forEach(x=>L.push(x))});L.push("");
 const ac=d.cs.filter(c=>!RS[c.id].quitado);L.push("CONTRATOS ABERTOS ("+ac.length+")");ac.forEach(c=>{const r=RS[c.id];wrapL(cliOf(c.cid).nome+" - "+TIPO[c.tipo]+" - R$ "+fmt(c.principal)+" em "+brd(c.inicio)+" - a receber R$ "+fmt(r.aReceber),84).forEach(x=>L.push(x))});
 dl("relatorio-"+HOJE+".pdf",pdf(L))}
function csvPag(){const q=s=>'"'+String(s==null?"":s).replace(/"/g,'""')+'"',h=["data","cliente","modalidade","valor","multa_mora","obs"];const rows=DB.pagamentos.slice().sort((a,b)=>a.data<b.data?-1:1).map(p=>{const c=DB.contratos.find(x=>x.id===p.ctid)||{};return[p.data,cliOf(c.cid).nome,TIPO[c.tipo]||"",String(p.val).replace(".",","),String(p.enc||0).replace(".",","),p.obs||""].map(q).join(";")});
 dl("pagamentos-"+HOJE+".csv",new TextEncoder().encode("﻿"+h.join(";")+"\n"+rows.join("\n")))}

/* ---------- Configurações, mensagens, backup ---------- */
function dCfg(){P("Configurações","",'<label>Nome do negócio<input id="gn1" value="'+esc(CFG.nome||"")+'"></label><label>Chave Pix (aparece nas mensagens)<input id="gp" value="'+esc(CFG.pix||"")+'"></label><div class="gr"><label>Multa padrão (%)<input id="gm1" inputmode="decimal" value="'+esc(CFG.multa!=null?CFG.multa:2)+'"></label><label>Mora ao mês (%)<input id="gm2" inputmode="decimal" value="'+esc(CFG.mora!=null?CFG.mora:1)+'"></label></div><label>Sair sozinho após (minutos sem uso)<input id="gl" inputmode="numeric" value="'+esc(lim())+'"></label><div class="m">Multa e mora padrão valem só para contratos novos. Cada contrato guarda as suas taxas. Pela lei, multa por atraso em geral não passa de 2% e a mora de 1% ao mês em contratos de consumo; confirme o que se aplica a você.</div>','<button class="bp" data-a="scfg">Salvar</button>')}
async function sCfg(){const m=num($("gm1").value||0),o=num($("gm2").value||0),l=parseInt($("gl").value,10);if(isNaN(m)||isNaN(o)||m<0||o<0)return toast("Multa ou mora inválida.");if(!(l>=1))return toast("Informe os minutos.");
 try{await FS.setDoc(dref("config","app"),{...CFG,nome:$("gn1").value.trim().slice(0,60),pix:$("gp").value.trim().slice(0,80),multa:m,mora:o},{merge:true});try{localStorage.setItem("emp_lim",String(l))}catch(e){}X0();toast("Configurações salvas.")}catch(e){toast("Não salvou: "+em(e))}}
function dMsgs(){P("Mensagens de cobrança","",'<div class="m">Campos: {nome} {parcela} {valor} {venc} {quando} {atualizado} {pix} {dias}. Mantenha o tom educado e sem ameaças.</div><label>Lembrete (antes ou no dia)<textarea id="m1" rows="5">'+esc(tpl("lembrete"))+'</textarea></label><label>Atraso<textarea id="m2" rows="6">'+esc(tpl("atraso"))+'</textarea></label>','<button class="bp" data-a="smsg">Salvar</button><button class="bp ol" data-a="rmsg">Voltar ao texto padrão</button>')}
async function sMsg(reset){try{await FS.setDoc(dref("config","app"),{...CFG,msgLembrete:reset?K.MSG_PADRAO.lembrete:$("m1").value,msgAtraso:reset?K.MSG_PADRAO.atraso:$("m2").value},{merge:true});X0();toast(reset?"Texto padrão restaurado.":"Mensagens salvas.")}catch(e){toast("Não salvou: "+em(e))}}
function bkBuild(){return{tipo:"emprestimos-backup",formato:1,app:{nome:APPN,versao:APPV},projeto:firebaseConfig.projectId,data:new Date().toISOString(),config:CFG,clientes:DB.clientes,contratos:DB.contratos,pagamentos:DB.pagamentos}}
function dBk(){P("Backup","",'<div class="c">'+DB.clientes.length+' cliente(s), '+DB.contratos.length+' contrato(s), '+DB.pagamentos.length+' pagamento(s).</div><div class="m">Guarde o arquivo em local seguro: ele contém dados pessoais dos seus clientes.</div><label>Restaurar de um arquivo<input id="bf" type="file" accept=".json,application/json"></label>','<button class="bp" data-a="bkdl">Salvar backup</button><button class="bp ol" data-a="bkrs">Restaurar backup</button>')}
async function bkRestore(){const f=$("bf").files[0];if(!f)return toast("Escolha o arquivo de backup.");let j;try{j=JSON.parse((await f.text()).replace(/^﻿/,""))}catch(e){return toast("Arquivo inválido.")}
 if(!j||j.tipo!=="emprestimos-backup")return toast("Esse arquivo não é um backup deste app.");
 ask("Restaurar "+(j.clientes||[]).length+" cliente(s), "+(j.contratos||[]).length+" contrato(s) e "+(j.pagamentos||[]).length+" pagamento(s)? Registros com o mesmo código serão sobrescritos; nada é apagado.",async()=>{try{let n=0;for(const k of["clientes","contratos","pagamentos"])for(const d of(j[k]||[])){const{id,...r}=d;await FS.setDoc(dref(k,id),r);n++}if(j.config)await FS.setDoc(dref("config","app"),j.config);toast("Restaurado: "+n+" registros.");X0()}catch(e){toast("Falhou no meio: "+em(e))}},"Restaurar")}

/* ---------- Sessão ---------- */
const lim=()=>{let v=30;try{v=parseInt(localStorage.getItem("emp_lim"),10)||30}catch(e){}return v};
let lastAct=0;function act(){const n=Date.now();if(n-lastAct<15000)return;lastAct=n;try{localStorage.setItem("emp_act",String(n))}catch(e){}}
function expired(){let a=0;try{a=parseInt(localStorage.getItem("emp_act"),10)||0}catch(e){}return a&&Date.now()-a>lim()*60000}
async function sessCheck(){if(me&&expired()){await doOut("Sessão encerrada por inatividade. Entre novamente.")}}
async function doOut(msg){unsubs.forEach(u=>u());unsubs=[];try{await AU.signOut(auth)}catch(e){}me=null;DB={clientes:[],contratos:[],pagamentos:[]};CFG={};X0();$("sh").hidden=true;login(msg)}
function login(msg){let u="";try{u=localStorage.getItem("emp_user")||""}catch(e){}
 $("app").innerHTML='<div class="lg"><h1>'+APPN+'</h1><p class="m">'+esc(msg||"Entre para continuar.")+'</p><label>Usuário<input id="lu" autocomplete="username" autocapitalize="none" value="'+esc(u)+'"></label><label>Senha<input id="lw" type="password" autocomplete="current-password"></label><button class="bp" data-a="lgo">Entrar</button></div>'}
async function doLogin(){const u=$("lu").value.trim().toLowerCase(),p=$("lw").value;if(!u||!p)return toast("Informe usuário e senha.");
 try{await AU.signInWithEmailAndPassword(auth,u+EM,p);try{localStorage.setItem("emp_user",u);localStorage.setItem("emp_act",String(Date.now()))}catch(e){}}catch(e){toast(/network/.test(e.code||"")?"Sem conexão.":"Usuário ou senha incorretos.")}}

/* ---------- Ações ---------- */
const A={
 tab:b=>{tab=b.dataset.t;Q="";FL="todos";X0();render();scrollTo(0,0)},fl:b=>{FL=b.dataset.f;render()},
 nct:b=>{const id=b.dataset.id;stack=[];fCt(id)},ncl:()=>fCli(),ecl:b=>{stack.push(()=>dCli(b.dataset.id));fCli(DB.clientes.find(c=>c.id===b.dataset.id))},scl:b=>sCli(b.dataset.id),
 ocl:b=>{stack=[];dCli(b.dataset.id)},oct:b=>{const id=b.dataset.id,c=DB.contratos.find(x=>x.id===id);if(!$("md").hidden&&c){const cid=c.cid;stack.push(()=>dCli(cid))}dCt(id)},
 wcl:b=>wa("",cliOf(b.dataset.id).tel),
 dcl:b=>ask("Excluir este cliente?",async()=>{try{await FS.deleteDoc(dref("clientes",b.dataset.id));X0();toast("Cliente excluído.")}catch(e){toast(em(e))}},"Excluir"),
 sct:()=>sCt(),rec:b=>{if(!$("md").hidden){const id=b.dataset.id;stack.push(()=>dCt(id))}fRec(b.dataset.id)},qui:b=>{const id=b.dataset.id;stack.push(()=>dCt(id));fRec(id,"qui")},srec:b=>sRec(b.dataset.id),
 rsug:b=>{const c=DB.contratos.find(x=>x.id===b.dataset.id),g=b.dataset.m==="q"?K.quitacao(c,pagsOf(c.id),$("rd").value||HOJE):K.sugestao(c,pagsOf(c.id),$("rd").value||HOJE,false);$("rv").value=fmt(g.total);$("re").value=fmt(g.enc);rPrev(c.id)},
 dpg:b=>ask("Desfazer este pagamento? O contrato volta a ficar como estava antes dele.",async()=>{try{await FS.deleteDoc(dref("pagamentos",b.dataset.id));$("sh").hidden=true;toast("Pagamento desfeito.");setTimeout(()=>{recalc();dCt(b.dataset.c)},400)}catch(e){toast(em(e))}},"Desfazer"),
 cnc:b=>ask("Cancelar este contrato? Ele sai das cobranças e do caixa. Os pagamentos ficam guardados.",async()=>{try{await FS.updateDoc(dref("contratos",b.dataset.id),{status:"cancelado"});$("sh").hidden=true;toast("Contrato cancelado.");setTimeout(()=>{recalc();dCt(b.dataset.id)},400)}catch(e){toast(em(e))}},"Cancelar contrato"),
 reat:async b=>{try{await FS.updateDoc(dref("contratos",b.dataset.id),{status:"ativo"});toast("Contrato reativado.");setTimeout(()=>{recalc();dCt(b.dataset.id)},400)}catch(e){toast(em(e))}},
 dct:b=>ask("Excluir este contrato definitivamente?",async()=>{try{await FS.deleteDoc(dref("contratos",b.dataset.id));X0();$("sh").hidden=true;toast("Contrato excluído.")}catch(e){toast(em(e))}},"Excluir"),
 cwa:b=>{const c=DB.contratos.find(x=>x.id===b.dataset.c),i=RS[c.id].itens.find(x=>String(x.n)===b.dataset.n);sendWa(c,i,b.dataset.k)},
 cwa2:b=>{const c=DB.contratos.find(x=>x.id===b.dataset.id),r=RS[c.id],ab=r.itens.filter(i=>i.rem>0.005),i=ab.find(x=>x.venc<HOJE)||ab[0];if(!i)return toast("Nada em aberto para cobrar agora.");stack.push(()=>dCt(c.id));sendWa(c,i,i.venc<HOJE?"atr":"lem")},
 wgo:b=>wa($("wm").value,b.dataset.t),
 cx:()=>dCx(),per:b=>{PER=b.dataset.p;dCx()},rpdf:()=>repPdf(),rcsv:()=>csvPag(),
 cfg:()=>dCfg(),scfg:()=>sCfg(),msgs:()=>dMsgs(),smsg:()=>sMsg(),rmsg:()=>sMsg(true),bk:()=>dBk(),bkdl:()=>dl("backup-emprestimos-"+HOJE+".json",new TextEncoder().encode("﻿"+JSON.stringify(bkBuild()))),bkrs:()=>bkRestore(),
 out:()=>ask("Sair do aplicativo?",()=>doOut("Você saiu."),"Sair"),lgo:()=>doLogin(),
 x:()=>X(),x2:()=>{$("sh").hidden=true},yes:()=>{const f=window._yes;$("sh").hidden=true;if(f)f()},
 sn:()=>shareText(PDFTXT||($("bt")?$("bt").value:"")),cp:async()=>{try{await navigator.clipboard.writeText($("bt")?$("bt").value:PDFTXT);toast("Copiado.")}catch(e){toast("Não consegui copiar.")}}};
document.addEventListener("click",e=>{act();const b=e.target.closest("[data-a]");if(!b)return;const f=A[b.dataset.a];if(f){e.preventDefault();try{const r=f(b);if(r&&r.catch)r.catch(er=>toast(em(er)))}catch(er){toast(em(er))}}});
document.addEventListener("input",e=>{act();const t=e.target,i=t.dataset&&t.dataset.i;if(!i)return;
 if(i==="q"){Q=t.value;const p=t.selectionStart;render();const q=$("q");if(q){q.focus();try{q.setSelectionRange(p,p)}catch(x){}}}
 else if(i==="fct"){if(t.id==="fc")$("nc").hidden=t.value!=="__new";fPrev(t.id==="ft")}
 else if(i==="fdt"){if(t.value)$("fv").value=addMonths(t.value,1);fPrev()}
 else if(i==="rpv"||i==="rdt"){const b=document.querySelector("[data-a=srec]");if(b)rPrev(b.dataset.id)}});
document.addEventListener("change",e=>{const t=e.target;if(t.dataset&&t.dataset.i==="fct"){if(t.id==="fc")$("nc").hidden=t.value!=="__new";fPrev(t.id==="ft")}});
document.addEventListener("keydown",act);document.addEventListener("visibilitychange",()=>{if(!document.hidden){sessCheck();HOJE=hojeISO();render()}else act()});
setInterval(()=>{sessCheck()},60000);
if(String(firebaseConfig.apiKey).indexOf("COLE")===0)$("app").innerHTML='<div class="lg"><h1>'+APPN+'</h1><p class="m">Falta configurar o Firebase. Edite firebase-config.js com as chaves do seu projeto.</p></div>';
else AU.onAuthStateChanged(auth,u=>{if(u){if(expired()){doOut("Sessão encerrada por inatividade. Entre novamente.");return}me={id:u.uid};act();subs();render()}else if(!me)login()});
window.__emp={A,get DB(){return DB},K};
