/** Atlas catalog. Off Road IDs start at 1 (0 is the classic road generator). */
const preview = (name: string, alt: string) => ({
  image: import.meta.env.BASE_URL + 'route-previews/offroad-' + name + '.svg',
  alt,
  position: 'center 56%',
})

export const offroadCatalog = [
  {
    name: 'Caucasus Steppe',
    terrain: 'GOLDEN GRASSLAND',
    character: 'Rolling ridges',
    description: 'Follow the dirt track between golden folds, or take your own line over the grassy ridges.',
    time: 17.25, weather: 1,
    art: preview('caucasus', 'Illustration of a dirt track through sunlit golden ridges.'),
  },
  {
    name: 'Icelandic Highlands',
    terrain: 'VOLCANIC HIGHLANDS',
    character: 'Basalt and moss',
    description: 'Cross dark volcanic gravel and moss-covered slopes under a cool northern sky.',
    time: 13.25, weather: 2,
    art: preview('iceland', 'Illustration of a volcanic gravel trail among moss and glacial peaks.'),
  },
  {
    name: 'Patagonian Steppe',
    terrain: 'ARID STEPPE',
    character: 'Wind and open country',
    description: 'Pick a line through dry scrub and broad, windswept valleys beneath distant mountain slopes.',
    time: 16.75, weather: 1,
    art: preview('patagonia', 'Illustration of a sandy trail through Patagonian scrub below the Andes.'),
  },
  {
    name: 'Chachuna Valley',
    terrain: 'DRY BADLANDS',
    character: 'Gullies and mesa tops',
    description: 'Explore warm clay ridges and eroded gullies, then find your way back up to the high ground.',
    time: 17.7, weather: 1,
    art: preview('chachuna', 'Illustration of a winding track above the eroded gullies of Chachuna Valley.'),
  },
] as const

export const offroadEntry = (id = 0) => offroadCatalog[id - 1]
