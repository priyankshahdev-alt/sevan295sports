import type { TournamentArtVariant } from "@/lib/home-data";
import { cloudinaryAssetUrl } from "@/lib/cloudinary";

export type Service = {
  slug: string;
  title: string;
  tagline: string;
  description: string;
  image?: string;
  imageAlt?: string;
  ctaLabel?: string;
  highlights: string[];
  features: { title: string; description: string }[];
  hrSection?: {
    whyTitle: string;
    whyIntro: string[];
    benefits: string[];
    leaderTitle: string;
    leaderQuote: string;
    leaderParagraphs: string[];
    leaderClosing: string;
  };
  communitySection?: {
    eyebrow: string;
    title: string;
    description: string;
    programs: {
      title: string;
      subtitle: string;
      description: string;
    }[];
    quoteTitle: string;
    quoteText: string;
    quoteClosing: string;
  };
};

export const services: Service[] = [
  {
    slug: "corporate-sports-events",
    title: "Corporate Sports & Events",
    tagline: "Turnkey management for corporate tournaments and team events.",
    description:
      "We provide a fully managed, turnkey solution for corporate sports tournaments, employee engagement programs, wellness initiatives, team-building activities, and large-scale corporate events. From concept and planning to seamless execution, our experienced team manages every operational detail.",
    image: cloudinaryAssetUrl("/images/service-covers/corporate-sports.jpg"),
    imageAlt: "Corporate cricket and multi-sport tournament collage with a team huddle on a floodlit ground",
    ctaLabel: "Plan a Corporate Event",
    highlights: [
      "Increase employee engagement and participation",
      "Strengthen teamwork and workplace culture",
      "Support employee wellness initiatives",
      "Enhance employer branding",
      "Improve cross-functional collaboration",
      "Reduce planning workload through a single point of contact",
      "Deliver memorable employee experiences",
      "Detailed post-event reports and media assets",
    ],
    features: [
      {
        title: "Turnkey event management",
        description: "Venue selection, fixtures, officials, equipment, and on-ground production handled end to end.",
      },
      {
        title: "Hospitality & ceremonies",
        description: "Custom team kits, match-day hospitality, presentation stages, and awards managed smoothly.",
      },
      {
        title: "HR & communications alignment",
        description: "An experienced team acting as an extension of your HR, Admin, and Corporate Comms departments.",
      },
    ],
    hrSection: {
      whyTitle: "Why HR Teams Choose Us",
      whyIntro: [
        "We understand that successful corporate events are measured not only by smooth execution but by their lasting impact on employee engagement, organizational culture, and business relationships.",
        "Our experienced team becomes an extension of your HR, Administration, and Corporate Communications departments, ensuring every event is professionally managed from planning through post-event reporting.",
      ],
      benefits: [
        "Increase employee engagement and participation",
        "Strengthen teamwork and workplace culture",
        "Support employee wellness initiatives",
        "Enhance employer branding",
        "Improve cross-functional collaboration",
        "Reduce planning workload through a single point of contact",
        "Deliver memorable employee experiences",
        "Receive detailed post-event reports and media assets",
      ],
      leaderTitle: "A Message to HR Leaders",
      leaderQuote: "People build organizations, and meaningful experiences build stronger people.",
      leaderParagraphs: [
        "Today's employees value workplaces that invest in their well-being, celebrate achievements, and create opportunities to connect beyond everyday responsibilities. A thoughtfully designed sports or corporate event is more than just an activity — it is a powerful tool for building trust, encouraging collaboration, improving morale, and strengthening company culture.",
        "Our mission is to help organizations create unforgettable experiences that inspire employees, reinforce organizational values, and leave a lasting positive impact. From intimate team-building sessions to large-scale corporate festivals and sports championships, we deliver every event with creativity, professionalism, and precision.",
      ],
      leaderClosing:
        "Let's create experiences your employees will remember, your leadership will appreciate, and your organization will be proud of.",
    },
  },
  {
    slug: "community-sports-events",
    title: "Community & Associations Sport Events",
    tagline: "Sports, wellness and celebrations for residential societies, associations and neighbourhoods.",
    description:
      "From residential society leagues, association championships and business park festivals to family carnivals, wellness runs and cultural celebrations, we bring communities together through professionally managed events.",
    image: cloudinaryAssetUrl("/images/service-covers/community-sports.jpg"),
    imageAlt: "Community cricket match watched by neighbours with football and basketball activities alongside",
    ctaLabel: "Plan a Community Event",
    highlights: [
      "Residential society & inter-apartment leagues",
      "Commercial & business park sports festivals",
      "Carnivals, wellness & cultural celebrations",
      "Photography, videography & custom branding",
    ],
    features: [
      {
        title: "Society & park leagues",
        description: "Tailored multi-season tournaments and building-wide athletic challenges for families and neighbours.",
      },
      {
        title: "Wellness & family festivals",
        description: "Yoga sessions, structured runs, kids zones, senior activities, and annual cultural celebrations.",
      },
      {
        title: "Professional production",
        description: "Certified coordinators, referees, event photography, custom merchandise, and award trophies.",
      },
    ],
    communitySection: {
      eyebrow: "What we organize",
      title: "Experiences built for every neighbourhood",
      description:
        "Sports, wellness, and lifestyle celebrations delivered directly to your residential or commercial community.",
      programs: [
        {
          title: "Residential Society Leagues",
          subtitle: "Inter-Apartment Championships",
          description: "Tailored multi-season tournaments that engage families and build lasting neighbourly camaraderie.",
        },
        {
          title: "Commercial & Business Parks",
          subtitle: "Corporate Sports Festivals",
          description: "Building-wide athletic challenges and sports days designed for modern commercial workspaces.",
        },
        {
          title: "Carnivals & Family Days",
          subtitle: "Kids Zone & Senior Activities",
          description: "Inclusive festivals with customized recreation zones for every generation, from kids to seniors.",
        },
        {
          title: "Multi-Sport Championships",
          subtitle: "Fitness & Fun Challenges",
          description: "Structured events in Cricket, Football, Badminton, Pickleball, and collaborative team relays.",
        },
        {
          title: "Community Wellness",
          subtitle: "Yoga & Marathon Events",
          description: "Expert-guided yoga sessions, structured runs, and neighborhood fitness campaigns.",
        },
        {
          title: "Cultural Festivals",
          subtitle: "Annual Celebrations",
          description: "End-to-end execution of neighborhood annual day gatherings, festivities, and gala events.",
        },
        {
          title: "Professional Operations",
          subtitle: "Coordinators & Photography",
          description: "Full event support with certified coordinators, referees, event coverage, and hospitality.",
        },
        {
          title: "Customized Branding",
          subtitle: "Sponsors & Ceremonies",
          description: "Sponsor integration, custom team merchandise, and bespoke award trophies.",
        },
      ],
      quoteTitle: "Fostering Vibrant Neighborhood Connections",
      quoteText:
        "A vibrant community is built on shared moments. By bringing sports, wellness, and lifestyle celebrations directly to your residential doors, we create active spaces where neighbors become lifelong friends and families build lasting memories.",
      quoteClosing: "Let's create an unforgettable experience that brings everyone together.",
    },
  },
  {
    slug: "international-cricket-tour",
    title: "International Cricket Tour",
    tagline: "Overseas tours — from flights to turf stadiums.",
    description:
      "Our International Cricket Tour package offers amateur, corporate, and academy squads the chance to travel overseas, experience playing on historical international pitches, and compete against foreign cricket clubs. We coordinate all logistics from flights to turf stadiums.",
    image: cloudinaryAssetUrl("/images/service-covers/international-tour.jpg"),
    imageAlt: "Cricket squad walking out at an overseas stadium with kit, plane and international flags",
    highlights: [
      "Matches in cricket hubs like UK, UAE, Sri Lanka, and Australia",
      "Customized tour clothing & professional training sessions",
      "Accommodations at premium hotels with full meal plans",
      "Bilateral trophies and tournament organization",
      "Guided sightseeing and leisure excursions included",
      "Visa coordination, ground transport, and flight booking assistance",
    ],
    features: [
      {
        title: "Global cricket hubs",
        description: "Competitive fixtures against overseas clubs in the UK, UAE, Sri Lanka, and Australia.",
      },
      {
        title: "Tour kit & training",
        description: "Customized tour apparel, net sessions, and bilateral trophy organization.",
      },
      {
        title: "End-to-end travel logistics",
        description: "Visa coordination, flights, hotels with full meal plans, ground transport, and excursions.",
      },
    ],
  },
  {
    slug: "domestic-cricket-tour",
    title: "Domestic Cricket Tour",
    tagline: "Organized cricket tours and tournaments across India's cricketing cities.",
    description:
      "Our Domestic Cricket Tour packages bring structured tournament operations to leading cricketing cities including Mumbai, Pune, Goa, and Bangalore. Squads compete on quality turf grounds with certified umpires, custom jerseys, and full match-day hospitality.",
    image: cloudinaryAssetUrl("/images/service-covers/domestic-tour.jpg"),
    imageAlt: "Touring cricket squad resting by the boundary with kit bags and a team bus behind",
    highlights: [
      "Access to turf grounds and floodlit venues",
      "Official BCCI-certified umpires and match referees",
      "Custom club jerseys and match-grade cricket balls",
      "Local ground transport and catering during match days",
      "Dedicated tour manager and full itinerary coordination",
      "Post-tour photography and highlight galleries",
    ],
    features: [
      {
        title: "Turf & floodlit venues",
        description: "Compete on curated turf grounds across Mumbai, Pune, Goa, and Bangalore.",
      },
      {
        title: "Certified officiating",
        description: "Experienced umpires, match referees, and smooth schedule coordination.",
      },
      {
        title: "Match-day operations",
        description: "Custom club jerseys, quality league balls, trophies, local transport, and catering.",
      },
    ],
  },
  {
    slug: "donate-your-gear",
    title: "Donate Your Gear",
    tagline: "Give your unused cricket kit a second innings.",
    description:
      "Donate Your Gear is our community programme that collects pre-loved cricket equipment and puts it back in the hands of young players who need it. We collect bats, pads, gloves, helmets, shoes and kit bags from individuals, clubs and corporates, then clean, repair and sort every item before handing it to academies, schools and grassroots teams. Every donation is documented, photographed and reported back so you can see exactly where your gear went.",
    image: cloudinaryAssetUrl("/images/service-covers/donate-your-gear.jpg"),
    imageAlt: "A coach handing donated cricket batting gear to young players beside a box of equipment",
    ctaLabel: "Donate your gear",
    highlights: [
      "Collect bats, pads, gloves, helmets, shoes and kit bags",
      "Clean, repair and sort every donated item",
      "Distribute to academies, schools and grassroots teams",
      "Documented handover with photographs and reports",
    ],
    features: [
      {
        title: "Kit collection",
        description:
          "Drop off equipment at our Mumbai collection point or arrange a pickup for larger club and corporate donations.",
      },
      {
        title: "Refurbishment",
        description:
          "Every bat, pad and glove is inspected, cleaned and repaired so it is ready to play when it reaches the ground.",
      },
      {
        title: "Handover & reporting",
        description:
          "Kit is matched to academies and community teams, then documented with photographs and a donation report.",
      },
    ],
  },
  {
    slug: "business-events",
    title: "Business Events",
    tagline: "Corporate meetings, incentive travel, conferences and exhibitions — planned and delivered end to end.",
    description:
      "From board meetings and leadership offsites to incentive travel, conferences and exhibitions, we manage venue sourcing, travel, production, branding, hospitality and on-ground operations under one accountable team.",
    image: cloudinaryAssetUrl("/images/business-events/corporate-meetings.jpg"),
    imageAlt: "Corporate conference and business event managed by ACTICOS Sports and Events",
    ctaLabel: "Plan a Business Event",
    highlights: [
      "Corporate meetings, offsites & sales meets",
      "Incentive travel across India & overseas",
      "Conference management & delegate operations",
      "Exhibition planning, booths & exhibitor support",
    ],
    features: [
      {
        title: "Meetings & offsites",
        description: "Board meetings, leadership gatherings, sales conferences and team offsites planned end to end.",
      },
      {
        title: "Incentive travel",
        description: "Destination selection, flights, hotels, experiences and group hospitality in India and abroad.",
      },
      {
        title: "Conferences & exhibitions",
        description: "Venue planning, delegate registration, AV production, booths, branding and live on-ground operations.",
      },
    ],
  },
];

