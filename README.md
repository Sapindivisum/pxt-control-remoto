# Control remoto

Extensión de MakeCode para micro:bit V2: un joystick analógico tipo PS2 (GND, 5V, VRx, VRy, SW) en una micro:bit hace de control remoto, y manda la palanca por radio a otra micro:bit. Trae bloques para manejar el Cutebot Pro, pero lo que llega por radio sirve para cualquier cosa: mover servos, mostrar flechas, tocar sonidos, cambiar los ojitos…

## Cómo agregarla

En MakeCode: **Extensiones** → pegar `https://github.com/Sapindivisum/pxt-control-remoto` → elegirla. Va en los **dos** proyectos: el del control y el del auto.

## Conexión del joystick

| Joystick | Placa de expansión |
|---|---|
| GND | G |
| 5V | **3V** (3,3 V). Con 5 V la palanca le mandaría 5 V a la micro:bit, que solo tolera 3,3 V |
| VRx | P1 |
| VRy | P2 |
| SW | P8 |

## Bloques

**Palanca** (en la micro:bit del control)
- `palanca [adelante / al costado]` — número de -100 a 100. Suelta da 0
- `palanca apunta hacia [adelante / atrás / izquierda / derecha / al centro]`
- `palanca apretada`
- `al apretar la palanca`
- en "más": `invertir eje [adelante / al costado]` — si el joystick quedó montado al revés

**Radio**
- `enviar la palanca por radio` — en el control, dentro de "para siempre"
- `al recibir la palanca` — en el otro micro:bit, con `adelante` y `costado` listos para usar
- `al recibir palanca hacia [dirección]` — una vez cada vez que la palanca pasa a apuntar hacia ese lado
- `al recibir apretar la palanca`
- `palanca recibida [adelante / al costado]` y `palanca recibida apretada`
- `al perder la señal del control` — si no llega nada durante medio segundo

**Cutebot Pro**
- `conducir Cutebot avance __ giro __` — si el giro es mayor que el avance, gira sobre sí mismo; si no, avanza o retrocede. Si se pierde la señal del control, **frena solo**
- `detener Cutebot`

## Ejemplo

Control:
```
al iniciar:     radio establecer grupo 7
para siempre:   enviar la palanca por radio
```

Auto (Cutebot Pro):
```
al iniciar:     radio establecer grupo 7
al recibir la palanca (adelante, costado):
                conducir Cutebot avance (adelante) giro (costado)
al recibir apretar la palanca:
                tocar tono Do alto
```

## A tener en cuenta

- **Al encender el control, no tocar la palanca:** en ese momento mide dónde queda su centro.
- **El mismo grupo de radio** en las dos micro:bit, y distinto del de otros proyectos que estén encendidos cerca.
- La extensión usa el bloque de radio "al recibir búfer". No usar ese bloque en el mismo proyecto; los de número, cadena y valor se pueden usar sin problema.
- Solo micro:bit V2.

## Créditos

El protocolo de los motores del Cutebot Pro está tomado de [elecfreaks/pxt-cutebot-pro](https://github.com/elecfreaks/pxt-cutebot-pro) v2.1.2 (MIT, Copyright (c) 2022 ELECFREAKS).
