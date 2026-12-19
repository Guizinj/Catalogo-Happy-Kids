# Happy Kids — Catálogo Digital

Catálogo público de brinquedos da Happy Kids. O cliente pode navegar pelos produtos, pesquisar, aplicar filtros, guardar favoritos no navegador e enviar uma consulta de disponibilidade pelo WhatsApp.

## O que o projeto oferece

A versão paralela em [novo-visual-em-teste/](novo-visual-em-teste/README.md) explora uma nova apresentação com navegação por páginas. Ela compartilha os produtos e recursos públicos, usa favoritos próprios e fica fora do deploy do catálogo atual.

| Área                                                     | Uso                                                                                                                        |
| -------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------- |
| `index.html`, `css/`, `js/`, `imagens/`                  | Fontes do catálogo atual e recursos compartilhados pela prévia.                                                            |
| `novo-visual-em-teste/`                                  | Nova apresentação, com instruções e testes próprios.                                                                       |
| `moment/`                                                | Página independente “Voltaremos em breve”, mantida para uso futuro.                                                        |
| `deploy/`                                                | Pacote gerado do catálogo atual; atualize as fontes e rode `npm.cmd run deploy:prepare`, sem editar as cópias diretamente. |
| `tests/`, `scripts/`, `docs/` e arquivos de configuração | Testes, preparação do deploy e manutenção do projeto.                                                                      |

O Filtro Mágico permanece preservado com acesso oculto. Dependências de desenvolvimento e documentação não entram no pacote de deploy.

- Catálogo paginado de produtos em estoque, ordenado por `destaque` e `codigo`.
- Título contextual: **Destaques**, resultado da busca, resultado do filtro ou categoria escolhida.
- Busca por palavras na coluna `busca_normalizada`, com normalização de acentos e pontuação.
- Filtro de presentes por idade, gênero e marca, preservado para uso futuro com acesso oculto.
- Navegação por categorias comerciais e subcategorias em menu expansível.
- Banner horizontal de Dia das Crianças no desktop e carrossel de artes no celular, com navegação por toque e rotação automática.
- Carrossel horizontal de **Mais vendidos**, alimentado pela coluna booleana `mais_vendido`.
- Modal do produto com galeria de até três imagens e visualização ampliada em tela cheia.
- Favoritos persistidos no `localStorage`, com quantidade de 1 a 99.
- Aviso sobre navegação anônima na primeira adição aos favoritos, pelo card ou pelos detalhes.
- Total estimado e mensagem pronta para consultar a loja pelo WhatsApp.
- FAQ, localização das lojas e atalhos de atendimento.

O botão **Ver catálogo completo** começa oculto. Ele aparece somente depois de uma busca, filtro ou seleção de categoria, permitindo desfazer a consulta ativa.

O carrossel usa as artes de `imagens/destaque-1-hq.jpg` até `imagens/destaque-3-hq.jpg`. Ao trocar uma arte, atualize o arquivo exibido e o texto alternativo no `index.html`.

O banner do desktop usa `imagens/banner-desktop-hq.jpg`. Clique nele para ir ao catálogo. Ao trocar o banner, atualize o arquivo e seu texto alternativo no `index.html`.

## Tecnologias

- HTML semântico.
- CSS organizado por componente.
- JavaScript Vanilla com ES Modules.
- Supabase Database e Storage.
- Supabase JavaScript `2.111.0`, carregado por CDN.
- Node.js apenas para testes, validação de sintaxe e formatação.
- Prettier `3.6.2` como dependência de desenvolvimento.

Não existe compilação: a hospedagem entrega os arquivos estáticos diretamente ao navegador. Edite as fontes `index.html`, `css/`, `js/` e `imagens/` da raiz. O comando `deploy:prepare` copia esses arquivos para a pasta de publicação; a prévia visual permanece separada. Use Node.js 22 ou superior apenas para as ferramentas de desenvolvimento.

## Estrutura do projeto

