// Gera a imagem da tabela para o WhatsApp: 1080 px de largura, no mínimo 1800 de altura, sem distorcer.
import { desenharTabela } from './tela-tabela.js';
import { el } from './ui.js';

const LARGURA = 1080;
const ALTURA_MINIMA = 1800;
const HTML2CANVAS = 'https://cdnjs.cloudflare.com/ajax/libs/html2canvas/1.4.1/html2canvas.min.js';

export function carregarHtml2canvas() {
  if (window.html2canvas) return Promise.resolve(window.html2canvas);
  return new Promise((resolve, reject) => {
    const s = document.createElement('script');
    s.src = HTML2CANVAS;
    s.onload = () => resolve(window.html2canvas);
    s.onerror = () => reject(new Error('Não foi possível carregar o gerador de imagem. Verifique a internet.'));
    document.head.append(s);
  });
}

function montarConteudo(grupos) {
  return el('div', { class: 'exportar' },
    el('div', { class: 'exportar-topo' },
      el('div', { class: 'exportar-sub' }, 'Controle de Metas'),
      el('div', { class: 'exportar-titulo' }, 'Leitura Bíblica')),
    el('div', { class: 'exportar-corpo' },
      desenharTabela(grupos, { editavel: false })));
}

// Se o conteúdo for mais baixo que 1800 px, as linhas crescem para preencher.
function preencherAltura(conteudo) {
  const sobra = ALTURA_MINIMA - conteudo.getBoundingClientRect().height;
  const linhas = [...conteudo.querySelectorAll('.tabela-metas tbody tr')].filter(tr => !tr.classList.contains('separador'));
  if (sobra <= 0 || !linhas.length) return;
  const extra = sobra / linhas.length;
  const alturas = linhas.map(tr => tr.getBoundingClientRect().height);
  linhas.forEach((tr, i) => { tr.style.height = `${alturas[i] + extra}px`; });
}

export async function entregar(blob, nome = 'Controle_de_Metas.png', titulo = 'Controle de Metas') {
  const arquivo = new File([blob], nome, { type: 'image/png' });
  // Compartilhar direto só no celular; no computador, baixa o arquivo.
  const celular = window.matchMedia('(pointer: coarse)').matches;
  if (celular && navigator.canShare?.({ files: [arquivo] })) {
    try {
      await navigator.share({ files: [arquivo], title: titulo });
      return;
    } catch (erro) {
      if (erro.name === 'AbortError') return; // a pessoa fechou o compartilhamento
      // sem permissão para compartilhar (ex.: demorou demais): cai no download
    }
  }
  const url = URL.createObjectURL(blob);
  const link = el('a', { href: url, download: arquivo.name });
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

export async function exportarImagem(grupos) {
  const html2canvas = await carregarHtml2canvas();
  const palco = el('div', { class: 'exportar-palco' });
  const conteudo = montarConteudo(grupos);
  palco.append(conteudo);
  document.body.append(palco);
  try {
    await document.fonts?.ready;
    preencherAltura(conteudo);
    const canvas = await html2canvas(conteudo, { scale: 2, backgroundColor: '#ffffff', width: LARGURA, windowWidth: LARGURA });
    if (!canvas.width || !canvas.height) throw new Error('A imagem saiu vazia. Tente de novo.');

    const alturaConteudo = Math.round(canvas.height * LARGURA / canvas.width);
    const final = document.createElement('canvas');
    final.width = LARGURA;
    final.height = Math.max(ALTURA_MINIMA, alturaConteudo);
    const ctx = final.getContext('2d');
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, final.width, final.height);
    ctx.drawImage(canvas, 0, 0, LARGURA, alturaConteudo);

    const blob = await new Promise(r => final.toBlob(r, 'image/png'));
    await entregar(blob);
    return { largura: final.width, altura: final.height };
  } finally {
    palco.remove();
  }
}
