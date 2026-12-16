/**
 * Control remoto: joystick analógico (tipo PS2) en una micro:bit, que manda
 * la palanca por radio a otra micro:bit (por ejemplo, la del Cutebot Pro).
 *
 * Conexión del joystick (en la placa de expansión):
 *   GND → G     5V → 3V (¡3,3 V, no 5 V!)     VRx → P1     VRy → P2     SW → P8
 */

enum EjePalanca {
    //% block="adelante"
    Adelante = 0,
    //% block="al costado"
    Costado = 1
}

enum DireccionPalanca {
    //% block="adelante"
    Adelante = 1,
    //% block="atrás"
    Atras = 2,
    //% block="izquierda"
    Izquierda = 3,
    //% block="derecha"
    Derecha = 4,
    //% block="al centro"
    Centro = 5
}

//% color="#FF8C1A" icon="\uf11b" block="Control remoto" weight=85
//% groups='["Palanca", "Radio", "Cutebot Pro"]'
namespace controlRemoto {

    // ---------------- Ajustes ----------------
    const PIN_X = AnalogPin.P1          // VRx: izquierda / derecha
    const PIN_Y = AnalogPin.P2          // VRy: adelante / atrás
    const PIN_BOTON = DigitalPin.P8     // SW: apretar la palanca
    const ZONA_MUERTA = 10              // % de palanca que se ignora alrededor del centro
    const UMBRAL_DIRECCION = 50         // % a partir del cual la palanca "apunta" hacia un lado
    const INTERVALO_ENVIO_MS = 40       // como mucho 25 envíos por segundo
    const SENAL_PERDIDA_MS = 500        // sin noticias del control durante este tiempo = señal perdida

    // Paquete de radio: "J" "Y" adelante costado apretada
    const CABECERA_1 = 0x4A
    const CABECERA_2 = 0x59

    // Eventos propios
    const ID_EVENTOS = 19033
    const EV_PALANCA = 1
    const EV_APRETAR_REMOTO = 2
    const EV_SENAL_PERDIDA = 3
    const EV_APRETAR_LOCAL = 4
    const EV_DIRECCION = 10             // 10 + DireccionPalanca

    // ---------------- Palanca local (micro:bit del control) ----------------
    let joystickListo = false
    let centroValido = false
    const CENTRO_MIN = 200              // con la palanca suelta el centro real anda por 450-570
    const CENTRO_MAX = 820
    let centroX = 512
    let centroY = 512
    let invertirAdelante = false
    let invertirCostado = false
    let vigilandoBoton = false

    function iniciarJoystick(): void {
        if (!joystickListo) {
            joystickListo = true
            pins.setPull(PIN_BOTON, PinPullMode.PullUp)
        }
        if (centroValido) return
        // el centro se mide con la palanca suelta. Si da fuera de lo razonable
        // (joystick sin corriente o desenchufado) no se acepta: la palanca vale 0
        // y se vuelve a medir en la próxima lectura, hasta que el joystick ande.
        let sx = 0
        let sy = 0
        for (let i = 0; i < 8; i++) {
            sx += pins.analogReadPin(PIN_X)
            sy += pins.analogReadPin(PIN_Y)
            basic.pause(2)
        }
        centroX = Math.round(sx / 8)
        centroY = Math.round(sy / 8)
        centroValido = centroX >= CENTRO_MIN && centroX <= CENTRO_MAX && centroY >= CENTRO_MIN && centroY <= CENTRO_MAX
    }

    /** Convierte la lectura (0-1023) en -100..100 respecto del centro, con zona muerta. */
    export function _escalar(lectura: number, centro: number): number {
        let r = 0
        if (lectura >= centro) {
            r = (lectura - centro) * 100 / Math.max(1, 1023 - centro)
        } else {
            r = (lectura - centro) * 100 / Math.max(1, centro)
        }
        r = Math.constrain(r, -100, 100)
        if (Math.abs(r) < ZONA_MUERTA) return 0
        // reescala para que pase de 0 a 1 sin salto y llegue a 100
        if (r > 0) r = (r - ZONA_MUERTA) * 100 / (100 - ZONA_MUERTA)
        else r = (r + ZONA_MUERTA) * 100 / (100 - ZONA_MUERTA)
        return Math.round(r)
    }

