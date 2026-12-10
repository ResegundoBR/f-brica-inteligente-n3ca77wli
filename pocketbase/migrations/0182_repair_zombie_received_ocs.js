/// <reference path="../pb_data/types.d.ts" />
// Migration 0182 — Reparo das OCs "zumbis": ordens de compra com status
// 'Recebida' cujos itens ficaram com received_quantity = 0 (erro do sistema em
// 06/11). O material dessas OCs JÁ ENTROU e JÁ FOI BAIXADO fisicamente;
// decisão do gestor Reginaldo (10/12): NÃO gerar entrada de estoque para elas.
//
// O que este reparo faz (nada além):
//   1) Para cada item de OC 'Recebida' com saldo em aberto (received_quantity
//      < quantity): preenche received_quantity = quantity no item.
//   2) Para cada material_shortages vinculada a esses itens cujos TODOS os
//      itens de OC estejam 100% recebidos após (1): status → 'Recebido',
//      received_quantity = quantidade e observação do reparo. Shortages
//      'Recebido'/'Cancelado' e com recebimento parcial real NÃO são tocadas.
//   3) NÃO cria nenhum movimento em inventory_movements — a observação grava
//      o marcador 'reparo 0182', que o hook on_material_receipt_to_inventory
//      respeita (não gera entrada). Prova impressa no log ao final.
// Idempotente: guarda por marcador na observação + filtro de saldo dos itens
// (rodar 2× não altera nada).
migrate(
  (app) => {
    const marker = 'reparo 0182'
    const repairNote =
      'Recebido fisicamente em 06/11; entrada de estoque NÃO gerada pois material já entrado e baixado — reparo 0182'
    // Início da janela da prova: nenhum movimento deve ser criado daqui em diante
    const startISO = new Date().toISOString().replace('T', ' ')

    const beforeCount = app.findRecordsByFilter(
      'inventory_movements',
      "id != ''",
      '-created',
      0,
      0,
    ).length

    // --- 1. Itens de OCs 'Recebida' com saldo em aberto ---
    const ocs = app.findRecordsByFilter('ordens_de_compra', "status = 'Recebida'", '-created', 0, 0)
    const ocById = {}
    for (var i = 0; i < ocs.length; i++) ocById[ocs[i].id] = ocs[i]

    const allItems = app.findRecordsByFilter('ordem_compra_itens', "id != ''", '-created', 0, 0)

    var fixedItems = 0
    var shortagesTouched = {}
    var ocsAffected = {}
    for (var j = 0; j < allItems.length; j++) {
      var item = allItems[j]
      var ocId = item.getString('oc_id') || ''
      var oc = ocById[ocId]
      if (!oc) continue
      var qty = Number(item.getFloat('quantity')) || 0
      var rec = Number(item.getFloat('received_quantity')) || 0
      if (qty <= 0 || rec >= qty - 0.0001) continue

      item.set('received_quantity', qty)
      app.saveNoValidate(item) // bypass do validador de itens (estado zumbi legítimo)
      fixedItems++

      var ocNum = oc.getString('oc_number') || ocId
      var desc = item.getString('description') || '(sem descrição)'
      console.log(
        '[0182] OC #' +
          ocNum +
          ' | item ' +
          item.id +
          ' (' +
          desc +
          '): received_quantity ' +
          rec +
          ' → ' +
          qty,
      )
      ocsAffected[ocNum] = true
      var sid = (item.getString('material_shortage_id') || '').trim()
      if (sid) {
        if (!shortagesTouched[sid]) shortagesTouched[sid] = []
        shortagesTouched[sid].push(ocNum)
      }
    }

    // --- 2. Encerra as faltas vinculadas (só se TODOS os itens dela ficarem 100% recebidos) ---
    var closedShortages = 0
    for (var sid2 in shortagesTouched) {
      var shortage = null
      try {
        shortage = app.findRecordById('material_shortages', sid2)
      } catch (_) {
        continue
      }
      var st = shortage.getString('status') || ''
      if (st === 'Recebido' || st === 'Cancelado') continue // já fechada/cancelada: não tocar
      var obs = String(shortage.getString('observation') || '')
      if (obs.indexOf(marker) !== -1) continue // idempotência: já reparada

      // Só encerra se todos os itens de OC ligados a ela estiverem integralmente recebidos
      var linked = app.findRecordsByFilter(
        'ordem_compra_itens',
        "material_shortage_id = '" + sid2 + "'",
        '-created',
        500,
        0,
      )
      var allFull = linked.length > 0
      for (var k = 0; k < linked.length; k++) {
        var lq = Number(linked[k].getFloat('quantity')) || 0
        var lr = Number(linked[k].getFloat('received_quantity')) || 0
        if (lq <= 0 || lr < lq - 0.0001) {
          allFull = false
          break
        }
      }
      if (!allFull) continue // recebimento parcial real: não tocar

      var totalQty = Number(shortage.getFloat('quantity')) || 0
      shortage.set('status', 'Recebido')
      if (totalQty > 0) shortage.set('received_quantity', totalQty)
      shortage.set('observation', obs ? obs + ' | ' + repairNote : repairNote)
      app.saveNoValidate(shortage)
      closedShortages++
      console.log(
        '[0182] falta ' +
          sid2 +
          ' (' +
          (shortage.getString('code') || '(sem código)') +
          ' ' +
          shortage.getString('description') +
          ") encerrada: '" +
          st +
          "' → 'Recebido' com qtde " +
          totalQty +
          ' | OCs: ' +
          shortagesTouched[sid2].join(', '),
      )
    }

    // --- 3. PROVA: nenhuma linha nova em inventory_movements ---
    var createdDuring = app.findRecordsByFilter(
      'inventory_movements',
      "created > '" + startISO + "'",
      '-created',
      0,
      0,
    )
    console.log(
      '[0182] PROVA inventory_movements: ' +
        beforeCount +
        ' movimento(s) antes do reparo; ' +
        createdDuring.length +
        ' criado(s) durante (esperado: 0).',
    )
    for (var m = 0; m < createdDuring.length; m++) {
      console.log(
        '[0182] MOVIMENTO INESPERADO: ' +
          createdDuring[m].id +
          ' | ' +
          createdDuring[m].getString('reason'),
      )
    }

    var ocList = []
    for (var ocn in ocsAffected) ocList.push(ocn)
    console.log(
      '[0182] Resumo: ' +
        fixedItems +
        ' item(ns) de OC corrigido(s); ' +
        closedShortages +
        ' falta(s) encerrada(s); OCs afetadas: ' +
        (ocList.length ? ocList.join(', ') : '(nenhuma)'),
    )
  },
  (app) => {
    // Forward-only: reparo de dados. No-op.
  },
)
