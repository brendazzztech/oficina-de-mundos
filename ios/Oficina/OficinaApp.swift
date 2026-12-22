import SwiftUI
import UniformTypeIdentifiers

@main
struct OficinaApp: App {
    var body: some Scene {
        WindowGroup {
            OficinaView()
                .preferredColorScheme(.dark)
                .tint(Color(red: 0.82, green: 0.72, blue: 1))
        }
    }
}

struct DocumentoUniverso: FileDocument {
    static let readableContentTypes: [UTType] = [.json]
    var data: Data

    init(data: Data) { self.data = data }
    init(configuration: ReadConfiguration) throws {
        guard let bytes = configuration.file.regularFileContents else { throw ArquivoInvalido("Arquivo vazio.") }
        data = bytes
    }
    func fileWrapper(configuration: WriteConfiguration) throws -> FileWrapper {
        FileWrapper(regularFileWithContents: data)
    }
}

struct OficinaView: View {
    private enum Aba: String, CaseIterable { case mapa = "Universo", lista = "Lista" }
    private enum Painel: String, Identifiable {
        case captura, busca
        var id: String { rawValue }
    }

    @State private var universo = Universo()
    @State private var aba = Aba.mapa
    @State private var painel: Painel?
    @State private var recorte: Int?
    @State private var caminho: [Int] = []
    @State private var consulta = ""
    @State private var titulo = ""
    @State private var importando = false
    @State private var exportando = false
    @State private var alterado = false
    @State private var documento: DocumentoUniverso?
    @State private var pendente: Universo?
    @State private var substituir = false
    @State private var erro: String?

