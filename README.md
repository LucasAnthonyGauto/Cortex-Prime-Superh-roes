# Cortex Prime Superhéroes

Hoja de personaje local y editable para una campaña de superhéroes/shōnen basada en Cortex Prime. Incluye estadísticas, poderes, competencias, valores y motivaciones, y notas libres.

## Requisitos

- Node.js 24 recomendado
- npm 10 o superior

## Comandos

```bash
npm install
npm run dev
npm test
npm run build
npm run preview
```

## Datos locales

La ficha abre en modo lectura. El único lápiz activa la edición y abre la cabecera con **Importar JSON**, **Exportar JSON** y **Cerrar**. Al tocar **Cerrar**, se guardan los cambios y la ficha vuelve al modo lectura. En escritorio, el lápiz queda fuera de la hoja y en móvil está dentro de la esquina superior derecha del panel del personaje.
El valor actual de Vida, Físico y Mental se ajusta directamente desde las barras. Para cambiar el máximo de Vida, activá el modo edición.

En modo edición podés cargar un retrato JPG, PNG o WebP. La app lo recorta a un cuadrado y lo reduce antes de guardarlo en el navegador. También queda incluido en la copia JSON.

En **Notas**, al final de la ficha, podés agregar textos libres con título, por ejemplo para escribir motivaciones. Se guardan automáticamente en el navegador y se incluyen en la copia JSON.

La ficha se guarda automáticamente en `localStorage` después de cada cambio. La exportación JSON usa `schemaVersion: 2` y la importación también admite fichas de la versión 1. Al abrir una ficha anterior, se conserva su máximo de Vida como valor editable. La importación valida la estructura, los dados y los límites de los recursos antes de reemplazar el estado actual.

No hay backend, telemetría, fuentes, imágenes ni APIs externas. Después de cargar los archivos locales del build, la aplicación puede usarse sin conexión.

## GitHub Pages

El workflow `.github/workflows/pages.yml` ejecuta las pruebas y publica `dist/` con cada push a `main`. Para habilitarlo, usá un repositorio público en GitHub Free y elegí **GitHub Actions** en **Settings → Pages → Source**. Si el primer push ocurrió antes de activar Pages, ejecutá **Publicar en GitHub Pages** desde la pestaña **Actions**.

El build usa rutas relativas, así que funciona bajo el subdirectorio del repositorio. Para trasladar una ficha de localhost a GitHub Pages, exportala e importala en la nueva dirección.

## Verificación manual sugerida

1. Comprobar que una ficha nueva muestra Vida 4/4. Cambiar el segundo número a 7 y presionar Enter. La barra muestra siete segmentos y Vida 4/7.
2. Bajar Vida actual a 3 y comprobar que los cambios de Fuerza y Resistencia mantienen Vida en 3/7. Subir el segundo número a 9 y comprobar que queda en 3/9.
3. Agregar, editar, contraer y eliminar un poder; confirmar que se solicita confirmación si tiene contenido.
4. Agregar y eliminar una competencia.
5. Editar los seis valores y las 17 estadísticas, recargar y comprobar la persistencia.
6. Exportar la ficha, modificarla y volver a importar el archivo original.
7. Intentar importar un JSON inválido y comprobar que la ficha abierta no cambia.
8. Revisar el diseño sin desplazamiento horizontal en escritorio, tablet y móvil.
