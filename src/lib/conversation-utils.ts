/** Compact relative timestamp for conversation lists. */
export function formatConversationTime(updatedAt: number | undefined): string {
  if (updatedAt === undefined || !Number.isFinite(updatedAt)) return '';
  const minutes = Math.max(0, Math.floor((Date.now() - updatedAt) / 60000));
  if (minutes < 1) return 'now';
  if (minutes < 60) return `${minutes}m`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h`;
  return `${Math.floor(hours / 24)}d`;
}
