# Empréstimos — gestão e cobranças (v1.0)

App de um único usuário, em JavaScript puro, no mesmo formato do Anelê (PWA; pode virar APK com o mesmo `cap.js`).
Projeto Firebase próprio e separado do Anelê.

## O que faz
- Clientes e contratos: parcelado com juros (Tabela Price ou juros simples), juros sobre o saldo, fiado/venda a prazo.
- Receber pagamentos (inclusive parcial), desfazer pagamento, quitar tudo, multa e mora automáticas sugeridas (editáveis).
- Aba Cobrança: atrasados, vencem hoje e nos próximos 3 dias, com mensagem de WhatsApp simples e educada que você revisa antes de enviar.
- Caixa e relatórios: saiu, voltou, saldo, a receber, em atraso, inadimplência; PDF e CSV; backup e restauração.
- Sessão encerra sozinha por inatividade (30 min por padrão, ajustável).

## Como colocar no ar
1. Firebase (console.firebase.google.com): crie um projeto novo. Ative **Authentication > E-mail/senha** e **Firestore Database**.
2. Authentication > Usuários > Adicionar usuário. E-mail: `seuusuario@emprestimos.app` (o app pede só "seuusuario"). Escolha uma senha forte.
3. Firestore > Regras: cole o conteúdo de `firestore.rules` e publique.
4. Configurações do projeto > Seus apps > Web: copie as chaves para `firebase-config.js`.
5. GitHub: crie um repositório novo (não use o do Anelê). Envie todos os arquivos desta pasta (`publicar.yml` vai em `.github/workflows/publicar.yml`). Em Settings > Pages, escolha "GitHub Actions".
6. Abra o endereço do Pages e entre.

## Como o cálculo funciona
- Parcelado (Price): parcela = P·i / (1 − (1+i)^−n). Última parcela ajusta os centavos.
- Juros sobre o saldo: a cada mês cobra-se saldo × taxa. O que você receber abate primeiro os juros em aberto; o resto reduz o saldo. Juros não se acumulam sobre juros.
- Multa: uma vez por parcela em atraso, sobre o valor em aberto. Mora: taxa ao mês dividida por 30, por dia, sobre o valor em aberto, contada do vencimento (ou do último pagamento). Os valores são sugeridos ao receber e você pode alterar.
- Tudo é recalculado a partir dos pagamentos: apagar um pagamento reverte o contrato.

## Cuidados
- Os dados de clientes são pessoais (LGPD): guarde backups com cuidado e use só para a cobrança.
- Confirme os limites legais de juros, multa e mora que se aplicam ao seu caso; emprestar dinheiro de forma habitual como atividade pode exigir regularização.
- Cobrança: mantenha o tom educado. O app não envia nada sozinho.
