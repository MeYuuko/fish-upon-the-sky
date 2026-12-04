import { people } from '../data/members.js';
import { Icon, SectionHeading } from './AppPrimitives.jsx';
import VoteCard from './VoteCard.jsx';

export default function OutingsView({ polls, outings, members = people, onNewPoll, currentMemberId, onVote, onFinalizePoll, goTo, onStatusChange }) {
  const openPolls = polls.filter((poll) => poll.status === 'Voting');

  return <section className="page-section">
    <div className="page-title-row"><div><span className="eyebrow">Plans &amp; votes</span><h1>Outings</h1><p>Track polls, confirmed dates, and trip archives in one place.</p></div><button className="button button-primary" onClick={onNewPoll}><Icon name="plus" size={18} /> New outing poll</button></div>
    {openPolls.length > 0 && <div className="outings-polls"><SectionHeading kicker="Open decisions" title="Help choose what works" /><div className="poll-grid">{openPolls.map((poll) => <VoteCard key={poll.id} poll={poll} members={members} currentMemberId={currentMemberId} onToggleVote={onVote} onFinalizePoll={onFinalizePoll} />)}</div></div>}
    <SectionHeading kicker="The group’s story" title="Every plan has a place" />
    {outings.length === 0 ? (
      <div className="soft-callout">
        <span className="callout-illustration"><Icon name="spark" size={23} /></span>
        <div>
          <strong>No outings planned yet</strong>
          <p>Start a poll so everyone can pick a date, place, and budget.</p>
        </div>
      </div>
    ) : (
      <div className="outing-list">{outings.map((outing) => <article className="outing-row" key={outing.id}><span className={`outing-marker marker-${outing.status.toLowerCase()}`}><Icon name={outing.status === 'Done' ? 'check' : 'spark'} size={18} /></span><div className="outing-main"><div className="outing-title-line"><h3>{outing.title}</h3><label className="sr-only" htmlFor={`status-${outing.id}`}>Update status for {outing.title}</label><select id={`status-${outing.id}`} className={`status-select status-${outing.status.toLowerCase()}`} value={outing.status} onChange={(event) => onStatusChange(outing.id, event.target.value)}><option>Idea</option><option>Planning</option><option>Confirmed</option><option>Done</option></select></div><p>{outing.date} <span>·</span> {outing.place}</p></div><button className="text-button" onClick={() => goTo('vault')}>Open vault <Icon name="arrow" size={17} /></button></article>)}</div>
    )}
    <div className="soft-callout"><span className="callout-illustration"><Icon name="heart" size={23} /></span><div><strong>Small plans count too.</strong><p>Keep even the “maybe sometime” ideas here until the right day appears.</p></div></div>
  </section>;
}
