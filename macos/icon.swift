import AppKit
let image = NSImage(size:NSSize(width:1024,height:1024))
image.lockFocus()
func shape(_ x:Int,_ y:Int,_ width:Int,_ height:Int,_ radius:Int,_ rgb:Int){
    NSColor(srgbRed:CGFloat(rgb>>16)/255,green:CGFloat((rgb>>8)&255)/255,blue:CGFloat(rgb&255)/255,alpha:1).setFill()
    NSBezierPath(roundedRect:NSRect(x:x,y:y,width:width,height:height),xRadius:CGFloat(radius),yRadius:CGFloat(radius)).fill()
}
shape(80,80,864,864,197,0x102139)
shape(174,295,676,392,116,0x081222)
shape(174,320,676,392,116,0xEDF5FF)
shape(251,478,215,76,14,0x102139)
shape(321,409,76,215,14,0x102139)
shape(535,398,118,118,59,0x18B7A2)
shape(664,507,118,118,59,0xFA5360)
image.unlockFocus()
let bitmap = NSBitmapImageRep(data:image.tiffRepresentation!)!
try bitmap.representation(using:.png,properties:[:])!.write(to:URL(fileURLWithPath:"dist/Icon.png"))