export type BusinessEventService = {
  slug: string;
  title: string;
  shortTitle: string;
  tagline: string;
  description: string;
  image: string;
  thumb: string;
  imageAlt: string;
  highlights: string[];
};

export const businessEventServices: BusinessEventService[] = [
  {
    slug: "corporate-meetings-business-events",
    title: "Corporate Meetings & Offsites",
    shortTitle: "Meetings",
    tagline:
      "Board meetings, leadership gatherings, sales meets, corporate offsites and end-to-end business event management.",
    description:
      "From boardrooms and leadership summits to annual sales meets and corporate offsites, ACTICOS plans and delivers business events end to end. Venue sourcing, guest travel, staging, production, hospitality and on-ground execution are managed by one accountable team so every gathering reflects the standards of your organisation.",
    image: cloudinaryAssetUrl("/images/business-events/corporate-meetings.jpg"),
    thumb: cloudinaryAssetUrl("/images/business-events/corporate-meetings-thumb.jpg"),
    imageAlt: "Corporate leadership conference with a speaker on stage before a full delegation",
    highlights: [
      "Board meetings & leadership summits",
      "Annual sales meets & town halls",
      "Corporate offsites & strategy retreats",
      "Venue sourcing, staging & production",
      "Guest travel, stay & hospitality",
      "Branding, AV & live operations",
    ],
  },
  {
    slug: "incentive-travel",
    title: "Incentive Travel & Experiences",
    shortTitle: "Incentives",
    tagline:
      "Destination selection, hotels, flights, transportation, experiences, hospitality and group travel management in India and international destinations.",
    description:
      "Reward top performers and build lasting teams with thoughtfully designed incentive travel. We curate destinations, negotiate hotels and flights, manage group transfers, design local experiences and host every evening — whether the group is travelling within India or overseas.",
    image: cloudinaryAssetUrl("/images/business-events/incentive-travel.jpg"),
    thumb: cloudinaryAssetUrl("/images/business-events/incentive-travel-thumb.jpg"),
    imageAlt: "Outdoor destination incentive dinner with guests seated under palm trees at sunset",
    highlights: [
      "Destination selection & itinerary design",
      "Flights, hotels & group transportation",
      "Curated local experiences & excursions",
      "Welcome evenings & awards nights",
      "Visa assistance & travel documentation",
      "Dedicated tour managers on the ground",
    ],
  },
  {
    slug: "conference-management",
    title: "Conference & Summit Management",
    shortTitle: "Conferences",
    tagline:
      "Venue planning, registrations, delegate management, AV, technical production, branding, hospitality and live operations.",
    description:
      "From single-track summits to multi-day industry conferences, we manage the entire delegate journey. Venue planning, online registrations, speaker coordination, stage design, AV and technical production, sponsor branding, hospitality and live show calling are delivered with precision.",
    image: cloudinaryAssetUrl("/images/business-events/conference-management.jpg"),
    thumb: cloudinaryAssetUrl("/images/business-events/conference-management-thumb.jpg"),
    imageAlt: "Industry conference panel discussion on a professionally produced stage",
    highlights: [
      "Venue planning & floor management",
      "Online registration & delegate support",
      "Speaker & agenda coordination",
      "AV, LED, staging & technical production",
      "Sponsor branding & exhibition zones",
      "Hospitality & live show operations",
    ],
  },
  {
    slug: "exhibition-event-management",
    title: "Exhibition & Expo Management",
    shortTitle: "Exhibitions",
    tagline:
      "Exhibition planning, booth coordination, branding, production, exhibitor support, logistics and complete on-ground management.",
    description:
      "We bring exhibitors, brands and audiences together in spaces that work. From exhibition layout and stall design to booth fabrication, exhibitor onboarding, signage, logistics, security and on-ground operations, every detail is coordinated so exhibitors can focus on conversations that matter.",
    image: cloudinaryAssetUrl("/images/business-events/exhibition-management.jpg"),
    thumb: cloudinaryAssetUrl("/images/business-events/exhibition-management-thumb.jpg"),
    imageAlt: "Designed exhibition booths and visitors in a modern convention hall",
    highlights: [
      "Exhibition planning & floor layouts",
      "Booth design, fabrication & branding",
      "Exhibitor onboarding & support desk",
      "Signage, wayfinding & visitor registration",
      "Logistics, storage & venue coordination",
      "Complete on-ground operations team",
    ],
  },
];

