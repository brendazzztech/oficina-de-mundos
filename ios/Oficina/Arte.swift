import SwiftUI

private let tones: [Color] = [
    Color(red: 0.77, green: 0.58, blue: 1),
    Color(red: 0.35, green: 0.9, blue: 0.83),
    Color(red: 1, green: 0.65, blue: 0.39),
    Color(red: 1, green: 0.52, blue: 0.77),
    Color(red: 0.48, green: 0.81, blue: 1),
    Color(red: 1, green: 0.82, blue: 0.42)
]

struct Ceu: View {
    var body: some View {
        Canvas { context, size in
            let bounds = CGRect(origin: .zero, size: size)
            context.fill(Path(bounds), with: .color(Color(red: 0.025, green: 0.025, blue: 0.07)))
            context.fill(Path(bounds), with: .radialGradient(
                Gradient(colors: [tones[0].opacity(0.29), .clear]),
                center: CGPoint(x: size.width * 0.67, y: size.height * 0.46),
                startRadius: 0, endRadius: size.width * 0.8
            ))
            for i in 0..<360 {
                let x = CGFloat((i * 337 + 11) % 1021) / 1021 * size.width
                let y = CGFloat((i * 193 + 73) % 1031) / 1031 * size.height
                let radius = i % 29 == 0 ? 1.8 : 0.9
                context.fill(Path(ellipseIn: CGRect(x: x, y: y, width: radius, height: radius)),
                             with: .color(.white.opacity(i % 29 == 0 ? 0.8 : 0.31)))
            }
        }
    }
}

struct Orbita: View {
    var color: Int
    var galaxy: Bool

    var body: some View {
        Canvas { context, size in
            let center = CGPoint(x: size.width / 2, y: size.height / 2)
            let r = min(size.width, size.height) * 0.31
            let tone = tones[color]
            let bounds = CGRect(origin: .zero, size: size)
            context.fill(Path(bounds), with: .radialGradient(
                Gradient(colors: [tone.opacity(0.34), .clear]), center: center, startRadius: 0, endRadius: r * 1.8
            ))
            if galaxy {
                for i in 0..<290 {
                    let distance = CGFloat((i * 113) % 301) / 301 * r * 1.65
                    let angle = distance * 0.09 + CGFloat(i % 3) * 2.094 + CGFloat((i * 41) % 103) / 103
                    let x = center.x + distance * cos(angle)
                    let y = center.y + distance * (sin(angle) * 0.48 - cos(angle) * 0.25)
                    let dot = i % 9 == 0 ? 2.2 : 1.2
                    context.fill(Path(ellipseIn: CGRect(x: x, y: y, width: dot, height: dot)),
                                 with: .color(i % 7 == 0 ? .white : tone.opacity(0.75)))
                }
            } else {
                let disc = CGRect(x: center.x - r, y: center.y - r, width: r * 2, height: r * 2)
                context.fill(Path(ellipseIn: disc), with: .radialGradient(
                    Gradient(colors: [.white, tone, Color(red: 0.07, green: 0.045, blue: 0.17)]),
                    center: CGPoint(x: center.x - r * 0.45, y: center.y - r * 0.47),
                    startRadius: 0, endRadius: r * 1.6
                ))
                var ring = context
                ring.translateBy(x: center.x, y: center.y)
                ring.rotate(by: .degrees(-20))
                ring.stroke(Path(ellipseIn: CGRect(x: -r * 1.6, y: -r * 0.27, width: r * 3.2, height: r * 0.54)),
                            with: .color(tone.opacity(0.72)), lineWidth: max(1, r * 0.04))
            }
        }
    }
}
