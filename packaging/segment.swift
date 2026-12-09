// Subject cutout with Apple's on-device Vision framework.
// usage: segment <input image> <output.png> [person|foreground]
// Writes an RGBA PNG the same size as the input with the background transparent.
// "person" (default) gives the tightest edge around people; "foreground" also
// keeps objects they hold or sit in. Each falls back to the other.
import AppKit
import CoreImage
import Foundation
import Vision

let args = CommandLine.arguments
guard args.count == 3 || args.count == 4 else {
    FileHandle.standardError.write("usage: segment <in> <out.png> [person|foreground]\n".data(using: .utf8)!)
    exit(2)
}
let inURL = URL(fileURLWithPath: args[1])
let outURL = URL(fileURLWithPath: args[2])
let mode = args.count == 4 ? args[3] : "person"
guard let ci = CIImage(contentsOf: inURL) else {
    FileHandle.standardError.write("cannot read input\n".data(using: .utf8)!)
    exit(1)
}
let handler = VNImageRequestHandler(ciImage: ci, options: [:])
let ctx = CIContext()

func personMask() -> CIImage? {
    let req = VNGeneratePersonSegmentationRequest()
    req.qualityLevel = .accurate
    req.outputPixelFormat = kCVPixelFormatType_OneComponent8
    try? handler.perform([req])
    guard let buf = req.results?.first?.pixelBuffer else { return nil }
    let m = CIImage(cvPixelBuffer: buf)
    let sx = ci.extent.width / m.extent.width, sy = ci.extent.height / m.extent.height
    let scaled = m.transformed(by: CGAffineTransform(scaleX: sx, y: sy))
    // An almost-empty mask means no person was found.
    guard let avg = CIFilter(name: "CIAreaAverage", parameters: [
        kCIInputImageKey: scaled, kCIInputExtentKey: CIVector(cgRect: ci.extent),
    ])?.outputImage else { return scaled }
    var px = [UInt8](repeating: 0, count: 4)
    ctx.render(avg, toBitmap: &px, rowBytes: 4, bounds: CGRect(x: 0, y: 0, width: 1, height: 1),
               format: .RGBA8, colorSpace: nil)
    return px[0] > 3 ? scaled : nil
}

func foregroundMask() -> CIImage? {
    if #available(macOS 14.0, *) {
        let req = VNGenerateForegroundInstanceMaskRequest()
        do {
            try handler.perform([req])
            if let obs = req.results?.first {
                let buf = try obs.generateScaledMaskForImage(forInstances: obs.allInstances, from: handler)
                return CIImage(cvPixelBuffer: buf)
            }
        } catch {}
    }
    return nil
}

let mask = mode == "foreground" ? (foregroundMask() ?? personMask()) : (personMask() ?? foregroundMask())
guard let m = mask else {
    FileHandle.standardError.write("no subject found\n".data(using: .utf8)!)
    exit(3)
}
let clear = CIImage(color: .clear).cropped(to: ci.extent)
let blend = CIFilter(name: "CIBlendWithMask")!
blend.setValue(ci, forKey: kCIInputImageKey)
blend.setValue(clear, forKey: kCIInputBackgroundImageKey)
blend.setValue(m, forKey: kCIInputMaskImageKey)
guard let out = blend.outputImage?.cropped(to: ci.extent) else { exit(1) }
do {
    try ctx.writePNGRepresentation(of: out, to: outURL, format: .RGBA8,
                                   colorSpace: CGColorSpace(name: CGColorSpace.sRGB)!)
} catch {
    FileHandle.standardError.write("write failed: \(error)\n".data(using: .utf8)!)
    exit(1)
}
print(outURL.path)
