import { cp, lstat, mkdir, realpath, rm } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const raiz = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const destino = join(raiz, 'deploy');
const itensPublicos = ['index.html', 'sitemap.xml', 'css', 'js', 'imagens'];

// Confere as fontes antes de substituir uma versão anterior do pacote.
for (const item of itensPublicos) {
  const arquivo = await lstat(join(raiz, item));
  if (arquivo.isSymbolicLink()) {
    throw new Error('O pacote não aceita vínculos simbólicos: ' + item);
  }
}

let pastaAnterior;
try {
  pastaAnterior = await lstat(destino);
} catch (erro) {
  if (erro.code !== 'ENOENT') throw erro;
}

if (pastaAnterior) {
  const destinoEsperado = join(await realpath(raiz), 'deploy');
  if (
    !pastaAnterior.isDirectory() ||
    pastaAnterior.isSymbolicLink() ||
    (await realpath(destino)) !== destinoEsperado
  ) {
    throw new Error('A pasta deploy precisa ser um diretório local dentro do projeto.');
  }

  // Somente a saída gerada, com caminho conferido acima, pode ser removida.
  await rm(destino, { recursive: true });
}

await mkdir(destino);
for (const item of itensPublicos) {
  await cp(join(raiz, item), join(destino, item), { recursive: true });
}

console.log('Pacote do catálogo preparado em: ' + destino);
