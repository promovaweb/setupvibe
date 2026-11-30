import QtQuick

Item {
    id: relogio
    // Propriedades preenchidas pelo carregador de widgets da barra do Omarchy.
    property QtObject bar: null
    property string moduleName: "promovaweb.utc"
    property var settings: ({})
    property string fixedEdge: "center"
    readonly property bool vertical: bar ? bar.vertical : false
    readonly property int barSize: bar ? bar.barSize : legenda.implicitHeight + 8
    SystemPalette { id: paleta }

    property string hora: ""
    function atualizar() {
        const agora = new Date()
        hora = agora.toISOString().slice(11, 16)
        proximoMinuto.interval = 60000 - (agora.getTime() % 60000)
        proximoMinuto.restart()
    }
    Component.onCompleted: atualizar()
    Timer {
        id: proximoMinuto
        onTriggered: relogio.atualizar()
    }

    implicitWidth: vertical ? barSize : legenda.implicitWidth + 12
    implicitHeight: vertical ? legenda.implicitHeight + 8 : barSize
    Text {
        id: legenda
        anchors.centerIn: parent
        horizontalAlignment: Text.AlignHCenter
        text: relogio.vertical ? "UTC\n" + relogio.hora.replace(":", "\n") : relogio.hora + " UTC"
        color: relogio.bar ? relogio.bar.barForeground : paleta.windowText
        font.family: relogio.bar ? relogio.bar.fontFamily : Qt.application.font.family
    }
}
