// Migration 0187 — campo bool `consumable` na coleção `components` (cadastro mestre).
// Idempotente: só adiciona o campo se ainda não existir.
// NÃO toca na migration 0185 (campo consumable de `inventory`) nem em nada além disso.
migrate(
  (app) => {
    const col = app.findCollectionByNameOrId('components')
    if (!col.fields.getByName('consumable')) {
      col.fields.add(new BoolField({ name: 'consumable' }))
      app.save(col)
      console.log('0187: campo consumable adicionado à coleção components')
    } else {
      console.log('0187: campo consumable já existe em components — nada a fazer')
    }
  },
  (app) => {
    const col = app.findCollectionByNameOrId('components')
    if (col.fields.getByName('consumable')) {
      col.fields.removeByName('consumable')
      app.save(col)
    }
  },
)
