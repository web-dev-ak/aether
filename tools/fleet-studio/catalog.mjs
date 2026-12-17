export const fleet = {
  vortex: { name: 'Vortex R1000', type: 'SUPERBIKE', paint: '#bd161c', bar: 0.94 },
  spectre: { name: 'Spectre V4', type: 'SUPERBIKE', paint: '#ebeeed', bar: 0.964 },
  atlas: { name: 'Atlas 1250', type: 'ADVENTURE', paint: '#23544c', bar: 1.13 },
  nomad: { name: 'Nomad 650', type: 'ROADSTER', paint: '#f1a233', bar: 1.03 },
  phantom: { name: 'Phantom 900', type: 'STREET', paint: '#4e91ee', bar: 1 },
  monarch: { name: 'Monarch 1800', type: 'CRUISER', paint: '#252632', bar: 0.993 },
}

export const studioViews = {
  // X is rider right; Z forward is negative. The same framing is used for both versions.
  hero: { eye: [2.68, 1.53, -2.2], aim: [0, 0.63, -0.04], width: 2.66 },
  profile: { eye: [3.68, 1.04, -0.04], aim: [0, 0.61, -0.04], width: 2.72 },
  far: { eye: [-2.62, 1.63, 2.05], aim: [0, 0.62, 0.05], width: 2.66 },
  nose: { eye: [0.44, 1.38, -2.21], aim: [0, 0.86, -0.73], width: 1.12 },
  machine: { eye: [1.73, 0.94, -0.28], aim: [0.1, 0.53, 0.06], width: 1.45 },
  tail: { eye: [-0.39, 1.14, 2.18], aim: [0, 0.74, 0.75], width: 1.13 },
  controls: { eye: [0.07, 1.53, 0.22], aim: [0, 1.075, -0.46], width: 0.88 },
  'lock-left': {
    eye: [-1.4, 1.07, -1.22],
    aim: [0, 0.64, -0.46],
    width: 1.46,
    bar: -0.47,
    fork: 0.078,
    brake: 1,
    clutch: 1,
  },
  'lock-right': {
    eye: [1.4, 1.07, -1.22],
    aim: [0, 0.64, -0.46],
    width: 1.46,
    bar: 0.47,
    fork: -0.043,
    gas: 1,
  },
}
