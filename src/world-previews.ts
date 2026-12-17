// Selection art is derived from the project's own rendered AETHER captures.
// The preview is illustrative: the selected seed, time and weather still
// determine the actual ride. Keep the IDs in sync with config.ts.
export type WorldPreview = { image: string; alt: string; position?: string }

const directory = import.meta.env.BASE_URL + 'assets/world-previews/'
const preview = (id: number, alt: string, position?: string): WorldPreview => ({
  image: directory + id + '.webp',
  alt,
  position,
})

export const worldPreviews: Record<number, WorldPreview> = {
  0: preview(0, 'Paved Alpine road framed by an evergreen valley and distant peaks.'),
  1: preview(1, 'Layered Himalayan slopes and a road overlooking the valley.', '50% 52%'),
  2: preview(2, 'A Western Ghats road cut, with green escarpments across the ravine.'),
  3: preview(3, 'A road running between wildflower meadows.'),
  4: preview(4, 'Headlands and ocean beyond a winding Pacific coastal road.', '53% 48%'),
  5: preview(5, 'Patches of autumn colour alongside a wooded road.'),
  6: preview(6, 'Pink cherry trees over rolling hills alongside the road.'),
  7: preview(7, 'Rust-coloured canyon walls and a descending road.'),
  8: preview(8, 'A road in the snow-lined mountains of Nordic Winter.'),
  9: preview(9, 'Streetlights and a motorcycle on a night highway bend.', '66% 55%'),
  10: preview(10, 'Two in-game views from Endless Journey, on the coast and in the Himalayas.'),
  11: preview(11, 'A road beside the fjord with mountains above the far shore.'),
  12: preview(12, 'Pale grass and open fields across the Golden Plains.'),
  13: preview(13, 'A road winding through the trees of the Old Growth Forest.'),
  14: preview(14, 'Open rolling hills and low vegetation on Highland Moor.'),
}
