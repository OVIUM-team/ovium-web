import QRCode from 'qrcode'
import { useConsulta } from '../useConsulta.js'

// QR del arete. Lleva toda la información escrita dentro (ver textoQr en datosDemo.js),
// así que se lee sin internet. Se puede descargar como imagen para imprimirlo en el arete.
export default function QrArete({ texto, nombreArchivo }) {
  const { datos: imagen, error } = useConsulta(texto, () =>
    QRCode.toDataURL(texto, { width: 360, margin: 2, errorCorrectionLevel: 'M' }),
  )

  if (error) {
    return (
      <p className="estado estado--error" role="alert">
        No se pudo generar el QR.
      </p>
    )
  }
  if (!imagen) return <p>Generando QR…</p>

  return (
    <div className="qr">
      <img src={imagen} alt="Código QR con la información del animal" width="180" height="180" />
      <a className="boton boton--secundario" href={imagen} download={`${nombreArchivo}.png`}>
        Descargar QR
      </a>
    </div>
  )
}