export type BusinessVertical = {
  slug: string;
  name: string;
  prefix: string;
  suffix: string;
  category: string;
  tagline: string;
  summary: string;
  description: string;
  capabilities: string[];
  image: string;
  imageAlt: string;
  ctaLabel: string;
  ctaEyebrow: string;
  ctaTitle: string;
  ctaDescription: string;
  to: string;
};

export const businessVerticals: BusinessVertical[] = [
  {
    slug: "acticast",
    name: "ActiCAST",
    prefix: "Acti",
    suffix: "CAST",
    category: "Broadcasting & Media Production",
    tagline: "Broadcasting & Live Streaming",
    summary:
      "Live production, commentary and match-day content that take every event beyond the ground.",
    description:
      "ActiCAST delivers comprehensive broadcasting and live streaming solutions, bringing sporting events and corporate engagements to audiences through professional digital platforms. From multi-camera production and live match coverage to technical setup, graphics overlays, live scoreboards, commentary, video editing and post-event content, we manage every aspect of the broadcasting process. Our goal is to deliver a seamless, high-quality viewing experience while helping organisations, brands and sporting events expand their digital reach and audience engagement.",
    capabilities: [
      "Multi-camera production and live match coverage",
      "Technical setup, graphics overlays and live scoreboards",
      "Commentary, video editing and post-event content",
    ],
    image: cloudinaryAssetUrl("/images/verticals/acticast.jpg"),
    imageAlt: "ActiCAST multi-camera cricket broadcast production with live match coverage and on-air replay desk",
    ctaLabel: "Scope my broadcast",
    ctaEyebrow: "Broadcast brief",
    ctaTitle: "Live Stream your Event with us TODAY.",
    ctaDescription:
      "Tell us the venue, dates and coverage you need. We will return with the camera plan, crew, graphics and streaming scope.",
    to: "/contact",
  },
  {
    slug: "actiscore",
    name: "ActiSCORE",
    prefix: "Acti",
    suffix: "SCORE",
    category: "Sports Technology",
    tagline: "Sports Technology & Cricket Scoring",
    summary:
      "A connected scoring platform for live matches, statistics and tournament operations.",
    description:
      "ActiSCORE is our dedicated sports technology vertical, focused on transforming the way cricket is scored, tracked, analysed and experienced. Through our cricket scoring application, we provide a comprehensive digital platform for live scoring, player statistics, team management, tournament fixtures, points tables, match results and performance analytics. Designed to connect players, teams, organisers and cricket enthusiasts, ActiSCORE brings technology and cricket together to create a smarter, more connected sporting ecosystem.",
    capabilities: [
      "Live scoring, match results and digital scorecards",
      "Player statistics, performance analytics and insights",
      "Teams, fixtures, points tables and tournament management",
    ],
    image: cloudinaryAssetUrl("/images/verticals/actiscore.jpg"),
    imageAlt: "ActiSCORE cricket scoring app showing a live match score, commentary and statistics on a phone",
    ctaLabel: "Set up live scoring",
    ctaEyebrow: "Scoring setup",
    ctaTitle: "Start Scoring with us TODAY for your matches.",
    ctaDescription:
      "Share the format, team count and match calendar. We will map the scoring workflow, scorecards and live statistics.",
    to: "/contact",
  },
  {
    slug: "actievents",
    name: "ActiEVENTS",
    prefix: "Acti",
    suffix: "EVENTS",
    category: "Events & Experiences",
    tagline: "End-to-End Event Management",
    summary:
      "Corporate, community and brand experiences planned and executed end to end.",
    description:
      "ActiEVENTS specialises in planning, managing and executing events from concept to completion. We offer end-to-end event management solutions covering corporate events, employee engagement activities, team-building programmes, sports events, promotional events and customised brand experiences. Our services include event conceptualisation, venue selection, infrastructure, production, logistics, vendor management, hospitality, entertainment and on-ground execution. We focus on delivering well-organised, engaging and memorable experiences that bring people together and help organisations achieve their event objectives.",
    capabilities: [
      "Event conceptualisation, venue and infrastructure",
      "Production, logistics and vendor management",
      "Hospitality, entertainment and on-ground execution",
    ],
    image: cloudinaryAssetUrl("/images/verticals/actievents.jpg"),
    imageAlt: "ActiEVENTS corporate conference stage and event production collage",
    ctaLabel: "Brief our events team",
    ctaEyebrow: "Event brief",
    ctaTitle: "Plan your Event End-to-End with us TODAY.",
    ctaDescription:
      "Share the occasion, venue, guest count and date. We will return with the concept, production plan and a clear budget.",
    to: "/contact",
  },
  {
    slug: "actisports",
    name: "ActiSPORTS",
    prefix: "Acti",
    suffix: "SPORTS",
    category: "Sports Management & Infrastructure",
    tagline: "Turnkey Sports Management",
    summary:
      "Leagues, tournaments, academies and sporting facilities managed under one roof.",
    description:
      "ActiSPORTS provides comprehensive turnkey sports management solutions, covering every aspect of organising, developing and managing sporting activities. From conceptualising and organising professional cricket leagues, corporate tournaments, amateur sporting competitions and grassroots initiatives to managing sports infrastructure, academies, coaching programmes, grounds and sporting facilities, we deliver complete solutions under one roof. Our focus is on building structured sporting ecosystems, creating opportunities for athletes, engaging corporate communities and promoting sports through professionally managed sporting experiences.",
    capabilities: [
      "Professional leagues, corporate tournaments and grassroots sport",
      "Sports infrastructure, academies, grounds and facilities",
      "Coaching programmes and season-long sports management",
    ],
    image: cloudinaryAssetUrl("/images/verticals/actisports.jpg"),
    imageAlt: "ActiSPORTS collage of cricket, football and pickleball athletes, a trophy, and sports venues",
    ctaLabel: "Build my sports plan",
    ctaEyebrow: "Sports mandate",
    ctaTitle: "Plan your Company's Sports event with us TODAY.",
    ctaDescription:
      "Tell us the sport, cities and calendar. We will build the league structure, officiating plan and operating model.",
    to: "/contact",
  },
];