    export function _direccion(adelante: number, costado: number): DireccionPalanca {
        if (Math.max(Math.abs(adelante), Math.abs(costado)) < UMBRAL_DIRECCION) return DireccionPalanca.Centro
        if (Math.abs(adelante) >= Math.abs(costado)) {
            return adelante > 0 ? DireccionPalanca.Adelante : DireccionPalanca.Atras
        }
        return costado > 0 ? DireccionPalanca.Derecha : DireccionPalanca.Izquierda
    }

    /**
     * Cuánto está movida la palanca: de -100 a 100. Suelta da 0.
     * Adelante: 100 a fondo adelante, -100 a fondo atrás. Al costado: 100 derecha, -100 izquierda.
     */
    //% blockId=cr_palanca block="palanca %eje"
    //% group="Palanca" weight=100
    export function palanca(eje: EjePalanca): number {
        iniciarJoystick()
        if (!centroValido) return 0     // sin joystick, el auto no se mueve
        if (eje == EjePalanca.Adelante) {
            const v = -_escalar(pins.analogReadPin(PIN_Y), centroY)
            return invertirAdelante ? -v : v
        }
        const c = _escalar(pins.analogReadPin(PIN_X), centroX)
        return invertirCostado ? -c : c
    }

    /** Verdadero si la palanca está empujada hacia ese lado (más de la mitad). */
    //% blockId=cr_palanca_hacia block="palanca apunta hacia %dir"
    //% group="Palanca" weight=95
    export function palancaHacia(dir: DireccionPalanca): boolean {
        return _direccion(palanca(EjePalanca.Adelante), palanca(EjePalanca.Costado)) == dir
    }

    /**
     * Verdadero si el joystick está conectado y con corriente.
     * Si da falso, revisar los cables de 5V (a 3V) y GND, y que la placa de expansión tenga corriente.
     */
    //% blockId=cr_conectado block="joystick conectado"
    //% group="Palanca" weight=92
    export function joystickConectado(): boolean {
        iniciarJoystick()
        return centroValido
    }

    /** Verdadero mientras la palanca está apretada hacia abajo. */
    //% blockId=cr_palanca_apretada block="palanca apretada"
    //% group="Palanca" weight=90
    export function palancaApretada(): boolean {
        iniciarJoystick()
        return pins.digitalReadPin(PIN_BOTON) == 0
    }

    /** Se ejecuta cada vez que se aprieta la palanca hacia abajo. */
    //% blockId=cr_al_apretar block="al apretar la palanca"
    //% group="Palanca" weight=85
    export function alApretarPalanca(handler: () => void): void {
        iniciarJoystick()
        control.onEvent(ID_EVENTOS, EV_APRETAR_LOCAL, handler)
        if (vigilandoBoton) return
        vigilandoBoton = true
        control.inBackground(function () {
            let antes = false
            let ultimo = 0
            while (true) {
                const ahora = palancaApretada()
                if (ahora && !antes && control.millis() - ultimo > 150) {
                    ultimo = control.millis()
                    control.raiseEvent(ID_EVENTOS, EV_APRETAR_LOCAL)
                }
                antes = ahora
                basic.pause(20)
            }
        })
    }

    /** Da vuelta un eje, por si el joystick quedó montado al revés. Ponerlo en "al iniciar". */
    //% blockId=cr_invertir block="invertir eje %eje"
    //% group="Palanca" weight=10 advanced=true
    export function invertirEje(eje: EjePalanca): void {
        if (eje == EjePalanca.Adelante) invertirAdelante = !invertirAdelante
        else invertirCostado = !invertirCostado
    }

    // ---------------- Radio ----------------
    let ultimoEnvio = 0

