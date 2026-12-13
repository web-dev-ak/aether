import { generate } from './terrain'
self.onmessage = ({ data: { c, i, version } }) => {
  const tile = generate(c, i)
  const transfer = [tile.land, tile.pavement, tile.gravel, tile.grass].flatMap((obj) =>
    Object.values(obj)
      .filter(Boolean)
      .map((a) => a.buffer),
  )
  self.postMessage({ tile, version }, { transfer })
}
