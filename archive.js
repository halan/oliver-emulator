// Shared by the offline browser build and the Node bundler.
function openArchive(bytes, unzipSync) {
  const limit = 4 * 1024 * 1024
  if (bytes.length > limit * 4) throw Error('O arquivo ultrapassa 16 MB.')
  const names = []
  if (bytes[0] === 80 && bytes[1] === 75) {
    let entries = 0
    unzipSync(bytes, {filter(entry) {
      if (++entries > 4096) throw Error('Muitos arquivos no ZIP.')
      const name = entry.name
      if (/\.nes$/i.test(name) && !/(^|\/)(__MACOSX\/|\._)/i.test(name)) names.push(name)
      return false
    }})
    if (!names.length) throw Error('O ZIP não contém nenhum arquivo .nes.')
  }
  return {names, read(index = 0) {
    let data = bytes
    if (names.length) {
      let matched = false
      const files = unzipSync(bytes, {filter(entry) {
        if (matched || entry.name !== names[index]) return false
        if (entry.originalSize > limit) throw Error('A ROM ultrapassa 4 MB.')
        return matched = true
      }})
      data = files[names[index]]
    }
    if (data.length > limit) throw Error('A ROM ultrapassa 4 MB.')
    if (data.length < 16 || data[0] !== 78 || data[1] !== 69 || data[2] !== 83 || data[3] !== 26)
      throw Error('ROM inválida. Escolha um .nes ou .zip sem senha.')
    return data
  }}
}
if (typeof module !== 'undefined') module.exports = openArchive