export const sportsOffered: {
  name: string;
  audience: string;
  description: string;
  image: string;
  imageAlt: string;
}[] = [
  {
    name: "Cricket",
    audience: "Turf · Floodlit · Indoor",
    description: "Corporate sixes, society leagues, open tournaments and full season-long championships.",
    image: cloudinaryAssetUrl("/images/verticals/actisports-cricket.jpg"),
    imageAlt: "Batter playing a shot during an ActiSPORTS cricket match",
  },
  {
    name: "Football",
    audience: "5-a-side · 7-a-side · Full pitch",
    description: "Corporate and community tournaments with fixtures, officials and match-day production.",
    image: cloudinaryAssetUrl("/images/verticals/actisports-football.jpg"),
    imageAlt: "Five-a-side football match in progress on an ActiSPORTS turf ground",
  },
  {
    name: "Pickleball",
    audience: "Club · Society · Corporate",
    description: "Fast-format ladders, knockout draws and inter-community pickleball championships.",
    image: cloudinaryAssetUrl("/images/verticals/actisports-pickleball.jpg"),
    imageAlt: "Doubles pickleball match at a floodlit indoor ActiSPORTS court",
  },
];

export const clients: { name: string; logo: string; maxWidth: number; maxHeight: number }[] = [
  { name: "Edifice Consultants", logo: cloudinaryAssetUrl("/images/clients/edifice-consultants.png"), maxWidth: 260, maxHeight: 32 },
  { name: "KPMG", logo: cloudinaryAssetUrl("/images/clients/kpmg.png"), maxWidth: 180, maxHeight: 64 },
  { name: "EY", logo: cloudinaryAssetUrl("/images/clients/ey.png"), maxWidth: 140, maxHeight: 80 },
  { name: "SEBI", logo: cloudinaryAssetUrl("/images/clients/sebi.png"), maxWidth: 240, maxHeight: 64 },
  { name: "Saregama", logo: cloudinaryAssetUrl("/images/clients/saregama.jpg"), maxWidth: 170, maxHeight: 80 },
  { name: "Axis Mutual Fund", logo: cloudinaryAssetUrl("/images/clients/axis-mutual-fund.png"), maxWidth: 220, maxHeight: 48 },
  { name: "Axis Bank", logo: cloudinaryAssetUrl("/images/clients/axis-bank.png"), maxWidth: 200, maxHeight: 56 },
  { name: "Union Bank of India", logo: cloudinaryAssetUrl("/images/clients/union-bank-of-india.jpg"), maxWidth: 140, maxHeight: 96 },
  { name: "Supreme Petrochem Ltd", logo: cloudinaryAssetUrl("/images/clients/supreme-petrochem.jpg"), maxWidth: 220, maxHeight: 64 },
  { name: "Trafigura", logo: cloudinaryAssetUrl("/images/clients/trafigura.png"), maxWidth: 180, maxHeight: 48 },
  { name: "Sony Pictures", logo: cloudinaryAssetUrl("/images/clients/sony-pictures.jpg"), maxWidth: 130, maxHeight: 96 },
  { name: "Accenture", logo: cloudinaryAssetUrl("/images/clients/accenture.png"), maxWidth: 200, maxHeight: 56 },
];

