import assert from 'node:assert/strict';
import test from 'node:test';

const chamadas = [];
const resposta = Array.from({ length: 21 }, (_, indice) => ({
  codigo: 'P_' + indice,
  nome: 'Brinquedo',
  preco: 100,
  estoque: true,
  categoria: 'Jogos'
}));
globalThis.window = {
  supabase: {
    createClient: () => ({
      from(tabela) {
        const operacoes = [['from', tabela]];
        chamadas.push(operacoes);
        const consulta = {};
        for (const nome of ['select', 'eq', 'filter', 'ilike', 'lte', 'order']) {
          consulta[nome] = (...valores) => {
            operacoes.push([nome, ...valores]);
            return consulta;
          };
        }
        consulta.range = (inicio, fim) => {
          operacoes.push(['range', inicio, fim]);
          return Promise.resolve({ data: resposta, error: null });
        };
        return consulta;
      }
    })
  }
};
const { lerFiltros, parametrosFiltros, buscarSelecao, contagemProdutos, selecionarRelacionados } =
  await import('../js/catalogo.js');
const { rota } = await import('../js/interface.js');

test('a contagem só informa um total fechado quando não há mais páginas', () => {
  assert.equal(contagemProdutos(20, true), '20+ produtos encontrados');
  assert.equal(contagemProdutos(40, true), '40+ produtos encontrados');
  assert.equal(contagemProdutos(45, false), '45 produtos encontrados');
  assert.equal(contagemProdutos(1, false), '1 produto encontrado');
  assert.equal(contagemProdutos(0, false), 'Nenhum produto encontrado');
});

test('os filtros descartam valores inválidos e subcategorias sem categoria na URL', () => {
  const filtros = lerFiltros(
    new URLSearchParams('subcategoria=Quebra-Cabeças&idade=texto&ordem=inválida')
  );
  assert.equal(filtros.subcategoria, '');
  assert.equal(filtros.idade, null);
  assert.equal(filtros.ordem, 'destaques');
  const endereco = rota('catalogo', parametrosFiltros(filtros));
  assert.equal(endereco, '#/catalogo');
});

test('busca, categoria, limite de idade e ordenação são combinados antes da paginação', async () => {
  const filtros = lerFiltros(
    new URLSearchParams({
      busca: 'Mésá %_',
      categoria: 'Jogos',
      subcategoria: 'Artes, Música e Criação',
      idade: '36',
      ordem: 'menor-preco'
    })
  );
  const resultado = await buscarSelecao(filtros, 1, 20);
  const operacoes = chamadas.at(-1);
  for (const esperado of [
    ['eq', 'estoque', true],
    ['eq', 'categoria', 'Jogos'],
    ['ilike', 'busca_normalizada', '% mesa %'],
    ['filter', 'subcategorias', 'cs', '{"Artes, Música e Criação"}'],
    ['lte', 'idade_recomendada', 36],
    ['order', 'preco', { ascending: true }],
    ['range', 20, 40]
  ])
    assert.ok(
      operacoes.some((operacao) => JSON.stringify(operacao) === JSON.stringify(esperado)),
      JSON.stringify(esperado)
    );
  assert.equal(
    operacoes.some(([nome, campo]) => nome === 'select' && campo.includes('*')),
    false
  );
  assert.equal(resultado.produtos.length, 20);
  assert.equal(resultado.temMais, true);
});

test('mais vendidos podem receber outros filtros sem perder a seleção real da loja', async () => {
  await buscarSelecao(lerFiltros(new URLSearchParams('selecao=mais-vendidos&ordem=maior-preco')));
  const operacoes = chamadas.at(-1);
  assert.ok(
    operacoes.some(
      ([nome, campo, valor]) => nome === 'eq' && campo === 'mais_vendido' && valor === true
    )
  );
  assert.ok(
    operacoes.some(
      ([nome, campo, opcoes]) => nome === 'order' && campo === 'preco' && opcoes.ascending === false
    )
  );
});

test('uma busca apenas com curingas não consulta nem expõe o catálogo inteiro', async () => {
  const quantidade = chamadas.length;
  assert.deepEqual(await buscarSelecao(lerFiltros(new URLSearchParams('busca=%25_%5C'))), {
    produtos: [],
    temMais: false
  });
  assert.equal(chamadas.length, quantidade);
});

test('relacionados excluem o próprio produto, repetições e itens fora da categoria ou sem estoque', () => {
  const produto = { codigo: 'ATUAL', nome: 'Atual', preco: 10, estoque: true, categoria: 'Jogos' };
  const lista = [
    produto,
    { ...produto, codigo: 'RELACIONADO' },
    { ...produto, codigo: 'RELACIONADO' },
    { ...produto, codigo: 'SEM_ESTOQUE', estoque: false },
    { ...produto, codigo: 'OUTRA_CATEGORIA', categoria: 'Bebês' }
  ];
  assert.deepEqual(
    selecionarRelacionados(produto, lista).map((item) => item.codigo),
    ['RELACIONADO']
  );
});
