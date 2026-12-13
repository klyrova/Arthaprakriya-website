import React, { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  Search,
  ChevronLeft,
  ChevronRight,
  Scale,
  Check,
  Building2,
  PhoneCall,
} from 'lucide-react';
import { supabase } from '../lib/supabaseClient';
import { useSiteSettings } from '../hooks/useSiteSettings';
import { useCompare } from '../context/CompareContext';
import { ApplyModal, AdmissionGuidanceForm } from '../components/common/ApplyModal';
import heroCampusBackdrop from '../assets/images/hero_campus_backdrop_1797106617843.jpg';
import { ScrollJourneyLine, ScrollHorizontalConnector } from '../components/common/ScrollJourneyLine';

interface ProgramGroup {
  category: string;
  count: number;
  names: string[];
}

interface StateGroup {
  state: string;
  count: number;
  images: string[];
}

interface MarqueeItemData {
  key: string;
  name: string;
  subtitle: string;
  image: string;
  href: string;
  isExternal: boolean;
  isLogo: boolean;
}

const MarqueeLogoItem: React.FC<{ item: MarqueeItemData; hideAlt?: boolean }> = ({
  item,
  hideAlt = false,
}) => {
  const [imgError, setImgError] = useState(false);

  if (!item.image || imgError) {
    return (
      <div className="bg-transparent px-3 py-2 flex items-center gap-3 shrink-0 transition-transform duration-200 hover:scale-105">
        <div className="w-12 h-12 flex items-center justify-center shrink-0 text-black">
          <Building2 className="w-7 h-7" aria-hidden="true" />
        </div>
        <div className="text-left max-w-[190px]">
          <div className="text-xs sm:text-sm font-bold text-black leading-snug truncate">{item.name}</div>
          <div className="text-[11px] text-[#4B5563] truncate">{item.subtitle}</div>
        </div>
      </div>
    );
  }

  return (
    <div className="bg-transparent px-2 sm:px-3 py-2 flex items-center justify-center gap-3.5 shrink-0 transition-transform duration-200 hover:scale-105">
      <img
        src={item.image}
        alt={hideAlt ? '' : item.name}
        referrerPolicy="no-referrer"
        onError={() => setImgError(true)}
        className="h-14 sm:h-16 md:h-[72px] w-auto max-w-[230px] sm:max-w-[280px] object-contain bg-transparent mix-blend-multiply shrink-0"
      />
      {!item.isLogo && (
        <div className="text-left max-w-[175px]">
          <div className="text-xs sm:text-sm font-bold text-black leading-snug line-clamp-2">
            {item.name}
          </div>
          <div className="text-[11px] text-[#4B5563] truncate mt-0.5">{item.subtitle}</div>
        </div>
      )}
    </div>
  );
};

