// Keep fractional display time but discard missed frames after a stall.
function makeClock(fps){
  const period=1000/fps
  let previous,credit=0
  return now=>{
    if(previous===undefined){previous=now;return false}
    credit+=Math.max(0,now-previous)
    previous=now
    if(credit<period-.25)return false
    credit-=period
    if(credit>=period-.25)credit=0
    return true
  }
}
if(typeof module!=='undefined')module.exports=makeClock