    /**
     * Manda por radio la palanca (adelante, al costado y si está apretada).
     * Ponerlo en "para siempre": se frena solo para no saturar la radio.
     */
    //% blockId=cr_enviar block="enviar la palanca por radio"
    //% group="Radio" weight=100
    export function enviarPalanca(): void {
        const espera = ultimoEnvio + INTERVALO_ENVIO_MS - control.millis()
        if (espera > 0) basic.pause(espera)
        ultimoEnvio = control.millis()
        const b = pins.createBuffer(5)
        b[0] = CABECERA_1
        b[1] = CABECERA_2
        b.setNumber(NumberFormat.Int8LE, 2, palanca(EjePalanca.Adelante))
        b.setNumber(NumberFormat.Int8LE, 3, palanca(EjePalanca.Costado))
        b[4] = palancaApretada() ? 1 : 0
        radio.sendBuffer(b)
    }

    // lo que llegó del control
    let receptorListo = false
    let rxAdelante = 0
    let rxCostado = 0
    let rxApretada = false
    let rxDireccion = DireccionPalanca.Centro
    let conectado = false
    let ultimoPaquete = 0

    export function _procesarPaquete(b: Buffer): void {
        if (b.length < 5 || b[0] != CABECERA_1 || b[1] != CABECERA_2) return
        ultimoPaquete = control.millis()
        conectado = true
        rxAdelante = Math.constrain(b.getNumber(NumberFormat.Int8LE, 2), -100, 100)
        rxCostado = Math.constrain(b.getNumber(NumberFormat.Int8LE, 3), -100, 100)
        const apretada = b[4] == 1
        control.raiseEvent(ID_EVENTOS, EV_PALANCA)
        const dir = _direccion(rxAdelante, rxCostado)
        if (dir != rxDireccion) {
            rxDireccion = dir
            control.raiseEvent(ID_EVENTOS, EV_DIRECCION + dir)
        }
        if (apretada && !rxApretada) control.raiseEvent(ID_EVENTOS, EV_APRETAR_REMOTO)
        rxApretada = apretada
    }

    export function _vigilarSenal(): void {
        if (!conectado || control.millis() - ultimoPaquete <= SENAL_PERDIDA_MS) return
        conectado = false
        rxAdelante = 0
        rxCostado = 0
        rxApretada = false
        if (conduciendo) detenerCutebot()
        if (rxDireccion != DireccionPalanca.Centro) {
            rxDireccion = DireccionPalanca.Centro
            control.raiseEvent(ID_EVENTOS, EV_DIRECCION + DireccionPalanca.Centro)
        }
        control.raiseEvent(ID_EVENTOS, EV_SENAL_PERDIDA)
    }

    function iniciarReceptor(): void {
        if (receptorListo) return
        receptorListo = true
        radio.onReceivedBuffer(_procesarPaquete)
        control.inBackground(function () {
            while (true) {
                _vigilarSenal()
                basic.pause(100)
            }
        })
    }

    /** Se ejecuta cada vez que llega la palanca del control, con sus dos números (-100 a 100). */
    //% blockId=cr_al_recibir block="al recibir la palanca"
    //% draggableParameters=reporter
    //% group="Radio" weight=95
    export function alRecibirPalanca(handler: (adelante: number, costado: number) => void): void {
        iniciarReceptor()
        control.onEvent(ID_EVENTOS, EV_PALANCA, function () {
            handler(rxAdelante, rxCostado)
        })
    }

    /** Se ejecuta una vez cada vez que la palanca del control pasa a apuntar hacia ese lado. */
    //% blockId=cr_al_recibir_hacia block="al recibir palanca hacia %dir"
    //% group="Radio" weight=90
    export function alRecibirDireccion(dir: DireccionPalanca, handler: () => void): void {
        iniciarReceptor()
        control.onEvent(ID_EVENTOS, EV_DIRECCION + dir, handler)
    }

    /** Se ejecuta cuando aprietan la palanca del control. */
    //% blockId=cr_al_recibir_apretar block="al recibir apretar la palanca"
    //% group="Radio" weight=85
    export function alRecibirApretar(handler: () => void): void {
        iniciarReceptor()
        control.onEvent(ID_EVENTOS, EV_APRETAR_REMOTO, handler)
    }

