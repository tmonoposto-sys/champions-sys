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

---

# Panel Premium

Rediseño del panel. Mismo bloque base. Las pantallas 14 y 15 ya existen como páginas sueltas
(`/estrategia/` y `/configuracion/`) y aquí pasan a ser pestañas del panel.

## 8. Panel Premium: Mi temporada (escritorio y móvil)

```text
Pantalla pública "Premium", pestaña "Mi temporada". Navegación superior con Premium activo y,
debajo, pestañas: Mi temporada (activa), Duelo, Simulador, Qué necesito, Próxima carrera,
Estrategia, Configuración.
Arriba, selector "Piloto" con J. Rojas elegido y su placa de dorsal #7 en color rojo vino.
Franja de cifras en una sola fila, cada una con su comparación debajo en texto secundario:
  Posición P2 (subió 1 desde la ronda anterior)
  Puntos 98 (a 14 del líder, 6 por delante del P3)
  Victorias 2 · Podios 5
  Media de llegada 3,4
  Abandonos 1
Sección "Forma": las últimas 6 rondas como fichas cuadradas con la posición escrita:
P1, P4, P2, DNF, P3, P1, y debajo de cada ficha la abreviatura del Gran Premio.
Las fichas no usan colores de sector; P1 con borde blanco y DNF con texto secundario.
El significado nunca depende solo del color: siempre va la posición escrita.
Sección "Puntos por ronda": barras verticales finas por ronda con los puntos de J. Rojas
escritos encima, y una línea punteada del líder para comparar, con leyenda. Las rondas con
puntos dobles llevan el distintivo "×2". Enlace "Ver como tabla" debajo del gráfico.
Sección "Contra los de al lado": dos filas de torre de tiempos, el P1 M. Duarte (+14) y el
P3 L. Pardo (-6), con un enlace "Ver duelo".
En móvil: una sola columna, las cifras en cuadrícula de 2 columnas y las pestañas en una fila
desplazable con la activa subrayada en rojo. Botones y pestañas de al menos 48 px de alto,
separados 8 px. Texto nunca menor de 12 px.
```

## 9. Duelo cara a cara (escritorio y móvil)

```text
Pestaña "Duelo" del panel Premium. Filtros en una fila: Piloto A, Piloto B, alcance
"Toda la temporada" o "Últimas 5".
Cara a cara: placa #7 J. Rojas a la izquierda y #23 M. Duarte a la derecha.
En el centro, marcadores grandes por categoría. El ganador de cada una en blanco con un
pequeño triángulo ▲ a su lado; el perdedor en texto secundario (no depende solo del color):
  Clasificación  4 - 2
  Carrera        3 - 3
  Puntos         98 - 112
  Vueltas rápidas 1 - 2
  Diferencia media a una vuelta: 0.142 a favor de M. Duarte
Debajo, un gráfico de barras agrupadas "Puntos por ronda" (dos barras por ronda, una por
piloto, con el valor escrito y leyenda con los nombres), y la tabla "Ronda por ronda": ronda,
Gran Premio, salida y llegada de cada uno, y quién quedó delante escrito con su dorsal
(por ejemplo "#7").
Al final, botón "Compartir duelo".
En móvil: placas arriba lado a lado, marcadores apilados y la tabla con desplazamiento lateral.
```

## 10. Simulador de la próxima carrera (escritorio)

```text
Pestaña "Simulador" del panel Premium, para el "GP de Montreal" (ronda 2 de 12).
Izquierda, "Tu resultado imaginado": lista vertical de 10 posiciones de llegada donde cada fila
es un piloto con su barra de color y dorsal, un asa para arrastrar y además dos botones
pequeños "Subir" y "Bajar" (flechas con etiqueta) para reordenar sin arrastrar.
Casilla "Vuelta rápida" con selector de piloto. Botón "Volver a la clasificación actual".
Derecha, dos torres de tiempos actualizadas al momento: "Pilotos después del GP" y
"Constructores después del GP". Cada fila muestra el cambio de posición con flecha y número
(▲2, ▼1, =) y los puntos sumados (+25, +18); nunca solo con color.
Arriba a la derecha, un aviso: "J. Rojas pasaría a ser líder por 4 puntos".
Botón "Compartir este escenario".
```

## 11. Qué necesito (escritorio y móvil)

