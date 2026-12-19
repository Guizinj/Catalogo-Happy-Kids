import assert from 'node:assert/strict';
import test from 'node:test';
import { criarFavoritos, CHAVE_FAVORITOS } from '../js/favoritos.js';

function armazenamentoInicial(valores = {}) {
  const dados = new Map(Object.entries(valores));
  return {
    dados,
    getItem: (chave) => dados.get(chave) ?? null,
    setItem: (chave, valor) => dados.set(chave, valor)
  };
}
const produto = { codigo: 'TESTE_1', nome: 'Brinquedo', preco: 49.9, estoque: true };

test('favoritos da prévia não leem nem sobrescrevem a lista do catálogo atual', () => {
  const listaAtual = JSON.stringify([{ ...produto, quantidade: 8 }]);
  const armazenamento = armazenamentoInicial({ happyKidsFavoritos: listaAtual });
  const favoritos = criarFavoritos(armazenamento);
  assert.deepEqual(favoritos.listar(), []);
  assert.equal(favoritos.alternar(produto).sucesso, true);
  assert.equal(armazenamento.dados.get('happyKidsFavoritos'), listaAtual);
  assert.equal(JSON.parse(armazenamento.dados.get(CHAVE_FAVORITOS))[0].quantidade, 1);
});

test('a lista sobrevive a uma nova visita e não expõe seu estado para alterações externas', () => {
  const armazenamento = armazenamentoInicial();
  const favoritos = criarFavoritos(armazenamento);
  favoritos.alternar(produto);
  favoritos.quantidade(produto.codigo, 3);
  favoritos.listar()[0].nome = 'Modificação externa';
  const novaVisita = criarFavoritos(armazenamento);
  assert.equal(novaVisita.listar()[0].quantidade, 3);
  assert.equal(novaVisita.listar()[0].nome, 'Brinquedo');
});

test('falha de persistência não adiciona, remove ou altera uma escolha', () => {
  const armazenamento = armazenamentoInicial();
  const favoritos = criarFavoritos(armazenamento);
  favoritos.alternar(produto);
  armazenamento.setItem = () => {
    throw new Error('Armazenamento bloqueado');
  };
  assert.equal(favoritos.alternar(produto).sucesso, false);
  assert.equal(favoritos.quantidade(produto.codigo, 20), false);
  assert.equal(favoritos.alternar({ ...produto, codigo: 'TESTE_2' }).sucesso, false);
  assert.equal(favoritos.listar().length, 1);
  assert.equal(favoritos.listar()[0].quantidade, 1);
});

test('quantidades ficam entre 1 e 99, inclusive após recuperar dados antigos', () => {
  const armazenamento = armazenamentoInicial({
    [CHAVE_FAVORITOS]: JSON.stringify([{ ...produto, quantidade: 500 }])
  });
  const favoritos = criarFavoritos(armazenamento);
  assert.equal(favoritos.listar()[0].quantidade, 99);
  favoritos.quantidade(produto.codigo, -2);
  assert.equal(favoritos.listar()[0].quantidade, 1);
});

test('dados inválidos do navegador e códigos inseguros não quebram os favoritos', () => {
  const favoritos = criarFavoritos(armazenamentoInicial({ [CHAVE_FAVORITOS]: '{inválido' }));
  assert.deepEqual(favoritos.listar(), []);
  assert.equal(favoritos.alternar({ ...produto, codigo: '../arquivo' }).sucesso, false);
  assert.equal(criarFavoritos(null).alternar(produto).sucesso, false);
});

test('a atualização de preço preserva a quantidade e as escolhas fora da resposta', () => {
  const favoritos = criarFavoritos(armazenamentoInicial());
  favoritos.alternar(produto);
  favoritos.alternar({ ...produto, codigo: 'TESTE_2' });
  favoritos.quantidade(produto.codigo, 4);
  favoritos.atualizar([{ ...produto, preco: 59.9 }]);
  assert.equal(favoritos.listar()[0].preco, 59.9);
  assert.equal(favoritos.listar()[0].quantidade, 4);
  assert.equal(favoritos.listar().length, 2);
});