    /** La última palanca que llegó del control, de -100 a 100. Sin señal da 0. */
    //% blockId=cr_recibida block="palanca recibida %eje"
    //% group="Radio" weight=80
    export function palancaRecibida(eje: EjePalanca): number {
        iniciarReceptor()
        return eje == EjePalanca.Adelante ? rxAdelante : rxCostado
    }

    /** Verdadero mientras en el control tienen la palanca apretada. */
    //% blockId=cr_recibida_apretada block="palanca recibida apretada"
    //% group="Radio" weight=75
    export function palancaRecibidaApretada(): boolean {
        iniciarReceptor()
        return rxApretada
    }

    /** Se ejecuta si el control deja de mandar la palanca por medio segundo. */
    //% blockId=cr_senal_perdida block="al perder la señal del control"
    //% group="Radio" weight=70
    export function alPerderSenal(handler: () => void): void {
        iniciarReceptor()
        control.onEvent(ID_EVENTOS, EV_SENAL_PERDIDA, handler)
    }

    // ---------------- Cutebot Pro ----------------
    // Protocolo I2C de los motores tomado de elecfreaks/pxt-cutebot-pro v2.1.2
    // (MIT, Copyright (c) 2022 ELECFREAKS). Se copia para no depender de esa
    // extensión: así el control no carga bloques del auto que no usa.
    const DIR_CUTEBOT = 0x10
    let versionCutebot = -1
    let conduciendo = false

    function versionHardware(): number {
        if (versionCutebot == -1) {
            const b = pins.createBuffer(7)
            b[0] = 0x99
            b[1] = 0x15
            b[2] = 0x01
            b[6] = 0x88
            pins.i2cWriteBuffer(DIR_CUTEBOT, b)
            versionCutebot = pins.i2cReadNumber(DIR_CUTEBOT, NumberFormat.UInt8LE, false)
            if (versionCutebot != 1) versionCutebot = 2
        }
        return versionCutebot
    }

    function motorV1(rueda: number, velocidad: number): void {
        if (velocidad == 0) velocidad = 200
        const b = pins.createBuffer(7)
        b[0] = 0x99
        b[1] = 0x01
        b[2] = rueda
        b[3] = velocidad > 0 ? 0x01 : 0x00
        b[4] = Math.abs(velocidad)
        b[5] = 0x00
        b[6] = 0x88
        pins.i2cWriteBuffer(DIR_CUTEBOT, b)
    }

    export function _motores(izquierda: number, derecha: number): void {
        izquierda = Math.round(Math.constrain(izquierda, -100, 100))
        derecha = Math.round(Math.constrain(derecha, -100, 100))
        if (versionHardware() == 2) {
            let sentido = 0
            if (izquierda < 0) sentido |= 0x01
            if (derecha < 0) sentido |= 0x02
            const b = pins.createBuffer(8)
            b[0] = 0xFF
            b[1] = 0xF9
            b[2] = 0x10
            b[3] = 4
            b[4] = 2
            b[5] = Math.abs(izquierda)
            b[6] = Math.abs(derecha)
            b[7] = sentido
            pins.i2cWriteBuffer(DIR_CUTEBOT, b)
        } else {
            motorV1(1, izquierda)
            motorV1(2, derecha)
        }
    }

    /**
     * Maneja el Cutebot Pro con dos números de -100 a 100.
     * Si el giro es mayor que el avance, gira sobre sí mismo; si no, avanza o retrocede.
     * Si se pierde la señal del control, el auto frena solo.
     */
    //% blockId=cr_conducir block="conducir Cutebot avance %avance giro %giro"
    //% avance.min=-100 avance.max=100 giro.min=-100 giro.max=100
    //% group="Cutebot Pro" weight=100
    export function conducirCutebot(avance: number, giro: number): void {
        conduciendo = true
        if (Math.abs(giro) > Math.abs(avance)) _motores(giro, -giro)
        else _motores(avance, avance)
    }

    /** Frena los dos motores del Cutebot Pro. */
    //% blockId=cr_detener block="detener Cutebot"
    //% group="Cutebot Pro" weight=90
    export function detenerCutebot(): void {
        _motores(0, 0)
    }
}
