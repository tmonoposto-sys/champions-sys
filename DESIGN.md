---
version: alpha
name: Monoposto Champions
description: Sistema visual oscuro de torre de tiempos para un campeonato de monoplazas.
colors:
  background: "#121212"
  surface: "#1F1F1F"
  surface-raised: "#292929"
  border: "#333333"
  on-surface: "#FAFAFA"
  on-surface-muted: "#999999"
  primary: "#FF0000"
  primary-strong: "#D60000"
  on-primary: "#FFFFFF"
  sector-best: "#A855F7"
  sector-faster: "#22C55E"
  sector-slower: "#FACC15"
  champion: "#D4AF37"
  on-data: "#121212"
typography:
  display:
    fontFamily: Titillium Web
    fontSize: 40px
    fontWeight: 900
    lineHeight: 1.1
  headline:
    fontFamily: Titillium Web
    fontSize: 24px
    fontWeight: 700
    lineHeight: 1.2
  title:
    fontFamily: Titillium Web
    fontSize: 18px
    fontWeight: 700
    lineHeight: 1.3
  body:
    fontFamily: Titillium Web
    fontSize: 16px
    fontWeight: 400
    lineHeight: 1.5
  label:
    fontFamily: Titillium Web
    fontSize: 13px
    fontWeight: 600
    lineHeight: 1.3
  timing:
    fontFamily: Titillium Web
    fontSize: 16px
    fontWeight: 600
    lineHeight: 1.2
    fontFeature: '"tnum"'
  plate-number:
    fontFamily: Titillium Web
    fontSize: 56px
    fontWeight: 900
    lineHeight: 1
rounded:
  none: 0px
  sm: 4px
  md: 6px
  lg: 8px
  full: 9999px
spacing:
  xs: 4px
  sm: 8px
  md: 16px
  lg: 24px
  xl: 32px
  xxl: 48px
components:
  page:
    backgroundColor: "{colors.background}"
    textColor: "{colors.on-surface}"
    typography: "{typography.body}"
  panel:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.on-surface}"
    rounded: "{rounded.lg}"
    padding: "{spacing.md}"
  tower-row:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.on-surface}"
    typography: "{typography.timing}"
    rounded: "{rounded.sm}"
    height: 48px
  button-primary:
    backgroundColor: "{colors.primary-strong}"
    textColor: "{colors.on-primary}"
    typography: "{typography.label}"
    rounded: "{rounded.md}"
    height: 44px
  button-secondary:
    backgroundColor: "{colors.surface-raised}"
    textColor: "{colors.on-surface}"
    typography: "{typography.label}"
    rounded: "{rounded.md}"
    height: 44px
  input:
    backgroundColor: "{colors.background}"
    textColor: "{colors.on-surface}"
    rounded: "{rounded.md}"
    height: 44px
  badge-double-points:
    backgroundColor: "{colors.primary-strong}"
    textColor: "{colors.on-primary}"
    typography: "{typography.label}"
    rounded: "{rounded.sm}"
  badge-champion:
    backgroundColor: "{colors.champion}"
    textColor: "{colors.on-data}"
    typography: "{typography.label}"
    rounded: "{rounded.sm}"
  sector-cell-best:
    backgroundColor: "{colors.sector-best}"
    textColor: "{colors.on-data}"
    typography: "{typography.timing}"
    rounded: "{rounded.sm}"
  sector-cell-faster:
    backgroundColor: "{colors.sector-faster}"
    textColor: "{colors.on-data}"
    typography: "{typography.timing}"
    rounded: "{rounded.sm}"
  sector-cell-slower:
    backgroundColor: "{colors.sector-slower}"
    textColor: "{colors.on-data}"
    typography: "{typography.timing}"
    rounded: "{rounded.sm}"
  number-plate:
    textColor: "{colors.on-surface}"
    typography: "{typography.plate-number}"
    rounded: "{rounded.lg}"
    size: 96px
---

# Monoposto Champions

## Overview

Aplicación web de un campeonato de monoplazas. La usan dos personas distintas:

- **Pilotos y seguidores** (sobre todo en el celular): miran la tabla, su posición, el calendario y se comparan con otros.
- **Administrador** (celular o escritorio): carga resultados y sectores, gestiona escuderías, pilotos y temporadas.

El referente es la **pantalla de tiempos de una carrera**: fondo oscuro, filas densas, cifras alineadas y color usado solo cuando dice algo. Dos elementos propios:

1. **Torre de tiempos:** filas compactas con posición, barra vertical del color de la escudería, dorsal, nombre y cifra a la derecha.
2. **Placa de dorsal:** el número del piloto, grande, sobre su color personal. Aparece en el registro, la ficha y los comparativos.

Es una evolución del estilo actual (`src/index.css`, `tailwind.config.ts`): se mantienen el fondo oscuro, el rojo y Titillium Web.

## Colors

| Token | Para qué |
|---|---|
| `background` | Fondo de la página y de los campos de formulario |
| `surface` | Paneles, filas, encabezado |
| `surface-raised` | Fila seleccionada o resaltada, botón secundario |
| `border` | Divisores de 1px |
| `on-surface` / `on-surface-muted` | Texto principal / secundario |
| `primary` | Marca, enlace activo, indicadores y foco. No como fondo de texto pequeño |
| `primary-strong` | Relleno de botones y del distintivo ×2 (contraste suficiente con blanco) |
| `sector-best` (morado) | Mejor sector de toda la sesión |
| `sector-faster` (verde) | El más rápido de dos pilotos comparados |
| `sector-slower` (amarillo) | El más lento de dos pilotos comparados |
| `champion` (oro) | Campeón, número 1 y líder actual (posición 1 y sus puntos) |

- Morado, verde y amarillo son **solo para tiempos**. No se usan en botones, estados ni adornos.
- El color de la escudería lo elige el admin: se usa en barras y puntos, nunca como color de texto.
- El color personal del piloto rellena su placa. El número va en blanco o en `on-data` según cuál contraste más.
- Ningún dato depende solo del color: cada celda de sector muestra además la diferencia (`+0.106`) o una etiqueta.

La app es oscura. El tema claro que existe en `index.css` queda fuera de este diseño.

## Typography

Una sola familia: **Titillium Web**.

- `display` para el título de página y el nombre del campeón; `headline` y `title` para secciones y paneles.
- `timing` para puntos y tiempos, siempre alineados a la derecha en columnas de ancho fijo. Formato de vuelta `1:28.453`, de sector `28.412`, de diferencia `+0.106`.
- `plate-number` solo en la placa de dorsal.
- Texto en frase normal (sin mayúsculas sostenidas en encabezados nuevos). Abreviaturas de tiempos (`S1`, `S2`, `S3`, `PTS`, `DNF`, `DSQ`) sí van en mayúscula.

## Layout

- Base de 4px; separaciones de `spacing`.
- Contenedor máximo de 1400px; margen lateral de 16px en celular.
- **Primero el celular** en las vistas públicas y el registro: una columna, controles de 44px o más.
- Escritorio: las tablas ocupan el ancho principal y los filtros quedan arriba, en una fila.
- Todo alineado a la izquierda salvo cifras (derecha) y la placa de dorsal (centrada en su caja).
- Navegación pública: Inicio, Pilotos, Constructores, Calendario, Premium, con el selector de temporada en el encabezado.
- Navegación admin: menú lateral en escritorio y barra inferior en celular.

```
┌ Monoposto Champions   [Temporada 1 ▾]        Inicio Pilotos … ┐
├───────────────────────────────────────────────────────────────┤
│ Pos │▌│ #  │ Piloto            │ Escudería        │      PTS  │
│  1  │▌│  7 │ J. Rojas          │ Cóndor           │      112  │
│  2  │▌│ 23 │ M. Duarte         │ Andes Racing     │       98  │
└───────────────────────────────────────────────────────────────┘
```

## Elevation & Depth

Plano. La jerarquía sale del tono (`background` → `surface` → `surface-raised`) y de divisores de 1px. Solo los diálogos y menús flotantes llevan sombra.

## Shapes

- 4px en filas, celdas y distintivos; 6px en botones y campos; 8px en paneles, diálogos y placa.
- `full` solo para puntos de color y el selector de color.

## Components

**Torre de tiempos.** Fila de 48px: posición, barra de 4px del color de la escudería, dorsal, nombre, escudería, cifras. Podio con la posición en un cuadro relleno. El líder no necesita más adorno.

**Placa de dorsal.** Cuadrado de 96px (48px en listas) relleno con el color del piloto, número centrado. El campeón con el número 1 lleva borde `champion`.

**Distintivo ×2.** `×2 puntos`, junto al nombre del Gran Premio en calendario, tarjeta de carrera y carga de resultados.

