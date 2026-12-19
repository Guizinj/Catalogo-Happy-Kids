import { CATEGORIAS } from './dados.js';
import { IDADES, ORDENACOES } from './catalogo.js';
import { elemento as el, icone } from './interface.js';

export function formularioFiltros(filtros, aoAplicar, prefixo = 'filtros') {
  const categoria = el(
    'select',
    { id: prefixo + '-categoria', name: 'categoria' },
    el('option', { value: '', text: 'Todas as categorias' }),
    CATEGORIAS.map((item) => el('option', { value: item.nome, text: item.nome }))
  );
  categoria.value = filtros.categoria;
  const subcategoria = el('select', { id: prefixo + '-subcategoria', name: 'subcategoria' });
  const preencherSubcategorias = (selecionada = '') => {
    const opcoes = CATEGORIAS.find((item) => item.nome === categoria.value)?.subcategorias || [];
    subcategoria.replaceChildren(
      el('option', { value: '', text: 'Todas as subcategorias' }),
      ...opcoes.map((nome) => el('option', { value: nome, text: nome }))
    );
    subcategoria.value = opcoes.includes(selecionada) ? selecionada : '';
    subcategoria.disabled = !opcoes.length;
  };
  preencherSubcategorias(filtros.subcategoria);
  categoria.addEventListener('change', () => preencherSubcategorias());
  const idade = el(
    'select',
    { id: prefixo + '-idade', name: 'idade' },
    el('option', { value: '', text: 'Qualquer idade' }),
    IDADES.map(([valor, texto]) => el('option', { value: valor, text: 'Até ' + texto }))
  );
  idade.value = filtros.idade ?? '';
  const ordem = el(
    'select',
    { id: prefixo + '-ordem', name: 'ordem' },
    ORDENACOES.map(([valor, texto]) => el('option', { value: valor, text: texto }))
  );
  ordem.value = filtros.ordem;
  let selecao = filtros.selecao;
  const campo = (titulo, controle) =>
    el('div', { class: 'filter-field' }, el('label', { for: controle.id, text: titulo }), controle);
  const form = el(
    'form',
    { class: 'catalog-filter-form' },
    el(
      'div',
      { class: 'filter-fields' },
      filtros.busca && el('p', { class: 'filter-current-search', text: 'Busca: ' + filtros.busca }),
      campo('Categoria', categoria),
      campo('Subcategoria', subcategoria),
      campo('Idade recomendada', idade),
      el('p', {
        class: 'filter-hint',
        text: 'Inclui brinquedos com indicação de idade igual ou menor que a escolhida.'
      }),
      campo('Ordenar por', ordem)
    ),
    el(
      'div',
      { class: 'filter-form-actions' },
      el('button', {
        type: 'button',
        class: 'button button-outline',
        text: 'Limpar',
        onclick: () => {
          categoria.value = '';
          preencherSubcategorias();
          idade.value = '';
          ordem.value = 'destaques';
          selecao = '';
        }
      }),
      el(
        'button',
        { type: 'submit', class: 'button button-primary' },
        icone('check'),
        'Aplicar filtros'
      )
    )
  );
  form.addEventListener('submit', (evento) => {
    evento.preventDefault();
    if (!form.reportValidity()) return;
    const valores = new URLSearchParams(new FormData(form));
    if (filtros.busca) valores.set('busca', filtros.busca);
    if (selecao) valores.set('selecao', selecao);
    aoAplicar(valores);
  });
  return form;
}
