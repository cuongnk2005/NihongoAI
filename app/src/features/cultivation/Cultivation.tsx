import { useEffect, useState } from 'react';
import {
  addCultivationDurationApi,
  CultivationActivity,
  CultivationProgressMap,
  syncCultivationProgressApi
} from './api';

const KEY = 'nihongoai-cultivation-v1';
const activities: readonly CultivationActivity[] = ['review', 'grammar', 'practice', 'kaiwa', 'pvp'] as const;

const TAB_TO_ACTIVITY: Record<string, CultivationActivity | undefined> = {
  review: 'review',
  browse: 'grammar',
  practice: 'practice',
  kaiwa: 'kaiwa',
  pvp: 'pvp'
};

let hasSyncedBackend = false;

export function readCultivation(): CultivationProgressMap {
  const result: CultivationProgressMap = { review: 0, grammar: 0, practice: 0, kaiwa: 0, pvp: 0 };
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) || '{}');
    for (const activity of activities) {
      if (Number.isFinite(saved[activity]) && saved[activity] >= 0) result[activity] = saved[activity];
    }
  } catch { /* Start fresh if storage is unavailable. */ }
  return result;
}

function writeCultivation(progress: CultivationProgressMap) {
  try {
    localStorage.setItem(KEY, JSON.stringify(progress));
    window.dispatchEvent(new Event('cultivation-change'));
  } catch { /* Storage may be unavailable. */ }
}

function mergeWithServer(server: Partial<CultivationProgressMap>) {
  const local = readCultivation();
  const merged: CultivationProgressMap = { ...local };
  for (const activity of activities) {
    const value = server[activity];
    if (typeof value === 'number' && Number.isFinite(value) && value > merged[activity]) {
      merged[activity] = value;
    }
  }
  writeCultivation(merged);
}

export function useCultivationTimer(tab: string) {
  // One-time merge between localStorage and SQLite backend when app loads
  useEffect(() => {
    if (hasSyncedBackend) return;
    hasSyncedBackend = true;
    void syncCultivationProgressApi(readCultivation())
      .then(mergeWithServer)
      .catch(() => { /* Keep working offline with localStorage. */ });
  }, []);

  useEffect(() => {
    const activity = TAB_TO_ACTIVITY[tab];
    if (!activity) return;

    let lastTick = Date.now();
    let lastInteraction = lastTick;
    let visible = document.visibilityState === 'visible';
    let pendingBackendMs = 0;

    const flushBackend = () => {
      if (pendingBackendMs <= 0) return;
      const toSend = pendingBackendMs;
      pendingBackendMs = 0;
      void addCultivationDurationApi(activity, toSend)
        .then(mergeWithServer)
        .catch(() => {
          // Re-queue unsent duration if backend was temporarily unreachable
          pendingBackendMs += toSend;
        });
    };

    const save = () => {
      const now = Date.now();
      const elapsed = visible ? Math.max(0, Math.min(now, lastInteraction + 60_000) - lastTick) : 0;
      if (elapsed > 0) {
        const progress = readCultivation();
        progress[activity] += elapsed;
        writeCultivation(progress);
        pendingBackendMs += elapsed;
      }
      lastTick = now;
    };

    const interact = () => { save(); lastInteraction = Date.now(); };
    const visibility = () => {
      save();
      visible = document.visibilityState === 'visible';
      lastInteraction = visible ? Date.now() : 0;
      if (!visible) flushBackend();
    };
    const handlePageHide = () => {
      save();
      flushBackend();
    };

    const events = ['pointerdown', 'keydown', 'touchstart', 'scroll'];
    events.forEach(event => window.addEventListener(event, interact, { passive: true }));
    document.addEventListener('visibilitychange', visibility);
    window.addEventListener('pagehide', handlePageHide);

    const localInterval = window.setInterval(save, 5000);
    const syncInterval = window.setInterval(() => {
      save();
      flushBackend();
    }, 15000);

    return () => {
      save();
      flushBackend();
      window.clearInterval(localInterval);
      window.clearInterval(syncInterval);
      events.forEach(event => window.removeEventListener(event, interact));
      document.removeEventListener('visibilitychange', visibility);
      window.removeEventListener('pagehide', handlePageHide);
    };
  }, [tab]);
}

export interface CultivationRealm {
  name: string;
  title: string;
  description: string;
  color: string;
  robe: string;
}

