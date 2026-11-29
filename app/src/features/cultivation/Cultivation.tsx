import { useEffect, useState } from 'react';

const KEY = 'nihongoai-cultivation-v1';
const activities = ['review', 'practice', 'kaiwa'] as const;
type Activity = typeof activities[number];
type Progress = Record<Activity, number>;

export function readCultivation(): Progress {
  const result: Progress = { review: 0, practice: 0, kaiwa: 0 };
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) || '{}');
    for (const activity of activities) {
      if (Number.isFinite(saved[activity]) && saved[activity] >= 0) result[activity] = saved[activity];
    }
  } catch { /* Start fresh if storage is unavailable. */ }
  return result;
}

export function useCultivationTimer(tab: string) {
  useEffect(() => {
    if (!activities.includes(tab as Activity)) return;
    const activity = tab as Activity;
    let lastTick = Date.now();
    let lastInteraction = lastTick;
    let visible = document.visibilityState === 'visible';
    const save = () => {
      const now = Date.now();
      const elapsed = visible ? Math.max(0, Math.min(now, lastInteraction + 60_000) - lastTick) : 0;
      if (elapsed > 0) {
        try {
          const progress = readCultivation();
          progress[activity] += elapsed;
          localStorage.setItem(KEY, JSON.stringify(progress));
          window.dispatchEvent(new Event('cultivation-change'));
        } catch { /* Storage may be unavailable. */ }
      }
      lastTick = now;
    };
    const interact = () => { save(); lastInteraction = Date.now(); };
    const visibility = () => { save(); visible = document.visibilityState === 'visible'; lastInteraction = visible ? Date.now() : 0; };
    const events = ['pointerdown', 'keydown', 'touchstart', 'scroll'];
    events.forEach(event => window.addEventListener(event, interact, { passive: true }));
    document.addEventListener('visibilitychange', visibility);
    window.addEventListener('pagehide', save);
    const interval = window.setInterval(save, 5000);
    return () => {
      save();
      window.clearInterval(interval);
      events.forEach(event => window.removeEventListener(event, interact));
      document.removeEventListener('visibilitychange', visibility);
      window.removeEventListener('pagehide', save);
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

export function getCultivationProgress(progress: Progress) {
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
  const labels: Record<Activity, string> = { review: 'Học bộ thẻ', practice: 'Luyện viết câu', kaiwa: 'AI Kaiwa' };
  return <section className="card-tactile" style={{ padding: '24px', marginBottom: '24px' }} aria-label="Tiến trình tu tiên">
    <h3>✨ Hành trình tu tiên</h3>
    <p style={{ margin: '10px 0' }}><strong>{realm.name}</strong> · Cấp {level}</p>
    <div role="progressbar" aria-label="Kinh nghiệm đến cấp tiếp theo" aria-valuemin={0} aria-valuemax={needed} aria-valuenow={remaining} style={{ height: 12, background: 'var(--bg-stone)', borderRadius: 12, overflow: 'hidden' }}><div style={{ width: `${remaining / needed * 100}%`, height: '100%', background: 'var(--accent-pine)' }} /></div>
    <p style={{ marginTop: 8 }}>{remaining} / {needed} EXP đến cấp tiếp theo · Tổng {xp} EXP</p>
    <p style={{ marginTop: 8, color: 'var(--ink-secondary)', fontSize: '0.85rem' }}>{activities.map(a => `${labels[a]}: ${Math.floor(progress[a] / 60_000)} phút`).join(' · ')}</p>
    <p style={{ marginTop: 8, color: 'var(--ink-secondary)', fontSize: '0.85rem' }}>1 phút học tích cực = 1 EXP. Đồng hồ tạm dừng khi ẩn tab hoặc sau 1 phút không thao tác. Tiến trình lưu trên trình duyệt này.</p>
  </section>;
}