```text
Pestaña "Qué necesito" del panel Premium. Selector de piloto (L. Pardo, P3, 84 pts) y
selector de objetivo: "Ser campeón", "Subir al podio del campeonato", "Pasar a M. Duarte".
Objetivo elegido "Ser campeón".
Bloque principal con una frase grande: "Necesitas 2,8 puntos más por carrera que el líder
en las 10 carreras que quedan."
Debajo, tres cifras: puntos que faltan 28, máximo disponible 312, carreras restantes 10.
Indicador de estado con icono y texto: "✓ Posible" (otros estados: "⚠ Depende de otros",
"✕ Ya no es posible").
Tabla "Si gana todas las que quedan": ronda, Gran Premio, puntos máximos (las rondas ×2 lo
indican), y en qué ronda podría asegurar el título.
Sección "Probabilidad de título" con barras horizontales por aspirante, todas del mismo
gris con la del piloto elegido en rojo, y el porcentaje escrito al final de cada barra:
  M. Duarte 46 %, J. Rojas 33 %, L. Pardo 15 %, otros 6 %,
y la nota "Calculado con 10 000 temporadas simuladas según los últimos 5 resultados".
En móvil: una sola columna.
```

## 12. Próxima carrera (móvil)

```text
Pestaña "Próxima carrera" del panel Premium en móvil, para el "GP de Montreal",
19 y 20 de diciembre.
Cabecera: bandera, nombre, circuito "Maple Land", 70 vueltas, distintivos "Seco" y
"Probabilidad de lluvia 20 %".
Tarjeta "Tu historial aquí" para J. Rojas: mejor salida P3, mejor llegada P2, puntos 18.
Tarjeta "Lo que está en juego": "Si ganas y M. Duarte queda 4.º, eres líder".
Dos botones grandes de ancho completo y al menos 48 px de alto, separados 8 px:
"Estrategia de neumáticos" y "Configuración del coche", cada uno con el texto secundario
"Abre la calculadora con Canadá elegido".
Al final, torre "Parrilla del GP anterior" con las 10 primeras posiciones.
```

## 13. Batalla de compañeros (escritorio)

```text
Pestaña "Duelo", modo "Compañeros", vista de la escudería Cóndor.
Placas lado a lado: #7 J. Rojas y #44 S. Mejía con el color de Cóndor.
Barra horizontal de "Aporte a la escudería" dividida en dos tramos, cada uno con el nombre
y la cifra escritos dentro: J. Rojas 62 % (112 pts) y S. Mejía 38 % (69 pts).
Marcadores: Clasificación 7 - 3, Carrera 8 - 2, Puntos 112 - 69.
Tabla por ronda: ronda, salida y llegada de cada uno, y quién quedó delante.
Al lado, ranking "Remontadas de la temporada": piloto, posiciones ganadas en total,
mejor remontada (por ejemplo "P14 → P5 en Bélgica").
```

## 14. Estrategia de neumáticos (escritorio y móvil)

```text
Pestaña "Estrategia" del panel Premium. Calculadora de paradas para la próxima carrera.
Panel de controles en una cuadrícula: Circuito (Canadá), Duración (100 %), Vueltas (70),
Consumo de neumáticos % (100), Diferencia de consumo % (100), Salud mínima % (40).
Debajo, "Clima": Al empezar (Seco), Cambia después de la vuelta (30), Y pasa a (Lluvia media).
Fila "Desgaste de cada neumático", de solo lectura, con cinco cifras grandes con su borde de
color y el nombre escrito: Blando 3,16 %, Medio 2,37 %, Duro 1,58 %, Intermedio 0,79 %,
Lluvia 0,40 % por vuelta.
Bloque "Tu estrategia": una barra horizontal partida en tandas, cada tramo con la letra del
compuesto y sus vueltas escritas dentro (D · 30, I · 40), y debajo una tabla: neumático,
vueltas 1–30, boxes en la vuelta 30, salud al final 53 %.
"Otras opciones" con dos barras más pequeñas.
Bloque "Cuándo parará la IA": dos grupos (Puestos 1 a 12, Puesto 13 atrás); por cada parada una
línea con una caja roja translúcida del rango de vueltas (v. 15–22) y una marca blanca en la
vuelta típica, y un eje de vueltas 0 a 70 debajo.
Los colores de compuesto (rojo, amarillo, blanco, verde, azul) solo se usan aquí y siempre con
la letra o el nombre escrito. Botón "Compartir esta estrategia".
En móvil: controles en 2 columnas y las tablas apiladas.
```

