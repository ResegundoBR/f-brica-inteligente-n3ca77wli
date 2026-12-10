/// <reference path="./repair-markers.js" />
onRecordAfterUpdateSuccess((e) => {
  var newStatus = e.record.getString('status')
  if (newStatus !== 'Recebido' && newStatus !== 'Recebido_Parcial') return e.next()

  // NÃO REMOVER — trava da migration 0182 (reparo das OCs "zumbis" de 06/11):
  // o reparo marcou faltas como 'Recebido' com received_quantity preenchida, mas
  // SEM gerar estoque (material já entrado e baixado — decisão do gestor). O hook
  // NÃO deve criar "Recebimento de Solicitação" para esses eventos: quando a
  // observação carrega o marcador do reparo 0182, pular a geração de entrada.
  var obsForGuard = String(e.record.getString('observation') || '')
  for (var mgi = 0; mgi < REPAIR_MARKERS_0182.length; mgi++) {
    if (obsForGuard.indexOf(REPAIR_MARKERS_0182[mgi]) !== -1) {
      console.log(
        'SKIP inventory entry (reparo 0182): shortage ' +
          e.record.id +
          ' recebida fisicamente em 06/11 — entrada de estoque NÃO gerada.',
      )
      return e.next()
    }
  }

  var code = (e.record.getString('code') || '').trim()
  var description = (e.record.getString('description') || '').trim()
  if (!description) return e.next()

  var shortageId = e.record.id
  // NUNCA inventar estoque: se received_quantity é 0 (status Recebido marcado
  // sem recebimento físico — ex. reparo/conciliação), nenhuma entrada é criada.
  // Fallback antigo para totalQty criava entradas fantasma (bug de 09/12 22:00).
  var receivedQty = Number(e.record.getFloat('received_quantity')) || 0
  var targetQty = receivedQty
  if (targetQty <= 0) return e.next()

  try {
    var existingSaidas = $app.findRecordsByFilter(
      'inventory_movements',
      "type = 'Saída' && reason ~ '" + shortageId + "'",
      '-created',
      1,
      0,
    )
    if (existingSaidas.length > 0) return e.next()
  } catch (_) {}

  var inventoryRecord = null
  if (code) {
    try {
      inventoryRecord = $app.findFirstRecordByFilter(
        'inventory',
        "code = '" + code.replace(/'/g, "''") + "'",
      )
    } catch (_) {}
  }
  if (!inventoryRecord && description) {
    try {
      inventoryRecord = $app.findFirstRecordByFilter(
        'inventory',
        "description = '" + description.replace(/'/g, "''") + "'",
      )
    } catch (_) {}
  }

  if (!inventoryRecord) {
    try {
      var invCol = $app.findCollectionByNameOrId('inventory')
      inventoryRecord = new Record(invCol)
      var finalCode = code || 'REF-' + shortageId.substring(0, 6).toUpperCase()
      inventoryRecord.set('code', finalCode)
      inventoryRecord.set('description', description)
      inventoryRecord.set('quantity', 0)
      inventoryRecord.set('min_quantity', 0)
      inventoryRecord.set('unit', 'un')
      $app.saveNoValidate(inventoryRecord)
    } catch (err) {
      console.log('Error creating inventory record:', err.message)
      return e.next()
    }
  } else if (!inventoryRecord.getString('code') && code) {
    try {
      inventoryRecord.set('code', code)
      $app.saveNoValidate(inventoryRecord)
    } catch (_) {}
  }

  var alreadyAdded = 0
  // TRAVA anti-duplicação (bug da OC #38960): a "Entrada integral da OC" pode
  // ter alimentado esta falta SEM citar o id dela no motivo (entradas antigas)
  // — nesse caso, não criar uma segunda entrada. Assinatura: uma "Entrada
  // integral da OC" do MESMO inventário, mesma quantidade e criada a menos de
  // 2 minutos desta falta marcada como Recebida.
  try {
    var dupIntegral = $app.findRecordsByFilter(
      'inventory_movements',
      "inventory_id = '" +
        inventoryRecord.id +
        "' && type = 'Entrada' && reason ~ 'Entrada integral da OC'",
      '-created',
      50,
      0,
    )
    var nowMs = Date.now()
    for (var di = 0; di < dupIntegral.length; di++) {
      var dMov = dupIntegral[di]
      var dQty = Number(dMov.getFloat('quantity')) || 0
      var dRaw = dMov.getString('created') || ''
      var dCreated = new Date(String(dRaw).replace(' ', 'T')).getTime()
      if (
        Math.abs(dQty - targetQty) < 0.0001 &&
        dCreated > 0 &&
        Math.abs(nowMs - dCreated) <= 120000
      ) {
        console.log(
          'SKIP duplicate entry: shortage ' +
            shortageId +
            ' already fed by "Entrada integral da OC" ' +
            dMov.id,
        )
        return e.next()
      }
    }
  } catch (_) {}
  try {
    var existingMovements = $app.findRecordsByFilter(
      'inventory_movements',
      "inventory_id = '" +
        inventoryRecord.id +
        "' && type = 'Entrada' && reason ~ '" +
        shortageId +
        "'",
      '-created',
      100,
      0,
    )
    for (var i = 0; i < existingMovements.length; i++) {
      alreadyAdded += Number(existingMovements[i].getFloat('quantity')) || 0
    }
  } catch (_) {}

  var qtyToAdd = targetQty - alreadyAdded
  if (qtyToAdd <= 0) return e.next()

  var purchaseDate = e.record.getString('purchase_date') || ''
  var unitPrice = Number(e.record.getFloat('unit_price')) || 0
  var totalValue = unitPrice > 0 ? unitPrice * qtyToAdd : 0
  var todayStr = new Date().toISOString().split('T')[0]

  var currentBalance = Number(inventoryRecord.getFloat('quantity')) || 0
  var balanceAfter = currentBalance + qtyToAdd

  try {
    var movCol = $app.findCollectionByNameOrId('inventory_movements')
    var movement = new Record(movCol)
    movement.set('inventory_id', inventoryRecord.id)
    movement.set('quantity', qtyToAdd)
    movement.set('type', 'Entrada')
    movement.set('reason', 'Recebimento de Solicitação (ID: ' + shortageId + ')')
    movement.set('arrival_date', todayStr)
    movement.set('balance_after', balanceAfter)

    if (purchaseDate) {
      movement.set('purchase_date', purchaseDate)
    }
    if (unitPrice > 0) {
      movement.set('unit_price', unitPrice)
      movement.set('total_value', totalValue)
    }

    var requestedBy = e.record.getString('requested_by') || ''
    if (requestedBy) {
      movement.set('user_id', requestedBy)
    }

    var orderId = e.record.getString('order_id') || ''
    if (orderId) {
      movement.set('order_id', orderId)
    }

    $app.save(movement)
  } catch (err) {
    console.log('Error creating inventory movement:', err.message)
  }

  return e.next()
}, 'material_shortages')
