import { useEffect, useRef } from 'react';
import { Copy, UserMinus, X } from 'lucide-react';
import type { Room } from './api';
import { avatarIcon } from './Leaderboard';

export function RoomPlayersDialog({ room, inviteLink, copied, busy, error, onCopy, onKick, onClose }: {
  room: Room;
  inviteLink: string;
  copied: boolean;
  busy: boolean;
  error: string;
  onCopy: () => void;
  onKick: (playerId: number) => void;
  onClose: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const element = dialog.current;
    element?.showModal();
    return () => element?.close();
  }, []);

  return (
    <dialog className="pvp-card room-players-dialog" ref={dialog} aria-labelledby="room-players-title"
      onCancel={event => { event.preventDefault(); onClose(); }}>
      <header>
        <h2 id="room-players-title">Người chơi ({room.players.length})</h2>
        <button className="btn-tactile sm" aria-label="Đóng danh sách người chơi" onClick={onClose}><X size={18} /></button>
      </header>
      <div className="quiz-invite-link">
        <label>Link mời vào phòng<input value={inviteLink} readOnly onFocus={event => event.target.select()} /></label>
        <button className="btn-tactile sm" onClick={onCopy}><Copy size={14} />{copied ? 'Đã sao chép link' : 'Sao chép link'}</button>
      </div>
      {error && <p role="alert" className="pvp-error">{error}</p>}
      <ul>
        {room.players.map(player => (
          <li key={player.id}>
            <span aria-hidden="true">{avatarIcon(player.avatar)}</span>
            <strong>{player.name}</strong>
            {player.id === room.you ? <small>Chủ phòng</small> : (
              <button className="btn-tactile sm" disabled={busy} aria-label={`Mời ${player.name} ra khỏi phòng`}
                onClick={() => {
                  if (window.confirm(`Mời ${player.name} ra khỏi phòng?`)) onKick(player.id);
                }}>
                <UserMinus size={15} /> Mời ra
              </button>
            )}
          </li>
        ))}
      </ul>
    </dialog>
  );
}
