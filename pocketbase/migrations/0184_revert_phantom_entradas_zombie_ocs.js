/// <reference path="../pb_data/types.d.ts" />
// Migration 0184 — Estorno das entradas-fantasma criadas durante o apply da
// migration 0182 (reparo das OCs "zumbis" de 06/11).
//
// CONTEXTO: a 0182 preencheu received_quantity (> 0) e marcou 22 faltas como
// 'Recebido' com o marcador "reparo 0182" na observação. No momento do apply,
// o hook on_material_receipt_to_inventory publicado ainda era a versão SEM a
// trava do marcador — e ele cria uma 'Entrada' em inventory_movements com
// motivo 'Recebimento de Solicitação (ID: <shortageId>)' + credita o saldo do
// inventory sempre que uma falta vai a 'Recebido' com received_quantity > 0.
// Decisão do gestor Reginaldo (10/12): essas OCs NÃO geram entrada de estoque
// (o material já tinha entrado e sido baixado fisicamente).
//
// O QUE FAZ (nada além):
//   - Para cada falta com o marcador "reparo 0182" na observação, procura
//     movimentos 'Entrada' que citam o ID da falta no motivo E foram criados
//     DENTRO da janela do reparo (>= 2026-12-10 14:15 UTC) — entradas antigas
//     legítimas (nov/2026) NÃO são tocadas.
//   - Para cada uma: cria 'Saída' compensatória (padrão da 0181), força o
//     saldo do inventory para o valor exato e EXCLUI a entrada-fantasma.
//   - Imprime a PROVA no log: total de entradas-fantasma estornadas por falta.
//
// IDEMPOTENTE: 2ª execução não encontra mais nada (entradas excluídas; estorno
// verificado por Saída com o motivo '[ESTORNO reparo 0184]' citando o id).
migrate(
  (app) => {
    var TAG = 'reparo 0184'
    var WINDOW_START = '2026-12-10 14:15:00.000Z' // antes do primeiro save da 0182 (14:19:29 UTC)
    var movCol = app.findCollectionByNameOrId('inventory_movements')
    var todayStr = new Date().toISOString().split('T')[0]

    function getFloat(rec, field) {
      try {
        return Number(rec.getFloat(field)) || 0
      } catch (_) {
        return 0
      }
    }
    function round4(n) {
      return Math.round((Number(n) || 0) * 10000) / 10000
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
      if (!inv) return
      var cur = getFloat(inv, 'quantity')
      if (Math.abs(cur - target) > 0.0001) {
        inv.set('quantity', round4(target))
        app.save(inv)
        console.log(
          '[MIGRATION 0184] Saldo do inventário ' +
            invId +
            ' forçado de ' +
            cur +
            ' para ' +
            round4(target),
        )
      }
    }
    function hasEstorno(movId) {
      try {
        var found = app.findRecordsByFilter(
          'inventory_movements',
          'type = "Saída" && reason ~ "' + movId + '" && reason ~ "ESTORNO ' + TAG + '"',
          '-created',
          1,
          0,
        )
        return found.length > 0
      } catch (_) {
        return false
      }
    }

    // 1. Faltas marcadas pelo reparo 0182
    var repaired = []
    try {
      repaired = app.findRecordsByFilter(
        'material_shortages',
        "observation ~ 'reparo 0182'",
        '-updated',
        0,
        0,
      )
    } catch (err) {
      console.log('[MIGRATION 0184] Erro ao buscar faltas reparadas: ' + String(err))
      return
    }
    if (repaired.length === 0) {
      console.log('[MIGRATION 0184] Nenhuma falta com marcador "reparo 0182" — nada a fazer.')
      return
    }

    var sidIds = []
    for (var i = 0; i < repaired.length; i++) sidIds.push(repaired[i].id)
    console.log(
      '[MIGRATION 0184] Faltas com marcador do reparo 0182: ' +
        sidIds.length +
        ' (' +
        sidIds.join(', ') +
        ')',
    )

    // 2. Descobre entradas-fantasma: 'Entrada' citando o id da falta no motivo,
    //    criadas dentro da janela do reparo.
    var reverted = 0
    var phantomIds = []
    for (var j = 0; j < sidIds.length; j++) {
      var sid = sidIds[j]
      var movs = []
      try {
        movs = app.findRecordsByFilter(
          'inventory_movements',
          'type = "Entrada" && reason ~ "' + sid + '"',
          '-created',
          100,
          0,
        )
      } catch (_) {
        continue
      }
      for (var k = 0; k < movs.length; k++) {
        var mov = movs[k]
        var createdRaw = String(mov.getString('created') || '')
        var createdISO = createdRaw.replace(' ', 'T')
        if (!createdISO || createdISO < WINDOW_START) continue // entrada antiga legítima: NÃO tocar
        phantomIds.push(mov.id)
        if (hasEstorno(mov.id)) {
          console.log('[MIGRATION 0184] Entrada ' + mov.id + ' já estornada (idempotente).')
          reverted++
          continue
        }
        var invId = mov.getString('inventory_id')
        var qty = getFloat(mov, 'quantity')
        var inv = findInv(invId)
        var bal = inv ? getFloat(inv, 'quantity') : 0
        var newBal = round4(bal - qty)
        var saida = new Record(movCol)
        saida.set('inventory_id', invId)
        saida.set('quantity', qty)
        saida.set('type', 'Saída')
        saida.set(
          'reason',
          '[ESTORNO ' +
            TAG +
            '] Anulação da entrada-fantasma ' +
            mov.id +
            ' (falta ' +
            sid +
            ', reparo 0182)',
        )
        saida.set('exit_date', todayStr)
        saida.set('balance_after', newBal)
        app.save(saida)
        forceBalance(invId, newBal)
        app.delete(mov)
        reverted++
        console.log(
          '[MIGRATION 0184] Entrada-fantasma ' +
            mov.id +
            ' (' +
            qty +
            ' un, falta ' +
            sid +
            ') estornada e excluída. Saldo ' +
            invId +
            ' -> ' +
            newBal,
        )
      }
    }

    // 3. PROVA no log
    console.log(
      '[MIGRATION 0184] PROVA: ' +
        phantomIds.length +
        ' entrada(s)-fantasma criada(s) pela janela do reparo 0182; ' +
        reverted +
        ' estornada(s)/excluída(s) nesta execução (idempotente). Nenhuma entrada do reparo deve sobrar.',
    )
    if (phantomIds.length) console.log('[MIGRATION 0184] IDs tratados: ' + phantomIds.join(', '))
  },
  (app) => {
    // Forward-only: reparo de dados. No-op.
  },
)
