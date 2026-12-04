import MyTasksHero from './MyTasksHero.jsx';
import LatestRippleWidget from './LatestRippleWidget.jsx';
import VoteCard from './VoteCard.jsx';
import { DotRule, Icon } from './AppPrimitives.jsx';

export default function HomeView({
  polls,
  outings,
  members,
  ripples,
  onNewPoll,
  onVote,
  onFinalizePoll,
  onToggleRippleReaction,
  onDropRipple,
  currentMemberId,
  currentMemberName,
  goTo,
}) {
  const openPoll = polls.find((poll) => poll.status === 'Voting');
  const latestRipple = ripples?.[0] ?? null;

  return (
    <div className="home-stack">
      <MyTasksHero
        memberName={currentMemberName}
        polls={polls}
        outings={outings}
        members={members}
        onNewPoll={onNewPoll}
        onNavigate={goTo}
      />

      <LatestRippleWidget
        latestRipple={latestRipple}
        totalCount={ripples?.length ?? 0}
        members={members}
        currentMemberId={currentMemberId}
        onToggleReaction={onToggleRippleReaction}
        onOpenRipples={() => goTo('ripples')}
        onDropRipple={onDropRipple}
      />

      {openPoll && (
        <section id="active-vote" className="studio-poll-section">
          <div className="studio-section-bar">
            <div>
              <span className="eyebrow">Open vote</span>
              <h2>Vote on the next outing</h2>
            </div>
            <DotRule />
            <button type="button" className="text-button" onClick={() => goTo('outings')}>
              All outings <Icon name="arrow" size={17} />
            </button>
          </div>
          <VoteCard
            poll={openPoll}
            members={members}
            currentMemberId={currentMemberId}
            onToggleVote={onVote}
            onFinalizePoll={onFinalizePoll}
          />
        </section>
      )}
    </div>
  );
}
