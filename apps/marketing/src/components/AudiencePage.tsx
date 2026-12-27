import { CopyButton, SplitTileAction } from "@staleco/sdr-components";
import type { ReactNode } from "react";
import styles from "./AudiencePage.module.css";

export type AudienceTone = "mint" | "pink" | "gold";

export interface AudienceHeroProps {
  readonly tone: AudienceTone;
  readonly eyebrow: string;
  readonly mobileEyebrow: string;
  readonly heading: ReactNode;
  readonly lead: string;
  readonly motif?: ReactNode;
  readonly onJoinWaitlist?: () => void;
}

export function AudienceHero({
  tone,
  eyebrow,
  mobileEyebrow,
  heading,
  lead,
  motif,
  onJoinWaitlist,
}: AudienceHeroProps) {
  return (
    <section className={styles.hero} aria-labelledby="audience-hero-heading">
      <div className={styles.heroInner}>
        <p className={styles.eyebrow} data-tone={tone}>
          <span className={styles.toneDot} aria-hidden="true" />
          <span className={styles.eyebrowFull}>{eyebrow}</span>
          <span className={styles.eyebrowCompact}>{mobileEyebrow}</span>
        </p>

        <h1 id="audience-hero-heading" className={styles.displayTitle}>
          {heading}
        </h1>

        <p className={styles.lead}>{lead}</p>

        {motif ? <div className={styles.motifWrap}>{motif}</div> : null}

        <div className={styles.ctaRow}>
          <SplitTileAction href="#waitlist" label="Join Waitlist" onClick={onJoinWaitlist} />

          <div className={styles.statusRibbon}>
            <span className={styles.liveDot} aria-hidden="true" />
            <span>EARLY ACCESS</span>
            <span className={styles.ribbonDivider} aria-hidden="true" />
            <span className={styles.ribbonMint}>SDR WAITLIST</span>
          </div>
        </div>
      </div>
    </section>
  );
}

export function HeroSerif({ children }: { readonly children: ReactNode }) {
  return <span className={styles.serifWord}>{children}</span>;
}

export function HeroHeavy({ children }: { readonly children: ReactNode }) {
  return <span className={styles.heavyWord}>{children}</span>;
}

export interface AudienceBandProps {
  readonly index: string;
  readonly kicker: string;
  readonly tone: AudienceTone;
  readonly title: string;
  readonly summary: string;
  readonly children: ReactNode;
}

export function AudienceBand({ index, kicker, tone, title, summary, children }: AudienceBandProps) {
  const headingId = `band-${index}`;
  return (
    <section className={styles.band} aria-labelledby={headingId}>
      <div className={styles.bandInner}>
        <div className={styles.rail}>
          <p className={styles.bandIndex} data-tone={tone}>
            <span className={styles.toneDot} aria-hidden="true" />
            <span>( {index} )</span>
            <span aria-hidden="true">·</span>
            <span>{kicker}</span>
          </p>
          <h2 id={headingId} className={styles.bandTitle}>
            {title}
          </h2>
          <p className={styles.bandSummary}>{summary}</p>
        </div>
        <div className={styles.bandContent}>{children}</div>
      </div>
    </section>
  );
}

export interface ScopeChip {
  readonly label: string;
  readonly tone: AudienceTone;
}

export function ScopeChipRow({ chips }: { readonly chips: readonly ScopeChip[] }) {
  return (
    <ul className={styles.scopeList} aria-label="Required API scopes">
      {chips.map((chip) => (
        <li key={chip.label} className={styles.scopeChip} data-tone={chip.tone}>
          <span className={styles.scopeDot} aria-hidden="true" />
          <code>{chip.label}</code>
        </li>
      ))}
    </ul>
  );
}

export interface AudienceCodePlateProps {
  readonly label: string;
  readonly badge: string;
  readonly tone: AudienceTone;
  readonly code: string;
  readonly copyText?: string;
}

export function AudienceCodePlate({ label, badge, tone, code, copyText }: AudienceCodePlateProps) {
  return (
    <div className={styles.codePlate} data-tone={tone}>
      <div className={styles.codeHeader}>
        <span className={styles.codeHeaderLabel}>{label}</span>
        <div className={styles.codeHeaderMeta}>
          <span className={styles.codeHeaderBadge}>{badge}</span>
          <CopyButton text={copyText ?? code} label={`Copy ${label.toLowerCase()}`} />
        </div>
      </div>
      <pre className={styles.codeBody}>
        <code>{code}</code>
      </pre>
    </div>
  );
}

export interface SpecCardItem {
  readonly heading: string;
  readonly body: string;
  readonly tone: AudienceTone;
}

export function SpecStrip({ items }: { readonly items: readonly SpecCardItem[] }) {
  return (
    <div className={styles.specStrip}>
      {items.map((item) => (
        <article key={item.heading} className={styles.specCard} data-tone={item.tone}>
          <h3 className={styles.specHeading}>{item.heading}</h3>
          <p className={styles.specBody}>{item.body}</p>
        </article>
      ))}
    </div>
  );
}

export interface WorkflowStepItem {
  readonly step: string;
  readonly command: string;
  readonly description: string;
  readonly tone: AudienceTone;
}

export function WorkflowStepGrid({ steps }: { readonly steps: readonly WorkflowStepItem[] }) {
  return (
    <ol className={styles.stepGrid}>
      {steps.map((item) => (
        <li key={item.step} className={styles.stepCard} data-tone={item.tone}>
          <div className={styles.stepHeader}>
            <span className={styles.stepIndex}>{item.step}</span>
            <code className={styles.stepCommand}>{item.command}</code>
          </div>
          <p className={styles.stepDescription}>{item.description}</p>
        </li>
      ))}
    </ol>
  );
}

export interface KeyValueRow {
  readonly label: string;
  readonly value: string;
}

export function KeyValueList({ rows }: { readonly rows: readonly KeyValueRow[] }) {
  return (
    <dl className={styles.kvList}>
      {rows.map((row) => (
        <div key={row.label} className={styles.kvRow}>
          <dt className={styles.kvLabel}>{row.label}</dt>
          <dd className={styles.kvValue}>{row.value}</dd>
        </div>
      ))}
    </dl>
  );
}

export interface ToolGroupCardProps {
  readonly scopeLabel: string;
  readonly title: string;
  readonly tone: AudienceTone;
  readonly tools: readonly { readonly name: string; readonly summary: string }[];
}

export function ToolGroupCard({ scopeLabel, title, tone, tools }: ToolGroupCardProps) {
  return (
    <article className={styles.toolGroup} data-tone={tone}>
      <p className={styles.toolGroupScope}>{scopeLabel}</p>
      <h3 className={styles.toolGroupTitle}>{title}</h3>
      <ul className={styles.toolList}>
        {tools.map((tool) => (
          <li key={tool.name} className={styles.toolItem}>
            <code className={styles.toolName}>{tool.name}</code>
            <p className={styles.toolSummary}>{tool.summary}</p>
          </li>
        ))}
      </ul>
    </article>
  );
}

export function ToolGroupGrid({ children }: { readonly children: ReactNode }) {
  return <div className={styles.toolGrid}>{children}</div>;
}

export function BandNote({ children }: { readonly children: ReactNode }) {
  return <p className={styles.bandNote}>{children}</p>;
}
