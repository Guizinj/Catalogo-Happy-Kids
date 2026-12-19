import {
  normalizarListaFavoritos,
  normalizarProduto,
  normalizarQuantidade
} from '../../js/domain.js';

export const CHAVE_FAVORITOS = 'happyKidsNovoVisualFavoritos';
export const CHAVE_AVISO = 'happyKidsNovoVisualAvisoVisto';

export function criarFavoritos(armazenamento) {
  let lista = [];
  try {
    lista = normalizarListaFavoritos(JSON.parse(armazenamento?.getItem(CHAVE_FAVORITOS) || '[]'));
  } catch {
    lista = [];
  }

  function salvar(proximaLista) {
    try {
      if (!armazenamento) throw new Error('Armazenamento indisponível.');
      armazenamento.setItem(CHAVE_FAVORITOS, JSON.stringify(proximaLista));
      lista = proximaLista;
      return true;
    } catch {
      return false;
    }
  }

  return {
    listar: () => lista.map((item) => ({ ...item })),
    contem: (codigo) => lista.some((item) => item.codigo === String(codigo)),
    alternar(produto) {
      const item = normalizarProduto(produto);
      if (!item) return { sucesso: false, adicionado: false };
      const existe = lista.some((favorito) => favorito.codigo === item.codigo);
      const proxima = existe
        ? lista.filter((favorito) => favorito.codigo !== item.codigo)
        : [...lista, { ...item, quantidade: 1 }];
      return { sucesso: salvar(proxima), adicionado: !existe };
    },
    quantidade(codigo, quantidade) {
      return salvar(
        lista.map((item) =>
          item.codigo === String(codigo)
            ? { ...item, quantidade: normalizarQuantidade(quantidade) }
            : item
        )
      );
    },
    atualizar(produtos) {
      const atuais = new Map(produtos.map((produto) => [produto.codigo, produto]));
      if (!atuais.size) return true;
      return salvar(
        lista.map((item) =>
          atuais.has(item.codigo)
            ? { ...atuais.get(item.codigo), quantidade: item.quantidade }
            : item
        )
      );
    }
  };
}
