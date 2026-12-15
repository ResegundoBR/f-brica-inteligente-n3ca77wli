export interface Role {
  id: string
  name: string
  description: string
  active: boolean
  access_dashboard?: boolean
  access_catalog?: boolean
  access_learning?: boolean
  access_users?: boolean
  access_pcp?: boolean
  access_operator?: boolean
  access_commercial?: boolean
  access_suprimentos?: boolean
  access_ordens_producao?: boolean
  access_visao_comercial?: boolean
  access_painel_controle?: boolean
  access_produto_processos?: boolean
  access_catalog_consultation?: boolean
}

export interface ProductStatusModel {
  id: string
  name: string
  color: string
  active: boolean
}

export interface User {
  id: string
  name: string
  email: string
  role: string
  active: boolean
  must_change_password?: boolean
  access_start_time?: string
  access_end_time?: string
  access_days?: number[]
  expand?: { role?: Role }
}

export interface CompositionCategory {
  id: string
  name: string
  created: string
  updated: string
}

export interface Process {
  id: string
  name: string
  details: string
}

export interface CompositionItem {
  id: string
  index?: string
  code: string
  description: string
  quantity: number | string
  measurements: string
  unit?: string
  etapa?: string
  category_id?: string
  category?: string
  buy_or_make?: 'buy' | 'make'
  supplier_id?: string
  unit_cost?: number
  origem?: string
  data_importacao?: string
}

export interface ReviewPoint {
  id: string
  description: string
  resolved: boolean | null
  observation: string
}

export interface ProductData {
  processes: Process[]
  composition: CompositionItem[]
  checklist: string[]
  reviewPoints: ReviewPoint[]
}

export interface RevisionPointModel {
  id: string
  product_id: string
  user_id: string
  description: string
  resolved: boolean
  notes: string
  files?: string[]
  created: string
  updated: string
  expand?: { user_id?: User; product_id?: Product }
}

export interface RevisionHistoryModel {
  id: string
  revision_point_id: string
  user_id: string
  action: string
  created: string
  updated: string
  expand?: { user_id?: User }
}

export interface RevisionNoteModel {
  id: string
  revision_point_id: string
  user_id: string
  content: string
  created: string
  updated: string
  expand?: { user_id?: User }
}

export interface ProductProcessModel {
  id: string
  product_id: string
  name: string
  description: string
  image?: string | string[]
  order: number
  color?: string
  estimated_hours?: number
  estimated_days?: number
  is_required?: boolean
  kanban_stage?: string
  created: string
  updated: string
}

export interface Product {
  id: string
  code: string
  name: string
  description: string
  status: string
  category?: string
  files: any[]
  engineering_files?: any[]
  composition_files?: any[]
  owner: string
  data: ProductData
  created: string
  updated: string
  expand?: { owner?: User; status?: ProductStatusModel; category?: CompositionCategory }
}

export interface LearningStepComment {
  id: string
  step_id: string
  user_id: string
  content: string
  created: string
  updated: string
  expand?: {
    user_id?: User
  }
}

export interface LearningStep {
  id: string
  learning_id: string
  description: string
  image?: string
  order: number
  created: string
  updated: string
  expand?: {
    learning_step_comments_via_step_id?: LearningStepComment[]
  }
}

export interface LearningRecord {
  id: string
  user_id: string
  title: string
  description: string
  evidence: string
  validated?: boolean
  created: string
  updated: string
  expand?: {
    user_id?: User
    learning_steps_via_learning_id?: LearningStep[]
  }
}

export interface Log {
  id: string
  created: string
  product_id: string
  user_id: string
  action: string
  details: any
  expand?: { user_id?: User; product_id?: Product }
}

export interface Client {
  id: string
  name: string
  type?: string
  created: string
  updated: string
}

export interface OutsourcingData {
  supplier: string
  service: string
  expected_date: string
}

export interface PcpOrder {
  id: string
  order_number: string
  op_number?: string
  client_name: string
  client_id?: string
  quantity: number
  product_id?: string
  op_type?: 'Linha' | 'Especial' | 'Assistência'
  manual_product_name?: string
  special_deadline?: string
  engineering_notes?: string
  is_special: boolean
  status: 'Fila' | 'Em Andamento' | 'Parado' | 'Concluído'
  stage:
    | 'Separação'
    | 'Cotação'
    | 'Compra'
    | 'Retirada'
    | 'Aguardando'
    | 'Corte'
    | 'Dobra'
    | 'Calandra'
    | 'Solda'
    | 'Acab. Solda'
    | 'Furação'
    | 'Rosca'
    | 'Concreto'
    | 'Terceirização'
    | 'Preparação'
    | 'Pintura'
    | 'Verniz'
    | 'Retoques'
    | 'Retoque'
    | 'Montagem'
    | 'Qualidade'
    | 'Embalagem'
    | 'Suprimentos'
    | 'Fabricação'
    | 'Acabamento'
    | 'Expedição'
  annex?: string
  outsourcing_data?: any
  bottleneck_reason: 'Nenhum' | 'Falta de Material' | 'Dúvida Técnica' | 'Sobrecarga' | 'Retrabalho'
  bottleneck_details?: string
  observations?: string
  observation_sector?: 'Fabricação' | 'Acabamento' | 'Montagem' | 'Projetos' | ''
  delivery_date: string
  promised_date?: string
  promised_note?: string
  promised_by?: string
  promised_at?: string
  manual_priority?: number
  manual_sequence?: number
  started_at?: string
  finished_at?: string
  operator_id?: string
  nf?: string
  transportadora?: string
  data_saida?: string
  delivered_quantity?: number
  created: string
  updated: string
  sale_price?: number
  labor_hour_rate?: number
  archived?: boolean
  order_group?: string
  bottleneck_by?: string
  expand?: {
    product_id?: Product
    operator_id?: User
    client_id?: Client
    promised_by?: User
    bottleneck_by?: User
  }
}

