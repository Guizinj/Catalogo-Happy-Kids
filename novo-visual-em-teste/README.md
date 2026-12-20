# Novo visual · em teste

Versão paralela da Happy Kids para avaliar apresentação e navegação. O catálogo atual, a página de manutenção e a pasta de deploy continuam separados desta prévia.

## Abrir

Sirva a **raiz do projeto** por HTTP, como já é feito com o catálogo atual. No Live Server do VS Code, abra:

```text
/novo-visual-em-teste/
```

Não abra o HTML diretamente por `file://`: a prévia usa módulos JavaScript.

## O que está funcionando

- Cabeçalho próximo ao catálogo original: faixa laranja com as três mensagens da loja, logo em destaque e ícones laranja. No celular, a lupa abre e recolhe a busca; no desktop, o campo permanece disponível. As mensagens alternam a cada quatro segundos, podem ser pausadas tocando na faixa e respeitam movimento reduzido. O acesso ao catálogo atual fica no rodapé.
- Menu lateral no celular: tocar na categoria expande suas subcategorias e o acesso “Ver todos”.
- Início inspirado na organização da Toymania, mantendo a paleta laranja e as artes originais da Happy Kids: banner junto ao cabeçalho, horizontal no desktop e três artes no celular, com setas, deslize e indicadores sobre a imagem. Categorias em uma faixa horizontal no celular. A vitrine permite selecionar categorias presentes nos produtos exibidos; “Ver todos” abre o catálogo completo com a mesma seleção. Depois dos mais vendidos, “Mais brinquedos” mostra até oito outros produtos disponíveis, sem repetir a vitrine anterior, com acesso ao catálogo completo. Os produtos e preços vêm do catálogo real, sem promoções inventadas.
- Catálogo com filtros combinados de busca, categoria, subcategoria e idade, além de ordenação e paginação. A seleção de mais vendidos vem dos atalhos da loja, sem opção adicional no formulário de filtros.
- Página própria do brinquedo, com fotos, ampliação, preço, consulta no WhatsApp e produtos relacionados da mesma categoria.
- Navegação por endereços `#/`, com Voltar e Avançar do navegador e restauração da seleção e da rolagem do catálogo.
- Painel lateral de favoritos com resumo compacto por produto e detalhes expansíveis para editar quantidades, remover ou acessar o produto. Total estimado e consulta da seleção no WhatsApp sempre disponíveis.
- Páginas de lojas e ajuda.
- Aviso de favoritos na primeira adição e acesso manual pela lista.

Favoritar mantém o cliente na página atual. Menu, filtros no celular e favoritos usam painéis laterais; aviso e ampliação de fotografias usam dialogs próprios.

As animações usam tempos centralizados em `css/visual.css`: 500 ms nos painéis, 350 ms nos dialogs e 400 ms nas notificações. O toque responde em 160 ms, sem atrasar a ação. A navegação por teclado abre e fecha os painéis imediatamente; a preferência por movimento reduzido substitui os deslocamentos por uma breve mudança de opacidade. Efeitos de hover ficam restritos a dispositivos com mouse.

Os filtros são aplicados no banco antes da paginação. As opções de idade indicam “Até 3 anos”, por exemplo: incluem indicações menores ou iguais à idade escolhida. Enquanto houver outra página, a contagem apresenta um mínimo, como “20+ produtos encontrados”. Selecionar uma categoria ou aplicar filtros direciona a rolagem para os resultados, abaixo do cabeçalho fixo.

## Dados e isolamento

### Cores da interface

A tipografia principal é Fredoka, com pesos 500 e 600 nos títulos, menus, categorias, botões, nomes e preços dos produtos. Nunito fica nos textos longos, informações de atendimento e formulários. As fontes são compartilhadas entre todas as páginas da prévia.

A paleta fica centralizada em `css/visual.css`. Início, catálogo, produto, relacionados, lojas, ajuda, menu, filtros, favoritos, aviso e galeria seguem as mesmas cores e estados de interação.

O laranja principal é `#f66a09`, o mesmo do catálogo original. Faixa do topo, botões, seleções, preços e links laranja usam essa referência; hover, bordas e foco derivam dela.

| Uso                                                        | Direção                                               |
| ---------------------------------------------------------- | ----------------------------------------------------- |
| Botões principais, preços, seleção ativa e foco de teclado | Laranja nas ações e nos detalhes da marca.            |
| Títulos, menus, textos e controles utilitários             | Neutros, sem transformar toda a interface em laranja. |
| Links “Ver detalhes”                                       | O mesmo laranja no início, catálogo e relacionados.   |
| Links secundários, informações e atendimento               | Turquesa ou verde como apoio.                         |
| Favoritos marcados e ícone do aviso                        | Rosa da marca.                                        |
| Confirmações e mensagens de sucesso                        | Verde.                                                |
| Categorias e detalhes da marca                             | Laranja, rosa, verde, turquesa e amarelo suave.       |
| Fundos e divisórias                                        | Neutros suaves, preservando a leitura.                |
| Botões preenchidos e galeria escura                        | Ícones claros para manter o contraste.                |

“Ver detalhes” usa a mesma cor no início, catálogo e relacionados. Não crie novas cores locais para uma variante do mesmo componente.

As consultas, normalizações, imagens públicas e mensagens de WhatsApp reutilizam os módulos do projeto atual, por imports relativos a `../../js/`. A logo vem de `../imagens/`. A prévia precisa desses arquivos compartilhados; ela não deve ser publicada copiando apenas esta pasta.

Os dados do Supabase são apenas consultados. O módulo `js/catalogo.js` combina os filtros usando a seleção explícita de campos públicos do projeto. Não existem login, pedido, reserva nem alterações no banco.

As chaves locais são exclusivas desta versão:

- `happyKidsNovoVisualFavoritos`
- `happyKidsNovoVisualAvisoVisto`

Preços e quantidades continuam seguindo as regras existentes. As informações de entrega e pagamento são confirmadas com a loja.

## Conferir

Na raiz do projeto:

```powershell
npm.cmd run check:visual
npm.cmd run test:visual
```

O comando `deploy:prepare` continua gerando somente o catálogo atual; ele não inclui esta prévia.
