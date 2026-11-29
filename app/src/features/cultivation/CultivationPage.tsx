import { useEffect, useState } from 'react';
import { ArrowLeft, ArrowRight, Sparkles } from 'lucide-react';
import { CULTIVATION_REALMS, getCultivationProgress, readCultivation } from './Cultivation';
import { CultivatorModel } from './CultivatorModel';
import './cultivation.css';

export function CultivationPage() {
  const [progress, setProgress] = useState(readCultivation);
  const [selected, setSelected] = useState<number | null>(null);
  const [sound, setSound] = useState(false);
  useEffect(() => {
    const refresh = () => setProgress(readCultivation());
    window.addEventListener('storage', refresh);
    window.addEventListener('cultivation-change', refresh);
    return () => { window.removeEventListener('storage', refresh); window.removeEventListener('cultivation-change', refresh); };
  }, []);
  const { xp, level, remaining, needed, realmIndex: current } = getCultivationProgress(progress);
  const shown = selected ?? current;
  const realm = CULTIVATION_REALMS[shown];
  return <div className="cultivation-page">
    <header className="cult-heading"><div><span className="cult-eyebrow">HÀNH TRÌNH CỦA BẠN</span><h1>Tu luyện thành tiên</h1><p>Mỗi phút học tập là một bước tiến trên con đường tu hành.</p></div><Sparkles size={30} /></header>
    <div className="cult-layout">
      <section className="cult-stage" style={{ '--aura': realm.color, '--robe': realm.robe } as React.CSSProperties} aria-label={`Nhân vật ${realm.name}`}>
        <div className="cult-stage-top"><span>TIÊN LỘ · {String(shown + 1).padStart(2, '0')}</span><span>{shown === current ? 'CẢNH GIỚI HIỆN TẠI' : 'XEM TRƯỚC'}</span></div>
        <div className="cult-scene" aria-hidden="true"><div className="cult-halo" /><div className="cult-orbit orbit-one" /><div className="cult-orbit orbit-two" />
          <CultivatorModel rank={shown} color={realm.color} robe={realm.robe} sound={sound} /></div>
        {shown === 7 && <button className="cult-sound" type="button" onClick={() => setSound(value => !value)} aria-pressed={sound}>{sound ? '🔊 Tắt tiếng sấm' : '🔇 Bật tiếng sấm'}</button>}
        <div className="cult-stage-bottom"><button type="button" aria-label="Cảnh giới trước" disabled={shown === 0} onClick={() => setSelected(shown - 1)}><ArrowLeft size={18}/></button><div><small>{realm.title}</small><h2>{realm.name}</h2></div><button type="button" aria-label="Cảnh giới tiếp theo" disabled={shown === CULTIVATION_REALMS.length - 1} onClick={() => setSelected(shown + 1)}><ArrowRight size={18}/></button></div>
      </section>
      <div className="cult-details"><section className="cult-panel"><span className="cult-eyebrow">CẢNH GIỚI HIỆN TẠI</span><div className="cult-level"><div><h2>{CULTIVATION_REALMS[current].name}</h2><p>Cấp {level} · {CULTIVATION_REALMS[current].title}</p></div><div className="cult-level-badge">{level}</div></div><div className="cult-progress-label"><span>Tiến độ lên cấp</span><strong>{remaining} / {needed} EXP</strong></div><div className="cult-progress" role="progressbar" aria-label="Kinh nghiệm lên cấp" aria-valuemin={0} aria-valuemax={needed} aria-valuenow={remaining}><span style={{ width: `${remaining / needed * 100}%` }}/></div><div className="cult-meta"><span>Tổng kinh nghiệm</span><strong>{xp} EXP</strong></div><p className="cult-hint">1 phút học tích cực = 1 EXP. Thời gian được tính khi học bộ thẻ, ngữ pháp, luyện viết, Kaiwa hoặc PvP; tự dừng khi ẩn tab hoặc không thao tác trong 1 phút.</p></section>
        <section className="cult-panel"><span className="cult-eyebrow">CẢNH GIỚI ĐANG XEM</span><h2>{realm.name}</h2><p className="cult-description">{realm.description}</p><div className="cult-realm-list">{CULTIVATION_REALMS.map((item, index) => <button key={item.name} type="button" className={`${index === shown ? 'selected' : ''} ${index <= current ? 'unlocked' : ''}`} onClick={() => setSelected(index)} aria-pressed={index === shown}><span>{String(index + 1).padStart(2, '0')}</span>{item.name}{index === current && <b>Hiện tại</b>}</button>)}</div><p className="cult-hint">Mỗi 3 cấp mở một cảnh giới. Nhấn vào tên để xem trước; tiến trình được lưu và đồng bộ vào cơ sở dữ liệu cục bộ (SQLite).</p></section></div>
    </div>
  </div>;
}

export default CultivationPage;
