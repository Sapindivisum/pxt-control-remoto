// ---- Control: micro:bit con el joystick en la placa de expansión ----
radio.setGroup(7)
basic.forever(function () {
    controlRemoto.enviarPalanca()
})
controlRemoto.alApretarPalanca(function () {
    basic.showIcon(IconNames.Heart)
})

// ---- Auto: micro:bit del Cutebot Pro (en un proyecto aparte, con el mismo grupo de radio) ----
controlRemoto.alRecibirPalanca(function (adelante, costado) {
    controlRemoto.conducirCutebot(adelante, costado)
})
controlRemoto.alRecibirApretar(function () {
    music.playTone(523, music.beat(BeatFraction.Eighth))
})
controlRemoto.alRecibirDireccion(DireccionPalanca.Izquierda, function () {
    basic.showArrow(ArrowNames.West)
})
controlRemoto.alPerderSenal(function () {
    basic.showIcon(IconNames.Sad)
})
