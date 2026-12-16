# Guia prático de manutenção

Este documento é o manual do dia a dia do Catálogo Happy Kids. Para entender os fluxos internos e os contratos completos, consulte [ARQUITETURA.md](ARQUITETURA.md).

## 1. Mapa rápido: onde alterar cada coisa

| Quero alterar...                                        | Arquivo ou local principal                                |
| ------------------------------------------------------- | --------------------------------------------------------- |
| Estrutura, textos fixos, categorias ou opções do filtro | `index.html`                                              |
| Cores e medidas reutilizadas                            | `css/root.css`                                            |
| Cards e grade do catálogo                               | `css/produtos.css` e `js/ui.js`                           |
| Aparência do carrossel                                  | `css/mais-vendidos.css`                                   |
| Tempo e movimento do carrossel                          | `js/carrossel.js`                                         |
| Consultas e filtros do Supabase                         | `js/api.js`                                               |
| Validação dos dados recebidos                           | `js/domain.js`                                            |
| Estado e paginação do catálogo                          | `js/catalogo.js`                                          |
| Eventos e ligação entre os módulos                      | `js/coordenador.js`                                       |
| Favoritos salvos no navegador                           | `js/storage.js`                                           |
| Aviso inicial e explicação dos favoritos                | `js/aviso-favoritos.js` e `css/dialog-favorite.css`       |
| Abertura e fechamento de dialogs                        | `js/modais.js`                                            |
| Galeria e gestos das imagens                            | `js/ui.js`, `js/gestos.js` e `js/visualizador-imagens.js` |
| Telefones, Supabase ou bucket                           | `js/config.js`                                            |
| Mensagem enviada ao WhatsApp                            | `js/whatsapp.js`                                          |
| Mensagens rotativas do topo                             | `js/banner.js`                                            |
| Logo, fundo ou favicon                                  | pasta `imagens/`                                          |
| Página independente “Voltaremos em breve”               | pasta `moment/`                                           |

## 2. Rodar e conferir o projeto

### Primeira preparação

Com Node.js instalado, execute uma vez:

```powershell
npm install
```

Isso instala somente a ferramenta de formatação. O site continua sendo HTML, CSS e JavaScript puro.

### Abrir localmente

Na raiz do projeto:

```powershell
py -m http.server 8000
```

Depois acesse <http://localhost:8000>. Use `Ctrl + C` no terminal para encerrar o servidor.

Não abra o arquivo com duplo clique. O protocolo `file://` pode impedir o carregamento correto dos módulos JavaScript.

### Verificações automáticas

```powershell
npm run format        # organiza os arquivos automaticamente
npm run format:check  # somente verifica a organização
npm run check         # procura erros de sintaxe no JavaScript
npm test              # testa validação, favoritos e funções puras
```

