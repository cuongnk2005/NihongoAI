import { describe, it, expect } from 'vitest';
import { CULTIVATION_REALMS, getCultivationProgress } from './Cultivation';

describe('Cultivation progress calculation', () => {
  it('starts at Phàm Nhân level 1 with 0 EXP', () => {
    const res = getCultivationProgress({ review: 0, grammar: 0, practice: 0, kaiwa: 0, pvp: 0 });
    expect(res.xp).toBe(0);
    expect(res.level).toBe(1);
    expect(res.remaining).toBe(0);
    expect(res.needed).toBe(30);
    expect(res.realmIndex).toBe(0);
    expect(res.realm.name).toBe('Phàm Nhân');
  });

  it('sums all 5 activities (including grammar and pvp) at 1 minute = 1 EXP', () => {
    // 10m each across 5 activities = 50 EXP -> level 1 needs 30 -> level 2 with 20/60
    const tenMin = 10 * 60_000;
    const res = getCultivationProgress({
      review: tenMin,
      grammar: tenMin,
      practice: tenMin,
      kaiwa: tenMin,
      pvp: tenMin
    });
    expect(res.xp).toBe(50);
    expect(res.level).toBe(2);
    expect(res.remaining).toBe(20);
    expect(res.needed).toBe(60);
    expect(res.realm.name).toBe('Phàm Nhân');
  });

  it('advances realm every 3 levels and caps cleanly at Đại Thừa', () => {
    // Level 4 requires 30 + 60 + 90 = 180 EXP -> realmIndex 1 (Luyện Khí)
    const resLuyenKhi = getCultivationProgress({
      review: 180 * 60_000,
      grammar: 0,
      practice: 0,
      kaiwa: 0,
      pvp: 0
    });
    expect(resLuyenKhi.level).toBe(4);
    expect(resLuyenKhi.realmIndex).toBe(1);
    expect(resLuyenKhi.realm.name).toBe('Luyện Khí');

    // Very high XP caps at final realm (index 8 = Đại Thừa) matching 3D model ranks 0..8
    const resMax = getCultivationProgress({
      review: 100_000 * 60_000,
      grammar: 0,
      practice: 0,
      kaiwa: 0,
      pvp: 0
    });
    expect(resMax.realmIndex).toBe(CULTIVATION_REALMS.length - 1);
    expect(resMax.realm.name).toBe('Đại Thừa');
  });
});
