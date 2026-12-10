// NÃO REMOVER este bloco (manutenção 2026-12-10, migration 0182).
// A falta foi REALMENTE recebida fisicamente em 06/11/2026, mas a entrada de
// estoque NÃO deve ser gerada: o material já havia entrado e sido baixado
// (decisão do gestor Reginaldo de 10/12/2026). O reparo (migration 0182)
// preencheu received_quantity retroativamente SEM gerar estoque — o hook
// on_material_receipt_to_inventory NÃO deve criar "Recebimento de Solicitação"
// para este evento.
var REPAIR_MARKERS_0182 = ['migration 0182', 'reparo 0182']
