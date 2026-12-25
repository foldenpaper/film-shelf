import type { CSSProperties } from 'react';
import { Link } from 'react-router-dom';
import type { RollSummary } from '../../../shared/types';
import { displayTitle, filmLabel, fmtDate } from '../api';
import { filmTint } from '../theme';
import { Canister } from './Canister';
import { Photo } from './Photo';

/** index：在这一年里排第几，用来错开入场动画 */
export function RollCard({ roll, index }: { roll: RollSummary; index: number }) {
  const film = filmLabel(roll);
  const meta = [fmtDate(roll.developed), `${roll.frameCount} 张`, roll.location].filter(Boolean).join(' · ');
  return (
    <Link
      to={`/roll/${roll.id}`}
      className="card"
      style={{ '--i': Math.min(index, 8), '--tint': filmTint(roll) } as CSSProperties}
    >
      <div className={`cover n${roll.preview.length}`}>
        {roll.preview.map((f, i) => (
          <span className="cover-cell" key={f.file}>
            <Photo rollId={roll.id} frame={f} size={i === 0 ? 'thumb' : 'mini'} />
          </span>
        ))}
      </div>
      <div className="card-text">
        <Canister color={roll.color} iso={roll.iso} film={roll.film || roll.title} process={roll.process} />
        <div>
          <h3 className="card-title">{displayTitle(roll)}</h3>
          <p className="card-film">{film || '未知片种'}</p>
          <p className="card-meta">{meta}</p>
        </div>
      </div>
    </Link>
  );
}
