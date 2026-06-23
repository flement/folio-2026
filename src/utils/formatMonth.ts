export default function formatMonth(date: Date) {
  return date.toLocaleString('default', { month: 'short', year: 'numeric' })
}
