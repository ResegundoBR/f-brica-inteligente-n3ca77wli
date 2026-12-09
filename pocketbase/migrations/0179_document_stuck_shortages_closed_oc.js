// Migration 0179 — DOCUMENTAÇÃO de solicitações presas em OC encerrada.
// Registros de material_shortages vinculados a uma OC já "Recebida" (com received_quantity 0)
// ficaram com o item preso na OC encerrada e sumiram de Compras. Esta migration APENAS
// registra na observação que ficaram presos e foram reexibidos pela trava de Compras
// (shortageOcMap: só OC Pendente/Enviada prende o item).
// Não altera quantidades, status nem a OC. Idempotente (marcador evita nova gravação).
migrate(
  (app) => {
    const ids = ['dwp230hk766x1sx', '93ik7o9w2fcw048', '2zgkcswk4679yhb']
    const marker = 'Documentado em migration 0179'
    const note =
      `${marker}: registro ficou preso na OC 38931 (encerrada, Recebida, recebido 0) ` +
      'e foi reexibido em Aguardando OC pela trava de Compras'

    for (const id of ids) {
      let record = null
      try {
        record = app.findRecordById('material_shortages', id)
      } catch (_) {
        record = null
      }
      if (!record) continue
      const current = record.get('observation') || ''
      if (String(current).indexOf(marker) !== -1) continue
      record.set('observation', current ? `${current} | ${note}` : note)
      app.save(record)
    }
  },
  (app) => {
    // Forward-only: documentação. No-op.
  },
)
