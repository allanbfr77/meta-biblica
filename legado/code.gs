const SPREADSHEET_ID = 'COLE_AQUI_O_ID_DA_PLANILHA';

function doGet() {
  return HtmlService.createHtmlOutputFromFile('index')
    .setTitle('Controle de Metas')
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
}

function getMetas() {
  const ss = SpreadsheetApp.openById(SPREADSHEET_ID);
  const sheet = ss.getSheetByName('Planilha1');
  if (!sheet) return [];

  const lastRow = sheet.getLastRow();
  if (lastRow < 2) return [];

  const data = sheet.getRange(2, 2, lastRow - 1, 19).getValues();

  const resultado = [];
  let outrasTurmasInserida = false;
  let segundaLeituraInserida = false;

  data.forEach(row => {
    const nome = row[0].toString().trim();
    if (!nome) return;

    const nomeUpper = nome.toUpperCase();
    const ehSegundaLeitura = nomeUpper.indexOf('LEITURA') !== -1;
    const ehCabecalhoTurma = nomeUpper.indexOf('TURMA') !== -1;

    if (ehSegundaLeitura) {
      if (!segundaLeituraInserida) {
        resultado.push({ tipo: 'turma', nome: 'SEGUNDA LEITURA' });
        segundaLeituraInserida = true;
      }
      return;
    }

    if (ehCabecalhoTurma) {
      if (!outrasTurmasInserida) {
        resultado.push({ tipo: 'turma', nome: 'OUTRAS TURMAS' });
        outrasTurmasInserida = true;
      }
      return;
    }

    resultado.push({ tipo: 'aluno', nome: nome, metas: row.slice(1, 19) });
  });

  return resultado;
}