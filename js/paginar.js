// O Supabase devolve no máximo 1000 linhas por pedido; isto busca página por página até o fim.
// buscarPagina(de, ate) → Promise<linhas[]> (intervalo inclusivo, como .range() do supabase-js).
export async function buscarTodas(buscarPagina, tamanho = 1000) {
  const todas = [];
  for (let de = 0; ; de += tamanho) {
    const pagina = await buscarPagina(de, de + tamanho - 1);
    todas.push(...pagina);
    if (pagina.length < tamanho) return todas;
  }
}
