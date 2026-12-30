import { crearApp } from './app'
import { env } from './env'
import { prisma } from './lib/prisma'

const app = crearApp()

const servidor = app.listen(env.PORT, () => {
  console.log(`🛒 MiNegocio POS — API escuchando en http://localhost:${env.PORT}`)
})

// Cierre limpio para despliegues (Render/Railway reinician contenedores).
async function cerrar(signal: string) {
  console.log(`\n${signal} recibida, cerrando…`)
  servidor.close(async () => {
    await prisma.$disconnect()
    process.exit(0)
  })
}
process.on('SIGINT', () => void cerrar('SIGINT'))
process.on('SIGTERM', () => void cerrar('SIGTERM'))