## 15. Configuración del coche (escritorio y móvil)

```text
Pestaña "Configuración" del panel Premium.
Fila de filtros: Circuito (Canadá), Estilo de manejo (Conservador, Equilibrado, Agresivo,
GOAT al límite), Clima (Seco).
Debajo, una línea de contexto: "Canadá: trazado mixto · 70 vueltas · lluvia 20 %".
Bloque plegable "Tus ajustes (escríbelos como los ves en el juego)": campos numéricos agrupados
en "Configuración del coche", "Avanzado", "Controles" y "Jugabilidad". Cada campo muestra
arriba el nombre en español y debajo, en mayúsculas pequeñas, el nombre del juego
(Alerón / WINGS SETUP), su rango ("-50 a +50, de 5 en 5") y una casilla "Fijo por el torneo".
Botones "Compartir mi configuración" y "Volver a los valores del juego".
Tabla de recomendaciones por grupo: ajuste, valor recomendado grande con una barra de rango
(extremos rotulados SPEED y GRIP, o FRONT y REAR; marca amarilla en tu valor y una raya gris
en el valor por defecto), tu valor con "▲ subir", "▼ bajar", "igual" o "fijo", y el motivo.
Ejemplo: Alerón −10 (tu valor −50 ▲ subir) "Trazado mixto: alerón intermedio".
Debajo, "Qué hace cada ajuste": tabla con rango, valor por defecto, tu valor y qué pasa al
subirlo (▲) o bajarlo (▼); algunas filas con la etiqueta amarilla "Cuánto: sin medir".
En móvil: cada fila de tabla se convierte en una tarjeta con el nombre arriba, el valor y su
barra en medio y el motivo abajo.
```

## 16. Duelo de escuderías (escritorio y móvil)

```text
Pestaña "Duelo" del panel Premium, mismo estilo visual que "Compañeros".
El selector de modo tiene ahora tres opciones: "Piloto vs Piloto", "Compañeros" y
"Escuderías" (activa). A la derecha, dos selectores: "Escudería A" (Cóndor) y
"Escudería B" (Andes Racing).
Cara a cara: a la izquierda un bloque con una franja ancha del color de Cóndor, el nombre
"Cóndor" y sus dos pilotos debajo en texto secundario (#7 J. Rojas, #44 S. Mejía); a la
derecha el mismo bloque para Andes Racing (#23 M. Duarte, #16 D. Mora).
En el centro, marcadores con ▲ junto al ganador de cada fila y el perdedor en texto secundario:
  Puntos                  181 - 150
  Victorias                 5 - 3
  Podios                    9 - 7
  Mejor clasificada         6 - 4   (rondas en que su mejor coche salió delante)
  Mejor llegada             7 - 3   (rondas en que su mejor coche terminó delante)
  Dobles en puntos          6 - 4   (rondas con sus dos pilotos en puntos)
  Abandonos                 2 - 3   (gana quien tiene menos)
Barra horizontal "Reparto de puntos entre las dos", dividida en dos tramos con el nombre y la
cifra escritos dentro: Cóndor 55 % (181 pts) y Andes Racing 45 % (150 pts).
Debajo, a la izquierda, tabla "Ronda por ronda": ronda, mejor salida y mejor llegada de cada
escudería (P1 / P1), puntos de cada una en esa ronda (+40, +33) y quién sumó más, escrito con
el nombre corto en un distintivo de su color ("CÓN", "AND").
A la derecha, panel "Sus pilotos": las dos escuderías una debajo de otra, cada piloto en una
fila de torre de tiempos con dorsal, nombre, posición en el campeonato y puntos
(Cóndor: J. Rojas P2 112, S. Mejía P4 69; Andes Racing: M. Duarte P3 98, D. Mora P6 52), y una barra fina con el aporte de cada
uno a su escudería.
Al final, botón "Compartir duelo".
Todo sin degradados; la posición 1 en blanco, no en dorado.
En móvil: los dos bloques de escudería arriba lado a lado, marcadores apilados, la barra de
reparto a lo ancho, la tabla con desplazamiento lateral y "Sus pilotos" al final.
```

### Reglas de los prompts 8 a 16

Revisados con la guía de UI/UX: nada se explica solo con color, cada gráfico tiene valores
escritos y una tabla de respaldo, arrastrar siempre tiene alternativa con botones, y en móvil
los botones miden al menos 48 px con 8 px de separación.
