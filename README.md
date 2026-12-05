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

La ficha local puede usarse sin conexión después de cargar la app. El modo en línea usa Supabase y requiere conexión y una cuenta habilitada para la campaña.

## Campaña en línea

Los jugadores abren la ficha normal y la editan sin cuenta ni contraseña. El menú izquierdo **Mis personajes** permite crear o abrir hasta diez personajes por navegador. La ficha que existía antes sigue en la primera posición. El navegador guarda una copia local y sincroniza con la campaña al editar. Si la conexión falla, la edición queda local y se vuelve a intentar al recuperar conexión o al recargar. Se usa una sesión anónima vinculada al navegador. Borrar los datos del sitio o cambiar de navegador pierde el acceso de edición a la copia anterior.

El panel de administración se abre agregando `?admin=1` a la URL de la ficha e ingresando con una cuenta de administrador. Los jugadores no tienen acceso a las fichas ajenas. Una ficha existente en el navegador se sincroniza cuando se vuelve a editar.

El panel también admite cuentas que ya se hayan habilitado manualmente y sus fichas adicionales. Esas fichas se guardan al cerrar la edición o al tocar **Guardar en línea** para los cambios directos de las barras.

El proyecto usa la clave publicable de Supabase. Podés reemplazar el proyecto del build con `VITE_SUPABASE_URL` y `VITE_SUPABASE_PUBLISHABLE_KEY`. La contraseña de la base y las claves secretas quedan fuera del frontend y del repositorio.

En un proyecto nuevo, aplicá las migraciones en `supabase/migrations/` en orden y habilitá **Allow anonymous sign-ins** en Supabase Auth. Las fichas siguen cerradas a visitantes sin sesión y a cuentas sin membresía. El servidor acepta hasta diez fichas por sesión de navegador. Admin puede consultar todas las fichas y solo editar las propias.

Para habilitar cuentas sin depender del envío de correos de Supabase, crealas desde **Authentication → Users → Add user** con correo confirmado y una contraseña única inicial. Compartí esa contraseña por un medio privado. Supabase Auth y la membresía del juego son independientes de la sesión del dashboard. Una vez creada la cuenta, en SQL Editor asignale un rol usando su UUID:

```sql
insert into public.campaign_members (user_id, role)
values ('UUID_DE_LA_CUENTA', 'admin');
```

Usá `player` para jugadores. Otorgá `admin` únicamente a quien deba leer todas las fichas. Hasta que exista esa membresía, el ingreso a la campaña queda bloqueado para esa cuenta.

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
