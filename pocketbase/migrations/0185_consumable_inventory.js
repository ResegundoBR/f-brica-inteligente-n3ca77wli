/// <reference path="../pb_data/types.d.ts" />

/**
 * Migration 0185: campo bool `consumable` (default false) na coleção `inventory`
 * + marcação automática (consumable=true) dos itens cuja descrição contém
 * TINTA, VERNIZ, LIXA, EMBALAGEM, PAPEL, FITA, PANO, THINNER ou SOLVENTE
 * (case-insensitive). A lista dos itens marcados é logada para conferência.
 *
 * Idempotente: rodar 2x não altera nada (campo só é criado se não existir;
 * itens já marcados não são regravados). Não toca em saldos (quantity).
 */

migrate(
  (app) => {
    var collection = app.findCollectionByNameOrId('inventory')
    var existingField = null
    try {
      existingField = collection.fields.getByName('consumable')
    } catch (_) {}

    if (!existingField) {
      collection.fields.addAt(
        collection.fields.length,
        new BoolField({
          name: 'consumable',
          required: false,
        }),
      )
      app.save(collection)
      console.log('[MIGRATION 0185] Campo consumable adicionado a inventory.')
    }

    var keywords = [
      'TINTA',
      'VERNIZ',
      'LIXA',
      'EMBALAGEM',
      'PAPEL',
      'FITA',
      'PANO',
      'THINNER',
      'SOLVENTE',
    ]

    var items = app.findRecordsByFilter('inventory', '', '-created', 0, 0)
    var marked = []
    var markedCodes = []
    for (var i = 0; i < items.length; i++) {
      var item = items[i]
      var desc = String(item.getString('description') || '').toUpperCase()
      if (!desc) continue

      var matches = []
      for (var k = 0; k < keywords.length; k++) {
        if (desc.indexOf(keywords[k]) !== -1) {
          matches.push(keywords[k])
        }
      }
      if (matches.length === 0) continue

      // Idempotente: só grava quando o flag difere do desejado
      if (item.getBool('consumable') === true) continue

      item.set('consumable', true)
      app.save(item)
      marked.push(
        String(item.getString('code') || item.id) +
          ' — ' +
          item.getString('description') +
          ' [' +
          matches.join(', ') +
          ']',
      )
      markedCodes.push(String(item.getString('code') || item.id))
    }

    if (marked.length > 0) {
      console.log(
        '[MIGRATION 0185] Itens marcados como consumable=true (' +
          marked.length +
          ') — CONFERIR com Cristina: ' +
          marked.join(' | '),
      )
    } else {
      console.log(
        '[MIGRATION 0185] Nenhum item novo marcado como consumível (já marcados: verificação ok).',
      )
    }
    console.log(
      '[MIGRATION 0185] Códigos consumíveis: ' +
        (markedCodes.length > 0 ? markedCodes.join(', ') : '(nenhum novo nesta execução)'),
    )
  },
  (app) => {
    // Down: remove o campo consumable (dados dos itens não são alterados)
    try {
      var collection = app.findCollectionByNameOrId('inventory')
      var field = collection.fields.getByName('consumable')
      if (field) {
        collection.fields.removeByName('consumable')
        app.save(collection)
      }
    } catch (_) {}
  },
)