export const aboutValues: { title: string; description: string }[] = [
  {
    title: "Professional Standards",
    description:
      "Strategic planning, professional execution and uncompromising quality across every event we deliver.",
  },
  {
    title: "Player-First",
    description:
      "A truly player-first approach that puts participant experience at the centre of every decision.",
  },
  {
    title: "Innovation",
    description:
      "In-house broadcasting, digital marketing and sports technology that move the event experience forward.",
  },
  {
    title: "Inclusive Ecosystem",
    description:
      "An inclusive sporting ecosystem where everyone, regardless of age, gender or ability, can play and compete.",
  },
];

export const leadership = [
  {
    name: "Ankit Shah",
    role: "Founder & Director",
    initials: "AS",
    image: cloudinaryAssetUrl("/images/Team%20Members/ankit%20shah.png"),
    bio: "Oversees player and team relations, business development, corporate relations, sponsorships, strategic partnerships and overall business growth.",
  },
  {
    name: "Jatin Nirmal",
    role: "Head of Sports Operations",
    initials: "JN",
    image: cloudinaryAssetUrl("/images/Team%20Members/Mr%20Jatin%20Nirmal.jpeg"),
    bio: "Oversees all core cricket operations, including match operations, scoring and statistics, and umpire and officials coordination. Responsible for smooth tournament execution, efficient match-day management, coordination with teams and officials, and professional standards across all sporting activities.",
  },
  {
    name: "Nikhil",
    role: "Head of Event Management",
    initials: "N",
    image: cloudinaryAssetUrl("/images/Team%20Members/Mr%20Deepak%20Karkera.jpeg"),
    bio: "Oversees end-to-end event management, including venue selection, ground operations, event coordination, logistics, vendor management, hospitality and guest relations. Responsible for seamless event execution, efficient resource management and a professional experience for clients, partners and guests.",
  },
  {
    name: "Ganesh Salkar",
    role: "Head of Broadcasting",
    initials: "GS",
    image: cloudinaryAssetUrl("/images/Team%20Members/Mr%20Ganesh%20Salkar.jpeg"),
    bio: "Oversees broadcasting and media production, including the broadcast team, technical setup, live streaming, camera operations, video editing, graphics overlays, scoreboard integration and commentary and presentation teams. Responsible for high-quality live broadcasts, seamless technical execution and a professional viewing experience.",
  },
  {
    name: "Meet Sagar",
    role: "Head of Marketing",
    initials: "MS",
    image: cloudinaryAssetUrl("/images/Team%20Members/Mr%20Meet%20Sagar.jpeg"),
    bio: "Oversees marketing and brand development, including digital marketing, social media, content strategy, graphic design, creative development, video content and brand and sponsorship management, creating impactful campaigns and building brand partnerships.",
  },
  {
    name: "Vaishali Sawant",
    role: "Finance Manager",
    initials: "VK",
    image: cloudinaryAssetUrl("/images/Team%20Members/Ms%20Vaishali%20Sawant.jpeg"),
    bio: "Oversees financial planning, budgeting, accounting, payments, expense management and financial reporting, ensuring effective financial control and smooth financial operations across the organisation.",
  },
  {
    name: "Bhoomika",
    role: "HR & Administration Manager",
    initials: "B",
    image: cloudinaryAssetUrl("/images/Team%20Members/Ms%20Bhoomika.jpeg"),
    bio: "Oversees recruitment, employee management, staff coordination, attendance, administrative operations and internal policies, ensuring smooth workforce management and efficient day-to-day organisational administration.",
  },
  {
    name: "Het Patel",
    role: "Sports Development Executive",
    initials: "HP",
    image: cloudinaryAssetUrl("/images/Team%20Members/het%20patel.jpg"),
    bio: "Supports player pathways, coaching coordination and grassroots cricket development across ACTICOS programmes. Works closely with teams, academies and coaches to organise development sessions, track player progress and create more opportunities for emerging talent.",
  },
  {
    name: "Tanvi Bhatt",
    role: "Content & Communications Executive",
    initials: "TB",
    image: cloudinaryAssetUrl("/images/Team%20Members/tanvi%20bhatt.jpg"),
    bio: "Supports digital content, social platforms and online match updates across ACTICOS tournaments and events. Helps plan and publish engaging content, coordinate announcements and keep players and fans informed with timely, clear communication.",
  },
  {
    name: "Neha Kharwar",
    role: "Creative Designer",
    initials: "NK",
    image: cloudinaryAssetUrl("/images/Team%20Members/neha%20kharwar.jpg"),
    bio: "Creates visual assets, branding and creative concepts for ACTICOS tournaments, events and media campaigns. Works across social creatives, event branding and match-day designs to keep every tournament looking consistent, fresh and professional.",
  },
  {
    name: "Dr. Nidhi Shah",
    role: "Head-Sports Science & Athlete Wellness",
    initials: "DN",
    image: cloudinaryAssetUrl("/images/Team%20Members/dr%20nidhi.png"),
    bio: "Advises on player wellness, safety and care standards across ACTICOS tournaments and community programmes. Works with the operations team to promote healthy participation, injury awareness and a supportive environment for players of all ages.",
  },
  {
    name: "Shon Fernandes",
    role: "Developer",
    initials: "SF",
    image: cloudinaryAssetUrl("/images/Team%20Members/Shon%20Fernandes.jpeg"),
    bio: "Builds and maintains digital products, platform tools and technical experiences for ACTICOS teams and players.",
  },
];

