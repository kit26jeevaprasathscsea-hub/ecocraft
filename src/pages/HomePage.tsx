import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Recycle } from 'lucide-react';
import { SafeImage } from '../components/SafeImage';
import { apiRequest, formatINR } from '../lib/api';
import type { CraftProduct, LeaderboardEntry } from '../lib/types';

interface OverviewResponse {
  featuredCrafts: CraftProduct[];
  wasteCategories: Array<{
    category: string;
    listings: number;
    totalKg: number;
    pointsPerKg: number;
  }>;
  leaderboardPreview: LeaderboardEntry[];
  stats: {
    wasteRecycledKg: number;
    craftsListed: number;
    communityEcoPoints: number;
    activeMembers: number;
    completedOrders: number;
  };
}

const HERO_IMAGE = '/src/assets/images/hero_ecocraft_studio_1797656626584.jpg';

const HOW_IT_WORKS = [
  {
    step: '01',
    title: 'Sort & List Waste',
    text: 'Weigh clean plastic bottles, paper, cardboard, denim scraps, metal cans, or glass jars and list them locally with a price per kg.',
  },
  {
    step: '02',
    title: 'Transform Into Crafts',
    text: 'Makers source sorted waste lots and turn them into planters, wall hangings, desk organizers, and handmade eco-jewelry.',
  },
  {
    step: '03',
    title: 'Earn Eco Points',
    text: 'Every completed sale and purchase automatically credits verified Eco Points, unlocks badges, and updates the live leaderboard.',
  },
];

const TESTIMONIALS = [
  {
    quote:
      'I used to send tailor-shop denim offcuts straight to mixed trash. In four months on EcoCraft, I sold 68 kg of scraps and earned Platinum Green Champion status.',
    name: 'Ananya Deshmukh',
    role: 'Textile Upcycler · Pune',
  },
  {
    quote:
      'The layered kraft organizers and PET bottle planters we stocked for our studio look genuinely refined—and every invoice tracks the exact waste weight diverted.',
    name: 'Siddharth Rao',
    role: 'Design Studio Director · Bengaluru',
  },
  {
    quote:
      'Our residential apartment group now bundles newspapers and glass jars every weekend. Eco Points turned everyday recycling into a friendly neighborhood challenge.',
    name: 'Meera Krishnan',
    role: 'Community Recycler · Chennai',
  },
];

