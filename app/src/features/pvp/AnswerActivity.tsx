import { Check, Clock3, LockKeyhole, X } from 'lucide-react';
import { Room } from './api';
import { avatarIcon } from './Leaderboard';

const statuses = {
  waiting: { label: 'Đang suy nghĩ', icon: null },
  locked: { label: 'Đã khóa đáp án', icon: LockKeyhole },
  correct: { label: 'Trả lời đúng', icon: Check },
  wrong: { label: 'Trả lời sai', icon: X },
  skipped: { label: 'Chưa trả lời', icon: Clock3 },
};

export function AnswerActivity({ room }: { room: Room }) {
  const correct = room.phase === 'REVEAL' ? room.question?.correct : null;
  return <div className="quiz-answer-activity">
    <div className="quiz-answer-track" role="list" aria-label="Trạng thái người chơi">
      {room.players.map(player => {
        const state = correct == null
          ? (player.answered ? 'locked' : 'waiting')
          : !player.answered ? 'skipped' : player.choice === correct ? 'correct' : 'wrong';
        const { label, icon: Icon } = statuses[state];
        const description = `${player.name}${player.id === room.you ? ' (bạn)' : ''} · ${label}`;
        return <div key={player.id} role="listitem" aria-label={description} title={description}
          className="quiz-answer-chip" data-state={state}>
          <span className="quiz-avatar-orbit" aria-hidden="true">
            <span className="quiz-chip-avatar">{avatarIcon(player.avatar)}</span>
            {Icon && <span className="quiz-chip-check"><Icon size="70%" strokeWidth={3} /></span>}
          </span>
          <span className="quiz-chip-name">{player.name}</span>
        </div>;
      })}
    </div>
  </div>;
}
