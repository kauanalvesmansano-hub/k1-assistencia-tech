// Pix "copia e cola" (BR Code do Banco Central) gerado com a chave Pix do dono da loja.
// O dinheiro cai direto na conta do dono. Sem taxa e sem empresa no meio.

const semAcento = (t) => String(t || '').normalize('NFD').replace(/\p{M}/gu, '').replace(/[^A-Za-z0-9 .\-]/g, '').trim();
const campo = (id, v) => id + String(v.length).padStart(2, '0') + v;

function crc16(s) { // CRC16-CCITT (0x1021, início 0xFFFF), exigido pelo padrão
  let c = 0xffff;
  for (const ch of new TextEncoder().encode(s)) {
    c ^= ch << 8;
    for (let i = 0; i < 8; i++) c = c & 0x8000 ? ((c << 1) ^ 0x1021) & 0xffff : (c << 1) & 0xffff;
  }
  return c.toString(16).toUpperCase().padStart(4, '0');
}

// deixa a chave no formato que o Pix aceita (celular com +55, CPF/CNPJ só números, e-mail minúsculo)
export function normalizarChave(chave) {
  const k = String(chave || '').trim();
  if (!k) return null;
  if (k.includes('@')) return k.toLowerCase();
  if (/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(k)) return k.toLowerCase(); // chave aleatória
  const d = k.replace(/\D/g, '');
  if (k.startsWith('+')) return '+' + d;
  if (/^55\d{11}$/.test(d)) return '+' + d;
  if (/\(|\)/.test(k) && /^\d{10,11}$/.test(d)) return '+55' + d; // escreveu como telefone: (44) 99999-9999
  if (d.length === 11 || d.length === 14) return d; // CPF ou CNPJ
  return k;
}

export function codigoPix({ chave, nome, cidade, valor, ref }) {
  const k = normalizarChave(chave);
  if (!k) return null;
  const v = Number(valor);
  const txid = (String(ref || '').replace(/[^A-Za-z0-9]/g, '').slice(0, 25)) || '***';
  const p = campo('00', '01') +
    campo('26', campo('00', 'br.gov.bcb.pix') + campo('01', k)) +
    campo('52', '0000') + campo('53', '986') +
    (v > 0 && v < 1000000 ? campo('54', v.toFixed(2)) : '') +
    campo('58', 'BR') +
    campo('59', (semAcento(nome) || 'LOJA').toUpperCase().slice(0, 25)) +
    campo('60', (semAcento(cidade) || 'BRASIL').toUpperCase().slice(0, 15)) +
    campo('62', campo('05', txid)) + '6304';
  return p + crc16(p);
}

const reais = (v) => 'R$ ' + Number(v || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

// texto que a IA manda: valor, código copia e cola e o link do QR Code
export function textoPix(L, valor, ref) {
  if (!L || !L.pix_chave) return '';
  const cod = codigoPix({ chave: L.pix_chave, nome: L.pix_nome || L.nome, cidade: L.pix_cidade, valor, ref });
  if (!cod) return '';
  const link = L._pixUrl && L.dono ? `${L._pixUrl}?l=${L.dono}${+valor > 0 ? `&v=${(+valor).toFixed(2)}` : ''}${ref ? `&r=${encodeURIComponent(String(ref).replace(/[^A-Za-z0-9]/g, '').slice(0, 25))}` : ''}` : '';
  return `💠 *Pagamento por Pix*${+valor > 0 ? `\nValor: *${reais(valor)}*` : ''}\n` +
    `Copie o código abaixo e cole no app do seu banco, em *Pix copia e cola*:\n\n${cod}\n\n` +
    `${link ? `📷 QR Code para pagar: ${link}\n` : ''}` +
    `🔑 Chave Pix: ${L.pix_chave}${L.pix_nome ? ` (${L.pix_nome})` : ''}\n` +
    `Assim que pagar, se puder, me mande o comprovante por aqui 🙏`;
}
