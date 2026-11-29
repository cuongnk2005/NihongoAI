import { BASE_URL } from '../../services/apiConfig';

export type CultivationActivity = 'review' | 'practice' | 'kaiwa' | 'grammar' | 'pvp';
export type CultivationProgressMap = Record<CultivationActivity, number>;

export async function getCultivationProgressApi(): Promise<CultivationProgressMap> {
  const response = await fetch(`${BASE_URL}/cultivation`);
  if (!response.ok) throw new Error('Failed to load cultivation progress');
  return response.json();
}

export async function addCultivationDurationApi(
  activity: CultivationActivity,
  deltaMs: number
): Promise<CultivationProgressMap> {
  const response = await fetch(`${BASE_URL}/cultivation/add`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ activity, deltaMs: Math.round(deltaMs) })
  });
  if (!response.ok) throw new Error('Failed to save cultivation duration');
  return response.json();
}

export async function syncCultivationProgressApi(
  progress: CultivationProgressMap
): Promise<CultivationProgressMap> {
  const response = await fetch(`${BASE_URL}/cultivation/sync`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(progress)
  });
  if (!response.ok) throw new Error('Failed to sync cultivation progress');
  return response.json();
}
