/// <reference path="../pb_data/types.d.ts" />

/**
 * Migration 0181: Reparo de estoque — duplicatas da OC #38960, entrada fantasma
 * do fallback do hook e dedupe idempotente "Entrada integral da OC" × falta.
 *
 * Partes:
 * 1) OC #38960 (09/12 20:46): EXCLUIR as duas entradas duplicadas criadas pelo
 *    hook de recebimento de falta (5ms depois das entradas integrais legítimas):
 *      - 51sihqrdb8nea6p (+1, "Recebimento de Solicitação (ID: 4um4t20wuist6pa)", inventory thmtulqwnvzc455 / REF-EMCEXM)
 *      - ajcqeuik8solfqg (+1, "Recebimento de Solicitação (ID: yx4p1511m2ndpay)", inventory 4z9ubkku4ofxaeq / REF-B2X6Y3)
 *    Duplicatas das entradas legítimas "Entrada integral da OC #38960":
 *      - k338u6kuapj38a5 (REF-EMCEXM) e 197m1nchhv06l4o (REF-B2X6Y3) — mantidas.
 *    Como cada item consumiu 2 un em "Consumo interno" (20:56/20:57) mas só 1 un
 *    chegou fisicamente, o saldo correto de ambos é -1.
 *
 * 2) Falta dwp230hk766x1sx (TUBO REDONDO AÇO Ø22,23MM, 3 un, re-sinalizada por
 *    Cristina em 09/12): reabrir em status "Compra", remover o marcador
 *    "Falta encerrada por reparo" da observação e ESTORNAR o movimento fantasma
 *    qfimnoekv5tp7ut (+3 un às 22:00:27, criado pelo fallback do hook com
 *    received_quantity = 0) via Saída compensatória, reajustando o inventário
 *    2aliamnhjidsrzs.
 *
 * 3) Dedupe idempotente: para cada falta recebida via "Entrada integral da OC",
 *    garantir no máximo 1 movimento "Entrada integral da OC" + 1 "Recebimento de
 *    Solicitação". Quando um "Recebimento de Solicitação (ID: X)" é par de uma
 *    "Entrada integral da OC" (mesmo inventário, mesma quantidade, criadas com
 *    menos de 2 minutos de diferença — assinatura da duplicação do bug), mantém a
 *    "Entrada integral da OC" e estorna a "Recebimento de Solicitação" via Saída
 *    compensatória, reajustando o saldo.
 *
 * 4) Loga (sem alterar) as faltas encerradas pela migration 0180 para conferência
 *    física: suporte E27, tungstênio, lixa, broca 3mm, pistola de pintura e GRFR.
 *
 * Idempotente: exclusões/estornos verificam existência antes de agir; saldos são
 * FORÇADOS para o valor alvo (não decrementados), então re-executar não muda nada.
 */

