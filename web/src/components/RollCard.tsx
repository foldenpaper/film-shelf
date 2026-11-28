import { Link } from 'react-router-dom';
import type { RollSummary } from '../../../shared/types';
import { displayTitle, filmLabel, fmtDate, processLabel } from '../api';
import { Canister } from './Canister';
import { FilmStrip } from './FilmStrip';

export function RollCard({ roll }: { roll: RollSummary }) {
  const film = filmLabel(roll);
  const meta = [`${roll.frameCount} 张`, roll.camera, roll.location].filter(Boolean).join(' · ');
  return (
    <Link to={`/roll/${roll.id}`} className="card">
      <div className="card-visual">
        <Canister color={roll.color} iso={roll.iso} film={roll.film || roll.title} process={roll.process} />
        <div className="card-strip">
          <FilmStrip
            rollId={roll.id}
            frames={roll.preview}
            edgeText={film}
            process={roll.process}
            variant="mini"
          />
        </div>
      </div>
      <h3 className="card-title">{displayTitle(roll)}</h3>
      <p className="card-film">
        {film || '未知片种'} <span>· {processLabel(roll.process)}</span>
      </p>
      <p className="card-meta">
        {roll.developed ? <span className="mono">冲洗 {fmtDate(roll.developed)}</span> : <span>未标冲洗日期</span>}
        {meta && <span> · {meta}</span>}
      </p>
    </Link>
  );
}
