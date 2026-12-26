function systemFor(data){
  if(data.length>=4096 && !(data.length%4)){
    const magic=new DataView(data.buffer,data.byteOffset).getUint32(0)
    if([0x80371240,0x37804012,0x40123780].includes(magic))return 'n64'
  }
  if(data.length>=16 && data[0]===78 && data[1]===69 && data[2]===83 && data[3]===26)return 'nes'
  if(data.length>=0xc0 && data[0xb2]===0x96 && (data[3]===0xea || data[3]===0xeb))return 'gba'
  if(data.length>=0x4000){
    let check=0
    for(let i=0x134;i<=0x14c;i++)check=(check-data[i]-1)&255
    if(check===data[0x14d] && (data[0x104]===0xce || data[0x100]===0xc3))return data[0x143]&128?'gbc':'gb'
  }
  return 'snes'
}
// Shared by the offline browser build and the Node bundler.
function openArchive(bytes, unzipSync) {
  const limit = 8 * 1024 * 1024
  if (bytes.length > 72 * 1024 * 1024) throw Error('O arquivo ultrapassa 72 MB.')
  const names = []
  if (bytes[0] === 80 && bytes[1] === 75) {
    let entries = 0
    unzipSync(bytes, {filter(entry) {
      if (++entries > 4096) throw Error('Muitos arquivos no ZIP.')
      const name = entry.name
      if (/\.(nes|smc|sfc|gb|gbc|gba|z64|n64|v64)$/i.test(name) && !/(^|\/)(__MACOSX\/|\._)/i.test(name)) names.push(name)
      return false
    }})
    if (!names.length) throw Error('O ZIP não contém nenhum cartucho compatível.')
  }
  return {names, read(index = 0) {
    let data = bytes
    if (names.length) {
      let matched = false
      const files = unzipSync(bytes, {filter(entry) {
        if (matched || entry.name !== names[index]) return false
        if (entry.originalSize > limit * 8) throw Error('A ROM ultrapassa 64 MB.')
        return matched = true
      }})
      data = files[names[index]]
    }
    const system=systemFor(data)
    if(system!=='snes'){
      const max={gb:8,gbc:8,gba:32,nes:4,n64:64}[system]
      if(data.length>max*1024*1024)throw Error('A ROM ultrapassa '+max+' MB.')
      if(system==='n64' && data[0]!==0x80){
        const swap=data[0]===0x37?1:3
        for(let i=0;i<data.length;i++){
          const j=i^swap
          if(i<j){const tmp=data[i];data[i]=data[j];data[j]=tmp}
        }
      }
      return data
    }
    // SMC copier dumps can carry an additional 512-byte header.
    if (data.length % 32768 === 512) data = data.subarray(512)
    if (data.length > limit || data.length < 32768 || data.length % 32768 !== 0 ||
        ![0x7fc0,0xffc0,0x407fc0,0x40ffc0].some(header =>
          data[header + 61] >= 128 && (data[header + 21] & 0xe0) === 0x20))
      throw Error('Cartucho não reconhecido. Escolha uma ROM compatível ou um ZIP sem senha.')
    return data
  }}
}
if (typeof module !== 'undefined') module.exports = openArchive
