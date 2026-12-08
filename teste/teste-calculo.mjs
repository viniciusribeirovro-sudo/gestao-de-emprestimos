import * as C from "../calc.js";import assert from "assert";
const ok=(c,m)=>{assert(c,m);console.log("ok",m)};
// datas
ok(C.addMonths("2026-01-31",1)==="2026-02-28","fim de mês fev");ok(C.addMonths("2026-01-31",2)==="2026-03-31","fim de mês mar");ok(C.addMonths("2026-11-15",3)==="2027-02-15","vira ano");
// price 1000, 5% , 3x => 367.21
const ct={tipo:"parcelado",principal:1000,taxa:5,n:3,venc1:"2026-02-10",metodo:"price",multa:2,mora:1,inicio:"2026-01-10"};
let pl=C.plano(ct);ok(pl.length===3&&pl[0].valor===367.21&&pl[2].valor===r(1101.63-734.42),"price parcelas "+JSON.stringify(pl.map(x=>x.valor)));
function r(x){return Math.round(x*100)/100}
ok(C.totais(ct).total===1101.63,"total price");
// simples
const cs={...ct,metodo:"simples"};ok(C.plano(cs).reduce((s,x)=>s+x.valor,0).toFixed(2)==="1150.00","simples total 1150");
// fiado 100 em 3 -> 33.33,33.33,33.34
const cf={tipo:"fiado",principal:100,taxa:0,n:3,venc1:"2026-02-10",multa:2,mora:1};ok(C.plano(cf).map(x=>x.valor).join()==="33.33,33.33,33.34","fiado centavos");
// sem pagamentos, hoje 2026-02-20 => parcela 1 atrasada 10 dias
let s=C.resumo(ct,[],"2026-02-20");ok(s.status==="atrasado"&&s.nAtrasadas===1&&s.diasAtraso===10,"atrasado 10d");
let e=C.encItem(ct,s.itens[0],"2026-02-20");ok(e.multa===7.34&&e.mora===r(367.21*0.01/30*10),"multa+mora "+JSON.stringify(e));
// pagamento parcial 200 sem enc
let p1={id:"a",data:"2026-02-20",val:200,enc:0,ts:1};
s=C.resumo(ct,[p1],"2026-02-20");ok(s.itens[0].rem===167.21&&s.itens[0].multaCob,"parcial 200 => resta 167.21, multa marcada");
e=C.encItem(ct,s.itens[0],"2026-02-25");ok(e.multa===0&&e.mora===r(167.21*0.01/30*5),"mora só 5 dias sobre resto, sem 2ª multa "+e.mora);
// pagamento com encargos
let p2={id:"b",data:"2026-02-20",val:400,enc:10,ts:2};s=C.resumo(ct,[p2],"2026-02-20");ok(s.itens[0].rem===0&&s.itens[1].rem===r(367.21-22.79),"enc 10: nom 390 => p1 paga, 22.79 na p2 "+s.itens[1].rem);
ok(s.encPago===10&&s.totalPago===400,"totais pago");
// quitar tudo
const allp=[{id:"q",data:"2026-02-10",val:1101.63,enc:0,ts:1}];s=C.resumo(ct,allp,"2026-03-01");ok(s.quitado&&s.status==="quitado"&&s.aReceber===0,"quitado");
// apagar pagamento recalcula
s=C.resumo(ct,[],"2026-03-01");ok(s.status==="atrasado"&&s.nAtrasadas===1,"sem pagamentos de novo");
// sugestão
let g=C.sugestao(ct,[],"2026-02-10",false);ok(g.nom===367.21&&g.enc===0,"sugestão no dia");
// saldo: 1000, 5%/mês, venc1 2026-02-10
const sd={tipo:"saldo",principal:1000,taxa:5,venc1:"2026-02-10",multa:2,mora:1,inicio:"2026-01-10"};
s=C.resumo(sd,[],"2026-02-09");ok(s.itens.length===0&&s.proxSaldo&&s.proxSaldo.valor===50&&s.saldo===1000&&s.status==="em dia","saldo antes do 1º ciclo");
s=C.resumo(sd,[],"2026-02-10");ok(s.itens.length===1&&s.itens[0].valor===50&&s.status==="em dia"&&s.prox.valor===50,"ciclo vence hoje não é atraso");
s=C.resumo(sd,[],"2026-04-11");ok(s.itens.length===3&&s.status==="atrasado"&&s.atrasado===150,"3 ciclos acumulados 150 (juros não compõem) "+s.atrasado);
// paga juros 50 no dia -> saldo igual; segundo ciclo 50
s=C.resumo(sd,[{id:"j",data:"2026-02-10",val:50,enc:0,ts:1}],"2026-03-10");ok(s.saldo===1000&&s.itens[1].valor===50&&s.itens[0].rem===0,"paga só juros");
// paga 50 juros + 300 principal em 10/02: val 350 => saldo 700, ciclo 2 = 35
s=C.resumo(sd,[{id:"j",data:"2026-02-10",val:350,enc:0,ts:1}],"2026-03-10");ok(s.saldo===700&&s.itens[1].valor===35,"amortiza e juros menores "+s.itens[1].valor);
// quitação do saldo em 10/03: saldo 700 + juros ciclo2 35
let q=C.quitacao(sd,[{id:"j",data:"2026-02-10",val:350,enc:0,ts:1}],"2026-03-10");ok(q.nom===735&&q.enc===0,"quitação 735");
s=C.resumo(sd,[{id:"j",data:"2026-02-10",val:350,enc:0,ts:1},{id:"k",data:"2026-03-10",val:735,enc:0,ts:2}],"2026-06-01");ok(s.quitado&&s.itens.length===2,"saldo quitado, sem novos ciclos");
// pagamento antes do 1º ciclo reduz principal
s=C.resumo(sd,[{id:"x",data:"2026-01-20",val:200,enc:0,ts:1}],"2026-02-10");ok(s.saldo===800&&s.itens[0].valor===40,"pagamento antes do ciclo");
// excesso (sobra)
s=C.resumo(ct,[{id:"z",data:"2026-02-10",val:2000,enc:0,ts:1}],"2026-02-10");ok(s.sobra===r(2000-1101.63),"sobra detectada");
// caixa
const cx=C.caixa([{...ct,saiu:true},{...cf,saiu:false,inicio:"2026-01-10",status:"ativo"}],[p1,{id:"q",data:"2026-03-01",val:100,enc:5}],"2026-01-01","2026-02-28");ok(cx.saiu===1000&&cx.voltou===200&&cx.saldo===-800,"caixa período");
// mensagem
const m=C.mensagem(C.MSG_PADRAO.lembrete,{nome:"Maria Souza"},ct,{n:1,venc:"2026-02-10",rem:367.21},"2026-02-10","11999990000");ok(m==="Olá, Maria! Lembrete: parcela 1/3, no valor de R$ 367,21, vence hoje. Chave Pix: 11999990000. Obrigado!","mensagem "+m);
const m2=C.mensagem(C.MSG_PADRAO.atraso,{nome:"João"},ct,s0(),"2026-02-20","pix@x.com");function s0(){return{n:1,venc:"2026-02-10",rem:367.21,multaCob:false,moraDe:null}}ok(/venceu em 10\/02\/2026/.test(m2)&&/375,77/.test(m2),"msg atraso "+m2);
ok(C.num("1.234,56")===1234.56&&C.num("12,5")===12.5&&C.num("1000")===1000&&C.num("1.000.000")===1000000,"num pt-BR");
console.log("TUDO OK");
