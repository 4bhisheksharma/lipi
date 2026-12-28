/** Where the line that letters hang from sits, as a share of the letter size above the foot of the letters. */
export const HANG = 0.62
const FACE = "'Noto Serif Devanagari Variable'"

/** The text on ruled paper, as a square picture to send to someone. */
export async function drawPicture(text: string): Promise<Blob | null> {
  await document.fonts.load(`500 80px ${FACE}`, text)
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 1080
  canvas.lang = 'ne'
  const c = canvas.getContext('2d')!
  const edge = 96
  const room = 1080 - edge * 2
  let size = 132
  let lines: string[] = []
  const font = () => (c.font = `500 ${size}px ${FACE}, serif`)
  const tall = () => size * 1.72
  for (; size >= 26; size -= 2) {
    font()
    lines = []
    for (const line of text.trim().split('\n')) {
      let row = ''
      for (const word of line.split(' ')) {
        const longer = row ? `${row} ${word}` : word
        if (row && c.measureText(longer).width > room) {
          lines.push(row)
          row = word
        } else row = longer
      }
      lines.push(row)
    }
    if (lines.length * tall() <= room - 40 && lines.every((row) => c.measureText(row).width <= room)) break
  }
  c.fillStyle = '#fff'
  c.fillRect(0, 0, 1080, 1080)
  const top = (1080 - lines.length * tall()) / 2 + size * 1.02 - 20
  c.fillStyle = '#e6e8ec'
  for (let y = top - size * HANG - tall() * 12; y < 990; y += tall()) if (y > 60) c.fillRect(0, y, 1080, Math.max(2, size * 0.045))
  c.fillStyle = '#16181d'
  lines.forEach((line, i) => c.fillText(line, edge, top + i * tall()))
  c.fillStyle = '#d5341f'
  c.font = "600 30px 'Hanken Grotesk Variable', sans-serif"
  c.fillText('lipi.usethisweb.com', edge, 1080 - 48)
  return new Promise((done) => canvas.toBlob(done, 'image/png'))
}

/** Hands the picture to the phone's share sheet, or saves it. */
export async function sendPicture(text: string): Promise<boolean> {
  const blob = await drawPicture(text)
  if (!blob) return false
  const file = new File([blob], 'lipi.png', { type: 'image/png' })
  if (matchMedia('(pointer: coarse)').matches && navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file] })
      return false
    } catch (error) {
      if ((error as Error).name === 'AbortError') return false
    }
  }
  const link = document.createElement('a')
  link.href = URL.createObjectURL(blob)
  link.download = file.name
  link.click()
  setTimeout(() => URL.revokeObjectURL(link.href), 10000)
  return true
}
