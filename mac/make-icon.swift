// Makes the Mac app's icon from the phone's (icon-512.png): the same yellow square, drawn as a Mac icon (a rounded
// square with the margin macOS icons keep, and a soft shadow), at every size an .icns needs.
// mac/build.sh runs it: swift make-icon.swift <icon-512.png> <out.iconset>
import AppKit

let args = CommandLine.arguments
guard args.count == 3, let source = NSImage(contentsOfFile: args[1]) else {
  print("use: swift make-icon.swift <icon.png> <out.iconset>"); exit(1)
}
let out = URL(fileURLWithPath: args[2])
try? FileManager.default.createDirectory(at: out, withIntermediateDirectories: true)

func draw(_ px: Int) -> Data? {
  let rep = NSBitmapImageRep(bitmapDataPlanes: nil, pixelsWide: px, pixelsHigh: px, bitsPerSample: 8, samplesPerPixel: 4,
                             hasAlpha: true, isPlanar: false, colorSpaceName: .deviceRGB, bytesPerRow: 0, bitsPerPixel: 0)!
  NSGraphicsContext.saveGraphicsState()
  NSGraphicsContext.current = NSGraphicsContext(bitmapImageRep: rep)
  let s = CGFloat(px)
  let box = NSRect(x: s * 0.1, y: s * 0.1, width: s * 0.8, height: s * 0.8) // Apple's 824 of 1024, with room for the shadow
  let shape = NSBezierPath(roundedRect: box, xRadius: s * 0.18, yRadius: s * 0.18)
  let shadow = NSShadow()
  shadow.shadowColor = NSColor.black.withAlphaComponent(0.3)
  shadow.shadowBlurRadius = s * 0.02
  shadow.shadowOffset = NSSize(width: 0, height: -s * 0.008)
  NSGraphicsContext.saveGraphicsState()
  shadow.set()
  NSColor(red: 1, green: 0.82, blue: 0, alpha: 1).setFill()
  shape.fill()
  NSGraphicsContext.restoreGraphicsState()
  shape.addClip()
  source.draw(in: box, from: .zero, operation: .sourceOver, fraction: 1)
  NSGraphicsContext.restoreGraphicsState()
  return rep.representation(using: .png, properties: [:])
}

for size in [16, 32, 128, 256, 512] {
  try? draw(size)?.write(to: out.appendingPathComponent("icon_\(size)x\(size).png"))
  try? draw(size * 2)?.write(to: out.appendingPathComponent("icon_\(size)x\(size)@2x.png"))
}
