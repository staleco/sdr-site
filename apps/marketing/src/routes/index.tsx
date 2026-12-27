import {
  HeroSection,
  IndexSection,
  ManifestoSection,
  ShowcaseSection,
  SpecimenMosaicSection,
} from "@staleco/sdr-components/marketing";
import { createFileRoute } from "@tanstack/react-router";
import { MotionConfig } from "motion/react";
import { useMarketingInteraction } from "../components/MarketingAnalytics";
import { MarketingLink } from "../components/MarketingLink";
import {
  AnimatedDial,
  AnimatedDisc,
  AnimatedPlate,
  useHomeReveals,
} from "../components/home/animations";
import { buildDocsHref } from "../lib/docs-url";
import styles from "./index.module.css";

export const Route = createFileRoute("/")({
  component: MarketingHomePage,
});

export function MarketingHomePage() {
  const { hero, manifesto } = useHomeReveals();
  const track = useMarketingInteraction();
  const docsHref = buildDocsHref();
  const onDocsClick = docsHref ? () => track?.({ name: "marketing_docs_clicked" }) : undefined;
  return (
    <MotionConfig reducedMotion="user">
      <div className={styles.page}>
        <HeroSection
          ref={hero}
          onJoinWaitlist={() => track?.({ name: "waitlist_cta_clicked", placement: "hero" })}
        />
        <ShowcaseSection Link={MarketingLink} Plate={AnimatedPlate} />
        <SpecimenMosaicSection Dial={AnimatedDial} Disc={AnimatedDisc} />
        <ManifestoSection ref={manifesto} />
        <IndexSection Link={MarketingLink} docsHref={docsHref} onDocsClick={onDocsClick} />
      </div>
    </MotionConfig>
  );
}