// Openings are published by the operations team. Update this list as roles open
// or close rather than showing placeholder jobs.
export const careers: {
  title: string;
  department: string;
  location: string;
  type: string;
  description: string;
}[] = [
  {
    title: "Sports Operations Executive",
    department: "Cricket Operations",
    location: "Mumbai",
    type: "Full-time",
    description:
      "Coordinate fixtures, officials and match-day operations across our open, corporate and community cricket tournaments.",
  },
  {
    title: "Event Operations Executive",
    department: "Event Management",
    location: "Mumbai · Pan-India events",
    type: "Full-time",
    description:
      "Own venue coordination, vendor management, hospitality and on-ground execution for corporate and community events.",
  },
  {
    title: "Broadcast & Live Streaming Producer",
    department: "ActiCAST · Broadcasting",
    location: "Mumbai",
    type: "Full-time",
    description:
      "Run multi-camera live streams, commentary, graphics overlays and match-day content for ActiCAST productions.",
  },
];

export type TournamentStatus = "Upcoming" | "Scheduled" | "Live" | "Completed";

export type Tournament = {
  id: string;
  slug: string;
  name: string;
  dateRange: string;
  city: string;
  art: TournamentArtVariant;
  status: TournamentStatus;
  teams: number;
  format: string;
  prize: string;
  imageUrl?: string | null;
};