migrate(
  (app) => {
    var movCol = app.findCollectionByNameOrId('inventory_movements')
    var todayStr = new Date().toISOString().split('T')[0]

    function round4(n) {
      return Math.round((Number(n) || 0) * 10000) / 10000
    }
    function getFloat(rec, field) {
      try {
        return Number(rec.getFloat(field)) || 0
      } catch (_) {
        return 0
      }
    }
    function findInv(id) {
      try {
        return app.findRecordById('inventory', id)
      } catch (_) {
        return null
      }
    }
    function forceBalance(invId, target) {
      var inv = findInv(invId)
      if (!inv) {
        console.log('[MIGRATION 0181] AVISO: inventário ' + invId + ' não encontrado.')
        return
      }
      var cur = getFloat(inv, 'quantity')
      if (Math.abs(cur - target) > 0.0001) {
        inv.set('quantity', round4(target))
        app.save(inv)
        console.log(
          '[MIGRATION 0181] Saldo do inventário ' +
            invId +
            ' forçado de ' +
            cur +
            ' para ' +
            round4(target),
        )
      } else {
        console.log(
          '[MIGRATION 0181] Saldo do inventário ' +
            invId +
            ' já está em ' +
            round4(target) +
            ' (idempotente).',
        )
      }
    }
    function hasEstornoFor(movId) {
      try {
        var found = app.findRecordsByFilter(
          'inventory_movements',
          'type = "Saída" && reason ~ "' + movId + '"',
          '-created',
          1,
          0,
        )
        return found.length > 0
      } catch (_) {
        return false
      }
    }
    function revokeEntrada(mov, tag) {
      var invId = mov.getString('inventory_id')
      var qty = getFloat(mov, 'quantity')
      var inv = findInv(invId)
      var bal = inv ? getFloat(inv, 'quantity') : 0
      var newBal = round4(bal - qty)
      var saida = new Record(movCol)
      saida.set('inventory_id', invId)
      saida.set('quantity', qty)
      saida.set('type', 'Saída')
      saida.set('reason', '[ESTORNO ' + tag + '] Anulação da entrada duplicada/fantasma ' + mov.id)
      saida.set('exit_date', todayStr)
      saida.set('balance_after', newBal)
      app.save(saida)
      // O hook on_inventory_movement_create pode ter ajustado o saldo; força o valor exato:
      forceBalance(invId, newBal)
      console.log(
        '[MIGRATION 0181] Entrada ' +
          mov.id +
          ' (' +
          qty +
          ' un) estornada via Saída compensatória. Saldo ' +
          invId +
          ' -> ' +
          newBal,
      )
    }
    function parseCreated(s) {
      try {
        return new Date(String(s).replace(' ', 'T')).getTime()
      } catch (_) {
        return 0
      }
    }

    // -------------------------------------------------------------------------
    // PARTE 1: duplicatas da OC #38960 (20:46) — excluir e forçar saldos -1
    // -------------------------------------------------------------------------
    var dupIds = ['51sihqrdb8nea6p', 'ajcqeuik8solfqg']
    for (var d1 = 0; d1 < dupIds.length; d1++) {
      try {
        var dup = app.findRecordById('inventory_movements', dupIds[d1])
        console.log(
          '[MIGRATION 0181] Excluindo movimento duplicado ' +
            dupIds[d1] +
            ' (' +
            getFloat(dup, 'quantity') +
            ' un | ' +
            dup.getString('reason') +
            ')',
        )
        app.delete(dup)
      } catch (_) {
        console.log(
          '[MIGRATION 0181] Movimento duplicado ' + dupIds[d1] + ' já ausente (idempotente).',
        )
      }
    }
    forceBalance('thmtulqwnvzc455', -1) // REF-EMCEXM
    forceBalance('4z9ubkku4ofxaeq', -1) // REF-B2X6Y3

    // -------------------------------------------------------------------------
    // PARTE 2: reabrir falta TUBO Ø22,23MM + estornar entrada fantasma +3 un
    // -------------------------------------------------------------------------
    var tuboId = 'dwp230hk766x1sx'
    try {
      var tubo = app.findRecordById('material_shortages', tuboId)
      var changed = false
      if (tubo.getString('status') !== 'Compra') {
        tubo.set('status', 'Compra')
        changed = true
      }
      var obs = tubo.getString('observation') || ''
      var parts = obs.split(' | ')
      var kept = []
      for (var p2 = 0; p2 < parts.length; p2++) {
        if (parts[p2].indexOf('Falta encerrada por reparo') === -1) {
          kept.push(parts[p2])
        }
      }
      var newObs = kept.join(' | ')
      if (newObs !== obs) {
        tubo.set('observation', newObs)
        changed = true
      }
      if (changed) {
        app.save(tubo)
        console.log(
          '[MIGRATION 0181] Falta ' +
            tuboId +
            ' (TUBO Ø22,23MM) reaberta em status Compra; marcador de reparo removido da observação.',
        )
      } else {
        console.log('[MIGRATION 0181] Falta ' + tuboId + ' já reaberta (idempotente).')
      }
    } catch (e2) {
      console.log('[MIGRATION 0181] Falta ' + tuboId + ' não encontrada: ' + String(e2))
    }

    try {
      var fantasma = app.findRecordById('inventory_movements', 'qfimnoekv5tp7ut')
      if (!hasEstornoFor('qfimnoekv5tp7ut')) {
        revokeEntrada(fantasma, 'FANTASMA')
      } else {
        console.log('[MIGRATION 0181] Entrada fantasma qfimnoekv5tp7ut já estornada (idempotente).')
      }
    } catch (_) {
      console.log('[MIGRATION 0181] Entrada fantasma qfimnoekv5tp7ut não encontrada (idempotente).')
    }

    // -------------------------------------------------------------------------
    // PARTE 3: dedupe idempotente "Entrada integral da OC" × "Recebimento de Solicitação"
    // Assinatura da duplicação: mesmo inventário + mesma quantidade + criadas com
    // menos de 2 minutos de diferença. Mantém a "Entrada integral da OC" e estorna
    // a "Recebimento de Solicitação".
    // -------------------------------------------------------------------------
    var movs = []
    try {
      movs = app.findRecordsByFilter(
        'inventory_movements',
        'type = "Entrada" && reason ~ "Recebimento de Solicitação"',
        'created',
        2000,
        0,
      )
    } catch (_) {}
    var idRe = /Recebimento de Solicitação \(ID: ([a-z0-9]+)\)/
    var dedupCount = 0
    for (var m3 = 0; m3 < movs.length; m3++) {
      var recMov = movs[m3]
      var match = String(recMov.getString('reason') || '').match(idRe)
      if (!match) continue // motivos com múltiplos IDs ("IDs: a, b") não são deste fluxo
      if (hasEstornoFor(recMov.id)) continue

      var invIdR = recMov.getString('inventory_id')
      var qtyR = getFloat(recMov, 'quantity')
      var tRec = parseCreated(recMov.getString('created'))
      var integral = []
      try {
        integral = app.findRecordsByFilter(
          'inventory_movements',
          'type = "Entrada" && inventory_id = "' +
            invIdR +
            '" && reason ~ "Entrada integral da OC"',
          '-created',
          50,
          0,
        )
      } catch (_) {}

      var paired = false
      for (var c3 = 0; c3 < integral.length; c3++) {
        var qtyE = getFloat(integral[c3], 'quantity')
        var tE = parseCreated(integral[c3].getString('created'))
        if (Math.abs(qtyE - qtyR) < 0.0001 && Math.abs(tE - tRec) <= 120000) {
          paired = true
          break
        }
      }
      if (paired) {
        try {
          revokeEntrada(recMov, 'DEDUPE')
          dedupCount++
          console.log(
            '[MIGRATION 0181] Falta ' +
              match[1] +
              ': "Recebimento de Solicitação" duplicada da "Entrada integral da OC" estornada.',
          )
        } catch (errD) {
          console.log('[MIGRATION 0181] Erro ao estornar ' + recMov.id + ': ' + String(errD))
        }
      }
    }
    console.log(
      '[MIGRATION 0181] Dedupe concluído: ' + dedupCount + ' entrada(s) duplicada(s) estornada(s).',
    )

    // -------------------------------------------------------------------------
    // PARTE 4: faltas encerradas pela migration 0180 — somente log para
    // conferência física. NÃO são alteradas aqui.
    // -------------------------------------------------------------------------
    var conferencia = [
      ['5zjrztvtcbnpz55', 'SUPORTE PARA SOQUETE E27'],
      ['ept58fkciit2e9s', 'Tungstênio Vermelho'],
      ['ie5m5yxl5nm4e1h', 'Lixa de cinta'],
      ['j80qjwq2eo1e0x0', 'Broca 3 mm'],
      ['bcdvi2lvnvbgjli', 'Pistola de pintura bico 1,3mm'],
      ['l0vlfoo3bd6ql8i', 'GRFR 30015WG FILTRO'],
    ]
    console.log(
      '[MIGRATION 0181] ===== CONFERÊNCIA FÍSICA — faltas encerradas pela migration 0180 (não alteradas) =====',
    )
    for (var c4 = 0; c4 < conferencia.length; c4++) {
      try {
        var s4 = app.findRecordById('material_shortages', conferencia[c4][0])
        console.log(
          '[MIGRATION 0181] CONFERIR: ' +
            conferencia[c4][0] +
            ' | ' +
            (s4.getString('code') || '(sem código)') +
            ' | ' +
            s4.getString('description') +
            ' | qtde ' +
            getFloat(s4, 'quantity') +
            ' un | recebido ' +
            getFloat(s4, 'received_quantity') +
            ' | status ' +
            s4.getString('status') +
            ' | fornecedor ' +
            s4.getString('supplier'),
        )
      } catch (_) {
        console.log(
          '[MIGRATION 0181] CONFERIR: ' +
            conferencia[c4][0] +
            ' (' +
            conferencia[c4][1] +
            ') não encontrada.',
        )
      }
    }
  },
  (app) => {
    // Forward-only: reparo de dados. No-op.
  },
)