```text
Catalogo Happy Kids/
├── index.html                   Página, seções e dialogs
├── imagens/                     Logo, fundo, favicon e outros assets locais
├── css/
│   ├── root.css                 Variáveis visuais
│   ├── base.css                 Regras globais e utilitários
│   ├── produtos.css             Cards e catálogo
│   ├── mais-vendidos.css        Carrossel horizontal
│   ├── destaques.css            Banner desktop e carrossel do celular
│   └── ...                      Estilos dos demais componentes
├── js/
│   ├── config.js                Supabase, bucket e telefones públicos
│   ├── domain.js                Validação e normalização dos dados
│   ├── api.js                   Consultas públicas ao Supabase
│   ├── catalogo.js              Estado, modos e paginação
│   ├── carrossel.js             Movimento do carrossel Mais vendidos
│   ├── destaques.js             Movimento do carrossel de artes
│   ├── storage.js               Favoritos no localStorage
│   ├── aviso-favoritos.js       Aviso inicial e explicação sobre os favoritos
│   ├── ui.js                    Renderização e feedback visual
│   ├── modais.js                Abertura e fechamento dos dialogs
│   ├── gestos.js                Gestos da galeria do produto
│   ├── visualizador-imagens.js  Galeria ampliada, setas e atalhos
│   ├── banner.js                Mensagens rotativas do topo
│   ├── whatsapp.js              Links e mensagem de consulta
│   └── coordenador.js           Inicialização e ligação dos fluxos
├── tests/domain.test.js         Testes das funções puras
├── moment/                     Página independente “Voltaremos em breve”
├── novo-visual-em-teste/        Nova apresentação, estilos, módulos e testes isolados
├── deploy/                     Pacote gerado para publicação do catálogo atual
├── scripts/preparar-deploy.js   Gera somente os arquivos públicos do catálogo
├── docs/ARQUITETURA.md          Contratos e funcionamento técnico
├── docs/GUIA-DE-MANUTENCAO.md   Receitas práticas e solução de problemas
├── .editorconfig                Recuo, UTF-8 e finais de linha nos editores
├── .prettierrc.json             Padrão automático de formatação
└── package.json                 Comandos de desenvolvimento
```

## Executar localmente

Os módulos JavaScript precisam de um servidor HTTP. Não abra o `index.html` diretamente com `file://`.

1. Entre na pasta do projeto.
2. Inicie um servidor local:

   ```powershell
   py -m http.server 8000
   ```

3. Abra <http://localhost:8000>.

A página usará o projeto Supabase configurado em `js/config.js`.

## Preparar o ambiente de desenvolvimento

Instale as ferramentas locais uma vez:

```powershell
npm install
```

Comandos disponíveis:

```powershell
npm run check         # valida a sintaxe de todos os módulos JavaScript
npm test              # executa os testes automatizados
npm run format        # organiza HTML, CSS, JS, JSON e Markdown
npm run format:check  # confere a formatação sem modificar arquivos
```

Se o PowerShell bloquear `npm.ps1`, use `npm.cmd`, por exemplo: `npm.cmd test`.

## Dados necessários no Supabase

A tabela pública `produtos` precisa manter estes campos:

| Campo               | Tipo esperado    | Uso no site                                 |
| ------------------- | ---------------- | ------------------------------------------- |
| `codigo`            | texto ou número  | Identificador e nome dos arquivos de imagem |
| `nome`              | texto            | Nome apresentado ao cliente                 |
| `preco`             | número           | Preço em reais                              |
| `descricao`         | texto            | Detalhes no modal                           |
| `estoque`           | booleano         | Somente `true` aparece no catálogo          |
| `destaque`          | número ou `null` | Prioridade crescente de exibição            |
| `idade_recomendada` | número ou `null` | Filtro por idade                            |
| `genero`            | texto            | Filtro de público                           |
| `marca`             | texto            | Filtro de marca                             |
| `categoria`         | texto            | Navegação por categoria                     |
| `subcategorias`     | lista de textos  | Filtro opcional dentro da categoria         |
| `busca_normalizada` | texto            | Palavras normalizadas pesquisadas pela API  |
| `mais_vendido`      | booleano         | Inclui o item no carrossel quando `true`    |

`busca_normalizada`, `subcategorias` e `mais_vendido` são usados como filtros da consulta, mas não são enviados para a interface. Consulte os detalhes e as regras de segurança em [docs/ARQUITETURA.md](docs/ARQUITETURA.md).

## Imagens dos produtos

O `codigo` deve ter de 1 a 64 caracteres e usar somente letras, números, hífen ou sublinhado. No bucket público configurado em `js/config.js`, use:

```text
{codigo}_1.webp   imagem principal, recomendada para todo produto
{codigo}_2.webp   imagem adicional opcional
{codigo}_3.webp   imagem adicional opcional
```

Exemplo para o produto `ABC_123`: `ABC_123_1.webp`, `ABC_123_2.webp` e `ABC_123_3.webp`.

Os assets institucionais permanecem em `imagens/`; eles não seguem a convenção do bucket.

No modal do produto, a imagem principal pode ser aberta em tela cheia. O visualizador permite navegar pelas imagens válidas usando botões laterais, teclas de direção ou gesto horizontal no celular.

## Configuração pública e segurança

`js/config.js` contém somente dados que precisam chegar ao navegador:

- URL do projeto Supabase.
- Chave publishable.
- URL pública do bucket de produtos.
- Telefones públicos usados nos links `wa.me`.