export interface PcpOrderDelivery {
  id: string
  order_id: string
  quantity: number
  nf?: string
  transportadora?: string
  data_saida?: string
  created_by?: string
  notes?: string
  created: string
  updated: string
  expand?: {
    order_id?: PcpOrder
    created_by?: User
  }
}

export interface PcpOrderObservation {
  id: string
  order_id: string
  sector: 'Fabricação' | 'Acabamento' | 'Montagem' | 'Projetos'
  content: string
  created: string
  updated: string
  expand?: {
    order_id?: PcpOrder
  }
}

export interface PcpOrderNote {
  id: string
  order_id: string
  content: string
  created_by?: string
  created: string
  updated: string
  expand?: {
    order_id?: PcpOrder
    created_by?: User
  }
}

export interface MaterialShortage {
  id: string
  order_id?: string
  description: string
  code: string
  quantity: number
  received_quantity?: number
  sector: string
  status:
    | 'Pendente'
    | 'Liberado_Estoque'
    | 'Cotação'
    | 'Compra'
    | 'Recebido'
    | 'Recebido_Parcial'
    | 'Cancelado'
  supplier?: string
  expected_date?: string
  observation?: string
  priority?: 'Sem pressa' | 'Próximos dias' | 'Urgente'
  request_type?: 'Ferramentas' | 'Materiais' | 'Produtos' | 'Insumos'
  requested_by?: string
  unit_price?: number
  purchase_date?: string
  quotation_date?: string
  received_by?: string
  distributed_by?: string
  batch_id?: string
  batch_info?: {
    batch_id?: string
    is_batch_parent?: boolean
    actual_quantity?: number
    requested_total?: number
    surplus_quantity?: number
    sub_shortage_ids?: string[]
    surplus_shortage_id?: string
    selected_quotation_id?: string
    supplier?: string
    unit_price?: number
    delivery_days?: number
    expected_date?: string
  }
  created: string
  updated: string
  expand?: {
    order_id?: PcpOrder
    requested_by?: User
    received_by?: User
    distributed_by?: User
  }
}

export type MessageSector =
  | 'Comercial'
  | 'Acabamento'
  | 'Fabricação'
  | 'Montagem'
  | 'Expedição'
  | 'Operador'

export type MessageType = 'Pergunta' | 'Informação'
export type MessageStatus = 'Pendente' | 'Respondida'

export interface PcpOrderMessage {
  id: string
  order_id: string
  user_id: string
  content: string
  read?: boolean
  sector?: MessageSector
  type?: MessageType
  status?: MessageStatus
  reply_to?: string
  created: string
  updated: string
  expand?: {
    user_id?: User
    order_id?: PcpOrder
    reply_to?: PcpOrderMessage
  }
}

export interface Quotation {
  id: string
  material_shortage_id: string
  supplier: string
  price: number
  delivery_days?: number
  selected?: boolean
  st_value?: number
  ipi_value?: number
  quoted_by?: string
  created: string
  updated: string
  expand?: {
    material_shortage_id?: MaterialShortage
    quoted_by?: User
  }
}

export interface ComponentCategory {
  id: string
  name: string
  active?: boolean
  created: string
  updated: string
}

export interface MasterComponent {
  id: string
  code: string
  description: string
  unit?: string
  min_quantity?: number
  category?: string
  active?: boolean
  consumable?: boolean
  source?: 'inventory' | 'catalog' | 'manual' | 'imported'
  deactivated_by?: string
  deactivated_at?: string
  created: string
  updated: string
  expand?: {
    deactivated_by?: User
    category?: ComponentCategory
  }
}

export interface Inventory {
  id: string
  code: string
  description: string
  quantity: number
  min_quantity?: number
  unit?: string
  component_id?: string
  consumable?: boolean
  created: string
  updated: string
  expand?: {
    component_id?: MasterComponent
  }
}

export interface InventoryMovement {
  id: string
  inventory_id: string
  user_id?: string
  quantity: number
  type: 'Entrada' | 'Saída'
  reason?: string
  order_id?: string
  purchase_date?: string
  arrival_date?: string
  unit_price?: number
  total_value?: number
  freight?: number
  exit_date?: string
  balance_after?: number
  created: string
  updated: string
  expand?: {
    inventory_id?: Inventory
    user_id?: User
    order_id?: PcpOrder
  }
}

