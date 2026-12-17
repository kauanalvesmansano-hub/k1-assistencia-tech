// Gera a imagem do aviso de status (banner do lobo K1 + dados da OS) para mandar no WhatsApp
const sharp = require('sharp');
const path = require('path');

const ETAPAS = [
  ['aguardando', 'Recebido'], ['aguardando_peca', 'Aguard. peça'], ['manutencao', 'Manutenção'],
  ['realizado', 'Pronto'], ['entregue', 'Entregue'],
];
const NOMES = { aguardando: 'AGUARDANDO ATENDIMENTO', aguardando_peca: 'AGUARDANDO PEÇA', manutencao: 'EM MANUTENÇÃO', realizado: 'PRONTO PARA RETIRADA', entregue: 'ENTREGUE' };
const CORES = { aguardando: '#f5b70a', aguardando_peca: '#ff8a3d', manutencao: '#4db8ff', realizado: '#22c55e', entregue: '#9ca3af' };
const esc = (t) => String(t ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const corta = (t, n) => { t = String(t || '').replace(/\s+/g, ' ').trim(); return t.length > n ? t.slice(0, n - 1) + '…' : t; };
const reais = (v) => 'R$ ' + Number(v || 0).toFixed(2).replace('.', ',').replace(/\B(?=(\d{3})+(?!\d))/g, '.');
// quebra texto em linhas de até n letras
function linhas(t, n, max) {
  const out = []; let l = '';
  for (const p of String(t || '').split(/\s+/)) {
    if ((l + ' ' + p).trim().length > n) { out.push(l.trim()); l = p; } else l += ' ' + p;
  }
  if (l.trim()) out.push(l.trim());
  if (out.length > max) { out.length = max; out[max - 1] = corta(out[max - 1], n - 1) + '…'; }
  return out;
}

async function gerarCartao(o) {
  const W = 1024, TOPO = 420;
  const status = o.status || 'aguardando';
  const cor = CORES[status] || '#e11d2a';
  const servico = [...(o.servicos || []), o.outro_servico].filter(Boolean).join(', ') || o.defeito || 'Avaliação técnica';
  const idx = ETAPAS.findIndex((e) => e[0] === status);
  const aparelho = corta(`${o.marca || ''} ${o.aparelho || ''}`, 34);
  let y = TOPO + 70;
  const t = [];
  t.push(`<text x="60" y="${y}" font-size="30" fill="#9ca3af" font-weight="700">ORDEM DE SERVIÇO</text>`);
  t.push(`<text x="${W - 60}" y="${y}" font-size="44" fill="#fff" font-weight="800" text-anchor="end">#${String(o.numero || 0).padStart(4, '0')}</text>`);
  y += 70;
  t.push(`<rect x="60" y="${y - 46}" width="${W - 120}" height="70" rx="35" fill="${cor}"/>`);
  t.push(`<text x="${W / 2}" y="${y + 2}" font-size="34" fill="#0b0b0c" font-weight="800" text-anchor="middle">${esc(NOMES[status] || status)}</text>`);
  y += 90;
  const campo = (rot, val) => {
    t.push(`<text x="60" y="${y}" font-size="26" fill="#9ca3af" font-weight="700">${esc(rot)}</text>`);
    y += 44;
    for (const l of val) { t.push(`<text x="60" y="${y}" font-size="36" fill="#fff" font-weight="700">${esc(l)}</text>`); y += 46; }
    y += 18;
  };
  campo('CLIENTE', [corta(o.cliente, 38)]);
  campo('APARELHO', [aparelho]);
  campo('SERVIÇO', linhas(servico, 44, 2));
  if (['realizado', 'entregue'].includes(status) && o.realizados) campo('O QUE FOI FEITO', linhas(o.realizados, 44, 2));
  if (status === 'realizado' && Number(o.valor) > 0) campo('VALOR', [reais(o.valor)]);
  // linha do tempo (logo abaixo do conteúdo; a altura da imagem acompanha)
  const yl = y + 50, H = yl + 160;
  const x0 = 110, dx = (W - 220) / (ETAPAS.length - 1);
  t.push(`<line x1="${x0}" y1="${yl}" x2="${W - 110}" y2="${yl}" stroke="#333" stroke-width="8" stroke-linecap="round"/>`);
  if (idx > 0) t.push(`<line x1="${x0}" y1="${yl}" x2="${x0 + dx * idx}" y2="${yl}" stroke="#e11d2a" stroke-width="8" stroke-linecap="round"/>`);
  ETAPAS.forEach(([, nome], i) => {
    const x = x0 + dx * i, feito = i <= idx;
    t.push(`<circle cx="${x}" cy="${yl}" r="${i === idx ? 22 : 15}" fill="${feito ? '#e11d2a' : '#333'}" stroke="#0b0b0c" stroke-width="4"/>`);
    t.push(`<text x="${x}" y="${yl + 56}" font-size="22" fill="${feito ? '#fff' : '#777'}" font-weight="700" text-anchor="middle">${esc(nome)}</text>`);
  });
  t.push(`<text x="${W / 2}" y="${H - 28}" font-size="22" fill="#777" text-anchor="middle">K1 Assistência Técnica • responda esta mensagem se tiver dúvidas</text>`);

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}">
    <defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#141416"/><stop offset="1" stop-color="#0b0b0c"/></linearGradient></defs>
    <rect x="0" y="${TOPO}" width="${W}" height="${H - TOPO}" fill="url(#g)"/>
    <rect x="0" y="${TOPO}" width="${W}" height="6" fill="#e11d2a"/>
    <g font-family="DejaVu Sans, sans-serif">${t.join('')}</g></svg>`;
  return sharp({ create: { width: W, height: H, channels: 3, background: '#0b0b0c' } })
    .composite([{ input: path.join(__dirname, 'topo.jpg'), top: 0, left: 0 }, { input: Buffer.from(svg), top: 0, left: 0 }])
    .jpeg({ quality: 86 }).toBuffer();
}
module.exports = { gerarCartao };
