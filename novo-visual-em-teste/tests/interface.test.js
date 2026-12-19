import assert from 'node:assert/strict';
import test from 'node:test';

globalThis.window = { supabase: { createClient: () => ({}) } };
const { idadeProduto, parcelamento, rota } = await import('../js/interface.js');

test('idades exibidas não antecipam a idade recomendada para o brinquedo', () => {
  assert.equal(idadeProduto(null), '');
  assert.equal(idadeProduto(0), 'Desde o nascimento');
  assert.equal(idadeProduto(6), '6+ meses');
  assert.equal(idadeProduto(12), '1+ ano');
  assert.equal(idadeProduto(18), '18+ meses');
  assert.equal(idadeProduto(36), '3+ anos');
});

test('o parcelamento preserva os limites comerciais do catálogo atual', () => {
  const casos = [
    [60, 'À vista ou em 1x no cartão'],
    [120, 'ou até 2x de R$ 60,00 sem juros'],
    [120.01, 'ou até 3x de R$ 40,00 sem juros'],
    [300, 'ou até 3x de R$ 100,00 sem juros'],
    [300.01, 'ou até 4x de R$ 75,00 sem juros'],
    [500.01, 'ou até 5x de R$ 100,00 sem juros'],
    [600.01, 'ou até 6x de R$ 100,00 sem juros']
  ];
  for (const [preco, esperado] of casos) assert.equal(parcelamento(preco), esperado);
});

test('os endereços preservam acentos e pontuação sem transformar a busca em HTML', () => {
  const busca = '<img src=x onerror=alert(1)>';
  const endereco = rota('catalogo', { categoria: 'Bebês', busca });
  assert.ok(endereco.startsWith('#/catalogo?'));
  assert.equal(endereco.includes('<'), false);
  const parametros = new URLSearchParams(endereco.split('?')[1]);
  assert.equal(parametros.get('categoria'), 'Bebês');
  assert.equal(parametros.get('busca'), busca);
});
