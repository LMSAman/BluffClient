/** Human text for the "how many winners" setting. 0 = play until only one player is left. */
export function winnersLabel(places: number, players?: number): string {
  if (!places || (players != null && places >= players - 1)) return 'Last tak (sabki rank)'
  if (places === 1) return 'Sirf 1st (pehla jeeta = khatam)'
  const ord = Array.from({ length: places }, (_, i) => `${i + 1}${['st', 'nd', 'rd'][i] ?? 'th'}`)
  return `Top ${places}: ${ord.join(', ')}`
}
