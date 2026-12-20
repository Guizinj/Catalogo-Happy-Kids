import {
  buscarTodosOsProdutos,
  buscarProdutosMaisVendidos,
  buscarProdutosPorCategoria,
  buscarProdutosPorCodigos
} from '../../js/api.js';
import { criarControladorCatalogo } from '../../js/catalogo.js';
import { criarUrlImagem, formatarMoeda, normalizarCodigo } from '../../js/domain.js';
import { URL_BUCKET_PRODUTOS } from '../../js/config.js';
import {
  criarUrlWhatsApp as criarUrlWhatsAppBase,
  configurarLinksWhatsApp as configurarLinksWhatsAppBase
} from '../../js/whatsapp.js';
import {
  MENSAGEM_CONTATO,
  montarMensagemCompra,
  montarMensagemCompraProduto
} from './mensagens.js';
import { CATEGORIAS, LOJAS } from './dados.js';
import { criarFavoritos, CHAVE_AVISO } from './favoritos.js';
import {
  lerFiltros,
  parametrosFiltros,
  quantidadeFiltros,
  contagemProdutos,
  buscarSelecao,
  selecionarRelacionados,
  IDADES,
  ORDENACOES
} from './catalogo.js';
import { formularioFiltros } from './filtros.js';
import {
  elemento as el,
  icone,
  rota,
  link,
  imagemProduto,
  idadeProduto,
  parcelamento,
  cardProduto,
  cabecalho,
  estadoVazio,
  carregando
} from './interface.js';

function criarUrlWhatsApp(chave = 'principal', mensagem = MENSAGEM_CONTATO) {
  return criarUrlWhatsAppBase(chave, mensagem);
}

function configurarLinksWhatsApp(raiz = document) {
  raiz.querySelectorAll('[data-whatsapp]').forEach((link) => {
    if (!link.dataset.whatsappMensagem) link.dataset.whatsappMensagem = MENSAGEM_CONTATO;
  });
  configurarLinksWhatsAppBase(raiz);
}

const main = document.getElementById('conteudo');
let armazenamento;
try {
  armazenamento = window.localStorage;
} catch {
  armazenamento = null;
}
const favoritos = criarFavoritos(armazenamento);
const produtos = new Map();
const catalogos = new Map();
const consultasPendentes = new Map();
const posicoes = new Map();
const relacionadosPorCategoria = new Map();
let destinoDeRolagem = '';
let homePromise;
let vendidosPromise;
let revisao = 0;
let rotaAtual = '';
let restaurandoPosicao = false;
let avisoVisto = false;
let toastTimer;
let galeriaAtual = { imagens: [], indice: 0, nome: '' };
history.scrollRestoration = 'manual';

function registrar(lista) {
  lista.forEach((produto) => produtos.set(produto.codigo, produto));
  return lista;
}

function prepararAnimacao(elemento) {
  elemento.dataset.movimentoInstantaneo = String(
    document.activeElement?.matches(':focus-visible') || false
  );
}

function notificar(texto, tipo = 'sucesso') {
  const toast = document.getElementById('toast');
  prepararAnimacao(toast);
  clearTimeout(toastTimer);
  toast.textContent = texto;
  toast.classList.toggle('toast-error', tipo === 'erro');
  toast.classList.toggle('toast-removal', tipo === 'remocao');
  toast.hidden = false;
  toastTimer = setTimeout(() => {
    toast.hidden = true;
  }, 2000);
}

function atualizarFavoritos() {
  const lista = favoritos.listar();
  const contador = document.getElementById('contador-favoritos');
  contador.textContent = lista.length;
  contador.hidden = !lista.length;
  document
    .getElementById('link-favoritos')
    .setAttribute('aria-label', 'Meus favoritos, ' + lista.length + ' brinquedos');
  document.querySelectorAll('[data-favorito]').forEach((botao) => {
    const codigo = botao.dataset.favorito;
    const ativo = favoritos.contem(codigo);
    const acao = ativo ? 'Remover dos favoritos' : 'Guardar nos favoritos';
    const rotulo = botao.querySelector('[data-rotulo-favorito]');
    if (rotulo) rotulo.textContent = acao;
    botao.setAttribute('aria-pressed', String(ativo));
    botao.setAttribute('aria-label', acao + ': ' + (produtos.get(codigo)?.nome || 'brinquedo'));
  });
  if (document.getElementById('lista-favoritos')) desenharListaFavoritos();
}

function abrirAviso() {
  const dialog = document.getElementById('aviso-favoritos');
  if (dialog.open) return;
  avisoVisto = true;
  try {
    armazenamento?.setItem(CHAVE_AVISO, '1');
  } catch {
    /* O registro em memória evita repetição. */
  }
  prepararAnimacao(dialog);
  dialog.showModal();
}

function avisarPrimeiraAdicao() {
  if (avisoVisto) return;
  try {
    if (armazenamento?.getItem(CHAVE_AVISO) === '1') return;
  } catch {
    /* Usa o controle em memória. */
  }
  abrirAviso();
}

function alternar(codigo) {
  const produto = produtos.get(codigo) || favoritos.listar().find((item) => item.codigo === codigo);
  const resultado = favoritos.alternar(produto);
  if (!resultado.sucesso) {
    notificar('Não foi possível salvar seus favoritos neste navegador.', 'erro');
    return;
  }
  atualizarFavoritos();
  notificar(
    resultado.adicionado
      ? 'Produto adicionado aos favoritos.'
      : 'Brinquedo removido dos favoritos.',
    resultado.adicionado ? 'sucesso' : 'remocao'
  );
  if (resultado.adicionado) avisarPrimeiraAdicao();
}

