import { criarUrlImagem, formatarMoeda } from '../../js/domain.js';
import { URL_BUCKET_PRODUTOS } from '../../js/config.js';

export function elemento(tag, atributos = {}, ...filhos) {
  const no = document.createElement(tag);
  for (const [nome, valor] of Object.entries(atributos)) {
    if (valor === null || valor === undefined || valor === false) continue;
    if (nome === 'class') no.className = valor;
    else if (nome === 'text') no.textContent = valor;
    else if (nome.startsWith('on') && typeof valor === 'function')
      no.addEventListener(nome.slice(2), valor);
    else no.setAttribute(nome, valor === true ? '' : String(valor));
  }
  for (const filho of filhos.flat(Infinity)) {
    if (filho !== null && filho !== undefined && filho !== false) no.append(filho);
  }
  return no;
}

export function icone(nome, classe = '') {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('class', 'icon ' + classe);
  svg.setAttribute('aria-hidden', 'true');
  const uso = document.createElementNS('http://www.w3.org/2000/svg', 'use');
  uso.setAttribute('href', '#i-' + nome);
  svg.append(uso);
  return svg;
}

export function rota(pagina = '', parametros = {}) {
  const consulta = new URLSearchParams();
  for (const [chave, valor] of Object.entries(parametros)) {
    if (valor !== undefined && valor !== null && valor !== false && String(valor) !== '')
      consulta.set(chave, valor);
  }
  return '#/' + pagina + (consulta.size ? '?' + consulta.toString() : '');
}

export function link(texto, href, classe = 'text-link') {
  const externo = classe.split(' ').includes('external-link');
  return elemento(
    'a',
    {
      href,
      class: classe,
      target: externo ? '_blank' : null,
      rel: externo ? 'noopener noreferrer' : null
    },
    texto,
    icone('arrow')
  );
}

export function imagemProduto(produto, classe = '', indice = 1) {
  const imagem = elemento('img', {
    src: criarUrlImagem(URL_BUCKET_PRODUTOS, produto.codigo, indice),
    alt: produto.nome,
    class: classe,
    loading: 'lazy',
    decoding: 'async',
    width: 400,
    height: 400
  });
  imagem.addEventListener(
    'error',
    () => {
      imagem.hidden = true;
      const pai = imagem.parentElement;
      if (pai && !pai.querySelector('.image-fallback')) {
        pai.append(
          elemento('span', { class: 'image-fallback' }, icone('cube'), 'Imagem indisponível')
        );
      }
    },
    { once: true }
  );
  return imagem;
}

export function idadeProduto(meses) {
  if (!Number.isFinite(meses) || meses < 0) return '';
  if (meses === 0) return 'Desde o nascimento';
  if (meses < 12 || meses % 12 !== 0) return meses + '+ meses';
  const anos = Math.floor(meses / 12);
  return anos + '+ ' + (anos === 1 ? 'ano' : 'anos');
}

export function parcelamento(preco) {
  const parcelas =
    preco > 600 ? 6 : preco > 500 ? 5 : preco > 300 ? 4 : preco > 120 ? 3 : preco > 60 ? 2 : 1;
  return parcelas === 1
    ? 'À vista ou em 1x no cartão'
    : 'ou até ' + parcelas + 'x de ' + formatarMoeda(preco / parcelas) + ' sem juros';
}

export function cardProduto(produto, favoritos) {
  const endereco = rota('produto/' + encodeURIComponent(produto.codigo));
  const foto = elemento(
    'a',
    { href: endereco, class: 'product-photo', 'aria-label': 'Ver detalhes de ' + produto.nome },
    imagemProduto(produto)
  );
  const idade = idadeProduto(produto.idade_recomendada);
  if (idade) foto.append(elemento('span', { class: 'age-label', text: idade }));
  const coracao = elemento(
    'button',
    {
      type: 'button',
      class: 'icon-button card-heart',
      'data-favorito': produto.codigo,
      'aria-label': 'Favoritar ' + produto.nome,
      'aria-pressed': String(favoritos.contem(produto.codigo))
    },
    icone('heart')
  );
  return elemento(
    'article',
    { class: 'product-card', 'data-produto': produto.codigo },
    elemento('div', { class: 'product-visual' }, foto, coracao),
    elemento(
      'div',
      { class: 'product-info' },
      elemento('p', { class: 'product-category', text: produto.categoria || 'Brinquedos' }),
      elemento('h3', {}, elemento('a', { href: endereco, text: produto.nome })),
      elemento('p', { class: 'product-price', text: formatarMoeda(produto.preco) }),
      link('Ver detalhes', endereco, 'product-discover')
    )
  );
}

export function cabecalho(etiqueta, titulo, descricao) {
  return elemento(
    'header',
    { class: 'page-heading' },
    etiqueta && elemento('span', { class: 'eyebrow', text: etiqueta }),
    elemento('h1', { text: titulo }),
    descricao && elemento('p', { text: descricao })
  );
}

export function estadoVazio(
  titulo,
  texto,
  destino = rota('catalogo'),
  acao = 'Explorar brinquedos',
  simbolo = 'cube'
) {
  return elemento(
    'section',
    { class: 'empty-state' },
    elemento('span', { class: 'empty-icon empty-icon-' + simbolo }, icone(simbolo)),
    elemento('h2', { text: titulo }),
    elemento('p', { text: texto }),
    link(acao, destino, 'button button-primary')
  );
}

export function carregando() {
  return elemento(
    'div',
    { class: 'container loading-view', 'aria-busy': 'true', role: 'status' },
    elemento('p', { class: 'eyebrow', text: 'Carregando produtos…' }),
    elemento(
      'div',
      { class: 'product-grid skeleton-grid', 'aria-hidden': 'true' },
      Array.from({ length: 4 }, () =>
        elemento(
          'div',
          { class: 'skeleton-card' },
          elemento('div'),
          elemento('span'),
          elemento('span')
        )
      )
    )
  );
}
