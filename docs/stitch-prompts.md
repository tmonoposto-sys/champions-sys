# Prompts para Stitch

## Cómo usarlos

1. Si tu versión de Stitch permite importar un `DESIGN.md`, importa el de la raíz del proyecto.
2. Si no, pega el **bloque base** antes de cada prompt.
3. Un prompt por generación. Si dice "escritorio y móvil", genera primero uno y luego pide: `Haz la versión móvil de esta misma pantalla`.
4. Guarda las capturas en `docs/referencias/` con el número de la pantalla (`01-inicio.png`, `04-registro.png`…).

Los nombres y cifras son de ejemplo.

---

## Bloque base

```text
Aplicación web "Monoposto Champions", un campeonato de monoplazas. Interfaz en español.
Estilo: pantalla de tiempos de carreras. Oscuro, plano, denso y legible.
Colores: fondo #121212, paneles #1F1F1F, fila resaltada #292929, divisores #333333,
texto #FAFAFA, texto secundario #999999, rojo de marca #FF0000, botones #D60000 con texto blanco.
Morado #A855F7, verde #22C55E y amarillo #FACC15 se usan SOLO para tiempos de sector.
Oro #D4AF37 solo para el campeón y el número 1.
Tipografía: Titillium Web. Cifras alineadas a la derecha en columnas fijas.
Esquinas: 4px en filas y distintivos, 6px en botones y campos, 8px en paneles.
Elementos propios: torre de tiempos (filas compactas con una barra vertical del color de la
escudería) y placa de dorsal (número grande sobre el color personal del piloto).
No usar degradados, sombras en paneles, fotos de autos reales ni logos de marcas reales.
```

---

## 1. Inicio público (escritorio y móvil)

```text
Pantalla de inicio pública del campeonato.
Encabezado: nombre "Monoposto Champions", selector "Temporada 1", navegación Inicio (activo),
Pilotos, Constructores, Calendario, Premium.
Arriba, una franja delgada de resumen en una sola fila (no tarjetas grandes):
líder J. Rojas 112 pts, escudería líder Cóndor 181 pts, 6 de 12 carreras,
próxima carrera "GP de Interlagos" con el distintivo "×2 puntos".
Debajo, en dos columnas, dos torres de tiempos:
"Campeonato de pilotos": posición, barra de color, dorsal, piloto, escudería, victorias, PTS.
  1 #7 J. Rojas, Cóndor, 3, 112
  2 #23 M. Duarte, Andes Racing, 2, 98
  3 #11 L. Pardo, Furia GP, 1, 84
  4 #44 S. Mejía, Cóndor, 0, 69
  5 #5 A. Vargas, Nébula, 0, 55
"Campeonato de constructores": posición, barra de color, escudería, sus pilotos, PTS.
  Cóndor 181, Andes Racing 150, Furia GP 121, Nébula 90.
Cada panel tiene el enlace "Ver todo".
En móvil: una sola columna y la navegación en una fila desplazable.
```

## 2. Puntos dobles (escritorio)

```text
Dos vistas en una misma pantalla.
Izquierda, calendario público: lista vertical de 12 Grandes Premios con número de ronda,
bandera, nombre, circuito, estado (Completada, Próxima, Pendiente) y ganador si ya se corrió.
Las rondas 7 y 12 llevan el distintivo rojo "×2 puntos". Una de ellas además dice "Sprint".
La ronda 7 está desplegada y muestra la tabla de puntos que reparte:
50, 36, 30, 24, 20, 16, 12, 8, 4, 2 y vuelta rápida 2.
Derecha, diálogo de administrador "Editar carrera": selector de circuito, orden en el
calendario, interruptores "Sprint", "Lluvia" y "Puntos dobles" (activado), con el texto de
ayuda "Esta carrera reparte el doble a pilotos y escuderías". Botones "Cancelar" y
"Guardar carrera".
```

## 3. Ficha de piloto y cambio de escudería (escritorio)

```text
Ficha pública de un piloto.
Arriba: placa de dorsal grande con el número 44 sobre color turquesa, nombre "S. Mejía",
escudería actual "Cóndor", posición 4, 69 puntos totales.
Sección "Puntos por escudería": una barra horizontal dividida en dos tramos con el color de
cada escudería, y debajo una tabla: Nébula, rondas 1 a 3, 31 pts; Cóndor, rondas 4 a 6, 38 pts.
Total 69.
Sección "Carrera por carrera": tabla con ronda, Gran Premio, escudería de ese día (con barra de
color), posición, puntos.
A un lado, diálogo de administrador "Cambiar de escudería": escudería actual, selector de la
nueva, y un aviso: "Los puntos ya conseguidos se quedan en Cóndor. El piloto conserva los 69.
El cambio aplica desde la ronda 7." Botones "Cancelar" y "Cambiar de escudería".
```

