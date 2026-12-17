import { ArrowRight } from 'lucide-react';

export default function SectionTitle({ eyebrow, title, copy, action, actionHref = '#servicos' }) {
  return (
    <div className="section-heading">
      <div className="section-heading-copy">
        {eyebrow && <span className="section-eyebrow">{eyebrow}</span>}
        <h2>{title}</h2>
        {copy && <p>{copy}</p>}
      </div>
      {action && <a className="section-link" href={actionHref}>{action}<ArrowRight aria-hidden="true" /></a>}
    </div>
  );
}
