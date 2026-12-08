// Plano de leitura como imagem para o WhatsApp: 1080 × 1920 (formato de tela de celular),
// tudo numa imagem só e legível sem zoom. Desenhado direto no canvas (alinhamento exato).
// Carregado só quando o botão é clicado.
import { entregar } from './exportar.js';
import { distribuirPlano } from './plano.js';
import { NOMES_MESES } from './ui.js';

const L = 1080;
const A = 1920;
const COR = {
  escuro: '#14110e', dourado: '#e6b23e', douradoClaro: '#f6d27a', douradoTexto: '#9a6b0c',
  off: '#f6f5f1', linha: '#e4dfd5', suave: '#5f5a52', branco: '#ffffff',
};
const FAMILIA = "'Montserrat', sans-serif";

const mesCurto = ({ ano, mes }) => `${NOMES_MESES[mes - 1].slice(0, 3).toUpperCase()}/${ano}`;
const mesLongo = ({ ano, mes }) => `${NOMES_MESES[mes - 1]}/${ano}`;

async function carregarFontes() {
  if (!document.fonts?.load) return;
  await Promise.all(['500', '700'].map(p => document.fonts.load(`${p} 32px Montserrat`, 'ÁÉÍÓÚÃÇ–')))
    .catch(() => {});
}

function retangulo(ctx, x, y, w, h, r) {
  ctx.beginPath();
  if (ctx.roundRect) ctx.roundRect(x, y, w, h, r);
  else ctx.rect(x, y, w, h);
  ctx.fill();
}

export async function criarImagemPlano(inicio, fim) {
  const itens = distribuirPlano(inicio, fim);
  const meses = (fim.ano * 12 + fim.mes) - (inicio.ano * 12 + inicio.mes) + 1;
  await carregarFontes();

  const canvas = document.createElement('canvas');
  canvas.width = L;
  canvas.height = A;
  const ctx = canvas.getContext('2d');
  const fonte = (peso, tamanho, cor) => { ctx.font = `${peso} ${tamanho}px ${FAMILIA}`; ctx.fillStyle = cor; };
  ctx.textBaseline = 'middle';

  // Fundo e cabeçalho
  ctx.fillStyle = COR.branco; ctx.fillRect(0, 0, L, A);
  ctx.fillStyle = COR.escuro; ctx.fillRect(0, 0, L, 300);
  ctx.fillStyle = COR.dourado; ctx.fillRect(0, 300, L, 8);
  fonte(700, 66, COR.off);
  ctx.fillText('PLANO DE LEITURA', 72, 112);
  ctx.fillText('DA BÍBLIA', 72, 186);
  fonte(500, 32, COR.douradoClaro);
  ctx.fillText(`${mesLongo(inicio)} a ${mesLongo(fim)} · 18 metas`, 72, 252);

  // Seções e linhas
  const X0 = 56, X1 = L - 56;
  const RODAPE = 1820;
  const TITULO = 62, ESPACO = 30, TOPO = 344;
  const ALT = Math.floor((RODAPE - 16 - TOPO - 2 * TITULO - ESPACO) / itens.length);
  let y = TOPO;

  for (const [testamento, titulo] of [['AT', 'ANTIGO TESTAMENTO'], ['NT', 'NOVO TESTAMENTO']]) {
    const daSecao = itens.filter(i => i.testamento === testamento);
    const meio = y + TITULO / 2;
    ctx.letterSpacing = '4px';
    fonte(700, 26, COR.douradoTexto);
    ctx.textAlign = 'left';
    ctx.fillText(titulo, X0 + 16, meio);
    const fimTitulo = X0 + 16 + ctx.measureText(titulo).width + 22;
    ctx.letterSpacing = '0px';
    fonte(500, 22, COR.suave);
    const conta = `${daSecao.length} metas`;
    ctx.textAlign = 'right';
    ctx.fillText(conta, X1 - 16, meio);
    ctx.fillStyle = COR.linha;
    ctx.fillRect(fimTitulo, meio - 1, (X1 - 16 - ctx.measureText(conta).width - 22) - fimTitulo, 2);
    y += TITULO;

    daSecao.forEach((item, n) => {
      const centro = y + ALT / 2;
      if (n % 2 === 0) { ctx.fillStyle = COR.off; retangulo(ctx, X0, y + 3, X1 - X0, ALT - 6, 16); }
      ctx.fillStyle = COR.escuro;
      ctx.beginPath(); ctx.arc(X0 + 48, centro, 26, 0, Math.PI * 2); ctx.fill();
      ctx.textAlign = 'center';
      fonte(700, 24, COR.douradoClaro);
      ctx.fillText(String(item.meta), X0 + 48, centro + 1);
      ctx.textAlign = 'left';
      fonte(700, 27, COR.escuro);
      ctx.fillText(mesCurto(item.mes), X0 + 100, centro + 1);
      fonte(500, 37, COR.escuro);
      ctx.fillText(item.leitura, X0 + 304, centro + 1);
      y += ALT;
    });
    y += ESPACO;
  }

  // Rodapé
  ctx.fillStyle = COR.linha; ctx.fillRect(X0, RODAPE, X1 - X0, 2);
  ctx.textAlign = 'center';
  fonte(500, 24, COR.suave);
  ctx.fillText(meses === 18 ? 'Uma meta por mês' : `18 metas em ${meses} ${meses === 1 ? 'mês' : 'meses'}`, L / 2, (RODAPE + A) / 2);

  return new Promise(r => canvas.toBlob(r, 'image/png'));
}

export async function compartilharImagemPlano(inicio, fim) {
  const blob = await criarImagemPlano(inicio, fim);
  const nome = m => `${NOMES_MESES[m.mes - 1].slice(0, 3).toLowerCase()}${m.ano}`;
  await entregar(blob, `plano-de-leitura-${nome(inicio)}-${nome(fim)}.png`, 'Plano de leitura da Bíblia');
}
