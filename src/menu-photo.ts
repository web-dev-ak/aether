import type { View } from './machine'
import './menu-photo.css'

type PhotoOptions = {
  btn: (id: string, text: string, icon?: 'ArrowLeft' | 'Camera' | 'EyeOff', style?: string) => string
  range: (label: string, key: string, min?: number, max?: number, step?: number, value?: number, suffix?: string) => string
  select: (label: string, key: string, options: string[], value?: number) => string
  check: (label: string, key: string, value?: number) => string
  time: string
  weather: string
  view: View
  exposure: number
  grade: number
  resolution: number
  hideRider: boolean
  backLabel?: string
}

export function renderPhoto(options: PhotoOptions) {
  const { btn, range, select, check, time, weather, view, exposure, grade, resolution, hideRider } = options
  return `<section class="panel photo-studio" aria-labelledby="photo-title">
    <header class="photo-studio-top">
      ${btn('back', options.backLabel ?? 'Exit photo mode', 'ArrowLeft', 'photo-exit')}
      <div><small>AETHER / STUDIO</small><h2 id="photo-title">Photo mode</h2></div>
      <p>Drag the scene to orbit. Scroll to zoom.</p>
    </header>
    <div class="photo-studio-body">
      <section class="photo-card" aria-labelledby="photo-shot">
        <h3 id="photo-shot">Frame your shot</h3>
        ${range('Field of view', 'photoFov', 18, 95, 1, view.photoFov, '°')}
        ${check('Hide rider', 'hideRider', +hideRider)}
        <details class="photo-more">
          <summary>Camera adjustments</summary>
          ${range('Camera lift', 'lift', -2, 4, 0.05, view.lift)}
          ${range('Pan', 'pan', -5, 5, 0.1, view.pan)}
          ${range('Lens blur', 'aperture', 0, 1, 0.05, view.aperture)}
        </details>
      </section>
      <section class="photo-card" aria-labelledby="photo-light">
        <h3 id="photo-light">Set the mood</h3>
        ${time}
        ${select('Color look', 'grade', ['Natural', 'Warm', 'Monochrome'], grade)}
        <details class="photo-more">
          <summary>Weather and light</summary>
          ${weather}
          ${range('Exposure', 'exposure', 0.35, 2, 0.05, exposure)}
        </details>
      </section>
      <details class="photo-card photo-more">
        <summary>Image size</summary>
        ${range('Render scale', 'resolution', 1, 4, 1, resolution, '×')}
      </details>
    </div>
    <footer class="photo-studio-actions">
      ${btn('hide', 'Hide UI', 'EyeOff', 'secondary')}
      ${btn('capture', 'Save photo', 'Camera', 'primary')}
    </footer>
  </section>`
}
