import { formatarMoeda, normalizarListaFavoritos, normalizarProduto } from '../../js/domain.js';

export const MENSAGEM_CONTATO = 'Olá, vim pelo site da Happy Kids Brinquedos!';

const PROXIMO_PASSO =
  'Podem confirmar a disponibilidade e me orientar sobre pagamento e entrega ou retirada?';

export function montarMensagemCompra(favoritos) {
  const lista = normalizarListaFavoritos(favoritos);
  if (!lista.length) return '';

  const itens = lista.map((produto, indice) =>
    [
      `*${indice + 1}. ${produto.nome}*`,
      `Referência: ${produto.codigo}`,
      `Quantidade: ${produto.quantidade}`,
      `Valor unitário: ${formatarMoeda(produto.preco)}`,
      `Subtotal: ${formatarMoeda(produto.preco * produto.quantidade)}`
    ].join('\n')
  );
  const total = lista.reduce((soma, produto) => soma + produto.preco * produto.quantidade, 0);

  return [
    'Olá! Escolhi estes produtos no site da Happy Kids e gostaria de finalizar minha compra.',
    '',
    '*Minha seleção*',
    '',
    itens.join('\n\n'),
    '',
    `*Total estimado: ${formatarMoeda(total)}*`,
    '',
    PROXIMO_PASSO
  ].join('\n');
}

export function montarMensagemCompraProduto(produto) {
  const item = normalizarProduto(produto);
  if (!item) return '';

  return [
    'Olá! Escolhi este produto no site da Happy Kids e gostaria de finalizar minha compra.',
    '',
    `*${item.nome}*`,
    `Referência: ${item.codigo}`,
    'Quantidade: 1',
    `Valor no catálogo: ${formatarMoeda(item.preco)}`,
    '',
    PROXIMO_PASSO
  ].join('\n');
}
