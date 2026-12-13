import fs from 'node:fs'
import sharp from 'sharp'
const parts = fs
  .readdirSync('previews/parts')
  .filter((f) => f.endsWith('.png'))
  .map((f) => 'parts/' + f.slice(0, -4))
const items = [...parts, 'guardrail', 'chevron', 'bridge', 'lamp', 'gallery', 'chalet']
const width = 7 * 306 + 28,
  height = 3 * 328 + 135,
  draw = []
const svg = (s, w, h) =>
  Buffer.from(
    '<svg xmlns="http://www.w3.org/2000/svg" width="' + w + '" height="' + h + '">' + s + '</svg>',
  )
draw.push({
  input: svg(
    '<text x="28" y="64" font-family="Arial" font-size="39" font-weight="bold" fill="white" letter-spacing="5">AETHER</text><text x="265" y="63" fill="#d1fa7d" font-family="Arial" font-size="24" letter-spacing="3">COMPONENT LIBRARY</text><text x="2130" y="62" text-anchor="end" font-family="Arial" font-size="20" letter-spacing="2" fill="#b0bbbf">SCULTA    /    GLB</text>',
    width,
    94,
  ),
  left: 0,
  top: 0,
})
for (const [i, id] of items.entries()) {
  const x = 27 + (i % 7) * 306,
    y = 102 + Math.floor(i / 7) * 328
  const label = id.replace('parts/', '').replaceAll('-', ' ').toUpperCase()
  const input = await sharp('previews/' + id + '.png')
    .extract({
      left: 0,
      top: 27,
      width: id.includes('/') ? 512 : 850,
      height: id.includes('/') ? 485 : 823,
    })
    .resize(290, 268, { fit: 'contain', background: '#f4f6fb' })
    .png()
    .toBuffer()
  draw.push(
    { input, left: x, top: y },
    {
      input: svg(
        '<text x="2" y="28" font-family="Arial" font-size="17" font-weight="bold" letter-spacing="1.1" fill="white">' +
          label +
          '</text>',
        290,
        47,
      ),
      left: x,
      top: y + 269,
    },
  )
}
await sharp({ create: { width, height, channels: 3, background: '#111719' } })
  .composite(draw)
  .jpeg({ quality: 92 })
  .toFile('previews/library.jpg')
