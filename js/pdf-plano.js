// Gera o plano de leitura em PDF (uma folha A4), com texto vetorial e a fonte Montserrat.
// Carregado só quando o botão é clicado.
import { jsPDF } from 'https://esm.sh/jspdf@2.5.2';
import { distribuirPlano } from './plano.js';
import { NOMES_MESES } from './ui.js';

const COR = {
  escuro: '#14110e', dourado: '#e6b23e', douradoClaro: '#f6d27a', douradoTexto: '#9a6b0c',
  off: '#f6f5f1', linha: '#e4dfd5', suave: '#5f5a52', caixa: '#bfb6a6',
};
const FONTE = 'https://cdn.jsdelivr.net/fontsource/fonts/montserrat@latest/latin-{peso}-normal.ttf';
const PESOS = { normal: 400, semi: 600, bold: 700 };

const mesCurto = ({ ano, mes }) => `${NOMES_MESES[mes - 1].slice(0, 3).toUpperCase()}/${ano}`;
const mesLongo = ({ ano, mes }) => `${NOMES_MESES[mes - 1]}/${ano}`;

function paraBase64(buffer) {
  const bytes = new Uint8Array(buffer);
  let binario = '';
  for (let i = 0; i < bytes.length; i += 0x8000) binario += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(binario);
}

// Embute a Montserrat; se não der para baixar, usa a Helvetica do próprio PDF.
async function prepararFontes(doc) {
  try {
    const arquivos = await Promise.all(Object.entries(PESOS).map(async ([estilo, peso]) => {
      const r = await fetch(FONTE.replace('{peso}', peso));
      if (!r.ok) throw new Error('fonte');
      return [estilo, paraBase64(await r.arrayBuffer())];
    }));
    for (const [estilo, base64] of arquivos) {
      doc.addFileToVFS(`montserrat-${estilo}.ttf`, base64);
      doc.addFont(`montserrat-${estilo}.ttf`, 'Montserrat', estilo);
    }
    return { familia: 'Montserrat', normal: 'normal', semi: 'semi', bold: 'bold' };
  } catch {
    return { familia: 'helvetica', normal: 'normal', semi: 'bold', bold: 'bold' };
  }
}

export async function criarPdfPlano(inicio, fim) {
  const itens = distribuirPlano(inicio, fim);
  const doc = new jsPDF({ unit: 'mm', format: 'a4' });
  const f = await prepararFontes(doc);
  const fonte = (estilo, tamanho, cor) => { doc.setFont(f.familia, f[estilo]); doc.setFontSize(tamanho); doc.setTextColor(cor); };
  const L = 210, X0 = 18, X1 = 192;

  // Cabeçalho
  doc.setFillColor(COR.escuro); doc.rect(0, 0, L, 48, 'F');
  doc.setFillColor(COR.dourado); doc.rect(0, 48, L, 2.2, 'F');
  fonte('semi', 8.5, COR.dourado);
  doc.text('LEITURA BÍBLICA EM 18 METAS', X0, 17, { charSpace: 1.4 });
  fonte('bold', 23, COR.off);
  doc.text('PLANO DE LEITURA DA BÍBLIA', X0, 29.5);
  fonte('normal', 11, COR.douradoClaro);
  doc.text(`${mesLongo(inicio)} a ${mesLongo(fim)}`, X0, 39);

  // Seções
  const ALT = 10.9;
  let y = 62;
  for (const [testamento, titulo] of [['AT', 'ANTIGO TESTAMENTO'], ['NT', 'NOVO TESTAMENTO']]) {
    const daSecao = itens.filter(i => i.testamento === testamento);
    fonte('bold', 10, COR.douradoTexto);
    doc.text(titulo, X0, y, { charSpace: 1.2 });
    const fimTitulo = X0 + doc.getTextWidth(titulo) + titulo.length * 1.2 + 4;
    fonte('normal', 8.5, COR.suave);
    const conta = `${daSecao.length} metas`;
    doc.text(conta, X1, y, { align: 'right' });
    doc.setDrawColor(COR.linha); doc.setLineWidth(0.3);
    doc.line(fimTitulo, y - 1.2, X1 - doc.getTextWidth(conta) - 4, y - 1.2);
    y += 4;

    daSecao.forEach((item, n) => {
      if (n % 2 === 0) { doc.setFillColor(COR.off); doc.roundedRect(X0, y, X1 - X0, ALT, 1.6, 1.6, 'F'); }
      const meio = y + ALT / 2;
      doc.setFillColor(COR.escuro); doc.circle(X0 + 6, meio, 3.7, 'F');
      fonte('bold', 8.5, COR.douradoClaro);
      doc.text(String(item.meta), X0 + 6, meio, { align: 'center', baseline: 'middle' });
      fonte('bold', 10, COR.escuro);
      doc.text(mesCurto(item.mes), X0 + 14, meio, { baseline: 'middle' });
      fonte('normal', 11.5, COR.escuro);
      doc.text(item.leitura, X0 + 44, meio, { baseline: 'middle' });
      doc.setDrawColor(COR.caixa); doc.setLineWidth(0.35);
      doc.roundedRect(X1 - 9, meio - 2.6, 5.2, 5.2, 0.8, 0.8, 'S');
      y += ALT;
    });
    y += 9;
  }

  // Rodapé
  doc.setDrawColor(COR.linha); doc.setLineWidth(0.3); doc.line(X0, 282, X1, 282);
  fonte('normal', 8.5, COR.suave);
  doc.text('Marque o quadrado de cada leitura concluída.', X0, 288);
  const meses = (fim.ano * 12 + fim.mes) - (inicio.ano * 12 + inicio.mes) + 1;
  doc.text(meses === 18 ? 'Uma meta por mês' : `18 metas em ${meses} ${meses === 1 ? 'mês' : 'meses'}`, X1, 288, { align: 'right' });

  return doc;
}

export async function baixarPdfPlano(inicio, fim) {
  const doc = await criarPdfPlano(inicio, fim);
  const nome = m => `${NOMES_MESES[m.mes - 1].slice(0, 3).toLowerCase()}${m.ano}`;
  doc.save(`plano-de-leitura-${nome(inicio)}-${nome(fim)}.pdf`);
}
