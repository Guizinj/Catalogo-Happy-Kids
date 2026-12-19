import('./app.js').catch((erro) => {
  console.error('Não foi possível iniciar a prévia.', erro);
  const aviso = document.createElement('section');
  aviso.className = 'container initial-loading';
  const titulo = document.createElement('h1');
  titulo.textContent = 'Não foi possível carregar o catálogo';
  const texto = document.createElement('p');
  texto.textContent =
    'Não foi possível carregar o catálogo. Confira sua conexão e recarregue a página.';
  const botao = document.createElement('button');
  botao.type = 'button';
  botao.className = 'button button-primary';
  botao.textContent = 'Recarregar catálogo';
  botao.addEventListener('click', () => location.reload());
  aviso.append(titulo, texto, botao);
  document.getElementById('conteudo').replaceChildren(aviso);
});