export function HomePage() {
  const [data, setData] = useState<OverviewResponse | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiRequest<OverviewResponse>('/api/overview')
      .then(setData)
      .catch(() => setData(null))
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="animate-soft-in">
      {/* Hero Section */}
      <section className="max-w-[1200px] mx-auto px-4 sm:px-6 pt-10 pb-14 lg:pt-14 lg:pb-16">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-stretch">
          <div className="lg:col-span-5 flex flex-col justify-center">
            <p className="text-xs font-medium tracking-wide text-[#1B5E3C] mb-4">
              Circular Recycling & Handmade Craft Marketplace
            </p>
            <h1 className="font-display text-[clamp(2.5rem,4.4vw,3.85rem)] leading-[1.06] font-semibold tracking-tight text-[#16231B]">
              Turn Waste Into Wonder
            </h1>
            <p className="text-base sm:text-lg text-[#4A5D50] mt-5 max-w-md leading-relaxed">
              Recycle Waste, Create Crafts, Save Our Planet. Trade clean recyclables, discover
              handmade upcycled goods, and earn Eco Points on every completed order.
            </p>
            <div className="flex flex-wrap items-center gap-3 mt-8">
              <Link
                to="/crafts"
                className="inline-flex items-center gap-2 px-5 py-3 text-sm font-semibold text-white bg-[#1B5E3C] hover:bg-[#14472D] rounded-lg transition-colors whitespace-nowrap shrink-0"
              >
                Explore Crafts
                <ArrowRight className="w-4 h-4" />
              </Link>
              <Link
                to="/waste"
                className="inline-flex items-center px-5 py-3 text-sm font-semibold text-[#16231B] bg-white border border-[#E2E8DF] hover:border-[#1B5E3C] rounded-lg transition-colors whitespace-nowrap shrink-0"
              >
                Sell Waste
              </Link>
              <Link
                to="/tutorials"
                className="inline-flex items-center px-3 py-3 text-sm font-medium text-[#1B5E3C] hover:underline underline-offset-4 whitespace-nowrap shrink-0"
              >
                Start Recycling
              </Link>
            </div>
          </div>

          <div className="lg:col-span-7">
            <div className="rounded-xl overflow-hidden border border-[#E2E8DF] bg-[#F1F5F0] h-full min-h-[280px] sm:min-h-[380px]">
              <SafeImage
                src={HERO_IMAGE}
                alt="Sunlit EcoCraft workshop displaying handmade plastic bottle planters, denim wall hangings, and kraft cardboard organizers"
                className="w-full h-full object-cover lg:h-full"
                fallbackLabel="EcoCraft Workshop"
              />
            </div>
          </div>
        </div>

        {/* Full-width 4-column Environmental Impact Stats row */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-6 sm:gap-8 mt-12 pt-8 border-t border-[#E2E8DF]">
          <div>
            <div className="font-mono text-2xl sm:text-3xl font-semibold text-[#16231B] tabular-nums">
              {data ? `${data.stats.wasteRecycledKg} kg` : '—'}
            </div>
            <div className="text-xs sm:text-sm text-[#4A5D50] mt-1">
              Waste diverted from landfill
            </div>
          </div>
          <div>
            <div className="font-mono text-2xl sm:text-3xl font-semibold text-[#16231B] tabular-nums">
              {data ? data.stats.communityEcoPoints.toLocaleString('en-IN') : '—'}
            </div>
            <div className="text-xs sm:text-sm text-[#4A5D50] mt-1">
              Eco Points awarded
            </div>
          </div>
          <div>
            <div className="font-mono text-2xl sm:text-3xl font-semibold text-[#16231B] tabular-nums">
              {data ? data.stats.craftsListed : '—'}
            </div>
            <div className="text-xs sm:text-sm text-[#4A5D50] mt-1">
              Handmade upcycled crafts
            </div>
          </div>
          <div>
            <div className="font-mono text-2xl sm:text-3xl font-semibold text-[#16231B] tabular-nums">
              {data ? data.stats.activeMembers : '—'}
            </div>
            <div className="text-xs sm:text-sm text-[#4A5D50] mt-1">
              Active eco contributors
            </div>
          </div>
        </div>
      </section>

      {/* Featured Handmade Crafts */}
      <section className="max-w-[1200px] mx-auto px-4 sm:px-6 py-14 border-t border-[#E2E8DF]">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-10">
          <div>
            <h2 className="font-display text-3xl font-semibold text-[#16231B]">
              Featured Crafts
            </h2>
            <p className="text-sm text-[#4A5D50] mt-1.5">
              One-of-a-kind goods handmade from rescued plastic, textiles, cardboard, and glass.
            </p>
          </div>
          <Link
            to="/crafts"
            className="text-sm font-semibold text-[#1B5E3C] hover:underline underline-offset-4 whitespace-nowrap shrink-0"
          >
            View all crafts →
          </Link>
        </div>

        {loading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-7">
            {[1, 2, 3].map((n) => (
              <div key={n} className="aspect-[4/3] rounded-xl bg-[#F1F5F0] animate-pulse" />
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-7">
            {(data?.featuredCrafts ?? []).slice(0, 6).map((craft) => (
              <Link
                key={craft.id}
                to={`/crafts/${craft.id}`}
                className="group flex flex-col bg-white rounded-xl border border-[#E2E8DF] overflow-hidden hover:-translate-y-0.5 hover:shadow-md transition-all duration-200"
              >
                <div className="aspect-[4/3] bg-[#F1F5F0] overflow-hidden">
                  <SafeImage
                    src={craft.images[0] || ''}
                    alt={craft.title}
                    className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
                    fallbackLabel={craft.category}
                  />
                </div>
                <div className="p-5 flex-1 flex flex-col">
                  <div className="text-xs text-[#4A5D50]">
                    {craft.category} · {craft.wasteMaterialUsed}
                  </div>
                  <h3 className="font-sans text-base font-semibold text-[#16231B] mt-1.5 group-hover:text-[#1B5E3C] transition-colors">
                    {craft.title}
                  </h3>
                  <div className="mt-auto pt-4 flex items-center justify-between border-t border-[#F1F5F0]">
                    <span className="font-mono text-sm font-semibold text-[#16231B] tabular-nums">
                      {formatINR(craft.price)}
                    </span>
                    <span className="text-xs text-[#4A5D50]">
                      {craft.sellerName} · {craft.location}
                    </span>
                  </div>
                </div>
              </Link>
            ))}
          </div>
        )}
      </section>

      {/* Recyclable Waste Categories + Leaderboard Preview */}
      <section className="bg-white border-y border-[#E2E8DF]">
        <div className="max-w-[1200px] mx-auto px-4 sm:px-6 py-16 grid grid-cols-1 lg:grid-cols-12 gap-12">
          <div className="lg:col-span-7">
            <div className="flex items-end justify-between gap-4 mb-8">
              <div>
                <h2 className="font-display text-3xl font-semibold text-[#16231B]">
                  Recyclable Waste Categories
                </h2>
                <p className="text-sm text-[#4A5D50] mt-1.5">
                  Sell clean household or workshop waste and earn Eco Points per kilogram.
                </p>
              </div>
              <Link
                to="/waste"
                className="text-sm font-semibold text-[#1B5E3C] hover:underline underline-offset-4 whitespace-nowrap shrink-0"
              >
                Browse waste →
              </Link>
            </div>
            <div className="divide-y divide-[#E2E8DF] border-y border-[#E2E8DF]">
              {(data?.wasteCategories ?? []).map((cat) => (
                <Link
                  key={cat.category}
                  to={`/waste?category=${encodeURIComponent(cat.category)}`}
                  className="flex items-center justify-between py-4 hover:bg-[#FAFBF9] px-2 -mx-2 rounded-lg transition-colors"
                >
                  <div className="flex items-center gap-3">
                    <Recycle className="w-4 h-4 text-[#1B5E3C] shrink-0" />
                    <div>
                      <div className="text-sm font-semibold text-[#16231B]">{cat.category}</div>
                      <div className="text-xs text-[#4A5D50] mt-0.5">
                        {cat.listings} available {cat.listings === 1 ? 'lot' : 'lots'} ·{' '}
                        <span className="font-mono tabular-nums">{cat.totalKg} kg</span> listed
                      </div>
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <span className="font-mono text-sm font-semibold text-[#1B5E3C] tabular-nums">
                      +{cat.pointsPerKg} pts
                    </span>
                    <div className="text-xs text-[#4A5D50]">per kg sold</div>
                  </div>
                </Link>
              ))}
            </div>
          </div>

          <div className="lg:col-span-5">
            <div className="flex items-end justify-between gap-4 mb-8">
              <div>
                <h2 className="font-display text-3xl font-semibold text-[#16231B]">
                  Top Contributors
                </h2>
                <p className="text-sm text-[#4A5D50] mt-1.5">
                  Community leaders ranked by verified Eco Points.
                </p>
              </div>
              <Link
                to="/leaderboard"
                className="text-sm font-semibold text-[#1B5E3C] hover:underline underline-offset-4 whitespace-nowrap shrink-0"
              >
                Full board →
              </Link>
            </div>
            <div className="bg-[#FAFBF9] rounded-xl border border-[#E2E8DF] divide-y divide-[#E2E8DF]">
              {(data?.leaderboardPreview ?? []).map((entry) => (
                <div key={entry.id} className="flex items-center gap-4 p-5">
                  <span
                    className={`font-mono text-sm font-semibold w-6 text-center tabular-nums ${
                      entry.rank === 1
                        ? 'text-[#B45309]'
                        : entry.rank === 2
                          ? 'text-[#475569]'
                          : 'text-[#9A3412]'
                    }`}
                  >
                    #{entry.rank}
                  </span>
                  <div
                    className="w-10 h-10 rounded-full flex items-center justify-center text-white text-xs font-semibold shrink-0"
                    style={{ backgroundColor: entry.avatarTone }}
                  >
                    {entry.avatarInitials}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="text-sm font-semibold text-[#16231B] truncate">
                      {entry.name}
                    </div>
                    <div className="text-xs text-[#4A5D50] truncate">
                      {entry.level.name} · {entry.location}
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="font-mono text-sm font-semibold text-[#1B5E3C] tabular-nums">
                      {entry.points.toLocaleString('en-IN')}
                    </div>
                    <div className="text-xs text-[#4A5D50] tabular-nums">
                      {entry.wasteRecycledKg} kg
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* How It Works & Testimonials */}
      <section className="max-w-[1200px] mx-auto px-4 sm:px-6 py-16">
        <div className="max-w-xl mb-10">
          <h2 className="font-display text-3xl font-semibold text-[#16231B]">
            How EcoCraft Works
          </h2>
          <p className="text-sm text-[#4A5D50] mt-1.5">
            A transparent loop linking everyday households with skilled upcycling artisans.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-8 pb-16 border-b border-[#E2E8DF]">
          {HOW_IT_WORKS.map((item) => (
            <div key={item.step}>
              <span className="font-mono text-xs font-semibold text-[#1B5E3C] tabular-nums">
                {item.step}.
              </span>
              <h3 className="font-sans text-lg font-semibold text-[#16231B] mt-2">
                {item.title}
              </h3>
              <p className="text-sm text-[#4A5D50] mt-2 leading-relaxed">{item.text}</p>
            </div>
          ))}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-8 pt-16">
          {TESTIMONIALS.map((t) => (
            <figure key={t.name} className="flex flex-col justify-between bg-white rounded-xl border border-[#E2E8DF] p-6">
              <blockquote className="text-sm text-[#16231B] leading-relaxed">
                “{t.quote}”
              </blockquote>
              <figcaption className="mt-5 pt-4 border-t border-[#F1F5F0]">
                <div className="text-sm font-semibold text-[#16231B]">{t.name}</div>
                <div className="text-xs text-[#4A5D50] mt-0.5">{t.role}</div>
              </figcaption>
            </figure>
          ))}
        </div>
      </section>
    </div>
  );
}
