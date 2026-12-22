import Foundation

struct Tarefa: Codable, Identifiable {
    var id: Int
    var text: String
    var done: Bool
}

struct TextoProjeto: Codable, Identifiable {
    var id: Int
    var title: String
    var body: String
}

struct Astro: Codable, Identifiable {
    enum Kind: String, Codable { case idea, project }
    var id: Int
    var title: String
    var note = ""
    var kind: Kind = .idea
    var color: Int
    var tasks: [Tarefa] = []
    var archived = false
    var sources: [Int] = []
    var mapPositions: [PosicaoDeAstro]? = nil
    var textos: [TextoProjeto]? = nil
}

struct PosicaoNoMapa: Codable {
    var x: Double
    var y: Double

    var valida: Bool { (0...1).contains(x) && (0...1).contains(y) }
}

struct PosicaoDeAstro: Codable {
    var scope: Int
    var position: PosicaoNoMapa
}

struct Galaxia: Codable, Identifiable {
    var id: Int
    var name: String
    var color: Int
    var members: [Int]
    var position: PosicaoNoMapa? = nil
}

struct Relacao: Codable {
    var from: Int
    var to: Int
}

struct Universo: Codable {
    static let maximumBytes = 8 * 1024 * 1024
    var version = 1
    var nextId = 1
    var items: [Astro] = []
    var galaxies: [Galaxia] = []
    var links: [Relacao] = []
    var resumeId: Int?

    var ativos: [Astro] { items.filter { !$0.archived } }
    var avulsos: [Astro] {
        let members = Set(galaxies.flatMap(\.members))
        return ativos.filter { !members.contains($0.id) }
    }

    mutating func capturar(_ title: String) {
        items.append(Astro(id: nextId, title: title, color: nextId % 6))
        nextId += 1
    }

    static func abrir(_ data: Data) throws -> Universo {
        guard data.count <= maximumBytes else { throw ArquivoInvalido("O arquivo excede 8 MiB.") }
        var universe = try JSONDecoder().decode(Self.self, from: data)
        guard [1, 2].contains(universe.version) else { throw ArquivoInvalido("Versão de arquivo incompatível.") }
        let ids = universe.items.map(\.id) + universe.galaxies.map(\.id) +
            universe.items.flatMap { $0.tasks.map(\.id) + ($0.textos ?? []).map(\.id) }
        guard universe.nextId > 0, universe.nextId < 9_007_199_254_740_991,
              Set(ids).count == ids.count, ids.allSatisfy({ $0 > 0 && $0 < universe.nextId }) else {
            throw ArquivoInvalido("IDs inválidos ou duplicados.")
        }
        let items = Dictionary(uniqueKeysWithValues: universe.items.map { ($0.id, $0) })
        func references(_ ids: [Int]) -> Bool {
            Set(ids).count == ids.count && ids.allSatisfy { items[$0] != nil }
        }
        for item in universe.items {
            guard valid(item.title, max: 72), item.note.utf16.count <= 4000,
                  (0..<6).contains(item.color), references(item.sources), !item.sources.contains(item.id),
                  (item.kind == .project || item.tasks.isEmpty),
                  item.tasks.allSatisfy({ valid($0.text, max: 180) }) else {
                throw ArquivoInvalido("Há um objeto inválido no universo.")
            }
            if let textos = item.textos {
                guard universe.version == 2, item.kind == .project,
                      textos.allSatisfy({ valid($0.title, max: 72) && valid($0.body, max: 32_000) }) else {
                    throw ArquivoInvalido("Há um texto de projeto inválido.")
                }
            }
        }
        var placed = Set<Int>()
        for g in universe.galaxies {
            guard valid(g.name, max: 72), (0..<6).contains(g.color), references(g.members) else {
                throw ArquivoInvalido("Uma galáxia tem dados ou membros inválidos.")
            }
            if let position = g.position, !position.valida {
                throw ArquivoInvalido("Uma galáxia tem posição inválida no mapa.")
            }
            for id in g.members where items[id]?.kind == .project {
                guard placed.insert(id).inserted else {
                    throw ArquivoInvalido("Um projeto pertence a mais de uma galáxia.")
                }
            }
        }
        let scopes = Set([0] + universe.galaxies.map(\.id))
        for item in universe.items {
            guard let positions = item.mapPositions else { continue }
            guard Set(positions.map(\.scope)).count == positions.count,
                  positions.allSatisfy({ scopes.contains($0.scope) && $0.position.valida }) else {
                throw ArquivoInvalido("Um astro tem posições inválidas, duplicadas ou em um mapa inexistente.")
            }
        }
        var pairs = Set<[Int]>()
        for link in universe.links {
            guard link.from != link.to, items[link.from] != nil, items[link.to] != nil,
                  pairs.insert([link.from, link.to].sorted()).inserted else {
                throw ArquivoInvalido("Existe uma relação inválida ou duplicada.")
            }
        }
        if let id = universe.resumeId, items[id]?.kind != .project || items[id]?.archived != false {
            universe.resumeId = nil
        }
        return universe
    }

    func arquivo() throws -> Data {
        let encoder = JSONEncoder()
        encoder.outputFormatting = [.prettyPrinted, .sortedKeys, .withoutEscapingSlashes]
        let data = try encoder.encode(self)
        guard data.count <= Self.maximumBytes else { throw ArquivoInvalido("O universo excede 8 MiB.") }
        return data
    }

    static func valid(_ text: String, max: Int) -> Bool {
        text.utf16.count <= max && !text.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty
    }

    static var exemplo: Self {
        var world = Self()
        world.capturar("Atlas de viagens")
        world.items[0].kind = .project
        world.items[0].note = "Reunir rotas, fotografias e relatos num atlas."
        world.items[0].tasks = [Tarefa(id: 2, text: "Gravar relatos locais", done: false)]
        world.nextId = 3
        for title in ["Diário de bordo", "Rotas verdes", "Horta vertical", "Estúdio criativo"] {
            world.capturar(title)
        }
        world.items[4].kind = .project
        world.galaxies = [
            Galaxia(id: 7, name: "Viagens", color: 0, members: [1, 3, 4]),
            Galaxia(id: 8, name: "Natureza", color: 1, members: [4, 5]),
            Galaxia(id: 9, name: "Criação", color: 2, members: [3, 6]),
        ]
        world.links = [Relacao(from: 1, to: 3), Relacao(from: 1, to: 4)]
        world.nextId = 10
        return world
    }
}

struct ArquivoInvalido: LocalizedError {
    let errorDescription: String?
    init(_ message: String) { errorDescription = message }
}