Nunca coloque `service_role`, senha de banco, token administrativo, chave secret ou webhook privado no repositório. Como o catálogo acessa o Supabase pelo navegador, RLS e as permissões do Storage são obrigatórias.

## Preparar a pasta de deploy

1. Instale as ferramentas com `npm ci` (ou `npm.cmd ci` no PowerShell).
2. Execute `npm run check` e `npm test` (ou `npm.cmd run check` e `npm.cmd test` no PowerShell).
3. Gere o pacote com `npm run deploy:prepare` (ou `npm.cmd run deploy:prepare` no PowerShell).

A pasta `deploy/` conterá somente:

```text
deploy/
├── index.html
├── sitemap.xml
├── css/
├── js/
└── imagens/
```

O comando apenas prepara arquivos locais; não publica nem altera os sites que estão no ar. A página “Voltaremos em breve”, em `moment/`, fica fora do pacote. Ela pode continuar no domínio próprio enquanto o catálogo é testado em outra hospedagem.

Para publicar o catálogo, use o **conteúdo de `deploy/`** como raiz pública da hospedagem. O `index.html` precisa ficar diretamente nessa raiz. Preserve os nomes e a estrutura das pastas. O pacote não inclui Git, dependências de desenvolvimento, testes, documentação nem configurações do editor.

Depois de alterar o catálogo, execute novamente `npm run deploy:prepare`. A pasta é recriada para eliminar arquivos antigos; edite sempre as fontes da raiz do projeto. `deploy/` é uma saída gerada e fica fora do Git e da formatação.

O título, a descrição e os dados estruturados `WebSite` estão no `<head>` de `index.html`. O `sitemap.xml` lista o endereço público do catálogo; atualize sua data `lastmod` quando publicar uma alteração relevante na página.

O servidor de produção não precisa executar Node.js, PHP ou um backend próprio. Ele precisa servir HTML, CSS, JavaScript (incluindo módulos ES) e imagens com os tipos MIME corretos. Os dados continuam sendo consultados no Supabase configurado em `js/config.js`; não são necessárias variáveis de ambiente para a configuração atual.

Confira o domínio publicado, pois DNS, HTTPS e cabeçalhos dependem da hospedagem. Os arquivos CSS e JS mantêm os nomes originais: configure revalidação de cache (por exemplo, `Cache-Control: no-cache`) para HTML, CSS e JS, evitando versões antigas após atualizações. A configuração desses cabeçalhos depende do servidor usado.

## Antes de publicar

- Execute `npm run format:check`, `npm run check` e `npm test`.
- Faça a matriz manual descrita em [docs/ARQUITETURA.md](docs/ARQUITETURA.md#7-matriz-de-regressão).
- Confirme RLS, policies do bucket e Security Advisor no Supabase.
- Publique por HTTPS e configure cabeçalhos de segurança na hospedagem.
- Teste imagens, busca, filtros, categorias, favoritos, lojas e WhatsApp em desktop e celular.

## Limitações conhecidas

- Os favoritos pertencem somente ao navegador e dispositivo atuais.
- O total é uma estimativa; o site não cria pedido nem reserva estoque.
- As categorias e subcategorias dependem dos valores comerciais exatos salvos no banco.
- A interface testa até três endereços de imagem e inclui na galeria somente os arquivos que carregarem corretamente.
- Policies, migrations do Supabase e configuração da hospedagem não ficam versionadas neste repositório.

## Documentação

- [Arquitetura e contratos técnicos](docs/ARQUITETURA.md)
- [Guia prático de manutenção](docs/GUIA-DE-MANUTENCAO.md)

Ao alterar contrato de dados, regra comercial, configuração ou fluxo da interface, atualize também a documentação correspondente.

## O que deve permanecer no projeto

| Parte                                                                                   | Finalidade                                                                                          |
| --------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------- |
| `index.html`, `css/`, `js/`, `imagens/` e `sitemap.xml`                                 | Catálogo público e recursos usados por ele                                                          |
| `moment/`                                                                               | Página de manutenção preservada para uso futuro, com recursos próprios para publicação independente |
| Filtro Mágico em `index.html`, `css/cta.css`, `css/dialog-magic.css` e módulos JS       | Recurso reservado; o acesso continua oculto em `.cta`                                               |
| `tests/`, `docs/`, `README.md`, `package.json` e `package-lock.json`                    | Verificação, manutenção e instalação reproduzível das ferramentas                                   |
| `.editorconfig`, `.gitattributes`, `.gitignore`, configurações do Prettier e `.vscode/` | Configurações do repositório e do ambiente local                                                    |

`node_modules/` é gerado pelo npm e contém a ferramenta de formatação instalada. Não faz parte do site publicado. Capturas, perfis de navegador, patches antigos e cópias temporárias de páginas não são necessários na pasta do projeto.