**Registro por pasos.** Cuatro pasos: 1 Nombre, 2 Escudería, 3 Número, 4 Color. La placa de dorsal queda fija arriba en todos los pasos y cambia en vivo. Abajo, `Atrás` y `Siguiente`; en el último paso el botón principal es `Registrarme`. No se avanza con un paso inválido.

**Selector de número.** Cuadrícula del 1 al 99. Libre: borde. Ocupado: apagado, con el nombre de quien lo usa al tocarlo. 1: candado y borde `champion`. Elegido: relleno `primary-strong`.

**Celda de sector.** Tiempo arriba y diferencia debajo. Morada si es la mejor de la sesión; sin relleno en los demás casos. En campos editables, la mejor se marca con borde y texto morado, sin relleno. En el comparativo de dos pilotos: verde la más rápida, amarilla la más lenta.

**Botones.** Un solo botón principal por vista. El texto dice lo que pasa: `Registrarme`, `Guardar sectores`, `Cerrar temporada`, `Cambiar de escudería`.

**Estados.** Error junto al campo, con la solución: `El número 7 ya lo usa J. Rojas. Elige otro.` Vacío con la acción siguiente: `Aún no hay sectores cargados para este Gran Premio.` Acción irreversible (cerrar temporada) con diálogo que resume qué se congela.

**Movimiento.** Solo como respuesta a una acción (abrir, confirmar, cambiar de piloto), de 200ms o menos. Se respeta `prefers-reduced-motion`.

## Do's and Don'ts

- Sí: cifras alineadas, filas densas, una acción principal por vista.
- Sí: foco de teclado visible en `primary`.
- No: degradados decorativos ni franjas rojas de portada que empujen los datos hacia abajo.
- No: usar morado, verde o amarillo fuera de los tiempos.
- No: meter cada dato en su propia tarjeta; usar tablas.
- No: animar la entrada de cada fila.

## Reglas de las funciones

### 1. Puntos dobles

- El admin marca cada carrera con **Puntos dobles**.
- El ×2 aplica a los puntos por posición y a la vuelta rápida, para pilotos y constructores. También si la carrera es sprint.
- Puntos base actuales: carrera `25-18-15-12-10-8-6-4-2-1`, sprint `8-7-6-5-4-3-2-1`, vuelta rápida `1` (si termina en el top 10).
- Las proyecciones de campeonato deben contar el ×2 en las carreras que faltan.

### 2. Cambio de escudería

- Cada resultado guarda la escudería que tenía el piloto en esa carrera.
- La **escudería** conserva los puntos que se consiguieron mientras el piloto corría para ella.
- El **piloto** suma todos sus puntos, de todas las escuderías.
- El cambio solo afecta las carreras que se carguen después.
- Los resultados que ya existen se asignan a la escudería actual de cada piloto.

### 3. Registro público de pilotos

- Enlace con el código del campeonato (`/{CODIGO}/inscripcion`). El admin lo copia y lo abre desde su panel, igual que el enlace de la página pública.
- Cuatro pasos (nombre, escudería, número, color) con la vista previa siempre arriba. El piloto **entra directo**.
- Número del 2 al 99, único en la temporada. Si está ocupado, se avisa y debe elegir otro.
- El nombre tampoco se repite en la temporada.
- Por el enlace público nunca se puede elegir el 1: lo asigna el admin al campeón.
- El color es el color personal de su placa.
- Cada escudería admite 2 titulares y 1 reserva. El formulario dice si se entraría como Titular o como Reserva, y una escudería completa no se puede elegir.
- El admin puede abrir o cerrar el registro.

### 4. Temporadas

- Un campeonato tiene varias temporadas y una sola activa.
- **Cerrar temporada** congela resultados y tablas y guarda el campeón de pilotos y de constructores.
- Al crear la siguiente, el admin elige qué pilotos y escuderías continúan.
- Los datos actuales pasan a ser la **Temporada 1**.
- **Número 1:** reservado para el campeón de la última temporada cerrada. Puede usarlo o conservar su número; nadie más puede elegirlo. Como aún no hay temporadas cerradas, está bloqueado.

### 5. Sectores de clasificación

- Se cargan `S1`, `S2` y `S3` de la mejor vuelta de clasificación de cada piloto.
- El tiempo de vuelta es la suma de los tres.
- Morado: mejor sector de la sesión. Los demás muestran la diferencia con él.
- Comparativo de dos pilotos: verde el más rápido en cada sector, amarillo el más lento.
- **Vuelta ideal:** suma de los tres mejores sectores de la sesión.
