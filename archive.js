// Shared by the offline browser build and the Node bundler.
function openArchive(bytes, unzipSync) {
  const limit = 8 * 1024 * 1024
  if (bytes.length > limit * 2) throw Error('O arquivo ultrapassa 16 MB.')
  const names = []
  if (bytes[0] === 80 && bytes[1] === 75) {
    let entries = 0
    unzipSync(bytes, {filter(entry) {
      if (++entries > 4096) throw Error('Muitos arquivos no ZIP.')
      const name = entry.name
      if (/\.(nes|smc|sfc)$/i.test(name) && !/(^|\/)(__MACOSX\/|\._)/i.test(name)) names.push(name)
      return false
    }})
    if (!names.length) throw Error('O ZIP não contém nenhum arquivo .nes, .sfc ou .smc.')
  }
  return {names, read(index = 0) {
    let data = bytes
    if (names.length) {
      let matched = false
      const files = unzipSync(bytes, {filter(entry) {
        if (matched || entry.name !== names[index]) return false
        if (entry.originalSize > limit + 512) throw Error('A ROM ultrapassa 8 MB.')
        return matched = true
      }})
      data = files[names[index]]
    }
    if (data.length >= 16 && data[0] === 78 && data[1] === 69 && data[2] === 83 && data[3] === 26) {
      if (data.length > limit / 2) throw Error('A ROM de NES ultrapassa 4 MB.')
      return data
    }
    // SMC copier dumps can carry an additional 512-byte header.
    if (data.length % 32768 === 512) data = data.subarray(512)
    if (data.length > limit || data.length < 32768 || data.length % 32768 !== 0 ||
        ![0x7fc0,0xffc0,0x407fc0,0x40ffc0].some(header =>
          data[header + 61] >= 128 && (data[header + 21] & 0xe0) === 0x20))
      throw Error('Formato inválido. Escolha .nes, .sfc, .smc ou .zip sem senha.')
    return data
  }}
}
if (typeof module !== 'undefined') module.exports = openArchive
