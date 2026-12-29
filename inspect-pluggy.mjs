import fs from 'node:fs';
import path from 'node:path';

const API_BASE = 'https://api.pluggy.ai';

function loadEnv(filePath = '.env') {
  if (!fs.existsSync(filePath)) {
    throw new Error(`Arquivo ${filePath} não encontrado.`);
  }
  const content = fs.readFileSync(filePath, 'utf8');
  for (const rawLine of content.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) continue;
    const eqIndex = line.indexOf('=');
    if (eqIndex === -1) continue;
    const key = line.slice(0, eqIndex).trim();
    const value = line.slice(eqIndex + 1).trim();
    if (!process.env[key]) {
      process.env[key] = value;
    }
  }
}

async function pluggyFetch(endpoint, apiKey) {
  const res = await fetch(`${API_BASE}${endpoint}`, {
    headers: { 'X-API-KEY': apiKey },
  });
  if (!res.ok) {
    const text = await res.text();
    throw new Error(`Erro ${res.status} em ${endpoint}: ${text}`);
  }
  return res.json();
}

async function authenticate(clientId, clientSecret) {
  const res = await fetch(`${API_BASE}/auth`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ clientId, clientSecret }),
  });
  if (!res.ok) {
    const text = await res.text();
    throw new Error(`Falha na autenticação (${res.status}): ${text}`);
  }
  const data = await res.json();
  return data.apiKey;
}

function fmtMoney(value) {
  if (typeof value !== 'number') return 'N/A';
  return value.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
}