export interface Supplier {
  id: string
  name: string
  contact_name?: string
  email?: string
  phone?: string
  whatsapp?: string
  address?: string
  notes?: string
  created: string
  updated: string
}

export interface OrdemCompra {
  id: string
  oc_number: string
  supplier: string
  supplier_id?: string
  status?: 'Pendente' | 'Enviada' | 'Recebida' | 'Cancelada'
  expected_date?: string
  delivery_terms?: string
  payment_terms?: string
  delivery_type?: 'Entrega' | 'Retira'
  total?: number
  user_id?: string
  created: string
  updated: string
  expand?: {
    supplier_id?: Supplier
    user_id?: User
  }
}

export type UserRole = Role

export interface OrdemCompraItem {
  id: string
  oc_id: string
  material_shortage_id?: string
  description: string
  code?: string
  quantity: number
  received_quantity?: number
  unit_price?: number
  st_value?: number
  ipi_value?: number
  total?: number
  created: string
  updated: string
  expand?: {
    oc_id?: OrdemCompra
    material_shortage_id?: MaterialShortage
  }
}

export type PcpOrderMaterialSector = 'FABRICAÇÃO' | 'PREPARAÇÃO' | 'MONTAGEM' | 'EXPEDIÇÃO'
export type PcpOrderMaterialStatus = 'Pendente' | 'Separado' | 'Falta'

export interface PcpOrderMaterial {
  id: string
  order_id: string
  sector: PcpOrderMaterialSector
  code: string
  description: string
  quantity: number
  unit?: string
  category?: string
  status: PcpOrderMaterialStatus
  measurements?: string
  separated_by?: string
  separated_at?: string
  notes?: string
  created: string
  updated: string
  expand?: {
    order_id?: PcpOrder
    separated_by?: User
  }
}

export type PcpReworkStatus = 'Pendente' | 'Em Andamento' | 'Concluído'

export type MaterialReservationStatus = 'Ativa' | 'Baixada' | 'Liberada'

export interface MaterialReservation {
  id: string
  inventory_id?: string
  separation_id: string
  item_id: string
  code: string
  description: string
  quantity: number
  status: MaterialReservationStatus
  created_by?: string
  created: string
  updated: string
  expand?: {
    inventory_id?: Inventory
    separation_id?: any
    created_by?: User
  }
}

export type OrderCostCategory =
  | 'Material'
  | 'Insumo'
  | 'Mão de Obra'
  | 'Terceirização'
  | 'Impostos'
  | 'Comissão'
  | 'RT'
  | 'Frete'
  | 'Outros'

export interface PcpCostCategory {
  id: string
  name: string
  sort_order?: number
  active?: boolean
  created: string
  updated: string
}

export interface PcpOrderCost {
  id: string
  order_id?: string
  order_number?: string
  order_group?: string
  category: OrderCostCategory | string
  category_id?: string
  description?: string
  quantity?: number
  unit_cost?: number
  total?: number
  source: 'Automático' | 'Manual'
  date?: string
  notes?: string
  created_by?: string
  created: string
  updated: string
  expand?: {
    order_id?: PcpOrder
    created_by?: User
    category_id?: PcpCostCategory
  }
}

export interface PcpCostSettings {
  id: string
  default_hour_rate?: number
  overhead_percent?: number
  created: string
  updated: string
}

export interface PcpRework {
  id: string
  order_id: string
  origin_sector: string
  origin_stage: string
  target_sector: string
  target_stage?: string
  description: string
  status: PcpReworkStatus
  signaled_by?: string
  signaled_at: string
  executed_by?: string
  started_at?: string
  finished_at?: string
  duration_minutes?: number
  created: string
  updated: string
  expand?: {
    order_id?: PcpOrder
    signaled_by?: User
    executed_by?: User
  }
}

export type RetroactiveWithdrawalStatus = 'Pendente' | 'Aprovada' | 'Rejeitada'

export interface RetroactiveWithdrawal {
  id: string
  order_id: string
  order_number: string
  material_code?: string
  material_description: string
  unit?: string
  quantity: number
  reason: string
  requested_by: string
  status: RetroactiveWithdrawalStatus
  reviewed_by?: string
  reviewed_at?: string
  review_note?: string
  inventory_id?: string
  withdrawal_id?: string
  created: string
  updated: string
  expand?: {
    order_id?: PcpOrder
    requested_by?: User
    reviewed_by?: User
    inventory_id?: Inventory
    withdrawal_id?: InventoryMovement
  }
}

export interface RetroactiveBomItem {
  code: string
  description: string
  unit: string
  engineeringQty: number
  alreadyWithdrawnQty: number
  suggestedMaxQty: number
  inventoryId?: string
}

export interface PcpProductionSnapshot {
  id: string
  reference_date: string // YYYY-MM-DD
  total_units: number
  delayed_units: number
  to_start_units?: number
  in_process_units?: number
  expedition_units?: number
  linha_units?: number
  especial_units?: number
  assistencia_units?: number
  open_orders_count?: number
  delayed_orders_count?: number
  entered_units?: number
  exited_units?: number
  metadata?: Record<string, any>
  created: string
  updated: string
}
