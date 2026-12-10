/// <reference path="../pb_data/types.d.ts" />

/**
 * Baixa automática de itens consumíveis (não-estocados) — regra INTEGRAL
 * confirmada pelo gestor: itens consumíveis (tintas, vernizes, lixas,
 * embalagens...) fazem Entrada + Saída da MESMA quantidade no mesmo instante
 * do recebimento ("desperdício" contábil do galão é aceito).
 *
 * createConsumableAutoExit(entradaRecord):
 *  - só age em Entradas reais (quantity > 0) de item com consumable = true;
 *  - cria UMA Saída vinculada à Entrada (reason citando o id dela), motivo
 *    "Consumo imediato — material não estocado", mesma data, mesmo user;
 *  - preserva unit_price/total_value na Entrada (a Saída não recebe valor);
 *  - idempotente: se já existe Saída com este vínculo (reason ~ entrada.id),
 *    não cria outra — uma Entrada gera no máximo uma Saída automática;
 *  - saldo líquido inalterado (Entrada X e Saída X), nunca negativo.
 *
 * NÃO toca nas travas existentes: repair-markers (0182), trava received_quantity=0
 * e dedupe "Entrada integral da OC" continuam valendo — esta baixa só acontece
 * DEPOIS de a Entrada real ter sido criada.
 */

function createConsumableAutoExit(entrada) {
  try {
    if (!entrada || entrada.getString('type') !== 'Entrada') return false

    var entradaId = entrada.id
    var movQty = Number(entrada.getFloat('quantity')) || 0
    if (movQty <= 0) return false

    var invId = entrada.getString('inventory_id')
    if (!invId) return false

    var invRecord = null
    try {
      invRecord = $app.findRecordById('inventory', invId)
    } catch (_) {
      return false
    }
    if (!invRecord || invRecord.getBool('consumable') !== true) return false

    // Idempotência: já existe a Saída automática desta Entrada?
    var existing = null
    try {
      existing = $app.findFirstRecordByFilter(
        'inventory_movements',
        "type = 'Saída' && reason ~ '" + entradaId.replace(/'/g, "''") + "'",
      )
    } catch (_) {}
    if (existing) {
      console.log(
        'Consumo imediato: Saída automática da Entrada ' +
          entradaId +
          ' já existe (' +
          existing.id +
          ') — nada feito.',
      )
      return false
    }

    var currentBalance = Number(invRecord.getFloat('quantity')) || 0
    var balanceAfter = Math.round((currentBalance - movQty) * 10000) / 10000
    if (balanceAfter < 0) {
      // Saldo nunca fica negativo: não gera a baixa (defensivo; não deve ocorrer
      // pois a Saída nasce logo após a Entrada da mesma quantidade).
      console.log(
        'Consumo imediato: baixa ignorada para Entrada ' +
          entradaId +
          ' — saldo ficaria negativo (' +
          currentBalance +
          ' - ' +
          movQty +
          ').',
      )
      return false
    }

    var movCol = $app.findCollectionByNameOrId('inventory_movements')
    var saida = new Record(movCol)
    saida.set('inventory_id', invId)
    saida.set('quantity', movQty)
    saida.set('type', 'Saída')
    saida.set('reason', 'Consumo imediato — material não estocado (ref. Entrada ' + entradaId + ')')
    var arrivalDate = entrada.getString('arrival_date') || ''
    if (arrivalDate) {
      saida.set('exit_date', arrivalDate)
    }
    saida.set('balance_after', balanceAfter)
    var uid = entrada.getString('user_id') || ''
    if (uid) saida.set('user_id', uid)
    var orderId = entrada.getString('order_id') || ''
    if (orderId) saida.set('order_id', orderId)
    $app.save(saida)

    invRecord.set('quantity', balanceAfter)
    $app.save(invRecord)

    console.log(
      'Consumo imediato: Saída ' +
        saida.id +
        ' criada (qty=' +
        movQty +
        ') vinculada à Entrada ' +
        entradaId +
        ' do item consumível ' +
        (invRecord.getString('code') || invId) +
        ' — saldo líquido inalterado.',
    )
    return true
  } catch (err) {
    console.log('Consumo imediato: erro ao criar Saída automática — ' + String(err))
    return false
  }
}
