import { supabase } from '../../js/config.js';
import { CAMPOS_PRODUTO_PUBLICOS, normalizarListaProdutos } from '../../js/domain.js';
import { LIMITE_POR_PAGINA } from '../../js/catalogo.js';

export const ORDENACOES = [
  ['destaques', 'Em destaque'],
  ['menor-preco', 'Menor preço'],
  ['maior-preco', 'Maior preço']
];

export const IDADES = [
  [6, '6 meses'],
  [12, '1 ano'],
  [24, '2 anos'],
  [36, '3 anos'],
  [48, '4 anos'],
  [60, '5 anos'],
  [72, '6 anos'],
  [84, '7 anos'],
  [96, '8 anos'],
  [108, '9 anos'],
  [120, '10 anos'],
  [144, '12 anos'],
  [168, '14 anos']
];

export function lerFiltros(entrada = new URLSearchParams()) {
  const parametros = new URLSearchParams(entrada);
  const categoria = (parametros.get('categoria') || '').trim();
  const idade = Number(parametros.get('idade'));
  const ordem = parametros.get('ordem');
  return {
    busca: (parametros.get('busca') || '').trim().slice(0, 150),
    categoria,
    subcategoria: categoria ? (parametros.get('subcategoria') || '').trim() : '',
    idade: IDADES.some(([valor]) => valor === idade) ? idade : null,
    ordem: ORDENACOES.some(([valor]) => valor === ordem) ? ordem : 'destaques',
    selecao: parametros.get('selecao') === 'mais-vendidos' ? 'mais-vendidos' : ''
  };
}

export function parametrosFiltros(filtros) {
  return {
    busca: filtros.busca || '',
    categoria: filtros.categoria || '',
    subcategoria: filtros.categoria ? filtros.subcategoria || '' : '',
    idade: filtros.idade ?? '',
    ordem: filtros.ordem === 'destaques' ? '' : filtros.ordem,
    selecao: filtros.selecao || ''
  };
}

export function quantidadeFiltros(filtros) {
  return (
    Number(Boolean(filtros.categoria)) +
    Number(Boolean(filtros.subcategoria)) +
    Number(filtros.idade !== null) +
    Number(Boolean(filtros.selecao))
  );
}

export function contagemProdutos(quantidade, temMais) {
  if (!quantidade) return 'Nenhum produto encontrado';
  return (
    quantidade +
    (temMais ? '+' : '') +
    (quantidade === 1 && !temMais ? ' produto encontrado' : ' produtos encontrados')
  );
}

export async function buscarSelecao(entrada, pagina = 0, limite = LIMITE_POR_PAGINA) {
  const filtros = lerFiltros(new URLSearchParams(parametrosFiltros(entrada)));
  const palavras = filtros.busca
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (filtros.busca && !palavras.length) return { produtos: [], temMais: false };
  let consulta = supabase.from('produtos').select(CAMPOS_PRODUTO_PUBLICOS).eq('estoque', true);
  for (const palavra of palavras)
    consulta = consulta.ilike('busca_normalizada', '% ' + palavra + ' %');
  if (filtros.categoria) consulta = consulta.eq('categoria', filtros.categoria);
  if (filtros.subcategoria)
    consulta = consulta.filter(
      'subcategorias',
      'cs',
      '{' + JSON.stringify(filtros.subcategoria) + '}'
    );
  if (filtros.idade !== null) consulta = consulta.lte('idade_recomendada', filtros.idade);
  if (filtros.selecao) consulta = consulta.eq('mais_vendido', true);
  if (filtros.ordem === 'menor-preco' || filtros.ordem === 'maior-preco') {
    consulta = consulta.order('preco', { ascending: filtros.ordem === 'menor-preco' });
  } else if (!filtros.selecao) {
    consulta = consulta.order('destaque', { ascending: true, nullsFirst: false });
  }
  consulta = consulta.order('codigo', {
    ascending: !filtros.selecao || filtros.ordem !== 'destaques'
  });
  const tamanho = Math.max(1, Number.parseInt(limite, 10) || LIMITE_POR_PAGINA);
  const inicio = Math.max(0, Number.parseInt(pagina, 10) || 0) * tamanho;
  const { data, error } = await consulta.range(inicio, inicio + tamanho);
  if (error) throw new Error('Não foi possível carregar a seleção de brinquedos.');
  const dados = Array.isArray(data) ? data : [];
  return {
    produtos: normalizarListaProdutos(dados.slice(0, tamanho)),
    temMais: dados.length > tamanho
  };
}

export function selecionarRelacionados(produto, lista, limite = 6) {
  if (!produto.categoria) return [];
  const codigos = new Set([produto.codigo]);
  return normalizarListaProdutos(lista)
    .filter((item) => {
      if (!item.estoque || item.categoria !== produto.categoria || codigos.has(item.codigo))
        return false;
      codigos.add(item.codigo);
      return true;
    })
    .slice(0, limite);
}
