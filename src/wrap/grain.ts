/* Figma's noise effect on these frames, measured from its renders: a monochrome grain that
   multiplies everything (type included) by ~0.875 on average, with a fine per-pixel spread. */
export function grainTile(size = 256, sigma = .05, mean = .875) {
  const c = document.createElement('canvas'); c.width = c.height = size
  const x = c.getContext('2d')!, img = x.createImageData(size, size)
  for (let i = 0; i < img.data.length; i += 4) {
    const g = Math.sqrt(-2 * Math.log(Math.random() || 1e-9)) * Math.cos(2 * Math.PI * Math.random())
    const v = Math.max(0, Math.min(255, Math.round(255 * (mean + g * sigma))))
    img.data[i] = img.data[i + 1] = img.data[i + 2] = v; img.data[i + 3] = 255
  }
  x.putImageData(img, 0, 0)
  return c.toDataURL('image/png')
}
