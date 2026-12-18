import { CommunityCta } from "@/components/home/community-cta";
import { CorporateSolutions } from "@/components/home/corporate-solutions";
import { Hero } from "@/components/home/hero";
import { WhatWeDeliver } from "@/components/home/what-we-deliver";
import { WhatWeDo } from "@/components/home/what-we-do";

export function HomePage() {
  return (
    <div>
      <Hero />
      <WhatWeDo />
      <WhatWeDeliver />
      <CorporateSolutions />
      <CommunityCta />
    </div>
  );
}