export const CULTIVATION_REALMS: CultivationRealm[] = [
  { name: 'Phàm Nhân', title: 'Bước đầu nhập đạo', description: 'Một người học bình thường bắt đầu hành trình. Kiên trì từng phút để cảm nhận linh khí và bước vào tiên lộ.', color: '#a79b83', robe: '#69776c' },
  { name: 'Luyện Khí', title: 'Dẫn khí nhập thể', description: 'Thu nạp linh khí, rèn luyện căn cơ. Mỗi buổi học là một lần tích lũy để tiến xa hơn.', color: '#8bc7a9', robe: '#527f75' },
  { name: 'Trúc Cơ', title: 'Vững nền đạo pháp', description: 'Căn cơ dần vững chắc, kiếm tâm bắt đầu hình thành. Thói quen đều đặn chính là nền móng tu hành.', color: '#76c7cf', robe: '#44788a' },
  { name: 'Kim Đan', title: 'Kết đan ngưng thần', description: 'Linh lực hội tụ thành Kim Đan. Kiến thức tích lũy đã bắt đầu kết nối và chuyển hóa thành sức mạnh.', color: '#eac676', robe: '#8b7050' },
  { name: 'Nguyên Anh', title: 'Nguyên thần thức tỉnh', description: 'Nguyên Anh thành hình, thần thức mở rộng. Người tu luyện tự tin vận dụng những điều đã học.', color: '#d99ce6', robe: '#79618b' },
  { name: 'Hóa Thần', title: 'Thần ý hợp nhất', description: 'Thần thức và kiếm ý hòa làm một. Sự bền bỉ giúp mỗi lần luyện tập trở nên sâu sắc hơn.', color: '#a9aaf2', robe: '#5d669a' },
  { name: 'Luyện Hư', title: 'Ngộ đạo hư không', description: 'Vượt qua giới hạn cũ, lĩnh ngộ những điều tinh tế. Con đường phía trước ngày càng rộng mở.', color: '#8ee5df', robe: '#457b86' },
  { name: 'Hợp Thể', title: 'Thiên nhân hợp nhất', description: 'Kiến thức và thực hành hòa quyện. Kiếm khí và linh quang cùng tỏa sáng quanh thân.', color: '#e6aabf', robe: '#8b596f' },
  { name: 'Đại Thừa', title: 'Kiếm tiên đại thành', description: 'Đạo tâm viên mãn, kiếm ý xuyên mây. Một chặng đường dài được tạo nên từ vô số phút học tập.', color: '#ffe6a1', robe: '#ece2c7' },
];

export function getCultivationProgress(progress: CultivationProgressMap) {
  const xp = Math.floor(activities.reduce((sum, activity) => sum + progress[activity], 0) / 60_000);
  let level = 1;
  let remaining = xp;
  while (remaining >= level * 30 && level < 10000) {
    remaining -= level * 30;
    level++;
  }
  const needed = level * 30;
  const realmIndex = Math.min(Math.floor((level - 1) / 3), CULTIVATION_REALMS.length - 1);
  return { xp, level, remaining, needed, realmIndex, realm: CULTIVATION_REALMS[realmIndex] };
}

export function CultivationCard() {
  const [progress, setProgress] = useState(readCultivation);
  useEffect(() => {
    const refresh = () => setProgress(readCultivation());
    window.addEventListener('cultivation-change', refresh);
    window.addEventListener('storage', refresh);
    return () => { window.removeEventListener('cultivation-change', refresh); window.removeEventListener('storage', refresh); };
  }, []);
  const { xp, level, remaining, needed, realm } = getCultivationProgress(progress);
  const labels: Record<CultivationActivity, string> = {
    review: 'Học bộ thẻ',
    grammar: 'Ngữ pháp',
    practice: 'Luyện viết câu',
    kaiwa: 'AI Kaiwa',
    pvp: 'Đấu trường PvP'
  };
  return <section className="card-tactile" style={{ padding: '24px', marginBottom: '24px' }} aria-label="Tiến trình tu tiên">
    <h3>✨ Hành trình tu tiên</h3>
    <p style={{ margin: '10px 0' }}><strong>{realm.name}</strong> · Cấp {level}</p>
    <div role="progressbar" aria-label="Kinh nghiệm đến cấp tiếp theo" aria-valuemin={0} aria-valuemax={needed} aria-valuenow={remaining} style={{ height: 12, background: 'var(--bg-stone)', borderRadius: 12, overflow: 'hidden' }}><div style={{ width: `${remaining / needed * 100}%`, height: '100%', background: 'var(--accent-pine)' }} /></div>
    <p style={{ marginTop: 8 }}>{remaining} / {needed} EXP đến cấp tiếp theo · Tổng {xp} EXP</p>
    <p style={{ marginTop: 8, color: 'var(--ink-secondary)', fontSize: '0.85rem' }}>{activities.map(a => `${labels[a]}: ${Math.floor(progress[a] / 60_000)} phút`).join(' · ')}</p>
    <p style={{ marginTop: 8, color: 'var(--ink-secondary)', fontSize: '0.85rem' }}>1 phút học tích cực = 1 EXP. Đồng hồ tạm dừng khi ẩn tab hoặc sau 1 phút không thao tác. Tiến trình được đồng bộ xuống cơ sở dữ liệu cục bộ (SQLite).</p>
  </section>;
}