    var body: some View {
        NavigationStack(path: $caminho) {
            VStack(spacing: 0) {
                Picker("Visualização", selection: $aba) {
                    ForEach(Aba.allCases, id: \.self) { Text($0.rawValue) }
                }
                .pickerStyle(.segmented)
                .padding(.horizontal)
                .padding(.vertical, 9)
                if aba == .mapa {
                    mapa
                } else {
                    List {
                        ForEach(universo.ativos) { astro in link(astro) }
                    }
                    .overlay { if universo.ativos.isEmpty { ContentUnavailableView("Universo vazio", systemImage: "sparkle") } }
                    .scrollContentBackground(.hidden)
                }
            }
            .background(Color(red: 0.03, green: 0.03, blue: 0.08))
            .navigationTitle("Oficina de Mundos")
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .topBarLeading) {
                    Menu("Arquivos", systemImage: "folder") {
                        Button("Salvar universo", systemImage: "square.and.arrow.down") { salvar() }
                        Button("Abrir universo", systemImage: "folder") { importando = true }
                    }
                }
                ToolbarItemGroup(placement: .topBarTrailing) {
                    Button("Buscar", systemImage: "magnifyingglass") { consulta = ""; painel = .busca }
                    Button("Nova ideia", systemImage: "plus.circle.fill") { abrirCaptura() }
                }
            }
            .navigationDestination(for: Int.self) { id in detalhe(id) }
        }
        .sheet(item: $painel) { content in
            NavigationStack {
                Group {
                    switch content {
                    case .captura:
                        Form {
                            TextField("O que você quer guardar?", text: $titulo)
                            Button("Criar ideia", action: capturar)
                                .disabled(!Universo.valid(titulo, max: 72))
                        }
                    case .busca:
                        List {
                            ForEach(universo.ativos) { astro in
                                if !consulta.isEmpty && matches(astro.title + " " + astro.note) {
                                    Button(astro.title) { painel = nil; caminho.append(astro.id) }
                                }
                                ForEach(astro.tasks.filter { !consulta.isEmpty && matches($0.text) }) { task in
                                    Button {
                                        painel = nil
                                        caminho.append(astro.id)
                                    } label: {
                                        VStack(alignment: .leading) {
                                            Text(task.text)
                                            Text(astro.title).font(.caption).foregroundStyle(.secondary)
                                        }
                                    }
                                }
                            }
                        }
                        .searchable(text: $consulta, prompt: "Ideia, projeto ou tarefa")
                    }
                }
                .navigationTitle(content == .captura ? "Nova ideia" : "Buscar")
                .navigationBarTitleDisplayMode(.inline)
                .toolbar { ToolbarItem(placement: .cancellationAction) { Button("Fechar") { painel = nil } } }
            }
            .presentationDetents([.medium, .large])
        }
        .fileImporter(isPresented: $importando, allowedContentTypes: [.json], onCompletion: abrir)
        .fileExporter(isPresented: $exportando, document: documento, contentType: .json,
                      defaultFilename: "Meu universo.oficina") { result in
            switch result {
            case .success: alterado = false
            case .failure(let error): erro = error.localizedDescription
            }
        }
        .confirmationDialog("Substituir universo aberto?", isPresented: $substituir, titleVisibility: .visible) {
            Button("Substituir universo", role: .destructive) {
                if let novo = pendente { trocar(novo) }
                pendente = nil
            }
            Button("Cancelar", role: .cancel) { pendente = nil }
        } message: {
            Text("Há alterações nesta sessão. Cancele se precisar salvá-las antes de abrir outro arquivo.")
        }
        .alert("Oficina de Mundos", isPresented: Binding(get: { erro != nil }, set: { if !$0 { erro = nil } })) {
            Button("OK") { erro = nil }
        } message: { Text(erro ?? "") }
    }

    private var mapa: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 20) {
                if let recorte {
                    Button("Ver universo completo", systemImage: "chevron.left") { self.recorte = nil }
                    Text(universo.galaxies.first { $0.id == recorte }?.name ?? "Ideias avulsas")
                        .font(.largeTitle.bold())
                    let astros = recorte == 0 ? universo.avulsos : universo.ativos.filter { astro in
                        universo.galaxies.first { $0.id == recorte }?.members.contains(astro.id) == true
                    }
                    ForEach(astros) { astro in link(astro) }
                    if astros.isEmpty { Text("Nenhum objeto neste grupo.").foregroundStyle(.secondary) }
                } else {
                    Text("Meu universo").font(.largeTitle.bold())
                    if let astro = universo.ativos.first(where: { $0.id == universo.resumeId && $0.kind == .project }) {
                        Button { caminho.append(astro.id) } label: {
                            VStack(alignment: .leading, spacing: 4) {
                                Text("Retomar de onde parei").font(.headline)
                                Text(astro.tasks.first(where: { !$0.done })?.text ?? astro.title)
                                    .foregroundStyle(.secondary)
                            }
                            .frame(maxWidth: .infinity, alignment: .leading)
                            .padding(12)
                            .background(.regularMaterial, in: .rect(cornerRadius: 12))
                        }
                        .buttonStyle(.plain)
                    }
                    if universo.ativos.isEmpty && universo.galaxies.isEmpty {
                        VStack(spacing: 16) {
                            Orbita(color: 0, galaxy: false).frame(width: 245, height: 180)
                            Text("Seu universo começa com uma ideia").font(.title2.bold()).multilineTextAlignment(.center)
                            Button(action: abrirCaptura) {
                                Text("Criar primeira ideia")
                                    .foregroundStyle(Color(red: 0.10, green: 0.05, blue: 0.18))
                            }
                            .buttonStyle(.borderedProminent)
                            .controlSize(.large)
                            Button("Explorar exemplos") { trocar(.exemplo) }.buttonStyle(.bordered)
                        }
                        .frame(maxWidth: .infinity)
                    } else {
                        LazyVGrid(columns: [GridItem(.adaptive(minimum: 146), spacing: 14)], spacing: 12) {
                            ForEach(universo.galaxies) { g in
                                grupo(g.id, name: g.name, color: g.color,
                                      count: universo.ativos.filter { g.members.contains($0.id) }.count)
                            }
                            if !universo.avulsos.isEmpty {
                                grupo(0, name: "Ideias avulsas", color: 4, count: universo.avulsos.count)
                            }
                        }
                    }
                }
            }
            .padding(20)
        }
        .background { Ceu().ignoresSafeArea(edges: .bottom).accessibilityHidden(true) }
    }

    private func grupo(_ id: Int, name: String, color: Int, count: Int) -> some View {
        Button { recorte = id } label: {
            VStack(spacing: 2) {
                Orbita(color: color, galaxy: id != 0)
                    .frame(height: 118).accessibilityHidden(true)
                Text(name).font(.headline).multilineTextAlignment(.center)
                Text(count == 1 ? "1 objeto" : "\(count) objetos").font(.caption).foregroundStyle(.secondary)
            }
            .frame(maxWidth: .infinity, minHeight: 44)
        }
        .accessibilityElement(children: .combine)
        .buttonStyle(.plain)
    }

    private func link(_ astro: Astro) -> some View {
        NavigationLink(value: astro.id) {
            HStack {
                Orbita(color: astro.color, galaxy: false).frame(width: 54, height: 40).accessibilityHidden(true)
                VStack(alignment: .leading) {
                    Text(astro.title)
                    Text(astro.kind == .project ? "Projeto" : "Ideia").font(.caption).foregroundStyle(.secondary)
                }
            }
        }
    }

    @ViewBuilder private func detalhe(_ id: Int) -> some View {
        if let i = universo.items.firstIndex(where: { $0.id == id }) {
            let astro = universo.items[i]
            List {
                if !astro.note.isEmpty { Section("Descrição") { Text(astro.note) } }
                if astro.kind == .project {
                    if let textos = astro.textos, !textos.isEmpty {
                        Section("Textos") {
                            ForEach(textos) { texto in
                                DisclosureGroup(texto.title) {
                                    Text(verbatim: texto.body).textSelection(.enabled)
                                }
                            }
                        }
                    }
                    Section("Tarefas") {
                        ForEach(astro.tasks) { task in
                            Button {
                                guard let index = universo.items[i].tasks.firstIndex(where: { $0.id == task.id }) else { return }
                                universo.items[i].tasks[index].done.toggle()
                                alterado = true
                            } label: {
                                Label(task.text, systemImage: task.done ? "checkmark.circle.fill" : "circle")
                            }
                        }
                        if astro.tasks.isEmpty { Text("Este projeto ainda não tem tarefas.").foregroundStyle(.secondary) }
                    }
                }
                let related = universo.links.filter { $0.from == id || $0.to == id }.map { $0.from == id ? $0.to : $0.from }
                let neighbors = universo.ativos.filter { related.contains($0.id) }
                if !neighbors.isEmpty { Section("Conexões") { ForEach(neighbors) { link($0) } } }
            }
            .navigationTitle(astro.title)
            .onAppear {
                if astro.kind == .project && !astro.archived && universo.resumeId != id {
                    universo.resumeId = id
                    alterado = true
                }
            }
        } else {
            ContentUnavailableView("Objeto não encontrado", systemImage: "sparkle")
        }
    }

    private func matches(_ text: String) -> Bool {
        text.range(of: consulta, options: [.caseInsensitive, .diacriticInsensitive]) != nil
    }

    private func abrirCaptura() { titulo = ""; painel = .captura }
    private func capturar() {
        let text = titulo.trimmingCharacters(in: .whitespacesAndNewlines)
        guard Universo.valid(text, max: 72) else { return }
        universo.capturar(text)
        alterado = true
        painel = nil
    }
    private func salvar() {
        do {
            documento = DocumentoUniverso(data: try universo.arquivo())
            exportando = true
        } catch { erro = error.localizedDescription }
    }
    private func abrir(_ resultado: Result<URL, Error>) {
        do {
            let url = try resultado.get()
            let access = url.startAccessingSecurityScopedResource()
            defer { if access { url.stopAccessingSecurityScopedResource() } }
            let size = try url.resourceValues(forKeys: [.fileSizeKey]).fileSize ?? 0
            guard size <= Universo.maximumBytes else { throw ArquivoInvalido("O arquivo excede 8 MiB.") }
            let novo = try Universo.abrir(Data(contentsOf: url))
            if alterado { pendente = novo; substituir = true } else { trocar(novo) }
        } catch is DecodingError {
            erro = "O arquivo está incompleto ou contém dados inválidos."
        } catch { erro = error.localizedDescription }
    }
    private func trocar(_ novo: Universo) {
        universo = novo
        alterado = false
        caminho = []
        recorte = nil
        aba = .mapa
    }
}