async function main() {
  loadEnv();

  const clientId = process.env.PLUGGY_CLIENT_ID;
  const clientSecret = process.env.PLUGGY_CLIENT_SECRET;

  if (!clientId || !clientSecret || clientSecret === 'COLE_SEU_SECRET_AQUI') {
    console.error('❌ Preencha o PLUGGY_CLIENT_SECRET no arquivo .env antes de rodar este script.');
    process.exit(1);
  }

  const banks = [
    { name: 'Bradesco', itemId: process.env.PLUGGY_ITEM_BRADESCO },
    { name: 'Mercado Pago', itemId: process.env.PLUGGY_ITEM_MERCADO_PAGO },
    { name: 'Nubank', itemId: process.env.PLUGGY_ITEM_NUBANK },
  ].filter((b) => b.itemId);

  console.log('🔐 Autenticando na API da Pluggy...');
  const apiKey = await authenticate(clientId, clientSecret);
  console.log('✅ Autenticado com sucesso!\n');

  const fullDump = {
    generatedAt: new Date().toISOString(),
    banks: {},
  };

  for (const bank of banks) {
    console.log(`==================================================`);
    console.log(`🏦 ${bank.name.toUpperCase()} (${bank.itemId})`);
    console.log(`==================================================`);

    const bankData = {
      accounts: [],
      billsByAccount: {},
      transactionsByAccount: {},
      investments: [],
    };

    try {
      const accountsRes = await pluggyFetch(`/accounts?itemId=${bank.itemId}`, apiKey);
      bankData.accounts = accountsRes.results ?? [];

      console.log(`Contas encontradas: ${bankData.accounts.length}`);
      for (const acc of bankData.accounts) {
        console.log(`  - [${acc.type}/${acc.subtype}] ${acc.name} | Saldo: ${fmtMoney(acc.balance)}`);

        if (acc.type === 'CREDIT') {
          const cd = acc.creditData ?? {};
          console.log(
            `      Cartão: limite=${fmtMoney(cd.creditLimit)} | disponível=${fmtMoney(cd.availableCreditLimit)} | fechamento=${cd.balanceCloseDate ?? 'N/A'} | vencimento=${cd.balanceDueDate ?? 'N/A'}`
          );

          // Bills
          try {
            const billsRes = await pluggyFetch(`/bills?accountId=${acc.id}`, apiKey);
            const bills = billsRes.results ?? [];
            bankData.billsByAccount[acc.id] = bills;
            console.log(`      Faturas (bills): ${bills.length}`);
            for (const bill of bills.slice(0, 6)) {
              console.log(
                `        • venc=${bill.dueDate?.slice(0, 10) ?? 'N/A'} | total=${fmtMoney(bill.totalAmount)} | min=${fmtMoney(bill.minimumPaymentAmount)}`
              );
            }
          } catch (err) {
            console.log(`      ⚠️ Erro ao buscar bills: ${err.message}`);
          }

          // Transactions (credit card) via /v2/transactions
          try {
            const txRes = await pluggyFetch(
              `/v2/transactions?accountId=${acc.id}`,
              apiKey
            );
            const txs = txRes.results ?? [];
            bankData.transactionsByAccount[acc.id] = txs;

            const withMeta = txs.filter((t) => t.creditCardMetadata);
            const installments = txs.filter(
              (t) => t.creditCardMetadata?.totalInstallments > 1
            );
            const futurePending = txs.filter(
              (t) => t.status === 'PENDING' && t.date && new Date(t.date) > new Date()
            );

            console.log(
              `      Transações (v2, 1ª página): ${txs.length} | com metadata=${withMeta.length} | parceladas=${installments.length} | futuras(PENDING)=${futurePending.length} | hasNext=${Boolean(txRes.next)}`
            );

            for (const inst of installments.slice(0, 10)) {
              const m = inst.creditCardMetadata;
              console.log(
                `        • [${inst.status}] ${inst.date?.slice(0, 10)} | ${fmtMoney(inst.amount)} | parcela ${m.installmentNumber}/${m.totalInstallments} | totalAmount=${m.totalAmount} | billId=${m.billId ? 'sim' : 'não'} | ${inst.description}`
              );
            }
            if (installments.length === 0 && txs.length > 0) {
              console.log('      Amostra de transações (sem parcelamento detectado):');
              for (const t of txs.slice(0, 5)) {
                console.log(
                  `        • [${t.status}] ${t.date?.slice(0, 10)} | ${fmtMoney(t.amount)} | meta=${JSON.stringify(t.creditCardMetadata ?? null)} | ${t.description}`
                );
              }
            }
          } catch (err) {
            console.log(`      ⚠️ Erro ao buscar transações: ${err.message}`);
          }
        }
      }
    } catch (err) {
      console.log(`  ⚠️ Erro ao buscar contas: ${err.message}`);
    }

    // Investments (cofrinhos / caixinhas / CDB)
    try {
      const invRes = await pluggyFetch(`/investments?itemId=${bank.itemId}`, apiKey);
      bankData.investments = invRes.results ?? [];
      console.log(`Investimentos/Cofrinhos encontrados: ${bankData.investments.length}`);
      for (const inv of bankData.investments) {
        console.log(
          `  - [${inv.type}/${inv.subtype}] ${inv.name} | Saldo: ${fmtMoney(inv.balance)} | taxa=${inv.rate ?? 'N/A'} ${inv.rateType ?? ''} | anual=${inv.annualRate ?? 'N/A'} | lucro=${fmtMoney(inv.amountProfit)}`
        );
      }
    } catch (err) {
      console.log(`  ⚠️ Erro ao buscar investimentos: ${err.message}`);
    }

    console.log('');
    fullDump.banks[bank.name] = bankData;
  }

  const outDir = path.join(process.cwd(), 'output');
  fs.mkdirSync(outDir, { recursive: true });
  const outFile = path.join(outDir, 'pluggy-dump.json');
  fs.writeFileSync(outFile, JSON.stringify(fullDump, null, 2), 'utf8');

  console.log(`💾 Dump completo salvo em: ${outFile} (ignorado pelo .gitignore)`);
}

main().catch((err) => {
  console.error('❌ Erro:', err.message);
  process.exit(1);
});