export const Home: React.FC = () => {
  const { settings } = useSiteSettings();
  const { isSelected, toggleCompare } = useCompare();
  const navigate = useNavigate();
  const pageRef = useRef<HTMLDivElement | null>(null);
  const stateCarouselRef = useRef<HTMLDivElement | null>(null);

  const [heroQuery, setHeroQuery] = useState('');
  const [heroCategory, setHeroCategory] = useState('All');

  const [rankedColleges, setRankedColleges] = useState<any[]>([]);
  const [stateGroups, setStateGroups] = useState<StateGroup[]>([]);
  const [programGroups, setProgramGroups] = useState<ProgramGroup[]>([]);
  const [partnerLogos, setPartnerLogos] = useState<any[]>([]);
  const [marqueeColleges, setMarqueeColleges] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadingAnimationComplete, setLoadingAnimationComplete] = useState(false);

  const [applyTarget, setApplyTarget] = useState<{
    id: string | null;
    name: string | null;
    source: string;
  } | null>(null);

  useEffect(() => {
    const timer = window.setTimeout(() => setLoadingAnimationComplete(true), 1200);
    return () => window.clearTimeout(timer);
  }, []);

  useEffect(() => {
    let active = true;
    async function fetchHomeData() {
      try {
        setLoading(true);
        const [collegesRes, programsRes, partnersRes] = await Promise.all([
          supabase.from('colleges').select('*').eq('is_published', true),
          supabase
            .from('programs')
            .select('*')
            .eq('is_published', true)
            .order('sort_order', { ascending: true }),
          supabase
            .from('partner_logos')
            .select('*')
            .eq('is_published', true)
            .order('sort_order', { ascending: true }),
        ]);

        if (!active) return;

        const allColleges = collegesRes.data && collegesRes.data.length > 0 ? collegesRes.data : [];
        setMarqueeColleges(allColleges.slice(0, 12));
        // Ranked colleges: sort by rank_position asc (nulls last), then name
        const sortedRanked = [...allColleges].sort((a, b) => {
          const ra = a.rank_position ?? Number.MAX_SAFE_INTEGER;
          const rb = b.rank_position ?? Number.MAX_SAFE_INTEGER;
          if (ra !== rb) return ra - rb;
          return (a.name || '').localeCompare(b.name || '');
        });
        setRankedColleges(sortedRanked.slice(0, 6));

        // State-wise grouping (count + up to 4 college images)
        const stateMap = new Map<string, StateGroup>();
        allColleges.forEach((col: any) => {
          const st = (col.state || '').trim();
          if (!st) return;
          const existing: StateGroup = stateMap.get(st) || { state: st, count: 0, images: [] };
          existing.count += 1;
          const img = col.image_url || col.image;
          if (img && existing.images.length < 4 && !existing.images.includes(img)) {
            existing.images.push(img);
          }
          stateMap.set(st, existing);
        });
        setStateGroups(
          Array.from(stateMap.values()).sort((a, b) => b.count - a.count || a.state.localeCompare(b.state))
        );

        // Trending programs grouped by category
        if (!programsRes.error && programsRes.data) {
          const progMap = new Map<string, ProgramGroup>();
          programsRes.data.forEach((p: any) => {
            const cat = (p.category || 'General').trim();
            const existing: ProgramGroup = progMap.get(cat) || { category: cat, count: 0, names: [] };
            existing.count += 1;
            if (existing.names.length < 4 && p.name) {
              existing.names.push(p.name);
            }
            progMap.set(cat, existing);
          });
          setProgramGroups(Array.from(progMap.values()));
        }

        if (!partnersRes.error && partnersRes.data) {
          setPartnerLogos(partnersRes.data);
        }
      } catch (err: any) {
        console.warn('Home fetch warning:', err?.message);
      } finally {
        if (active) setLoading(false);
      }
    }
    fetchHomeData();
    return () => {
      active = false;
    };
  }, []);

  const handleHeroSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const params = new URLSearchParams();
    if (heroQuery.trim()) params.set('q', heroQuery.trim());
    if (heroCategory && heroCategory !== 'All') params.set('category', heroCategory);
    const qs = params.toString();
    navigate(qs ? `/colleges?${qs}` : '/colleges');
  };

  const scrollStateCarousel = (dir: 'prev' | 'next') => {
    const el = stateCarouselRef.current;
    if (!el) return;
    const step = Math.max(280, el.clientWidth * 0.75);
    el.scrollBy({ left: dir === 'next' ? step : -step, behavior: 'smooth' });
  };

  const formatPackage = (val: any) => {
    if (val === null || val === undefined || val === '') return '—';
    return `₹${val} LPA`;
  };

  if (loading || !loadingAnimationComplete) {
    return (
      <main className="premium-loader" role="status" aria-live="polite">
        <div className="premium-loader__content">
          <div className="premium-loader__monogram" aria-hidden="true">A</div>
          <p className="premium-loader__brand">Arthaprakriya</p>
          <div className="premium-loader__track" aria-hidden="true">
            <span />
          </div>
          <p className="premium-loader__label">
            <span>LOADING</span>
            <span className="premium-loader__dots" aria-hidden="true">...</span>
          </p>
          <span className="sr-only">Loading home page</span>
        </div>
      </main>
    );
  }

  const rawMarqueeSource: MarqueeItemData[] =
    partnerLogos.length > 0
      ? partnerLogos.map((p) => ({
          key: `partner-${p.id}`,
          name: p.name,
          subtitle: 'Partner Institution',
          image: p.logo_url || '',
          href: p.website || '',
          isExternal: Boolean(p.website),
          isLogo: true,
        }))
      : marqueeColleges.map((c) => ({
          key: `college-${c.id}`,
          name: c.name,
          subtitle: [c.city, c.state].filter(Boolean).join(', ') || c.category || 'Verified College',
          image: c.image_url || c.image || '',
          href: `/colleges/${c.id}`,
          isExternal: false,
          isLogo: false,
        }));

  // Ensure each marquee half has at least 6 tiles for smooth infinite looping on wide screens
  const marqueeHalfSet =
    rawMarqueeSource.length > 0
      ? Array.from(
          { length: Math.max(1, Math.ceil(6 / rawMarqueeSource.length)) },
          () => rawMarqueeSource
        ).flat()
      : [];

  return (
    <div ref={pageRef} className="relative bg-white text-black">
      <ScrollJourneyLine containerRef={pageRef} />

      {/* Hero Section with Search Bar + Editable Stats */}
      <section className="relative overflow-hidden bg-[#111111]">
        <img
          src={heroCampusBackdrop}
          alt=""
          aria-hidden="true"
          referrerPolicy="no-referrer"
          className="absolute inset-0 w-full h-full object-cover object-center"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-r from-black/85 via-black/70 to-black/55"
        />

        <div className="relative z-10 max-w-6xl mx-auto px-4 sm:px-8 py-14 sm:py-20 grid grid-cols-12 gap-8 items-end">
          <div className="col-span-12 lg:col-span-8 flex flex-col gap-5">
            <div className="flex items-center gap-3">
              <span className="w-6 h-[2px] bg-[#DC2626] shrink-0 hero-rule-animate" aria-hidden="true" />
              <span className="text-xs font-medium uppercase tracking-wider text-white hero-fade-up-1">
                Education Consultancy &amp; Admissions Portal
              </span>
            </div>
            <h1 className="text-white max-w-2xl">
              <span className="hero-line-mask">
                <span className="hero-line-animate-1">Shape Your Future</span>
              </span>
              <span className="hero-line-mask">
                <span className="hero-line-animate-2">
                  with{' '}
                  <span className="hero-accent-underline">
                    Verified Colleges
                    <span aria-hidden="true" className="hero-accent-sheen" />
                  </span>{' '}
                  &amp;{' '}
                  <span className="hero-accent-underline">
                    Mentorship
                    <span aria-hidden="true" className="hero-accent-sheen" />
                  </span>
                </span>
              </span>
            </h1>
            <p className="text-base sm:text-lg text-neutral-200 max-w-xl leading-relaxed hero-fade-up-1">
              Search partner universities across India, explore degree programs, compare fees and placements, and connect with verified counsellors.
            </p>

            {/* Hero Search Bar (Prompt A4) */}
            <form
              onSubmit={handleHeroSearch}
              className="bg-white border-2 border-black p-2 flex flex-col sm:flex-row items-stretch gap-2 max-w-2xl hero-fade-up-2"
              role="search"
              aria-label="Search colleges, courses, or cities"
            >
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-[#4B5563] absolute left-3 top-3.5" aria-hidden="true" />
                <input
                  type="text"
                  value={heroQuery}
                  onChange={(e) => setHeroQuery(e.target.value)}
                  placeholder="Search college, city, or course..."
                  aria-label="Search college, city, or course"
                  className="w-full min-h-[44px] bg-white pl-9 pr-3 py-2 text-sm text-black placeholder-[#4B5563] focus:outline-none"
                />
              </div>
              <select
                value={heroCategory}
                onChange={(e) => setHeroCategory(e.target.value)}
                aria-label="Filter by stream"
                className="min-h-[44px] bg-[#F5F5F5] border border-[#E5E7EB] px-3 py-2 text-xs font-semibold text-black focus:outline-none focus:border-black"
              >
                <option value="All">All Streams</option>
                <option value="Engineering">Engineering</option>
                <option value="Management">Management</option>
                <option value="Medical">Medical</option>
                <option value="Pharmacy">Pharmacy</option>
                <option value="Technology">Technology</option>
                <option value="Business">Business</option>
                <option value="Law">Law</option>
              </select>
              <button
                type="submit"
                className="min-h-[44px] px-5 py-2.5 bg-[#DC2626] text-white text-xs font-semibold uppercase tracking-wider hover:bg-black transition-colors shrink-0"
              >
                Search
              </button>
            </form>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <button
                type="button"
                onClick={() => window.dispatchEvent(new CustomEvent('open-callback-modal'))}
                className="min-h-[44px] px-5 py-2.5 bg-[#DC2626] border border-[#DC2626] text-white text-xs sm:text-sm font-medium inline-flex items-center gap-2 hover:bg-white hover:text-black hover:border-white transition-colors"
              >
                <PhoneCall className="w-4 h-4" aria-hidden="true" />
                <span>Get Free Counselling</span>
              </button>
              <button
                type="button"
                onClick={() => setApplyTarget({ id: null, name: null, source: 'hero' })}
                className="min-h-[44px] px-5 py-2.5 bg-white text-black border border-white text-xs sm:text-sm font-medium inline-flex items-center gap-2 hover:bg-[#DC2626] hover:text-white hover:border-[#DC2626] transition-colors"
              >
                <span>Apply Now</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => window.dispatchEvent(new CustomEvent('open-quick-questions'))}
                className="text-xs sm:text-sm font-medium text-white underline underline-offset-4 hover:text-[#DC2626] transition-colors px-2 py-2 min-h-[44px]"
              >
                Find My Path
              </button>
            </div>
          </div>

          {/* Stats Strip powered by site_settings (Prompt B1) */}
          <aside className="col-span-12 lg:col-span-4 border-t lg:border-t-0 lg:border-l border-white/30 pt-6 lg:pt-0 lg:pl-8 flex flex-col gap-5 text-white">
            <span className="text-xs font-medium uppercase tracking-wider text-neutral-200">
              Platform Overview
            </span>
            <div className="grid grid-cols-2 gap-5">
              <div className="border-t border-white/30 pt-3">
                <span className="text-2xl sm:text-3xl font-bold text-white tabular-nums block">
                  {settings.stat_colleges}
                </span>
                <span className="text-xs text-neutral-200">Partner Colleges</span>
              </div>
              <div className="border-t border-white/30 pt-3">
                <span className="text-2xl sm:text-3xl font-bold text-white tabular-nums block">
                  {settings.stat_students_guided}
                </span>
                <span className="text-xs text-neutral-200">Students Guided</span>
              </div>
              <div className="border-t border-white/30 pt-3">
                <span className="text-2xl sm:text-3xl font-bold text-white tabular-nums block">
                  {settings.stat_courses}
                </span>
                <span className="text-xs text-neutral-200">Courses &amp; Programs</span>
              </div>
              <div className="border-t border-white/30 pt-3">
                <span className="text-2xl sm:text-3xl font-bold text-white tabular-nums block">
                  {settings.stat_established_year}
                </span>
                <span className="text-xs text-neutral-200">Year Established</span>
              </div>
            </div>
          </aside>
        </div>
      </section>

      {/* Connected Institutions Marquee (Prompt B1) */}
      {marqueeHalfSet.length > 0 && (
        <section
          aria-label="Partner institutions marquee"
          className="border-b border-[#E5E7EB] bg-white py-10 sm:py-12 overflow-hidden"
        >
          <div className="max-w-6xl mx-auto px-4 sm:px-8 mb-7 text-center flex flex-col items-center gap-2">
            <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-black">
              We Are{' '}
              <span className="text-[#DC2626] inline-flex flex-col items-center">
                <span>Connected With</span>
                <span aria-hidden="true" className="h-[3px] w-full bg-[#DC2626] mt-1" />
              </span>
            </h2>
          </div>

          <div className="relative overflow-hidden">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-y-0 left-0 w-10 sm:w-20 bg-gradient-to-r from-white to-transparent z-10"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-y-0 right-0 w-10 sm:w-20 bg-gradient-to-l from-white to-transparent z-10"
            />

            <div className="marquee-track items-center">
              {[0, 1].map((dupIndex) => (
                <div
                  key={dupIndex}
                  aria-hidden={dupIndex === 1 ? true : undefined}
                  className="flex items-center gap-10 sm:gap-14 pr-10 sm:pr-14 shrink-0"
                >
                  {marqueeHalfSet.map((item, idx) => {
                    const cardBody = (
                      <MarqueeLogoItem item={item} hideAlt={dupIndex === 1} />
                    );

                    if (!item.href) {
                      return <div key={`${dupIndex}-${item.key}-${idx}`}>{cardBody}</div>;
                    }

                    if (item.isExternal) {
                      return (
                        <a
                          key={`${dupIndex}-${item.key}-${idx}`}
                          href={item.href}
                          target="_blank"
                          rel="noopener noreferrer"
                          tabIndex={dupIndex === 1 ? -1 : undefined}
                          title={item.name}
                          className="focus-visible:outline-2 focus-visible:outline-[#DC2626] focus-visible:outline-offset-2"
                        >
                          {cardBody}
                        </a>
                      );
                    }

                    return (
                      <Link
                        key={`${dupIndex}-${item.key}-${idx}`}
                        to={item.href}
                        tabIndex={dupIndex === 1 ? -1 : undefined}
                        title={item.name}
                        className="focus-visible:outline-2 focus-visible:outline-[#DC2626] focus-visible:outline-offset-2"
                      >
                        {cardBody}
                      </Link>
                    );
                  })}
                </div>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* Trending Degree Programs Grouped by Category (Prompt A4) */}
      <section className="swiss-grid">
        <div className="aside flex flex-col justify-between gap-4">
          <div className="flex flex-col gap-2">
            <span className="eyebrow text-xs uppercase tracking-wider">Degree Pathways</span>
            <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-black">
              Trending Programs
            </h2>
            <p className="text-sm text-[#4B5563]">
              Explore undergraduate, postgraduate, and diploma tracks offered by our partner colleges.
            </p>
          </div>
          <Link to="/colleges" className="text-sm font-medium text-black underline underline-offset-4 hover:text-[#DC2626] w-fit">
            Explore All Streams
          </Link>
        </div>

        <div className="main">
          {programGroups.length === 0 ? (
            <div className="bg-[#F5F5F5] border border-[#E5E7EB] p-6 text-sm text-[#4B5563]">
              Degree program groups will appear here once published in the catalog.{' '}
              <Link to="/colleges" className="font-semibold text-black underline hover:text-[#DC2626]">
                Browse Partner Colleges
              </Link>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
              {programGroups.map((grp) => (
                <div key={grp.category} className="bg-white border border-[#E5E7EB] p-5 flex flex-col justify-between gap-4">
                  <div className="flex flex-col gap-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="text-base font-bold text-black">{grp.category}</h3>
                      <span className="text-xs font-semibold text-[#DC2626] tabular-nums shrink-0">
                        {grp.count} {grp.count === 1 ? 'Program' : 'Programs'}
                      </span>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {grp.names.map((progName) => (
                        <span
                          key={progName}
                          className="px-2.5 py-1 bg-[#F5F5F5] border border-[#E5E7EB] text-xs font-medium text-black"
                        >
                          {progName}
                        </span>
                      ))}
                    </div>
                  </div>
                  <div className="flex items-center justify-between gap-3 pt-3 border-t border-[#E5E7EB]">
                    <Link
                      to={`/programs/${encodeURIComponent(grp.category)}`}
                      className="text-xs font-semibold text-[#4B5563] hover:text-black underline"
                    >
                      Program Guide
                    </Link>
                    <Link
                      to={`/colleges?category=${encodeURIComponent(grp.category)}`}
                      className="text-xs font-semibold text-black inline-flex items-center gap-1 hover:text-[#DC2626]"
                    >
                      <span>View More</span>
                      <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                    </Link>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Explore Colleges State-wise Carousel (Prompt A4) */}
      <section className="swiss-grid bg-[#F5F5F5]">
        <div className="aside flex flex-col justify-between gap-4">
          <div className="flex flex-col gap-2">
            <span className="eyebrow text-xs uppercase tracking-wider">Locations</span>
            <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-black">
              Explore Colleges State-wise
            </h2>
            <p className="text-sm text-[#4B5563]">
              Jump directly to partner institutions across key academic hubs.
            </p>
          </div>
          {stateGroups.length > 0 && (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => scrollStateCarousel('prev')}
                aria-label="Scroll states left"
                className="min-h-[44px] min-w-[44px] border border-black bg-white text-black hover:bg-[#DC2626] hover:text-white hover:border-[#DC2626] flex items-center justify-center transition-colors"
              >
                <ChevronLeft className="w-4 h-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => scrollStateCarousel('next')}
                aria-label="Scroll states right"
                className="min-h-[44px] min-w-[44px] border border-black bg-white text-black hover:bg-[#DC2626] hover:text-white hover:border-[#DC2626] flex items-center justify-center transition-colors"
              >
                <ChevronRight className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
          )}
        </div>

        <div className="main min-w-0">
          {stateGroups.length === 0 ? (
            <div className="bg-white border border-[#E5E7EB] p-6 text-sm text-[#4B5563]">
              State-wise directories appear automatically as colleges with states are published.
            </div>
          ) : (
            <div
              ref={stateCarouselRef}
              className="flex gap-4 overflow-x-auto pb-2 snap-x snap-mandatory"
            >
              {stateGroups.map((grp) => (
                <Link
                  key={grp.state}
                  to={`/colleges?state=${encodeURIComponent(grp.state)}`}
                  className="snap-start shrink-0 w-64 bg-white border border-[#E5E7EB] hover:border-black p-4 flex flex-col justify-between gap-4 transition-colors"
                >
                  <div className="flex flex-col gap-3">
                    <div className="grid grid-cols-2 gap-1.5 h-28 bg-[#F5F5F5] border border-[#E5E7EB] p-1">
                      {[0, 1, 2, 3].map((slot) => (
                        <div key={slot} className="bg-white border border-[#E5E7EB] overflow-hidden flex items-center justify-center">
                          {grp.images[slot] ? (
                            <img
                              src={grp.images[slot]}
                              alt=""
                              referrerPolicy="no-referrer"
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            <Building2 className="w-3.5 h-3.5 text-[#9CA3AF]" aria-hidden="true" />
                          )}
                        </div>
                      ))}
                    </div>
                    <div>
                      <h3 className="text-base font-bold text-black">{grp.state}</h3>
                      <span className="text-xs text-[#4B5563] tabular-nums">
                        {grp.count} {grp.count === 1 ? 'College' : 'Colleges'}
                      </span>
                    </div>
                  </div>
                  <span className="text-xs font-semibold text-black inline-flex items-center gap-1">
                    <span>Explore {grp.state}</span>
                    <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                  </span>
                </Link>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Ranked Colleges Preview Table / Cards (Feature 9) */}
      <section className="swiss-grid">
        <div className="aside flex flex-col justify-between gap-4">
          <div className="flex flex-col gap-2">
            <span className="eyebrow text-xs uppercase tracking-wider">Rankings &amp; Placements</span>
            <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-black">
              Top Ranked Colleges
            </h2>
            <p className="text-sm text-[#4B5563]">
              Compare accredited institutions by rank, placement packages, and apply directly.
            </p>
          </div>
          <Link to="/colleges" className="text-sm font-medium text-black underline underline-offset-4 hover:text-[#DC2626] w-fit">
            View Full Directory
          </Link>
        </div>

        <div className="main flex flex-col">
          <ScrollHorizontalConnector />
          {loading ? (
            <div className="py-8 text-sm text-[#4B5563]">Loading ranked colleges...</div>
          ) : rankedColleges.length === 0 ? (
            <div className="bg-[#F5F5F5] border border-[#E5E7EB] p-6 text-sm text-[#4B5563]">
              No published colleges yet.
            </div>
          ) : (
            <div className="bg-white border border-[#E5E7EB]">
              {/* Mobile Cards */}
              <div className="md:hidden divide-y divide-[#E5E7EB]">
                {rankedColleges.map((c) => {
                  const selected = isSelected(c.id);
                  return (
                    <div key={c.id} className="p-4 flex flex-col gap-3">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <span className="eyebrow text-[11px] uppercase tabular-nums">
                            {c.rank_position ? `Rank #${c.rank_position}` : c.category || 'Institution'}
                          </span>
                          <Link to={`/colleges/${c.id}`} className="block text-sm font-bold text-black hover:text-[#DC2626]">
                            {c.name}
                          </Link>
                          <span className="text-xs text-[#4B5563]">
                            {[c.city, c.state].filter(Boolean).join(', ') || c.location || 'India'}
                          </span>
                        </div>
                      </div>
                      <div className="grid grid-cols-2 gap-2 text-xs bg-[#F5F5F5] p-2.5 border border-[#E5E7EB] tabular-nums">
                        <div>
                          <span className="text-[#4B5563] block">Highest Pkg</span>
                          <strong className="text-black">{formatPackage(c.highest_package)}</strong>
                        </div>
                        <div>
                          <span className="text-[#4B5563] block">Average Pkg</span>
                          <strong className="text-black">{formatPackage(c.average_package)}</strong>
                        </div>
                      </div>
                      <div className="grid grid-cols-2 gap-2">
                        <button
                          type="button"
                          onClick={() => setApplyTarget({ id: c.id, name: c.name, source: 'home_ranked' })}
                          className="button text-xs py-2 px-3 min-h-[44px]"
                        >
                          Apply
                        </button>
                        <button
                          type="button"
                          onClick={() => toggleCompare({ id: c.id, name: c.name, city: c.city, state: c.state, category: c.category })}
                          className={`min-h-[44px] px-3 py-2 text-xs font-medium border flex items-center justify-center gap-1.5 transition-colors ${
                            selected
                              ? 'bg-[#DC2626] border-[#DC2626] text-white'
                              : 'bg-white border-black text-black hover:bg-[#F5F5F5]'
                          }`}
                        >
                          {selected ? <Check className="w-3.5 h-3.5" aria-hidden="true" /> : <Scale className="w-3.5 h-3.5" aria-hidden="true" />}
                          <span>{selected ? 'Selected' : 'Compare'}</span>
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Desktop Ranked Table */}
              <div className="hidden md:block overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-[#F5F5F5] border-b border-[#E5E7EB] text-[11px] uppercase tracking-wider font-semibold text-black">
                      <th className="px-4 py-3">Rank</th>
                      <th className="px-4 py-3">College</th>
                      <th className="px-4 py-3">Highest</th>
                      <th className="px-4 py-3">Average</th>
                      <th className="px-4 py-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E5E7EB]">
                    {rankedColleges.map((c) => {
                      const selected = isSelected(c.id);
                      return (
                        <tr key={c.id} className="hover:bg-[#F5F5F5] transition-colors">
                          <td className="px-4 py-3.5 font-bold text-[#DC2626] tabular-nums whitespace-nowrap">
                            {c.rank_position ? `#${c.rank_position}` : '—'}
                          </td>
                          <td className="px-4 py-3.5">
                            <Link to={`/colleges/${c.id}`} className="font-bold text-black hover:text-[#DC2626] block">
                              {c.name}
                            </Link>
                            <span className="text-[11px] text-[#4B5563]">
                              {c.category || 'University'} · {[c.city, c.state].filter(Boolean).join(', ') || c.location || 'India'}
                            </span>
                          </td>
                          <td className="px-4 py-3.5 font-semibold text-black tabular-nums whitespace-nowrap">
                            {formatPackage(c.highest_package)}
                          </td>
                          <td className="px-4 py-3.5 text-[#4B5563] tabular-nums whitespace-nowrap">
                            {formatPackage(c.average_package)}
                          </td>
                          <td className="px-4 py-3.5 text-right whitespace-nowrap">
                            <div className="inline-flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => setApplyTarget({ id: c.id, name: c.name, source: 'home_ranked' })}
                                className="px-3 py-1.5 bg-black text-white text-[11px] font-semibold hover:bg-[#DC2626] transition-colors min-h-[34px]"
                              >
                                Apply
                              </button>
                              <button
                                type="button"
                                onClick={() => toggleCompare({ id: c.id, name: c.name, city: c.city, state: c.state, category: c.category })}
                                className={`px-3 py-1.5 text-[11px] font-semibold border min-h-[34px] inline-flex items-center gap-1 transition-colors ${
                                  selected
                                    ? 'bg-[#DC2626] border-[#DC2626] text-white'
                                    : 'bg-white border-black text-black hover:bg-black hover:text-white'
                                }`}
                              >
                                {selected ? <Check className="w-3 h-3" aria-hidden="true" /> : <Scale className="w-3 h-3" aria-hidden="true" />}
                                <span>{selected ? 'Added' : 'Compare'}</span>
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      </section>

      {/* Inline Admission Guidance Form (Prompt A3) */}
      <section className="swiss-grid bg-[#F5F5F5]">
        <div className="aside flex flex-col gap-3">
          <span className="eyebrow text-xs uppercase tracking-wider">Free Profile Review</span>
          <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-black">
            Need Admission Guidance?
          </h2>
          <p className="text-sm text-[#4B5563] leading-relaxed">
            Tell us your city, qualification, and target degree. Our verified counsellors will match accredited institutions, fees, and exam cutoffs to your profile.
          </p>
          <div className="pt-2">
            <Link
              to="/counsellors"
              className="text-xs font-semibold text-black underline underline-offset-4 hover:text-[#DC2626]"
            >
              Meet Our Verified Counsellors
            </Link>
          </div>
        </div>

        <div className="main bg-white border border-[#E5E7EB] p-6 sm:p-8">
          <AdmissionGuidanceForm source="home_guidance" />
        </div>
      </section>

      <ApplyModal
        isOpen={Boolean(applyTarget)}
        onClose={() => setApplyTarget(null)}
        collegeId={applyTarget?.id || null}
        collegeName={applyTarget?.name || null}
        source={applyTarget?.source || 'home'}
      />
    </div>
  );
};
