// Pack the matching trunk UV island of the Island Tree 01 CC0 source
// into a small repeating material. Keep diffuse and normal texels aligned.
import sharp from 'sharp'
for (const [pass, name] of [
  ['diff', 'bark'],
  ['nor_gl', 'bark-nor'],
]) {
  await sharp('.source/textures/island_tree_01_' + pass + '_1k.jpg')
    .extract({ left: 598, top: 158, width: 216, height: 225 })
    .webp({ quality: 93 })
    .toFile('public/assets/' + name + '.webp')
}
