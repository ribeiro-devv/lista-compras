import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    server: {
      deps: {
        // O Ionic publica "@ionic/core/components" como import de diretorio, que o
        // resolvedor ESM do Node recusa. Processando esses pacotes pelo Vite, quem
        // resolve o caminho e o Vite (que aceita o formato) em vez do Node.
        inline: [/@ionic\/angular/, /@ionic\/core/, /@stencil\/core/],
      },
    },
  },
});
