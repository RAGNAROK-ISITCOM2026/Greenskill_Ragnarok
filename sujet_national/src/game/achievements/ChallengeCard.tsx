import { useEffect, useState } from 'react';
import type { Challenge } from './challenges';
import { playUnlock } from './sound';

type Props = {
    challenge: Challenge;
    /** Quiz answered: won or lost. */
    onResult: (won: boolean) => void;
    /** Hunt accepted (the timer starts) or declined. */
    onHunt: (accepted: boolean) => void;
    onClose: () => void;
};

/** A pop-up "chrono challenge": a quick quiz or a timed hunt across the galleries. */
export function ChallengeCard({ challenge, onResult, onHunt, onClose }: Props) {
    const [picked, setPicked] = useState<string | null>(null);
    const quiz = challenge.kind !== 'hunt' ? challenge : null;
    const correct = quiz && picked === quiz.answer;

    useEffect(() => {
        const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape' && (picked || challenge.kind === 'hunt')) onClose(); };
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    }, [picked, challenge.kind, onClose]);

    const choose = (option: string) => {
        if (!quiz || picked) return;
        setPicked(option);
        const won = option === quiz.answer;
        if (won) playUnlock('digital');
        onResult(won);
    };

    return (
        <div className="challenge-stage">
            <article className={`challenge-card kind-${challenge.kind}`} role="dialog" aria-modal="true" aria-labelledby="challenge-title">
                <p className="challenge-tag"><span>⟁</span> CHRONO CHALLENGE <b>+{challenge.points}</b></p>
                <h2 id="challenge-title">{challenge.prompt}</h2>
                {quiz && <div className={`challenge-options${quiz.options.length === 2 ? ' is-pair' : ''}`}>
                    {quiz.options.map(option => (
                        <button key={option} disabled={!!picked} onClick={() => choose(option)}
                            className={picked ? (option === quiz.answer ? 'is-right' : option === picked ? 'is-wrong' : '') : ''}>{option}</button>
                    ))}
                </div>}
                {quiz && picked && <p className={`challenge-verdict ${correct ? 'won' : 'lost'}`} aria-live="polite">
                    {correct ? `Correct! +${quiz.points} points.` : `Not quite: the answer was “${quiz.answer}”.`}
                </p>}
                {challenge.kind === 'hunt' && <p className="challenge-hint">Walk the galleries and press F on an undiscovered {challenge.category.toLowerCase()} exhibit before the clock runs out.</p>}
                <div className="challenge-actions">
                    {challenge.kind === 'hunt'
                        ? <><button className="challenge-go" onClick={() => onHunt(true)}>Accept · {challenge.seconds}s</button><button onClick={() => onHunt(false)}>Not now</button></>
                        : picked && <button className="challenge-go" onClick={onClose}>Back to the gallery</button>}
                </div>
            </article>
        </div>
    );
}
