// Migration 0180 — Encerra faltas cujo item na OC foi 100% recebido, mas que
// ficaram presas em status 'Compra' ou 'Recebido_Parcial'.
//
// Regra: para cada material_shortage, olha TODOS os ordem_compra_itens ligados a ele
// (material_shortage_id). Só encerra se existir ao menos um item e TODOS estiverem
// integralmente recebidos (received_quantity >= quantity no item da OC).
// Shortages com recebimento 0 ou parcial NÃO são tocados (pendência real, continua
// visível em Compras). Não altera quantidades, valores nem as OCs.
//
// Ao encerrar: status → 'Recebido' e observação anexa citando o número da OC,
// a data do reparo e o motivo. Idempotente: marcador na observação + filtro de status
// garantem que rodar de novo não altera nada.
migrate(
  (app) => {
    const marker = 'encerrada por reparo (migration 0180)'
    const statusesToFix = ['Compra', 'Recebido_Parcial']
    const now = new Date()
    const dd = String(now.getDate()).padStart(2, '0')
    const mm = String(now.getMonth() + 1).padStart(2, '0')
    const repairDate = `${dd}/${mm}/${now.getFullYear()}`

    // Todas as ligações item-de-OC → shortage
    const items = app.findRecordsByFilter(
      'ordem_compra_itens',
      "material_shortage_id != ''",
      '-created',
      0,
      0,
    )

    // Agrupa itens por shortage
    const byShortage = {}
    for (const item of items) {
      const sid = item.get('material_shortage_id')
      if (!sid) continue
      if (!byShortage[sid]) byShortage[sid] = []
      byShortage[sid].push(item)
    }

    let closed = 0
    for (const sid in byShortage) {
      let shortage = null
      try {
        shortage = app.findRecordById('material_shortages', sid)
      } catch (_) {
        continue
      }
      const status = shortage.get('status') || ''
      if (statusesToFix.indexOf(status) === -1) continue

      const obs = String(shortage.get('observation') || '')
      if (obs.indexOf(marker) !== -1) continue

      // Só encerra se TODOS os itens da OC ligados ao shortage estiverem 100% recebidos
      const linkedItems = byShortage[sid]
      let allReceived = linkedItems.length > 0
      let ocId = ''
      for (const item of linkedItems) {
        const qty = Number(item.get('quantity')) || 0
        const rec = Number(item.get('received_quantity')) || 0
        if (rec < qty) {
          allReceived = false
          break
        }
        if (!ocId) ocId = item.get('oc_id') || ''
      }
      if (!allReceived) continue

      // Número da OC para citar na observação
      let ocNumber = ocId
      if (ocId) {
        try {
          const oc = app.findRecordById('ordens_de_compra', ocId)
          ocNumber = oc.get('oc_number') || ocId
        } catch (_) {
          ocNumber = ocId
        }
      }

      const note =
        `Falta encerrada por reparo em ${repairDate}: item da OC #${ocNumber} ` +
        'integralmente recebido; falta encerrada por reparo (migration 0180)'
      shortage.set('status', 'Recebido')
      shortage.set('observation', obs ? `${obs} | ${note}` : note)
      app.save(shortage)
      closed++
      console.log(
        `[0180] shortage ${sid} (${shortage.get('description')}) encerrada: status '${status}' → 'Recebido' (OC #${ocNumber})`,
      )
    }
    console.log(`[0180] reparo concluído: ${closed} falta(s) encerrada(s)`)
  },
  (app) => {
    // Forward-only: reparo de dados. No-op.
  },
)
