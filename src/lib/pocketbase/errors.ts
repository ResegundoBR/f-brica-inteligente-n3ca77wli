import { ClientResponseError } from 'pocketbase'

export type FieldErrors = Record<string, string>

export function extractFieldErrors(error: unknown): FieldErrors {
  if (!(error instanceof ClientResponseError)) return {}
  const data = error.response?.data
  if (!data || typeof data !== 'object') return {}
  const errors: FieldErrors = {}
  for (const [field, detail] of Object.entries(data)) {
    if (
      detail &&
      typeof detail === 'object' &&
      'message' in detail &&
      typeof (detail as { message: unknown }).message === 'string'
    ) {
      errors[field] = (detail as { message: string }).message
    }
  }
  return errors
}

// NÃO REMOVER: usada por Suprimentos (ComprasPage, OrdemCompraModal, EditOrdemCompraModal)
// e pelos testes de ordens-compra. Já foi apagada 3 vezes e o build quebra sem ela.
export function formatDetailedErrorMessage(
  error: unknown,
  fallback = 'Ocorreu um erro inesperado.',
): string {
  const FIELD_LABELS: Record<string, string> = {
    expected_date: 'Previsão de Entrega',
    supplier: 'Fornecedor',
    supplier_id: 'Fornecedor',
    code: 'Código',
    description: 'Descrição',
    quantity: 'Quantidade',
    unit: 'Unidade',
    unit_price: 'Valor Unitário',
    total: 'Valor Total',
  }
  const FIELD_VALUE_LABELS: Record<string, Record<string, string>> = {
    expected_date: { 'Must be a valid datetime.': 'Data inválida' },
  }
  let message = fallback
  let fieldErrors: FieldErrors = {}
  if (error instanceof ClientResponseError) {
    message = error.message || fallback
    fieldErrors = extractFieldErrors(error)
  } else if (error && typeof error === 'object' && 'response' in error) {
    const response = (error as { response?: { message?: string; data?: unknown } }).response
    if (response && typeof response === 'object') {
      message = response.message || fallback
      const data = response.data
      if (data && typeof data === 'object') {
        for (const [field, detail] of Object.entries(data as Record<string, unknown>)) {
          if (
            detail &&
            typeof detail === 'object' &&
            'message' in detail &&
            typeof (detail as { message: unknown }).message === 'string'
          ) {
            fieldErrors[field] = (detail as { message: string }).message
          }
        }
      }
    }
  } else if (typeof error === 'string') {
    message = error
  } else if (error instanceof Error) {
    message = error.message
  }
  const parts: string[] = []
  for (const [field, detail] of Object.entries(fieldErrors)) {
    const label = FIELD_LABELS[field] || field
    const valueLabel = FIELD_VALUE_LABELS[field]?.[detail] || detail
    let value: string
    if (/invalid|valid/i.test(detail) && !/blank|required|empty/i.test(detail)) {
      value = 'Data inválida'
    } else if (/blank|required|empty/i.test(detail)) {
      value = 'Obrigatório'
    } else {
      value = valueLabel
    }
    parts.push(`${label}: ${value}`)
  }
  if (parts.length > 0) return parts.join(' · ')
  return message
}

export function getErrorMessage(error: unknown): string {
  if (!(error instanceof ClientResponseError)) {
    return error instanceof Error ? error.message : 'An unexpected error occurred.'
  }
  const msgs = Object.values(extractFieldErrors(error))
  return msgs.length > 0 ? msgs.join(' ') : error.message || 'An unexpected error occurred.'
}
