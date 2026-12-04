import { useState } from 'react';
import { people } from '../data/members.js';
import { canUseNativeShare, shareOrCopyText } from '../data/pwaExperience.js';
import { Icon } from './AppPrimitives.jsx';

export default function VoteCard({ poll, members = people, currentMemberId, onToggleVote, onFinalizePoll }) {
  const [nudgeFeedback, setNudgeFeedback] = useState('');
  const isClosed = poll.status === 'Closed';
  const memberVotes = poll.votes?.[currentMemberId] ?? [];
  const responded = Object.values(poll.votes ?? {}).filter((votes) => votes.length > 0).length;
  const waitingMembers = members.filter((m) => (poll.votes?.[m.id]?.length ?? 0) === 0);
  const nativeShareAvailable = canUseNativeShare();

  const handleCopyNudge = async () => {
    const names = waitingMembers.map((m) => m.nickname || m.name).join(', ');
    const text = `Nhắc nhẹ ${names} vào vote kèo "${poll.title}" trên Fish Upon The Sky trước ${poll.deadline} nhé!`;
    const url = typeof window !== 'undefined' ? `${window.location.origin}/?tab=outings` : '';
    const outcome = await shareOrCopyText({ title: `FISH · ${poll.title}`, text, url });
    if (outcome === 'shared' || outcome === 'copied') {
      setNudgeFeedback(outcome === 'shared' ? 'Shared ✓' : 'Copied ✓');
      window.setTimeout(() => setNudgeFeedback(''), 2000);
    }
  };

  const renderIdeaGroup = (label, options, voteKey) => options?.length > 0 && <div className="vote-idea-group"><span className="vote-idea-label">{label}</span><div className="vote-chip-list">{options.map((option) => {
    const selected = (poll[voteKey]?.[currentMemberId] ?? []).includes(option);
    const count = Object.values(poll[voteKey] ?? {}).filter((votes) => votes.includes(option)).length;
    return <button type="button" key={option} className={`vote-chip${selected ? ' is-selected' : ''}`} aria-pressed={selected} disabled={isClosed} onClick={() => onToggleVote(poll.id, option, voteKey)}>{option}<strong>{count}</strong></button>;
  })}</div></div>;
  return <article className="vote-card">
    <div className="vote-card-top">
      <span className={`status ${isClosed ? 'status-closed' : 'status-voting'}`}><span /> {isClosed ? 'Vote closed' : 'Vote open'}</span>
      <span className="deadline"><Icon name="clock" size={15} /> {isClosed ? 'Closed' : 'Closes'} {poll.deadline}</span>
    </div>
    <h3>{poll.title}</h3>
    <p>{poll.detail}</p>
    <div className="vote-options" role="group" aria-label={`Vote for dates for ${poll.title}`}>
      {poll.options.map((option) => {
        const voterList = members.filter((m) => (poll.votes?.[m.id] ?? []).includes(option.id));
        const voters = voterList.length;
        const selected = memberVotes.includes(option.id);
        return <button key={option.id} type="button" className={`vote-option${selected ? ' is-selected' : ''}`} aria-pressed={selected} disabled={isClosed} onClick={() => onToggleVote(poll.id, option.id, 'votes')}>
          <span className="vote-check"><Icon name="check" size={14} /></span>
          <span>{option.label}</span>
          {voterList.length > 0 && (
            <span className="vote-voters" title={voterList.map((m) => m.nickname || m.name).join(', ')}>
              {voterList.slice(0, 4).map((m) => (
                <i key={m.id} className={`vote-voter-dot avatar-${m.color}`}>{(m.nickname || m.name).slice(0, 1)}</i>
              ))}
              {voterList.length > 4 && <i className="vote-voter-more">+{voterList.length - 4}</i>}
            </span>
          )}
          <strong>{voters}</strong>
        </button>;
      })}
    </div>
    {renderIdeaGroup('Place ideas', poll.placeOptions, 'placeVotes')}
    {renderIdeaGroup('Budget ideas', poll.budgetOptions, 'budgetVotes')}
    <div className="vote-foot">
      <span>{responded} of {members.length} members have responded</span>
      <span>{isClosed ? 'Voting has closed' : 'Reminder before the deadline'}</span>
    </div>
    {!isClosed && (waitingMembers.length > 0 || (responded > 0 && onFinalizePoll)) && (
      <div className="vote-nudge-row">
        {waitingMembers.length > 0 ? (
          <div className="vote-waiting-group">
            <span>Waiting on: {waitingMembers.map((m) => m.nickname || m.name).join(', ')}</span>
            <button type="button" className="quiet-button" onClick={handleCopyNudge}>
              {nudgeFeedback || (nativeShareAvailable ? 'Share nudge' : 'Copy nudge')}
            </button>
          </div>
        ) : (
          <span className="vote-all-in">All {members.length} fishes voted ✦</span>
        )}
        {responded > 0 && onFinalizePoll && (
          <button type="button" className="button button-secondary vote-finalize-btn" onClick={() => onFinalizePoll(poll.id)}>
            <Icon name="check" size={15} /> Finalize plan
          </button>
        )}
      </div>
    )}
  </article>;
}
