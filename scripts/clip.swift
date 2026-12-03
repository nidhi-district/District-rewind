// Prepares the hand clip for the wrap from the Gemini video (design/clip/source.mp4):
//   swift scripts/clip.swift <video.mp4>        (npm run clip)
// 1. Re-encodes it, video only, with a keyframe every 4 frames so scrubbing is smooth on a phone
//    (the source has one keyframe for the whole clip) → public/wrap/hand.mp4
// 2. Exports its first frame and the frame where the hand has turned (2.0 s), which the plates
//    use until the video is ready → design/clip/hand-0.png, design/clip/hand-end.png
// Then run `npm run plates` and `npm run bundle:wrap`.
import AVFoundation
import AppKit

let args = CommandLine.arguments
guard args.count > 1 else { print("usage: swift scripts/clip.swift <video.mp4>"); exit(1) }
let here = URL(fileURLWithPath: #filePath).deletingLastPathComponent().deletingLastPathComponent()
let source = AVURLAsset(url: URL(fileURLWithPath: args[1]))
let outVideo = here.appendingPathComponent("public/wrap/hand.mp4")
let stills: [(Double, String)] = [(0, "design/clip/hand-0.png"), (2.0, "design/clip/hand-end.png")]
let done = DispatchSemaphore(value: 0)

Task {
  do {
    let track = try await source.loadTracks(withMediaType: .video)[0]
    let size = try await track.load(.naturalSize), fps = try await track.load(.nominalFrameRate)
    let reader = try AVAssetReader(asset: source)
    let output = AVAssetReaderTrackOutput(track: track, outputSettings: [kCVPixelBufferPixelFormatTypeKey as String: kCVPixelFormatType_32BGRA])
    reader.add(output)
    try? FileManager.default.removeItem(at: outVideo)
    let writer = try AVAssetWriter(outputURL: outVideo, fileType: .mp4)
    let input = AVAssetWriterInput(mediaType: .video, outputSettings: [
      AVVideoCodecKey: AVVideoCodecType.h264, AVVideoWidthKey: Int(size.width), AVVideoHeightKey: Int(size.height),
      AVVideoCompressionPropertiesKey: [
        AVVideoAverageBitRateKey: 2_400_000, AVVideoMaxKeyFrameIntervalKey: 4, AVVideoAllowFrameReorderingKey: false,
        AVVideoProfileLevelKey: AVVideoProfileLevelH264HighAutoLevel, AVVideoExpectedSourceFrameRateKey: Int(fps.rounded()),
      ]])
    input.expectsMediaDataInRealTime = false
    writer.add(input); writer.shouldOptimizeForNetworkUse = true
    reader.startReading(); writer.startWriting(); writer.startSession(atSourceTime: .zero)
    while let sample = output.copyNextSampleBuffer() {
      while !input.isReadyForMoreMediaData { usleep(2000) }
      input.append(sample)
    }
    input.markAsFinished()
    await writer.finishWriting()
    guard writer.status == .completed else { throw writer.error ?? NSError(domain: "clip", code: 1) }
    print("wrote public/wrap/hand.mp4")

    let generator = AVAssetImageGenerator(asset: AVURLAsset(url: outVideo))
    generator.requestedTimeToleranceBefore = .zero; generator.requestedTimeToleranceAfter = .zero
    for (time, path) in stills {
      let (image, _) = try await generator.image(at: CMTime(seconds: time, preferredTimescale: 6000))
      let url = here.appendingPathComponent(path)
      try FileManager.default.createDirectory(at: url.deletingLastPathComponent(), withIntermediateDirectories: true)
      try NSBitmapImageRep(cgImage: image).representation(using: .png, properties: [:])!.write(to: url)
      print("wrote \(path)")
    }
  } catch { print("error: \(error)"); exit(1) }
  done.signal()
}
done.wait()