## 4. Registro público de pilotos (móvil)

```text
Formulario móvil de inscripción de un piloto en 4 pasos, en una sola columna, abierto desde un
enlace. Título "Inscríbete en Monoposto Champions" y "Temporada 1".
En TODOS los pasos, fija arriba: vista previa de la placa de dorsal que cambia con el nombre,
la escudería, el número y el color elegidos. Debajo, indicador "Paso 1 de 4".
Abajo, botones "Atrás" y "Siguiente"; en el paso 4 el botón principal es "Registrarme".
Paso 1, "Tu nombre": campo "Nombre de piloto".
Paso 2, "Tu escudería": 4 opciones con barra de color y cupo ("1 de 2 titulares",
"Completa: entrarás como reserva").
Paso 3, "Tu número": cuadrícula del 1 al 99 en 6 columnas. El 1 con candado y borde dorado.
Ocupados (5, 7, 11, 23, 44) apagados. El 16 elegido en rojo. Al tocar el 7 aparece
"El número 7 ya lo usa J. Rojas. Elige otro."
Paso 4, "Tu color": 10 muestras circulares y una opción de color personalizado.
Genera las 4 pantallas y una de éxito: placa grande, "Ya estás inscrito como #16 en Andes
Racing" y el botón "Ver la clasificación".
```

## 5. Temporadas (escritorio)

```text
Panel de administrador, sección "Temporadas", con menú lateral: Dashboard, Escuderías, Pilotos,
Carreras, Resultados, Temporadas (activo), Ajustes.
Lista de temporadas en filas: "Temporada 1 — en curso, 12 de 12 carreras" con el botón
"Cerrar temporada"; abajo un interruptor "Registro público abierto" y el enlace de inscripción
con el botón "Copiar enlace".

Genera además:
a) Diálogo "Cerrar Temporada 1": campeón de pilotos J. Rojas 214 pts, campeón de constructores
   Cóndor 362 pts, aviso "Los resultados quedan congelados. J. Rojas podrá usar el número 1."
   Botones "Cancelar" y "Cerrar temporada".
b) Pantalla "Crear Temporada 2": dos listas con casillas, "Escuderías que continúan" y
   "Pilotos que continúan" (cada piloto con su dorsal y escudería; J. Rojas con la opción
   "Usar el número 1"). Botón "Crear temporada".
c) Vista pública "Campeones": por temporada, el campeón de pilotos con placa dorada y número 1,
   y la escudería campeona.
```

## 6. Carga de sectores de clasificación (escritorio)

```text
Panel de administrador, "Resultados", pestaña "Clasificación" del "GP de Interlagos".
Tabla editable, una fila por piloto: dorsal, nombre con barra de escudería, campos S1, S2, S3,
tiempo de vuelta calculado automáticamente (no editable), penalización en segundos y estado
(OK o DSQ).
Ejemplo:
  #7 J. Rojas   28.412  33.087  26.954  1:28.453
  #11 L. Pardo  28.377  33.145  27.020  1:28.542
  #23 M. Duarte 28.530  32.981  27.102  1:28.613
Las celdas del mejor sector de la sesión van en morado: S1 de L. Pardo, S2 de M. Duarte,
S3 de J. Rojas.
Una cuarta fila muestra un error en S2: "Escribe el sector como 33.087".
Abajo: "Vuelta ideal 1:28.312" y el botón "Guardar sectores".
```

## 7. Comparativo de sectores (escritorio y móvil)

```text
Vista pública "Comparar sectores" del "GP de Interlagos", clasificación.
Filtros en una fila: Gran Premio, Piloto A, Piloto B.
Cara a cara: placa de dorsal de J. Rojas (#7) y de M. Duarte (#23), con sus tiempos
1:28.453 y 1:28.613, y en el centro la diferencia "0.160" a favor de J. Rojas.
Tres bloques grandes, uno por sector, con ambos tiempos; el más rápido en verde y el más lento
en amarillo, y la diferencia escrita:
  S1  28.412  vs  28.530   (J. Rojas por 0.118)
  S2  33.087  vs  32.981   (M. Duarte por 0.106)
  S3  26.954  vs  27.102   (J. Rojas por 0.148)
Debajo, una barra de diferencia acumulada a lo largo de los tres sectores.
Al final, torre "Todos los pilotos" con S1, S2, S3 y vuelta; el mejor de cada sector en morado
y las demás celdas con la diferencia (+0.035). Fila final "Vuelta ideal 1:28.312".
En móvil: los pilotos arriba lado a lado y los sectores apilados.
```