export const contactChannels: { title: string; value: string; secondaryValue?: string }[] = [
  {
    title: "Email",
    value: "acticossportsandevents@gmail.com",
    secondaryValue: "acticossports@gmail.com",
  },
  { title: "Phone", value: "+91 99303 44130" },
  {
    title: "Registered Office",
    value: "Gokuldas Khimji Bunglow, 1st Floor, Opp Lata Hotel, Jethava Nagar, Kandivali West, Mumbai - 400067, Maharashtra, India",
  },
  { title: "Hours", value: "Mon – Sat · 10:00 – 19:00 IST" },
];

export const processSteps = [
  {
    title: "Discover",
    description: "We align on your squad format, event goals, preferred dates, and budget.",
  },
  {
    title: "Plan",
    description: "Turf venues, certified umpires, kits, schedules, and hospitality are locked in.",
  },
  {
    title: "Execute",
    description: "Dedicated operations captains run match days smoothly from check-in to presentation.",
  },
  {
    title: "Deliver",
    description: "Post-event reports, photography, and feedback wrap up every edition cleanly.",
  },
];

export const faqs = [
  {
    q: "How do I register a team?",
    a: "Create an account, then choose an open tournament from our tournaments directory to enter your squad as Captain or join an existing team as a Player.",
  },
  {
    q: "Who can participate?",
    a: "Clubs, academies, corporate teams, and residential society sides can participate depending on the division and format.",
  },
  {
    q: "What events do you organise?",
    a: "We manage open & corporate cricket leagues, residential society carnivals, multi-sport festivals, and domestic or overseas cricket tours.",
  },
  {
    q: "Can you organise a private or corporate tour?",
    a: "Yes. Share your preferred dates, squad size, and destination and our team will prepare a custom itinerary and operational proposal.",
  },
];
