import modelo from '../outputs/oficina-v3/entregas.js';

export class PedidoDoEstudioInvalido extends Error {}

export function prepararEstudio(db) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS pedidos_estudio (
      titular TEXT NOT NULL,
      id TEXT NOT NULL,
      titulo TEXT NOT NULL,
      pedido TEXT NOT NULL,
      criado TEXT NOT NULL,
      entrega TEXT,
      entregue TEXT,
      PRIMARY KEY(titular, id)
    ) STRICT;
    CREATE INDEX IF NOT EXISTS estudo_pedidos_ativos ON pedidos_estudio (titular, criado)
      WHERE entrega IS NULL;
  `);
  const incluir = db.prepare(`
    INSERT INTO pedidos_estudio (titular, id, titulo, pedido, criado)
    VALUES (?, ?, ?, ?, ?) ON CONFLICT (titular, id) DO NOTHING
  `);
  const localizar = db.prepare(`
    SELECT id, titulo, pedido, criado, entrega, entregue FROM pedidos_estudio WHERE titular = ? AND id = ?
  `);
  const concluir = db.prepare(`
    UPDATE pedidos_estudio SET entrega = ?, entregue = ?
    WHERE titular = ? AND id = ? AND entrega IS NULL
  `);
  const pendentes = db.prepare(`
    SELECT id, titulo, pedido, criado FROM pedidos_estudio
    WHERE titular = ? AND entrega IS NULL ORDER BY criado, id LIMIT 8
  `);

  return {
    publicar(titular, { id, titulo, pedido }) {
      incluir.run(titular, id, titulo, pedido, new Date().toISOString());
      const existente = localizar.get(titular, id);
      if (existente.titulo !== titulo || existente.pedido !== pedido) {
        throw new PedidoDoEstudioInvalido('Este pedido já foi publicado. Use outra página para enviar um novo pedido.');
      }
      return { id };
    },
    ler(titular, id) {
      const registro = localizar.get(titular, id);
      if (registro) return { ...registro, entrega: registro.entrega ? JSON.parse(registro.entrega) : null };
    },
    listar(titular, id) {
      if (!id) return pendentes.all(titular);
      const registro = localizar.get(titular, id);
      if (!registro || registro.entrega) return [];
      return [{ id, titulo: registro.titulo, pedido: registro.pedido, criado: registro.criado }];
    },
    entregar(titular, id, valor) {
      let entrega;
      try { entrega = JSON.stringify(modelo.ler(valor)); }
      catch (erro) { throw new PedidoDoEstudioInvalido(erro.message); }
      concluir.run(entrega, new Date().toISOString(), titular, id);
      const registro = localizar.get(titular, id);
      if (!registro) throw new PedidoDoEstudioInvalido('Pedido do Estúdio não encontrado.');
      if (registro.entrega !== entrega) throw new PedidoDoEstudioInvalido('O pedido já tem uma entrega registrada.');
      return { id, entregue: registro.entregue };
    },
  };
}
