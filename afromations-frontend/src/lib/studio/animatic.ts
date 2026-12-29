// Turns the pictures in the chat into a short moving video, recorded in the creator's browser.
const load = (src: string) => new Promise<HTMLImageElement>((resolve, reject) => {
  const image = new Image()
  image.onload = () => resolve(image)
  image.onerror = () => reject(new Error('A picture could not be read.'))
  image.src = src
})

export const SECONDS_PER_PICTURE = 4

export async function makeAnimatic(sources: string[]): Promise<{ url: string; type: 'mp4' | 'webm' }> {
  const format = ['video/mp4;codecs=avc1', 'video/webm', 'video/mp4'].find((t) => typeof MediaRecorder !== 'undefined' && MediaRecorder.isTypeSupported(t))
  if (!format) throw new Error('This browser cannot record video. Try Chrome or Safari.')
  const images = await Promise.all(sources.map(load))
  const canvas = document.createElement('canvas')
  canvas.width = 720
  canvas.height = 1280
  const ctx = canvas.getContext('2d')!
  const total = images.length * SECONDS_PER_PICTURE

  const draw = (time: number) => {
    const index = Math.min(images.length - 1, Math.floor(time / SECONDS_PER_PICTURE))
    const image = images[index]
    const progress = Math.min(1, time / SECONDS_PER_PICTURE - index)
    ctx.globalAlpha = 1
    ctx.fillStyle = '#0a0a0a'
    ctx.fillRect(0, 0, canvas.width, canvas.height)
    // The whole picture stays visible. Wide pictures get a slow pan, others a slow push in.
    const wide = image.width > image.height
    const fit = Math.min(canvas.width / image.width, canvas.height / image.height)
    const scale = wide ? Math.min(canvas.height / image.height, fit * 1.8) : fit * (0.92 + 0.08 * progress)
    const w = image.width * scale
    const h = image.height * scale
    const x = w > canvas.width ? (canvas.width - w) * (1 - progress) : (canvas.width - w) / 2
    ctx.globalAlpha = Math.min(1, progress * 6)
    ctx.drawImage(image, x, (canvas.height - h) / 2, w, h)
  }

  draw(0)
  const recorder = new MediaRecorder(canvas.captureStream(30), { mimeType: format, videoBitsPerSecond: 4_000_000 })
  const chunks: Blob[] = []
  recorder.ondataavailable = (e) => { if (e.data.size) chunks.push(e.data) }
  const stopped = new Promise<void>((resolve) => { recorder.onstop = () => resolve() })
  recorder.start(500)
  await new Promise<void>((resolve) => {
    const start = performance.now()
    const tick = (now: number) => {
      const time = (now - start) / 1000
      draw(Math.min(time, total - 0.001))
      if (time < total) requestAnimationFrame(tick)
      else resolve()
    }
    requestAnimationFrame(tick)
  })
  recorder.stop()
  await stopped
  const type = format.startsWith('video/mp4') ? 'mp4' : 'webm'
  return { url: URL.createObjectURL(new Blob(chunks, { type: format })), type }
}
