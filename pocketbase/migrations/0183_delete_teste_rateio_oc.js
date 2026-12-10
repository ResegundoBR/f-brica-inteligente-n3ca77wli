/// <reference path="../pb_data/types.d.ts" />
// 0183 — Exclui a OC de teste 'TESTE-RATEIO-1' (lixo de desenvolvimento, sem itens reais),
// junto com seus itens vinculados (ordem_compra_itens).
//
// IMPORTANTE: roda em TODA cópia do projeto (replay em base nova/vazia), por isso é
// idempotente e NÃO referência IDs fixos: busca a OC pelo número 'TESTE-RATEIO-1'
// e pelo fornecedor de teste. Em bases onde ela não existe, é no-op.
migrate(
  (app) => {
    var ocCol = null
    var itemCol = null
    try {
      ocCol = app.findCollectionByNameOrId('ordens_de_compra')
      itemCol = app.findCollectionByNameOrId('ordem_compra_itens')
    } catch (_) {
      console.log('[MIGRATION 0183] Coleções de OC inexistentes (base nova) — no-op.')
      return
    }

    var ocs = []
    try {
      ocs = app.findRecordsByFilter(
        'ordens_de_compra',
        'oc_number = "TESTE-RATEIO-1" && supplier = "Fornecedor Teste Rateio"',
        '-created',
        10,
        0,
      )
    } catch (e) {
      console.log('[MIGRATION 0183] Busca da OC de teste falhou: ' + e)
      return
    }

    for (var i = 0; i < ocs.length; i++) {
      var oc = ocs[i]
      // Exclui primeiro os itens vinculados
      try {
        var itens = app.findRecordsByFilter(
          'ordem_compra_itens',
          'oc_id = "' + oc.id + '"',
          '-created',
          500,
          0,
        )
        for (var j = 0; j < itens.length; j++) {
          app.delete(itens[j])
        }
      } catch (e) {
        console.log('[MIGRATION 0183] Falha ao excluir itens da OC de teste: ' + e)
      }
      app.delete(oc)
      console.log(
        "[MIGRATION 0183] OC de teste 'TESTE-RATEIO-1' (" + oc.id + ') excluída com seus itens',
      )
    }
  },
  (app) => {
    // down: no-op (a OC era lixo de desenvolvimento; não há como restaurá-la, nem é desejável)
  },
)