Antes de publicar, execute os quatro comandos e faça os testes manuais de [ARQUITETURA.md](ARQUITETURA.md#7-matriz-de-regressão).

## 3. Cadastrar ou editar um produto

Faça a alteração na tabela `produtos` do Supabase. Confira estes pontos:

1. `codigo` é único, tem no máximo 64 caracteres e não contém espaço, barra ou acento.
2. `nome` está preenchido.
3. `preco` é um número maior ou igual a zero.
4. `estoque` está como `true` para o produto aparecer.
5. `descricao`, `marca`, `genero`, `categoria` e `subcategorias` usam os valores comerciais adotados. A lista de subcategorias pode ficar vazia.
6. `busca_normalizada` contém o conteúdo pesquisável em minúsculas, sem acentos e com as palavras delimitadas por espaços.
7. `destaque` possui a prioridade desejada ou está vazio.
8. `mais_vendido` está marcado somente quando o produto deve aparecer no carrossel.

Exemplo de conteúdo de `busca_normalizada`:

```json
" bicicleta infantil bike aro passeio menina rosa presente "
```

A busca exige que todas as palavras digitadas ocorram no conteúdo pesquisável, delimitadas por espaços. Confira também os espaços no início e no fim do campo. Inclua sinônimos úteis. A preparação dessa coluna no banco não está versionada neste repositório; não altere seu preenchimento ou eventuais campos auxiliares sem conferir a configuração do Supabase.

### Como funciona a ordem

O catálogo usa esta regra:

1. menor valor de `destaque` primeiro;
2. valores vazios de `destaque` no final;
3. em caso de empate, menor `codigo` primeiro.

O carrossel Mais vendidos usa `codigo` em ordem decrescente e até dez produtos com `estoque = true` e `mais_vendido = true`.

## 4. Adicionar imagens de produto

No bucket público configurado em `js/config.js`, envie arquivos WebP usando exatamente o `codigo` do banco:

```text
ABC_123_1.webp
ABC_123_2.webp
ABC_123_3.webp
```

- `_1` é a imagem principal e deve existir.
- `_2` e `_3` são opcionais.
- Use letras maiúsculas e minúsculas exatamente como aparecem no código.
- Não use espaços antes ou depois do nome.
- Substituir um arquivo mantendo o mesmo nome pode exigir limpar o cache do navegador ou do CDN para enxergar a versão nova.

Teste o card e abra o modal após o upload. Uma miniatura opcional que não carrega é removida da tela e também fica fora dos gestos e do visualizador ampliado.

No modal do produto, uma orientação textual discreta indica que clicar ou tocar na imagem principal abre a galeria em tela cheia. Ela oferece:

- interface limpa, sem cabeçalho sobre a fotografia;
- botões laterais e teclas `←`/`→` no computador;
- gesto horizontal no celular;
- fechamento pelo botão `X`, pela tecla `Esc` ou por um clique na área escura ao redor da imagem;
- contador da imagem atual;
- sincronização com a imagem selecionada no modal do produto.

Quando existir apenas a imagem `_1`, as setas e a instrução de navegação ficam ocultas. Depois de alterar esta área, teste produtos com uma, duas e três imagens, além de um produto sem `_2` ou sem `_3`.

## 5. Controlar o carrossel Mais vendidos

Para adicionar um produto:

1. Abra o registro no Supabase.
2. Confirme `estoque = true`.
3. Defina `mais_vendido = true`.
4. Recarregue o site.

Para retirar, defina `mais_vendido = false`. Não apague o produto.

O carrossel:

- busca no máximo dez itens;
- avança automaticamente a cada 3 segundos;
- pausa no hover somente em computadores com mouse;
- continua automático no celular;
- não usa botão de pausar;
- respeita a preferência de movimento reduzido do sistema;
- fica oculto quando não há itens válidos.

Para alterar os 3 segundos, mude `INTERVALO_AUTOMATICO` em `js/carrossel.js`. O valor é dado em milissegundos: `3000` equivale a 3 segundos.

## 6. Alterar busca, filtros e categorias

### Busca

A consulta está em `buscarProdutosPorNome`, dentro de `js/api.js`, e pesquisa a coluna `busca_normalizada`. O texto digitado é convertido para minúsculas, sem acentos; pontuação e curingas fornecidos pelo usuário viram separadores. Cada palavra é pesquisada entre espaços, e uma entrada sem palavras não consulta o banco.

### Filtro mágico

O Filtro Mágico está preservado para uso futuro; seu acesso continua oculto pela regra `display: none` de `.cta`, em `css/cta.css`. O formulário `#form-filtro-magico` permanece em `index.html`. Os valores enviados precisam combinar com o banco:

- `genero`: atualmente `ambos`, `menino` ou `menina`;
- `marca`: comparação exata, inclusive espaços;
- `idade`: valor numérico comparado com `idade_recomendada` usando `<=`.

Se adicionar uma marca ao HTML, use em `value` exatamente o conteúdo existente na coluna `marca`.

### Categorias

As categorias e subcategorias ficam na lista `.lista-modal-categoria` em `index.html`. Os valores de `data-categoria` e `data-subcategoria` devem corresponder exatamente aos valores salvos no banco. Abrir uma categoria não consulta produtos. `Ver todos` consulta apenas a categoria e inclui produtos com `subcategorias` vazia; escolher uma subcategoria filtra também pela presença dela no array.

Ao abrir uma categoria fora da área visível, o menu ajusta a rolagem interna para mostrar seu título e as primeiras opções. Listas maiores continuam acessíveis por rolagem, com cabeçalho e rodapé fixos. Preserve `min-height: 0` em `.corpo-menu-scroll` para que a lista caiba na altura disponível.

Ao renomear uma categoria ou subcategoria, atualize também os produtos no Supabase. Caso contrário, a opção poderá ficar sem resultados.

## 7. Alterar telefones e mensagens do WhatsApp

Os números públicos ficam somente em `NUMEROS_WHATSAPP`, dentro de `js/config.js`:

```js
export const NUMEROS_WHATSAPP = Object.freeze({
  principal: '558130463443',
  filialGaranhuns: '5587991384045'
});
```

Use somente números, com código do país e DDD. Não inclua `+`, espaço, hífen ou parênteses.

- Links comuns usam atributos `data-whatsapp` no HTML.
- Mensagens fixas podem usar `data-whatsapp-mensagem`.
- A mensagem dos favoritos é criada por `montarMensagemOrcamento` em `js/whatsapp.js`.

Depois de qualquer alteração, teste o link em um celular e confirme o destinatário antes de publicar.

## 8. Trabalhar com favoritos

Os favoritos ficam no `localStorage` do navegador, na chave `happyKidsFavoritos`. Não existe conta de cliente nem sincronização entre aparelhos.

Para limpar somente os favoritos durante um teste, abra o DevTools do navegador e execute no Console:

```js
localStorage.removeItem('happyKidsFavoritos');
location.reload();
```

O código aceita quantidade de 1 a 99. Na abertura da loja, ele consulta novamente os produtos favoritados para atualizar preço e outros dados públicos sem apagar a quantidade escolhida.

### Aviso na primeira adição

O aviso aparece depois da primeira adição bem-sucedida aos favoritos, tanto pelo coração do card quanto pelos detalhes do produto. Ao fechar por **Entendi**, pelo **X**, por Escape ou pelo fundo, a lista de favoritos é aberta normalmente. O aviso não aparece ao entrar no site, abrir detalhes, remover um favorito ou somente abrir a lista.

- Texto e estrutura: `#modal-aviso-favoritos` no `index.html`.
- Aparência: regras `.dialog-aviso-favoritos` em `css/dialog-favorite.css`.
- Registro de exibição: `js/aviso-favoritos.js`, na chave `happyKidsAvisoFavoritosVisto` do `localStorage`.
- Momento de exibição: função `abrirFavoritosAposAdicionar` em `js/coordenador.js`.

O aviso é mostrado para todos, sem tentar detectar navegação anônima. Não se repete enquanto o registro estiver salvo. Se esse registro não puder ser salvo, o controle em memória evita repetições na mesma página. Uma nova sessão anônima ou a exclusão dos dados do site permite que apareça novamente.

O botão **Como seus favoritos são salvos**, no cabeçalho da lista, reabre o mesmo aviso a qualquer momento, inclusive com a lista vazia. A lista permanece aberta sob o aviso; ao fechar a explicação, o foco retorna ao botão, mantendo os itens, as quantidades e a rolagem. Consultar o aviso por esse botão também registra que ele já foi visto, evitando uma exibição automática repetida na próxima adição.

Para testar o aviso de novo sem apagar os favoritos:

```js
localStorage.removeItem('happyKidsAvisoFavoritosVisto');
location.reload();
```

## 9. Solução de problemas

### A loja inteira não carrega

1. Abra o DevTools com `F12` e consulte a aba **Console**.
2. Confirme se está usando `http://localhost` ou uma hospedagem HTTPS, nunca `file://`.
3. Verifique a URL e a chave publishable em `js/config.js`.
4. No Supabase, confirme se a tabela existe e se RLS permite o `SELECT` público esperado.
5. Execute `npm run check` para encontrar erro de sintaxe.

### O carrossel não aparece

1. Confirme que existe ao menos um registro com `estoque = true` e `mais_vendido = true`.
2. Confira se a coluna se chama exatamente `mais_vendido` e é booleana.
3. Veja no Console se aparece `Falha ao carregar mais vendidos`.
4. Se a consulta falhar, o catálogo principal continua carregando de propósito.

### Um produto não aparece no catálogo

1. Confirme `estoque = true`.
2. Confira se `codigo` e `preco` são válidos; itens inválidos são descartados.
3. Verifique a policy de leitura no Supabase.
4. Se estiver em busca ou filtro, clique em **Ver catálogo completo**.

### A busca não encontra um produto

1. Verifique se `busca_normalizada` está preenchida, sem acentos e com espaços delimitando as palavras.
2. Inclua no campo a palavra que o cliente está digitando.
3. Confirme que a policy permite ler o registro.
4. Recarregue e teste novamente.

### A imagem não aparece

1. Compare o `codigo` do produto com o nome do arquivo, caractere por caractere.
2. Confirme o sufixo `_1.webp`, `_2.webp` ou `_3.webp`.
3. Verifique se o arquivo foi enviado ao bucket configurado.
4. Abra a URL do arquivo em uma aba anônima para testar a leitura pública.
5. Limpe o cache se a imagem foi substituída recentemente.

### Favoritos somem ou não salvam

O navegador pode bloquear ou limpar o `localStorage` em modo privado, por política de privacidade ou por falta de espaço. O site desfaz a alteração quando não consegue persistir e mostra um aviso ao usuário.

### O WhatsApp abre o número errado

Revise `NUMEROS_WHATSAPP` e o atributo `data-whatsapp` do link. A chave do HTML deve existir no objeto de configuração.

## 10. Checklist de uma alteração segura

- [ ] Fiz a mudança no arquivo responsável, sem duplicar a mesma regra.
- [ ] Não adicionei senha, chave secret ou `service_role`.
- [ ] Mantive IDs e classes usados pelo JavaScript e CSS.
- [ ] Atualizei a documentação quando alterei comportamento ou dados.
- [ ] Executei `npm run format`.
- [ ] Executei `npm run check`.
- [ ] Executei `npm test`.
- [ ] Testei a área alterada em desktop e celular.
- [ ] Testei teclado e movimento reduzido quando a mudança envolve interação.
- [ ] Confirmei RLS e Storage quando a mudança envolve Supabase.

## 11. Melhorias futuras já identificadas

- Versionar schema, índices e policies do Supabase por migrations.
- Trocar o texto livre de categoria por um identificador estável.
- Ampliar os testes automatizados para os componentes do DOM e para o controlador do catálogo.
- Adicionar validação automatizada do HTML e do CSS no fluxo de publicação.

Essa lista é um backlog, não significa que o funcionamento atual esteja quebrado. Priorize as melhorias conforme a necessidade comercial e teste uma mudança por vez.