function caminhoAtual() {
  const caminho = location.hash.replace(/^#\/?/, '');
  const separador = caminho.indexOf('?');
  return {
    pagina: separador < 0 ? caminho : caminho.slice(0, separador),
    parametros: new URLSearchParams(separador < 0 ? '' : caminho.slice(separador + 1))
  };
}

function migalhas(itens) {
  return el(
    'nav',
    { class: 'breadcrumbs', 'aria-label': 'Caminho da página' },
    el('a', { href: rota(), text: 'Início' }),
    itens.map(([texto, destino]) => [
      icone('chevron'),
      destino
        ? el('a', { href: destino, text: texto })
        : el('span', { text: texto, 'aria-current': 'page' })
    ])
  );
}

function categoriaLink(categoria) {
  return el(
    'a',
    {
      href: rota('catalogo', { categoria: categoria.nome }),
      class: 'category-menu-link ' + categoria.cor
    },
    el('span', { class: 'category-symbol' }, icone(categoria.icone)),
    el('span', { class: 'category-name', text: categoria.nome })
  );
}

function obterMaisVendidos() {
  if (!vendidosPromise)
    vendidosPromise = buscarProdutosMaisVendidos()
      .then(registrar)
      .catch(() => {
        vendidosPromise = null;
        return [];
      });
  return vendidosPromise;
}

function faixaProdutos(titulo, lista, endereco, id) {
  const anterior = el(
    'button',
    {
      type: 'button',
      class: 'icon-button carousel-previous',
      'aria-label': 'Ver produtos anteriores'
    },
    icone('chevron')
  );
  const proximo = el(
    'button',
    { type: 'button', class: 'icon-button carousel-next', 'aria-label': 'Ver próximos produtos' },
    icone('chevron')
  );
  const faixa = el(
    'div',
    {
      class: 'product-carousel',
      tabindex: '0',
      role: 'region',
      'aria-label': titulo
    },
    lista.map((produto) => cardProduto(produto, favoritos))
  );
  const atualizar = () => {
    anterior.disabled = faixa.scrollLeft <= 1;
    proximo.disabled = faixa.scrollLeft + faixa.clientWidth >= faixa.scrollWidth - 2;
  };
  const rolar = (direcao) => {
    const card = faixa.querySelector('.product-card');
    const passo = (card?.getBoundingClientRect().width || faixa.clientWidth) + 18;
    faixa.scrollBy({
      left: passo * direcao,
      behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth'
    });
  };
  anterior.addEventListener('click', () => rolar(-1));
  proximo.addEventListener('click', () => rolar(1));
  faixa.addEventListener('scroll', atualizar, { passive: true });
  faixa.addEventListener('keydown', (evento) => {
    if (evento.target !== faixa || !['ArrowLeft', 'ArrowRight'].includes(evento.key)) return;
    evento.preventDefault();
    rolar(evento.key === 'ArrowLeft' ? -1 : 1);
  });
  requestAnimationFrame(() => {
    if (!faixa.isConnected) return;
    atualizar();
    const observador = new ResizeObserver(() => {
      if (!faixa.isConnected) observador.disconnect();
      else atualizar();
    });
    observador.observe(faixa);
  });
  return el(
    'section',
    { class: 'carousel-section', id, 'aria-labelledby': id + '-titulo' },
    el(
      'div',
      { class: 'carousel-heading' },
      el('h2', { id: id + '-titulo', text: titulo }),
      el(
        'div',
        { class: 'carousel-actions' },
        endereco && link('Ver todos', endereco),
        anterior,
        proximo
      )
    ),
    faixa
  );
}

function bannersInicio() {
  const artes = [
    ['destaque-1-hq.jpg', 'Happy Kids Brinquedos: conheça a loja e veja o catálogo.'],
    ['destaque-2-hq.jpg', 'Vem brincar na Happy Kids.'],
    ['destaque-3-hq.jpg', 'Aqui tem muita diversão na Happy Kids.']
  ];
  const faixa = el('div', {
    class: 'home-banner-track',
    id: 'banners-inicio',
    tabindex: '0',
    role: 'region',
    'aria-label': 'Banners da Happy Kids',
    'aria-roledescription': 'carrossel'
  });
  let indiceAtual = 0;
  artes.forEach(([arquivo, descricao], indice) => {
    const imagem = el('img', {
      src: '../imagens/' + arquivo,
      alt: descricao,
      width: indice === 2 ? 1102 : 1122,
      height: indice === 2 ? 1427 : 1402,
      loading: indice === 0 ? 'eager' : 'lazy',
      fetchpriority: indice === 0 ? 'high' : 'auto'
    });
    const conteudo =
      indice === 0
        ? el(
            'picture',
            {},
            el('source', {
              media: '(min-width: 761px)',
              srcset: '../imagens/banner-desktop-hq.jpg'
            }),
            imagem
          )
        : imagem;
    faixa.append(
      el(
        'a',
        {
          class: 'home-banner-slide',
          href: rota('catalogo'),
          'aria-label': descricao + ' Ver brinquedos.'
        },
        conteudo
      )
    );
  });
  const mostrar = (indice) => {
    indiceAtual = (indice + artes.length) % artes.length;
    faixa.scrollTo({
      left: indiceAtual * faixa.clientWidth,
      behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth'
    });
  };
  const pontos = artes.map(([, descricao], indice) =>
    el('button', {
      type: 'button',
      'aria-label': 'Mostrar banner ' + (indice + 1) + ': ' + descricao,
      'aria-controls': 'banners-inicio',
      'aria-current': indice === 0 ? 'true' : null,
      onclick: () => mostrar(indice)
    })
  );
  faixa.addEventListener(
    'scroll',
    () => {
      const atual = Math.round(faixa.scrollLeft / faixa.clientWidth);
      indiceAtual = atual;
      pontos.forEach((ponto, indice) => {
        if (indice === atual) ponto.setAttribute('aria-current', 'true');
        else ponto.removeAttribute('aria-current');
      });
    },
    { passive: true }
  );
  faixa.addEventListener('keydown', (evento) => {
    if (evento.target !== faixa || !['ArrowLeft', 'ArrowRight'].includes(evento.key)) return;
    evento.preventDefault();
    const atual = Math.round(faixa.scrollLeft / faixa.clientWidth);
    mostrar(
      Math.max(0, Math.min(artes.length - 1, atual + (evento.key === 'ArrowRight' ? 1 : -1)))
    );
  });
  return el(
    'section',
    { class: 'home-banners', 'aria-label': 'Happy Kids Brinquedos' },
    el('h1', { class: 'sr-only', text: 'Happy Kids Brinquedos' }),
    faixa,
    el(
      'button',
      {
        type: 'button',
        class: 'home-banner-arrow home-banner-previous',
        'aria-label': 'Banner anterior',
        'aria-controls': 'banners-inicio',
        onclick: () => mostrar(indiceAtual - 1)
      },
      icone('chevron')
    ),
    el(
      'button',
      {
        type: 'button',
        class: 'home-banner-arrow home-banner-next',
        'aria-label': 'Próximo banner',
        'aria-controls': 'banners-inicio',
        onclick: () => mostrar(indiceAtual + 1)
      },
      icone('chevron')
    ),
    el(
      'div',
      { class: 'home-banner-controls', role: 'group', 'aria-label': 'Escolher banner' },
      pontos
    )
  );
}

async function paginaInicio() {
  if (!homePromise)
    homePromise = Promise.all([
      buscarTodosOsProdutos(0, 16).then((resultado) => registrar(resultado.produtos)),
      obterMaisVendidos()
    ]).catch((erro) => {
      homePromise = null;
      throw erro;
    });
  const [lista, vendidos] = await homePromise;
  const nomesCategorias = [
    'Cuidados',
    'Bebês',
    'Bonecas e pelúcias',
    'Carrinhos',
    'Educativos',
    'Faz de conta',
    'Jogos',
    'Ao ar livre'
  ];
  const produtosVitrine = vendidos.length ? vendidos : lista.slice(0, 8);
  const codigosVitrine = new Set(produtosVitrine.map((produto) => produto.codigo));
  const maisBrinquedos = lista.filter((produto) => !codigosVitrine.has(produto.codigo)).slice(0, 8);
  const selecaoVitrine = vendidos.length ? 'mais-vendidos' : '';
  const vitrine = produtosVitrine.length
    ? faixaProdutos(
        vendidos.length ? 'Mais vendidos' : 'Produtos em destaque',
        produtosVitrine,
        rota('catalogo', { selecao: selecaoVitrine }),
        'secao-mais-vendidos'
      )
    : estadoVazio(
        'Nenhum produto disponível no momento',
        'Consulte nossa equipe pelo WhatsApp.',
        rota('lojas'),
        'Nossas lojas',
        'chat'
      );
  const categoriasVitrine = CATEGORIAS.filter((categoria) =>
    produtosVitrine.some((produto) => produto.categoria === categoria.nome)
  );
  if (categoriasVitrine.length > 1) {
    const opcoes = [
      { nome: '', texto: 'Todos' },
      ...categoriasVitrine.map((categoria) => ({
        nome: categoria.nome,
        texto: nomesCategorias[CATEGORIAS.indexOf(categoria)]
      }))
    ];
    const faixa = vitrine.querySelector('.product-carousel');
    const botoes = opcoes.map((opcao, indice) =>
      el('button', {
        type: 'button',
        'aria-pressed': String(indice === 0),
        text: opcao.texto,
        onclick: () => {
          botoes.forEach((botao, atual) =>
            botao.setAttribute('aria-pressed', String(atual === indice))
          );
          faixa.replaceChildren(
            ...produtosVitrine
              .filter((produto) => !opcao.nome || produto.categoria === opcao.nome)
              .map((produto) => cardProduto(produto, favoritos))
          );
          faixa.scrollLeft = 0;
          vitrine.querySelector('.carousel-actions a').href = rota('catalogo', {
            selecao: selecaoVitrine,
            categoria: opcao.nome
          });
          requestAnimationFrame(() => faixa.dispatchEvent(new Event('scroll')));
        }
      })
    );
    vitrine.querySelector('.carousel-heading').after(
      el(
        'div',
        {
          class: 'home-shelf-filters',
          role: 'group',
          'aria-label': 'Filtrar vitrine por categoria'
        },
        botoes
      )
    );
  }
  return el(
    'div',
    { class: 'home-page' },
    bannersInicio(),
    el(
      'section',
      { class: 'container home-categories', 'aria-labelledby': 'titulo-categorias-inicio' },
      el('h2', { id: 'titulo-categorias-inicio', text: 'Categorias' }),
      el(
        'div',
        { class: 'home-category-grid' },
        CATEGORIAS.map((categoria, indice) =>
          el(
            'a',
            {
              href: rota('catalogo', { categoria: categoria.nome }),
              class: 'home-category-link ' + categoria.cor,
              'aria-label': categoria.nome
            },
            el('span', { class: 'home-category-icon' }, icone(categoria.icone)),
            el('span', { class: 'home-category-label', text: nomesCategorias[indice] })
          )
        )
      )
    ),
    el('div', { class: 'container home-shelf' }, vitrine),
    maisBrinquedos.length > 0 &&
      el(
        'section',
        { class: 'container home-shelf home-more', 'aria-labelledby': 'titulo-mais-brinquedos' },
        el(
          'div',
          { class: 'carousel-heading' },
          el('h2', {
            id: 'titulo-mais-brinquedos',
            text: 'Mais brinquedos'
          })
        ),
        el(
          'div',
          { class: 'product-grid home-more-grid' },
          maisBrinquedos.map((produto) => cardProduto(produto, favoritos))
        ),
        el(
          'div',
          { class: 'home-catalog-link' },
          el('a', {
            href: rota('catalogo'),
            class: 'button button-outline',
            text: 'Ver catálogo completo'
          })
        )
      )
  );
}

async function paginaCatalogo(parametros, chave) {
  const filtros = lerFiltros(parametros);
  let controlador = catalogos.get(chave);
  let estado;
  if (!controlador) {
    controlador = criarControladorCatalogo({
      fontesDeDados: {
        buscarTodosOsProdutos: (pagina, limite) => buscarSelecao(filtros, pagina, limite)
      }
    });
    catalogos.set(chave, controlador);
    try {
      const consulta = controlador.carregarCatalogo();
      consultasPendentes.set(chave, consulta);
      estado = await consulta;
    } catch (erro) {
      catalogos.delete(chave);
      throw erro;
    } finally {
      consultasPendentes.delete(chave);
    }
  } else {
    if (consultasPendentes.has(chave)) {
      try {
        await consultasPendentes.get(chave);
      } catch (erro) {
        if (!controlador.obterEstado().produtos.length) throw erro;
      }
    }
    estado = controlador.obterEstado();
  }
  registrar(estado.produtos);
  const titulo = filtros.busca
    ? 'Resultados para “' + filtros.busca + '”'
    : filtros.subcategoria ||
      filtros.categoria ||
      (filtros.selecao ? 'Mais vendidos' : 'Todos os brinquedos');
  const grid = el('div', { class: 'product-grid catalog-grid' });
  const status = el('p', { class: 'results-count', role: 'status' });
  const mais = el('button', {
    type: 'button',
    class: 'button button-outline load-more',
    text: 'Ver mais produtos'
  });
  const atualizar = () => {
    const atual = controlador.obterEstado();
    grid.replaceChildren(...atual.produtos.map((produto) => cardProduto(produto, favoritos)));
    if (!atual.produtos.length)
      grid.append(
        estadoVazio(
          'Nenhum produto encontrado',
          'Tente outra busca ou ajuste os filtros para ver mais opções.',
          rota('catalogo'),
          'Ver todos os produtos',
          'search'
        )
      );
    status.textContent = contagemProdutos(atual.produtos.length, atual.temMais);
    mais.hidden = !atual.temMais;
  };
  mais.addEventListener('click', async () => {
    if (controlador.obterEstado().carregando) return;
    mais.disabled = true;
    mais.textContent = 'Carregando…';
    try {
      const consulta = controlador.carregarMais();
      consultasPendentes.set(chave, consulta);
      const resultado = await consulta;
      registrar(resultado.produtos);
      if (grid.isConnected) atualizar();
    } catch {
      notificar('Não foi possível carregar mais produtos. Tente novamente.', 'erro');
    } finally {
      consultasPendentes.delete(chave);
      mais.disabled = false;
      mais.textContent = 'Ver mais produtos';
    }
  });
  atualizar();
  const contador = quantidadeFiltros(filtros);
  const botaoFiltros = el(
    'button',
    {
      type: 'button',
      class: 'button button-outline open-filters',
      'data-abrir-filtros': '',
      'aria-haspopup': 'dialog',
      'aria-controls': 'painel-filtros'
    },
    icone('filter'),
    'Filtros',
    contador ? el('span', { class: 'filter-count', text: contador }) : null
  );
  const ordem = el(
    'select',
    { id: 'ordem-resultados', 'aria-label': 'Ordenar produtos' },
    ORDENACOES.map(([valor, texto]) => el('option', { value: valor, text: texto }))
  );
  ordem.value = filtros.ordem;
  ordem.addEventListener('change', () =>
    irParaCatalogo({ ...parametrosFiltros(filtros), ordem: ordem.value })
  );
  return el(
    'div',
    { class: 'container catalog-page page' },
    migalhas([['Catálogo']]),
    titulo === 'Todos os brinquedos'
      ? el('h1', { class: 'sr-only', text: titulo })
      : cabecalho(null, titulo),
    el(
      'div',
      { class: 'catalog-layout' },
      el(
        'aside',
        { class: 'catalog-filters', 'aria-label': 'Filtros de produtos' },
        el('h2', { text: 'Filtrar produtos' }),
        formularioFiltros(filtros, aplicarFiltros, 'filtros-lateral')
      ),
      el(
        'section',
        {
          class: 'catalog-results',
          id: 'resultados-catalogo',
          tabindex: '-1',
          'aria-label': 'Produtos da seleção'
        },
        el(
          'div',
          { class: 'catalog-controls' },
          botaoFiltros,
          el(
            'label',
            { class: 'sort-control', for: 'ordem-resultados' },
            el('span', { text: 'Ordenar' }),
            ordem
          )
        ),
        chipsFiltros(filtros),
        el('div', { class: 'results-toolbar' }, status),
        grid,
        mais
      )
    )
  );
}

function chipsFiltros(filtros) {
  const chips = [];
  if (filtros.busca) chips.push(['Busca: ' + filtros.busca, ['busca']]);
  if (filtros.categoria) chips.push([filtros.categoria, ['categoria', 'subcategoria']]);
  if (filtros.subcategoria) chips.push([filtros.subcategoria, ['subcategoria']]);
  if (filtros.idade)
    chips.push(['Até ' + IDADES.find(([valor]) => valor === filtros.idade)[1], ['idade']]);
  if (filtros.selecao) chips.push(['Mais vendidos', ['selecao']]);
  const container = el('div', { class: 'active-filters' });
  for (const [texto, chaves] of chips) {
    const parametros = parametrosFiltros(filtros);
    chaves.forEach((chave) => {
      delete parametros[chave];
    });
    container.append(
      el(
        'a',
        {
          href: rota('catalogo', parametros),
          class: 'selection-chip',
          'aria-label': 'Remover filtro: ' + texto
        },
        texto,
        icone('close')
      )
    );
  }
  if (chips.length)
    container.append(
      el('a', { href: rota('catalogo'), class: 'clear-filters', text: 'Limpar tudo' })
    );
  return container;
}

function aplicarFiltros(parametros) {
  document.getElementById('painel-filtros').close();
  irParaCatalogo(parametrosFiltros(lerFiltros(parametros)));
}

function irParaCatalogo(parametros) {
  const destino = rota('catalogo', parametros);
  destinoDeRolagem = destino;
  fecharPaineis();
  if (location.hash === destino) {
    destinoDeRolagem = '';
    requestAnimationFrame(rolarParaProdutos);
  } else location.hash = destino;
}

function rolarParaProdutos() {
  const resultados = document.getElementById('resultados-catalogo');
  if (!resultados) return;
  resultados.scrollIntoView({ block: 'start', behavior: 'instant' });
  resultados.focus({ preventScroll: true });
}

function carregarImagem(url) {
  return new Promise((resolver) => {
    const imagem = new Image();
    imagem.onload = () => resolver(url);
    imagem.onerror = () => resolver(null);
    imagem.src = url;
  });
}

function obterRelacionados(produto) {
  if (!produto.categoria) return Promise.resolve([]);
  if (!relacionadosPorCategoria.has(produto.categoria)) {
    relacionadosPorCategoria.set(
      produto.categoria,
      buscarProdutosPorCategoria(produto.categoria, null, 0, 7)
        .then((resultado) => registrar(resultado.produtos))
        .catch(() => {
          relacionadosPorCategoria.delete(produto.categoria);
          return [];
        })
    );
  }
  return relacionadosPorCategoria
    .get(produto.categoria)
    .then((lista) => selecionarRelacionados(produto, lista));
}

async function paginaProduto(codigo) {
  if (!normalizarCodigo(codigo)) return paginaNaoEncontrada();
  let produto = produtos.get(codigo);
  if (!produto) produto = registrar(await buscarProdutosPorCodigos([codigo]))[0];
  if (!produto)
    return el(
      'div',
      { class: 'container page' },
      estadoVazio(
        'Produto não encontrado',
        'Veja outros produtos no catálogo ou consulte essa referência com a loja.'
      )
    );
  const relacionadosPromise = obterRelacionados(produto);
  const imagens = (
    await Promise.all(
      [1, 2, 3].map((indice) => carregarImagem(criarUrlImagem(URL_BUCKET_PRODUTOS, codigo, indice)))
    )
  ).filter(Boolean);
  const relacionados = await relacionadosPromise;
  const galeria = { imagens, indice: 0, nome: produto.nome };
  const principal = imagemProduto(produto, 'detail-main-image');
  principal.loading = 'eager';
  if (imagens.length) principal.src = imagens[0];
  const abrir = el(
    'button',
    {
      type: 'button',
      class: 'detail-photo',
      id: 'abrir-galeria',
      'aria-label': 'Ampliar imagem de ' + produto.nome
    },
    principal
  );
  abrir.disabled = !imagens.length;
  if (imagens.length)
    abrir.append(el('span', { class: 'photo-hint' }, icone('plus'), 'Olhe mais de perto'));
  const miniaturas = el('div', { class: 'detail-thumbnails', 'aria-label': 'Fotos do brinquedo' });
  const selecionar = (indice) => {
    galeria.indice = indice;
    principal.src = imagens[indice];
    principal.alt = produto.nome + ', foto ' + (indice + 1) + ' de ' + imagens.length;
    abrir.setAttribute(
      'aria-label',
      'Ampliar foto ' + (indice + 1) + ' de ' + imagens.length + ' de ' + produto.nome
    );
    miniaturas
      .querySelectorAll('button')
      .forEach((botao, posicao) => botao.setAttribute('aria-pressed', String(posicao === indice)));
  };
  imagens.forEach((url, indice) =>
    miniaturas.append(
      el(
        'button',
        {
          type: 'button',
          'aria-label': 'Ver foto ' + (indice + 1),
          'aria-pressed': String(indice === 0),
          onclick: () => selecionar(indice)
        },
        el('img', { src: url, alt: '', width: 64, height: 64 })
      )
    )
  );
  const quadroFoto = el(
    'div',
    { class: 'detail-photo-frame' },
    abrir,
    imagens.length > 1 &&
      [-1, 1].map((direcao) =>
        el(
          'button',
          {
            type: 'button',
            class:
              'detail-photo-arrow ' + (direcao < 0 ? 'detail-photo-previous' : 'detail-photo-next'),
            'aria-label': direcao < 0 ? 'Foto anterior' : 'Próxima foto',
            'aria-controls': 'abrir-galeria',
            onclick: () => selecionar((galeria.indice + direcao + imagens.length) % imagens.length)
          },
          icone('chevron')
        )
      )
  );
  abrir.addEventListener('click', () => {
    galeriaAtual = { ...galeria, aoTrocarImagem: selecionar };
    atualizarGaleria();
    const dialog = document.getElementById('galeria-ampliada');
    prepararAnimacao(dialog);
    dialog.showModal();
  });
  let inicioX;
  abrir.addEventListener(
    'touchstart',
    (evento) => {
      inicioX = evento.touches[0].clientX;
    },
    { passive: true }
  );
  abrir.addEventListener('touchend', (evento) => {
    if (inicioX === undefined || imagens.length < 2) return;
    const distancia = inicioX - evento.changedTouches[0].clientX;
    if (Math.abs(distancia) < 50) return;
    evento.preventDefault();
    selecionar((galeria.indice + (distancia > 0 ? 1 : -1) + imagens.length) % imagens.length);
  });
  const consulta = criarUrlWhatsApp('principal', montarMensagemCompraProduto(produto));
  const detalhes = el(
    'section',
    { class: 'product-description' },
    el('h2', { text: 'Detalhes do produto' }),
    el('p', {
      class: 'description-text',
      text:
        produto.descricao ||
        'Nossa equipe pode contar mais sobre este brinquedo. Converse com a loja pelo WhatsApp.'
    })
  );
  return el(
    'div',
    { class: 'container product-page page' },
    migalhas([
      ['Brinquedos', rota('catalogo')],
      [
        produto.categoria || 'Detalhes',
        produto.categoria ? rota('catalogo', { categoria: produto.categoria }) : null
      ]
    ]),
    el(
      'div',
      { class: 'detail-layout' },
      el(
        'section',
        { class: 'detail-gallery', 'aria-label': 'Fotos do brinquedo' },
        quadroFoto,
        miniaturas
      ),
      el(
        'section',
        { class: 'detail-copy' },
        el('span', {
          class: 'eyebrow',
          text: produto.marca || produto.categoria || 'Brinquedos Happy Kids'
        }),
        el('h1', { text: produto.nome }),
        el(
          'div',
          { class: 'detail-tags' },
          idadeProduto(produto.idade_recomendada) &&
            el('span', {}, icone('baby'), idadeProduto(produto.idade_recomendada)),
          produto.categoria && el('span', { text: produto.categoria })
        ),
        el(
          'div',
          { class: 'detail-pricing' },
          el('p', { class: 'detail-price', text: formatarMoeda(produto.preco) }),
          el('p', { class: 'installments', text: parcelamento(produto.preco) })
        ),
        el('p', {
          class: 'detail-intro',
          text: 'Consulte a disponibilidade e combine a entrega ou retirada com nossa equipe.'
        }),
        el(
          'div',
          { class: 'detail-actions' },
          el(
            'a',
            {
              href: consulta,
              target: '_blank',
              rel: 'noopener noreferrer',
              class: 'button button-primary'
            },
            icone('chat'),
            'Quero comprar'
          ),
          el(
            'button',
            {
              type: 'button',
              class: 'button button-outline detail-favorite',
              'data-favorito': produto.codigo,
              'aria-pressed': String(favoritos.contem(produto.codigo))
            },
            icone('heart'),
            el('span', {
              'data-rotulo-favorito': true,
              text: favoritos.contem(produto.codigo)
                ? 'Remover dos favoritos'
                : 'Guardar nos favoritos'
            })
          )
        ),
        el(
          'p',
          { class: 'detail-reassurance' },
          icone('check'),
          'Sua consulta vai direto para a equipe da Happy Kids.'
        ),
        el(
          'div',
          { class: 'detail-service' },
          el(
            'div',
            {},
            icone('pin'),
            el(
              'div',
              {},
              el('strong', { text: 'Prefere visitar a loja?' }),
              el('a', { href: rota('lojas'), text: 'Encontre a Happy Kids mais próxima' })
            )
          ),
          el(
            'div',
            {},
            icone('cube'),
            el(
              'div',
              {},
              el('strong', { text: 'Entrega e retirada' }),
              el('span', { text: 'Combine as opções com nossa equipe.' })
            )
          )
        ),
        el('p', { class: 'product-reference', text: 'Referência: ' + produto.codigo })
      )
    ),
    detalhes,
    relacionados.length
      ? faixaProdutos(
          'Produtos relacionados',
          relacionados,
          rota('catalogo', { categoria: produto.categoria }),
          'secao-relacionados'
        )
      : produto.categoria &&
          el(
            'div',
            { class: 'continue-discovering' },
            link(
              'Ver produtos de ' + produto.categoria,
              rota('catalogo', { categoria: produto.categoria }),
              'button button-outline'
            )
          )
  );
}

function desenharListaFavoritos() {
  const container = document.getElementById('lista-favoritos');
  if (!container) return;
  const foco = document.activeElement;
  const codigoFoco = foco?.dataset.codigo;
  const acaoFoco = foco?.dataset.quantidade;
  const expandidos = new Set(
    Array.from(container.querySelectorAll('.favorite-row[open]'), (item) => item.dataset.codigo)
  );
  const lista = favoritos.listar();
  registrar(lista);
  container.replaceChildren(
    ...lista.map((produto) => {
      const endereco = rota('produto/' + encodeURIComponent(produto.codigo));
      const controle = el(
        'div',
        { class: 'quantity-control', 'aria-label': 'Quantidade de ' + produto.nome },
        el(
          'button',
          {
            type: 'button',
            disabled: produto.quantidade <= 1,
            'data-quantidade': '-1',
            'data-codigo': produto.codigo,
            'aria-label': 'Diminuir quantidade de ' + produto.nome
          },
          icone('minus')
        ),
        el('span', { text: produto.quantidade, 'aria-live': 'polite' }),
        el(
          'button',
          {
            type: 'button',
            disabled: produto.quantidade >= 99,
            'data-quantidade': '1',
            'data-codigo': produto.codigo,
            'aria-label': 'Aumentar quantidade de ' + produto.nome
          },
          icone('plus')
        )
      );
      return el(
        'details',
        {
          class: 'favorite-row',
          'data-codigo': produto.codigo,
          open: expandidos.has(produto.codigo)
        },
        el(
          'summary',
          { class: 'favorite-summary' },
          el('span', { class: 'favorite-photo' }, imagemProduto(produto)),
          el(
            'span',
            { class: 'favorite-overview' },
            el('strong', { class: 'favorite-name', text: produto.nome }),
            el(
              'span',
              { class: 'favorite-subtotal' },
              el('span', { text: produto.quantidade + ' un.' }),
              el('strong', { text: formatarMoeda(produto.preco * produto.quantidade) })
            ),
            el('span', { class: 'favorite-toggle', text: 'Detalhes' })
          ),
          icone('chevron', 'favorite-chevron')
        ),
        el(
          'div',
          { class: 'favorite-expanded' },
          el('p', { class: 'product-category', text: produto.categoria }),
          el('p', {
            class: 'favorite-unit-price',
            text: formatarMoeda(produto.preco) + ' por unidade'
          }),
          el('a', { href: endereco, class: 'favorite-product-link', text: 'Ver produto' }),
          el(
            'div',
            { class: 'favorite-edit' },
            controle,
            el('button', {
              type: 'button',
              class: 'remove-favorite',
              'data-remover': produto.codigo,
              text: 'Remover'
            })
          )
        )
      );
    })
  );
  if (!lista.length)
    container.append(
      estadoVazio(
        'Seus favoritos estão vazios',
        'Toque no coração de um produto para adicioná-lo à sua lista.',
        rota('catalogo'),
        'Ver produtos',
        'heart'
      )
    );
  const total = lista.reduce((soma, produto) => soma + produto.preco * produto.quantidade, 0);
  document.getElementById('total-favoritos').textContent = formatarMoeda(total);
  document.getElementById('quantidade-favoritos').textContent =
    lista.length + (lista.length === 1 ? ' brinquedo escolhido' : ' brinquedos escolhidos');
  const consultar = document.getElementById('consultar-favoritos');
  document.getElementById('resumo-favoritos').hidden = !lista.length;
  consultar.hidden = !lista.length;
  consultar.href = lista.length ? criarUrlWhatsApp('principal', montarMensagemCompra(lista)) : '#';
  if (codigoFoco && acaoFoco) {
    const botao = Array.from(container.querySelectorAll('[data-quantidade]')).find(
      (item) => item.dataset.codigo === codigoFoco && item.dataset.quantidade === acaoFoco
    );
    if (botao && !botao.disabled) botao.focus({ preventScroll: true });
  }
}

function abrirPainel(id) {
  const painel = document.getElementById(id);
  prepararAnimacao(painel);
  document.querySelectorAll('.drawer[open]').forEach((outro) => {
    if (outro !== painel) outro.close();
  });
  if (!painel.open) painel.showModal();
}

function fecharPaineis() {
  document.querySelectorAll('.drawer[open]').forEach((painel) => painel.close());
}

function abrirFavoritos() {
  atualizarFavoritos();
  abrirPainel('painel-favoritos');
}

function abrirFiltros() {
  const filtros = lerFiltros(caminhoAtual().parametros);
  document
    .getElementById('conteudo-filtros')
    .replaceChildren(formularioFiltros(filtros, aplicarFiltros, 'filtros-painel'));
  abrirPainel('painel-filtros');
}

function montarMenuMobile() {
  const container = document.getElementById('categorias-menu-mobile');
  CATEGORIAS.forEach((categoria, indice) => {
    const id = 'submenu-mobile-' + indice;
    const subcategorias = el(
      'div',
      { class: 'menu-subcategories', id, hidden: true },
      el('a', {
        href: rota('catalogo', { categoria: categoria.nome }),
        class: 'menu-view-all',
        text: 'Ver todos de ' + categoria.nome
      }),
      categoria.subcategorias.map((subcategoria) =>
        el('a', {
          href: rota('catalogo', { categoria: categoria.nome, subcategoria }),
          text: subcategoria
        })
      )
    );
    const alternar = el(
      'button',
      {
        type: 'button',
        class: 'menu-category-row menu-expand',
        'aria-expanded': 'false',
        'aria-controls': id,
        'aria-label': categoria.nome
      },
      icone(categoria.icone, 'menu-category-icon'),
      el('span', { text: categoria.nome }),
      icone('chevron', 'menu-category-chevron')
    );
    alternar.addEventListener('click', () => {
      const abrir = alternar.getAttribute('aria-expanded') !== 'true';
      container.querySelectorAll('.menu-expand').forEach((botao) => {
        const expandido = botao === alternar && abrir;
        botao.setAttribute('aria-expanded', String(expandido));
        document.getElementById(botao.getAttribute('aria-controls')).hidden = !expandido;
      });
      if (abrir) subcategorias.scrollIntoView({ block: 'nearest' });
    });
    container.append(
      el('div', { class: 'menu-category ' + categoria.cor }, alternar, subcategorias)
    );
  });
}

function paginaLojas() {
  const apresentacao = cabecalho(
    null,
    'Nossas lojas',
    'Endereços e horários de atendimento em Caruaru e Garanhuns.'
  );
  apresentacao.querySelector('h1').classList.add('sr-only');
  return el(
    'div',
    { class: 'container stores-page page' },
    migalhas([['Nossas lojas']]),
    apresentacao,
    el(
      'div',
      { class: 'stores-grid' },
      LOJAS.map((loja) =>
        el(
          'article',
          { class: 'store-card' },
          el(
            'div',
            { class: 'store-heading' },
            el('h2', { text: 'Happy Kids Brinquedos (' + loja.tipo + ')' }),
            el('span', { class: 'store-symbol' }, icone('pin'))
          ),
          el(
            'p',
            { class: 'store-address' },
            el('strong', { text: loja.endereco }),
            ' — ' + loja.bairro
          ),
          el('p', { class: 'store-location', text: loja.cidade + ' – PE, CEP: ' + loja.cep }),
          el('p', { class: 'store-hours' }, icone('clock'), el('span', { text: loja.horario })),
          el(
            'div',
            { class: 'store-features', 'aria-label': 'Serviços da loja' },
            loja.servicos.map((servico) => el('span', { text: servico }))
          ),
          el(
            'div',
            { class: 'store-actions' },
            el(
              'a',
              {
                href: loja.mapa,
                target: '_blank',
                rel: 'noopener noreferrer',
                class: 'button button-outline'
              },
              icone('pin'),
              'Como chegar'
            ),
            el(
              'a',
              {
                href: criarUrlWhatsApp(loja.whatsapp),
                target: '_blank',
                rel: 'noopener noreferrer',
                class: 'button store-whatsapp'
              },
              icone('chat'),
              'WhatsApp Loja'
            )
          )
        )
      )
    )
  );
}

function paginaAjuda() {
  const apresentacao = cabecalho(
    null,
    'Como funciona',
    'Escolha os produtos e consulte nossa equipe pelo WhatsApp.'
  );
  apresentacao.querySelector('h1').classList.add('sr-only');
  const duvidas = [
    [
      'Como escolho um brinquedo?',
      'Explore o catálogo e as categorias. Na página do brinquedo, você encontra fotos, preço e os detalhes informados pela loja. Se precisar, nossa equipe ajuda pelo WhatsApp.'
    ],
    [
      'Como faço para comprar?',
      'Toque em “Quero comprar” na página do brinquedo para continuar pelo WhatsApp com a equipe da loja. Para enviar vários produtos de uma vez, guarde-os nos favoritos e toque em “Finalizar pedido”. A loja confirma os valores, a disponibilidade e as condições de pagamento no atendimento.'
    ],
    [
      'Favoritar é fazer uma reserva?',
      'Os favoritos são sua lista de escolhas. Eles não criam pedido nem reservam estoque. A equipe confirma os valores e a disponibilidade durante o atendimento.'
    ],
    [
      'Onde meus favoritos ficam salvos?',
      'Neste navegador e neste aparelho. Para encontrar sua lista em outra visita, use uma aba normal. No modo anônimo, os dados são apagados ao encerrar a sessão anônima.'
    ],
    [
      'Como combino entrega, retirada e pagamento?',
      'Converse com a equipe da unidade que vai atender você. A loja informa as opções disponíveis para seu endereço e as condições de pagamento.'
    ]
  ];
  return el(
    'div',
    { class: 'container help-page page' },
    migalhas([['Como funciona']]),
    apresentacao,
    el(
      'div',
      { class: 'how-it-works' },
      [
        ['01', 'Escolha', 'Veja as fotos, os preços e os detalhes dos brinquedos.'],
        ['02', 'Favorite', 'Toque no coração para guardar os produtos na lista lateral.'],
        ['03', 'Consulte', 'Envie sua seleção pelo WhatsApp e combine os detalhes com a loja.']
      ].map(([numero, titulo, texto]) =>
        el(
          'article',
          {},
          el('span', { class: 'step-number', text: numero }),
          el('h2', { text: titulo }),
          el('p', { text: texto })
        )
      )
    ),
    el(
      'section',
      { class: 'faq-list' },
      el('h2', { text: 'O que você gostaria de saber?' }),
      duvidas.map(([pergunta, resposta]) =>
        el('details', {}, el('summary', {}, pergunta, icone('plus')), el('p', { text: resposta }))
      )
    ),
    link('Fale com a Happy Kids', criarUrlWhatsApp(), 'button button-primary external-link')
  );
}

function paginaNaoEncontrada() {
  return el(
    'div',
    { class: 'container page' },
    cabecalho(null, 'Página não encontrada'),
    estadoVazio('Volte ao catálogo', 'Veja os produtos disponíveis na Happy Kids.')
  );
}

async function mostrarPagina() {
  const ticket = ++revisao;
  const { pagina, parametros } = caminhoAtual();
  const chave = location.hash || '#/';
  const posicaoDesejada = posicoes.get(chave) || 0;
  const irAosProdutos = destinoDeRolagem === chave;
  destinoDeRolagem = '';
  restaurandoPosicao = true;
  rotaAtual = chave;
  document.querySelectorAll('dialog[open]').forEach((dialog) => dialog.close());
  document.getElementById('menu-categorias').open = false;
  document.querySelectorAll('[data-nav]').forEach((item) => {
    const ativo =
      item.dataset.nav ===
      (pagina.startsWith('produto/')
        ? 'catalogo'
        : pagina === 'favoritos'
          ? 'inicio'
          : pagina || 'inicio');
    if (ativo) item.setAttribute('aria-current', 'page');
    else item.removeAttribute('aria-current');
  });
  document.getElementById('termo-busca').value = parametros.get('busca') || '';
  main.replaceChildren(carregando());
  try {
    let conteudo;
    if (!pagina || pagina === 'favoritos') conteudo = await paginaInicio();
    else if (pagina === 'catalogo') conteudo = await paginaCatalogo(parametros, chave);
    else if (pagina.startsWith('produto/')) {
      let codigo;
      try {
        codigo = decodeURIComponent(pagina.slice(8));
      } catch {
        codigo = '';
      }
      conteudo = await paginaProduto(codigo);
    } else if (pagina === 'lojas') conteudo = paginaLojas();
    else if (pagina === 'ajuda') conteudo = paginaAjuda();
    else conteudo = paginaNaoEncontrada();
    if (ticket !== revisao) return;
    main.replaceChildren(conteudo);
    configurarLinksWhatsApp(main);
    main.querySelectorAll('.external-link').forEach((item) => {
      item.target = '_blank';
      item.rel = 'noopener noreferrer';
    });
    atualizarFavoritos();
    const titulo = main.querySelector('h1')?.innerText.replace(/\s+/g, ' ').trim() || 'Happy Kids';
    document.title = titulo + ' · Happy Kids';
    document.getElementById('status-pagina').textContent = titulo;
  } catch (erro) {
    if (ticket !== revisao) return;
    console.error('Falha ao carregar a página da prévia.', erro);
    const tentar = el('button', {
      type: 'button',
      class: 'button button-primary',
      text: 'Tentar novamente',
      onclick: mostrarPagina
    });
    main.replaceChildren(
      el(
        'div',
        { class: 'container page' },
        cabecalho(
          null,
          'Não foi possível carregar os produtos.',
          'Confira sua conexão e tente novamente. Você também pode conversar com a loja.'
        ),
        el(
          'div',
          { class: 'error-actions' },
          tentar,
          link('Conversar com a loja', criarUrlWhatsApp(), 'button button-outline external-link')
        )
      )
    );
  }
  if (ticket !== revisao) return;
  requestAnimationFrame(() => {
    if (ticket !== revisao) return;
    if (irAosProdutos && document.getElementById('resultados-catalogo')) rolarParaProdutos();
    else {
      window.scrollTo({ top: posicaoDesejada, behavior: 'instant' });
      main.focus({ preventScroll: true });
    }
    if (pagina === 'favoritos') abrirFavoritos();
    requestAnimationFrame(() => {
      if (ticket === revisao) restaurandoPosicao = false;
    });
  });
}

function atualizarGaleria() {
  const { imagens, indice, nome } = galeriaAtual;
  if (!imagens.length) return;
  const imagem = document.getElementById('imagem-ampliada');
  imagem.src = imagens[indice];
  imagem.alt = nome + ', foto ' + (indice + 1) + ' de ' + imagens.length;
  document.getElementById('contador-galeria').textContent = indice + 1 + ' de ' + imagens.length;
  document.getElementById('imagem-anterior').hidden = imagens.length < 2;
  document.getElementById('imagem-seguinte').hidden = imagens.length < 2;
}

function navegarGaleria(direcao) {
  const { imagens } = galeriaAtual;
  if (imagens.length < 2) return;
  galeriaAtual.indice = (galeriaAtual.indice + direcao + imagens.length) % imagens.length;
  atualizarGaleria();
  galeriaAtual.aoTrocarImagem?.(galeriaAtual.indice);
}

document
  .getElementById('atalhos-categorias')
  .append(...CATEGORIAS.map((categoria) => categoriaLink(categoria)));
montarMenuMobile();
configurarLinksWhatsApp();
atualizarFavoritos();
document.getElementById('abrir-menu').addEventListener('click', () => abrirPainel('painel-menu'));
document.querySelectorAll('.drawer').forEach((painel) => {
  painel
    .querySelectorAll('[data-fechar-painel]')
    .forEach((botao) => botao.addEventListener('click', () => painel.close()));
  painel.addEventListener('click', (evento) => {
    if (evento.target === painel) painel.close();
  });
});
document.getElementById('painel-favoritos').addEventListener('close', () => {
  if (caminhoAtual().pagina !== 'favoritos') return;
  history.replaceState(history.state, '', rota());
  rotaAtual = '#/';
  document.querySelector('[data-nav="inicio"]').setAttribute('aria-current', 'page');
});
const header = document.querySelector('.site-header');
const abrirBuscaHeader = document.getElementById('abrir-busca-header');
function fecharBuscaHeader() {
  delete header.dataset.buscaAberta;
  abrirBuscaHeader.setAttribute('aria-expanded', 'false');
  abrirBuscaHeader.setAttribute('aria-label', 'Abrir busca');
}
abrirBuscaHeader.addEventListener('click', () => {
  if (header.hasAttribute('data-busca-aberta')) {
    fecharBuscaHeader();
    return;
  }
  header.dataset.buscaAberta = '';
  abrirBuscaHeader.setAttribute('aria-expanded', 'true');
  abrirBuscaHeader.setAttribute('aria-label', 'Fechar busca');
  document.getElementById('termo-busca').focus();
});
document.getElementById('busca-header').addEventListener('keydown', (evento) => {
  if (evento.key !== 'Escape' || !header.hasAttribute('data-busca-aberta')) return;
  evento.preventDefault();
  fecharBuscaHeader();
  abrirBuscaHeader.focus();
});

const mensagensTopo = [...document.querySelectorAll('.top-message')];
const alternarMensagens = document.getElementById('alternar-mensagens');
let mensagemTopoAtual = 0;
let mensagensPausadas = false;
let temporizadorMensagens;
function atualizarRotacaoMensagens() {
  clearInterval(temporizadorMensagens);
  if (document.hidden || mensagensPausadas) return;
  temporizadorMensagens = setInterval(() => {
    mensagensTopo[mensagemTopoAtual].classList.remove('is-active');
    mensagemTopoAtual = (mensagemTopoAtual + 1) % mensagensTopo.length;
    mensagensTopo[mensagemTopoAtual].classList.add('is-active');
  }, 4000);
}
alternarMensagens.addEventListener('click', () => {
  mensagensPausadas = !mensagensPausadas;
  alternarMensagens.setAttribute(
    'aria-label',
    mensagensPausadas ? 'Retomar mensagens do topo' : 'Pausar mensagens do topo'
  );
  atualizarRotacaoMensagens();
});
document.addEventListener('visibilitychange', atualizarRotacaoMensagens);
atualizarRotacaoMensagens();

document.querySelectorAll('dialog').forEach((dialog) => {
  dialog.addEventListener('keydown', () => {
    dialog.dataset.movimentoInstantaneo = 'true';
  });
  dialog.addEventListener('cancel', () => {
    dialog.dataset.movimentoInstantaneo = 'true';
  });
});
const alturaHeader = new ResizeObserver(() => {
  document.documentElement.style.setProperty(
    '--altura-cabecalho',
    header.getBoundingClientRect().height + 'px'
  );
});
alturaHeader.observe(header);
document.querySelector('.skip-link').addEventListener('click', (evento) => {
  evento.preventDefault();
  main.focus();
  main.scrollIntoView({ block: 'start' });
});
document.getElementById('busca-header').addEventListener('submit', (evento) => {
  evento.preventDefault();
  const campo = document.getElementById('termo-busca');
  const termo = campo.value.trim();
  if (!termo) {
    campo.focus();
    return;
  }
  const atual = caminhoAtual();
  const filtros =
    atual.pagina === 'catalogo' ? parametrosFiltros(lerFiltros(atual.parametros)) : {};
  if (header.hasAttribute('data-busca-aberta')) {
    campo.blur();
    fecharBuscaHeader();
  }
  irParaCatalogo({ ...filtros, busca: termo });
});
document.addEventListener('click', (evento) => {
  if (evento.target.closest('[data-abrir-favoritos]')) {
    if (evento.ctrlKey || evento.metaKey || evento.shiftKey || evento.altKey) return;
    evento.preventDefault();
    abrirFavoritos();
    return;
  }
  if (evento.target.closest('[data-abrir-filtros]')) abrirFiltros();
  if (evento.target.closest('[data-abrir-aviso]')) abrirAviso();
  const navegar = evento.target.closest('a[href^="#/"]');
  if (navegar && !evento.ctrlKey && !evento.metaKey && !evento.shiftKey && !evento.altKey) {
    const destino = navegar.getAttribute('href');
    if (destino.startsWith('#/catalogo')) destinoDeRolagem = destino;
    fecharPaineis();
    if (destino === location.hash) {
      evento.preventDefault();
      destinoDeRolagem = '';
      if (destino.startsWith('#/catalogo')) requestAnimationFrame(rolarParaProdutos);
      else window.scrollTo({ top: 0, behavior: 'instant' });
    }
  }
  const favorito = evento.target.closest('[data-favorito]');
  if (favorito) alternar(favorito.dataset.favorito);
  const quantidade = evento.target.closest('[data-quantidade]');
  if (quantidade) {
    const produto = favoritos.listar().find((item) => item.codigo === quantidade.dataset.codigo);
    if (
      produto &&
      favoritos.quantidade(
        produto.codigo,
        produto.quantidade + Number(quantidade.dataset.quantidade)
      )
    )
      atualizarFavoritos();
    else notificar('Não foi possível atualizar a quantidade neste navegador.', 'erro');
  }
  const remover = evento.target.closest('[data-remover]');
  if (remover) {
    // É uma ação reversível: o coração permite guardar o brinquedo novamente.
    alternar(remover.dataset.remover);
  }
  if (!evento.target.closest('#menu-categorias'))
    document.getElementById('menu-categorias').open = false;
});
const aviso = document.getElementById('aviso-favoritos');
aviso
  .querySelectorAll('[data-fechar-aviso]')
  .forEach((botao) => botao.addEventListener('click', () => aviso.close()));
aviso.addEventListener('click', (evento) => {
  if (evento.target === aviso) aviso.close();
});
const zoom = document.getElementById('galeria-ampliada');
document.getElementById('fechar-galeria').addEventListener('click', () => zoom.close());
document.getElementById('imagem-anterior').addEventListener('click', () => navegarGaleria(-1));
document.getElementById('imagem-seguinte').addEventListener('click', () => navegarGaleria(1));
zoom.addEventListener('click', (evento) => {
  if (evento.target === zoom) zoom.close();
});
zoom.addEventListener('keydown', (evento) => {
  if (evento.key === 'ArrowLeft' || evento.key === 'ArrowRight') {
    evento.preventDefault();
    navegarGaleria(evento.key === 'ArrowLeft' ? -1 : 1);
  }
});
let toqueZoom;
zoom.addEventListener(
  'touchstart',
  (evento) => {
    if (evento.touches.length === 1)
      toqueZoom = { x: evento.touches[0].clientX, y: evento.touches[0].clientY };
  },
  { passive: true }
);
zoom.addEventListener(
  'touchend',
  (evento) => {
    if (!toqueZoom || evento.changedTouches.length !== 1) return;
    const dx = toqueZoom.x - evento.changedTouches[0].clientX;
    const dy = toqueZoom.y - evento.changedTouches[0].clientY;
    if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy)) navegarGaleria(dx > 0 ? 1 : -1);
    toqueZoom = null;
  },
  { passive: true }
);
window.addEventListener(
  'scroll',
  () => {
    if (rotaAtual && !restaurandoPosicao) posicoes.set(rotaAtual, scrollY);
  },
  { passive: true }
);
window.addEventListener('hashchange', mostrarPagina);
window.addEventListener('storage', (evento) => {
  if (evento.key?.startsWith('happyKidsNovoVisual'))
    notificar('Seus favoritos foram alterados em outra aba. Recarregue para atualizar.');
});

mostrarPagina();
if (favoritos.listar().length) {
  buscarProdutosPorCodigos(favoritos.listar().map((item) => item.codigo)).then((lista) => {
    registrar(lista);
    favoritos.atualizar(lista);
    atualizarFavoritos();
  });
}
