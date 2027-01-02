import { generateJobUrl } from "@/utils/jobUrl";
import { MetadataRoute } from 'next';
import { supabase } from '@/lib/supabase';
import { CORE_METRO_CITIES, CORE_METRO_STATES } from '@/lib/channels';
import { fetchAllLandmarks } from '@/lib/landmarks';
import { fetchAllArchitects, fetchCountryHubList, MAJOR_AWARDS } from '@/lib/resourcesHub';
import { NIRF_YEARS } from '@/lib/nirfRankings';

const BASE_URL = 'https://trappedintoarchitecture.com';

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const sitemapData: MetadataRoute.Sitemap = [
    {
      url: BASE_URL,
      lastModified: new Date(),
      changeFrequency: 'daily',
      priority: 1,
    },
    {
      url: `${BASE_URL}/jobs`,
      lastModified: new Date(),
      changeFrequency: 'daily',
      priority: 0.9,
    },
    {
      url: `${BASE_URL}/companies`,
      lastModified: new Date(),
      changeFrequency: 'daily',
      priority: 0.8,
    },
    {
      url: `${BASE_URL}/internships`,
      lastModified: new Date(),
      changeFrequency: "daily",
      priority: 0.85,
    },
    {
      url: `${BASE_URL}/institutions`,
      lastModified: new Date(),
      changeFrequency: "daily",
      priority: 0.9,
    },
    {
      url: `${BASE_URL}/compare-institutions`,
      lastModified: new Date(),
      changeFrequency: "weekly",
      priority: 0.85,
    },
    ...NIRF_YEARS.map((y) => ({
      url: `${BASE_URL}/institutions/nirf-rankings/${y}`,
      lastModified: new Date(),
      changeFrequency: "monthly" as const,
      priority: y >= 2024 ? 0.9 : 0.75,
    })),
    {
      url: `${BASE_URL}/exams`,
      lastModified: new Date(),
      changeFrequency: "weekly",
      priority: 0.85,
    },
    ...["nata", "gate", "igbc", "leed"].flatMap((slug) =>
      ["", "/eligibility", "/syllabus", "/samples", "/practice", "/mocks"].map((sub) => ({
        url: `${BASE_URL}/exams/${slug}${sub}`,
        lastModified: new Date(),
        changeFrequency: "weekly" as const,
        priority: sub === "" ? 0.85 : 0.75,
      }))
    ),
    {
      url: `${BASE_URL}/practice-exams`,
      lastModified: new Date(),
      changeFrequency: "weekly",
      priority: 0.75,
    },
    {
      url: `${BASE_URL}/career-advice`,
      lastModified: new Date(),
      changeFrequency: "weekly",
      priority: 0.75,
    },
    {
      url: `${BASE_URL}/resume-tips`,
      lastModified: new Date(),
      changeFrequency: "weekly",
      priority: 0.75,
    },
    {
      url: `${BASE_URL}/professionals`,
      lastModified: new Date(),
      changeFrequency: "daily",
      priority: 0.85,
    },
    {
      url: `${BASE_URL}/individuals`,
      lastModified: new Date(),
      changeFrequency: "daily",
      priority: 0.75,
    },
    {
      url: `${BASE_URL}/leaderboard/profiles`,
      lastModified: new Date(),
      changeFrequency: "daily",
      priority: 0.7,
    },
    {
      url: `${BASE_URL}/privacy-policy`,
      lastModified: new Date(),
      changeFrequency: "monthly",
      priority: 0.5,
    },
    {
      url: `${BASE_URL}/contact`,
      lastModified: new Date(),
      changeFrequency: "monthly",
      priority: 0.5,
    },
    {
      url: `${BASE_URL}/about`,
      lastModified: new Date(),
      changeFrequency: "monthly",
      priority: 0.5,
    },
  ];

  // Fetch Jobs
  const { data: jobs } = await supabase
    .from('jobs')
    .select('id, city, state, posted_date, post_expiry_date')
    .eq('status', 'published');

  if (jobs) {
    const cityCounts = new Map<string, number>();
    const stateCounts = new Map<string, number>();

    jobs.forEach((job) => {
      sitemapData.push({
        url: `${BASE_URL}${generateJobUrl(job)}`,
        lastModified: job.posted_date ? new Date(job.posted_date) : new Date(),
        changeFrequency: 'weekly',
        priority: 0.8,
      });

      if (job.city && job.city.trim()) {
        const cSlug = job.city.trim().toLowerCase().replace(/\s+/g, "-");
        cityCounts.set(cSlug, (cityCounts.get(cSlug) || 0) + 1);
      }
      if (job.state && job.state.trim()) {
        const sSlug = job.state.trim().toLowerCase().replace(/\s+/g, "-");
        stateCounts.set(sSlug, (stateCounts.get(sSlug) || 0) + 1);
      }
    });

    // 1. Core Metro Cities: ALWAYS included even if 0 current jobs (e.g. Kolkata)
    const addedCities = new Set<string>();
    CORE_METRO_CITIES.forEach((metro) => {
      const metroSlug = metro.replace(/\s+/g, "-");
      sitemapData.push({
        url: `${BASE_URL}/jobs/city/${encodeURIComponent(metroSlug)}`,
        lastModified: new Date(),
        changeFrequency: 'daily',
        priority: 0.9,
      });
      addedCities.add(metroSlug);
    });

    // 2. Automated Rule: Add any city with >= 5 jobs
    cityCounts.forEach((count, citySlug) => {
      if (!addedCities.has(citySlug) && count >= 5) {
        sitemapData.push({
          url: `${BASE_URL}/jobs/city/${encodeURIComponent(citySlug)}`,
          lastModified: new Date(),
          changeFrequency: 'daily',
          priority: 0.85,
        });
        addedCities.add(citySlug);
      }
    });

    // 3. States: Core states and any state with >= 5 jobs
    const addedStates = new Set<string>();
    CORE_METRO_STATES.forEach((st) => {
      const stSlug = st.replace(/\s+/g, "-");
      sitemapData.push({
        url: `${BASE_URL}/jobs/state/${encodeURIComponent(stSlug)}`,
        lastModified: new Date(),
        changeFrequency: 'daily',
        priority: 0.85,
      });
      addedStates.add(stSlug);
    });

    stateCounts.forEach((count, stateSlug) => {
      if (!addedStates.has(stateSlug) && count >= 5) {
        sitemapData.push({
          url: `${BASE_URL}/jobs/state/${encodeURIComponent(stateSlug)}`,
          lastModified: new Date(),
          changeFrequency: 'daily',
          priority: 0.85,
        });
        addedStates.add(stateSlug);
      }
    });
  }

  // Fetch Companies
  const { data: companies } = await supabase
    .from('companies')
    .select('slug, updated_at, created_at');

  if (companies) {
    companies.forEach((company) => {
      sitemapData.push({
        url: `${BASE_URL}/companies/${company.slug}`,
        lastModified: company.updated_at || company.created_at || new Date(),
        changeFrequency: 'weekly',
        priority: 0.6,
      });
    });
  }

  // Fetch Institutions (583+ Architecture Colleges across India)
  try {
    const { data: institutions } = await supabase
      .from('institutions')
      .select('slug, updated_at, created_at')
      .eq('is_active', true);

    if (institutions && institutions.length > 0) {
      institutions.forEach((inst) => {
        if (inst.slug) {
          sitemapData.push({
            url: `${BASE_URL}/institutions/${inst.slug}`,
            lastModified: inst.updated_at || inst.created_at || new Date(),
            changeFrequency: 'monthly',
            priority: 0.75,
          });
        }
      });
    }
  } catch (err) {
    console.error('Error adding institutions to sitemap:', err);
  }

  // Fetch Quizzes
  try {
    const { data: quizzes } = await supabase
      .from('quizzes')
      .select('slug, updated_at, created_at')
      .eq('is_published', true);

    if (quizzes && quizzes.length > 0) {
      sitemapData.push({
        url: `${BASE_URL}/quizzes`,
        lastModified: new Date(),
        changeFrequency: 'daily',
        priority: 0.8,
      });

      sitemapData.push({
        url: `${BASE_URL}/quizzes/quick-daily`,
        lastModified: new Date(),
        changeFrequency: 'daily',
        priority: 0.85,
      });

      quizzes.forEach((quiz) => {
        if (quiz.slug) {
          sitemapData.push({
            url: `${BASE_URL}/quizzes/${quiz.slug}`,
            lastModified: quiz.updated_at || quiz.created_at || new Date(),
            changeFrequency: 'weekly',
            priority: 0.7,
          });
        }
      });
    }
  } catch (err) {
    console.error('Error adding quizzes to sitemap:', err);
  }

  // Fetch SEO Architecture Landmarks Study Pages
  try {
    const landmarks = await fetchAllLandmarks();
    if (landmarks.length > 0) {
      sitemapData.push({
        url: `${BASE_URL}/resources`,
        lastModified: new Date(),
        changeFrequency: 'weekly',
        priority: 0.85,
      });
      sitemapData.push({
        url: `${BASE_URL}/resources/landmarks`,
        lastModified: new Date(),
        changeFrequency: 'weekly',
        priority: 0.85,
      });
      landmarks.forEach((lm) => {
        sitemapData.push({
          url: `${BASE_URL}/resources/landmarks/${lm.slug}`,
          lastModified: new Date(),
          changeFrequency: 'monthly',
          priority: 0.75,
        });
      });

      const [architects, countries] = await Promise.all([
        fetchAllArchitects(),
        fetchCountryHubList(),
      ]);

      sitemapData.push({
        url: `${BASE_URL}/resources/architects`,
        lastModified: new Date(),
        changeFrequency: 'weekly',
        priority: 0.85,
      });
      architects.forEach((a) => {
        sitemapData.push({
          url: `${BASE_URL}/resources/architects/${a.slug}`,
          lastModified: new Date(),
          changeFrequency: 'monthly',
          priority: 0.75,
        });
      });

      sitemapData.push({
        url: `${BASE_URL}/resources/awards`,
        lastModified: new Date(),
        changeFrequency: 'weekly',
        priority: 0.85,
      });
      MAJOR_AWARDS.forEach((aw) => {
        sitemapData.push({
          url: `${BASE_URL}/resources/awards/${aw.slug}`,
          lastModified: new Date(),
          changeFrequency: 'monthly',
          priority: 0.8,
        });
      });

      countries.forEach((c) => {
        sitemapData.push({
          url: `${BASE_URL}/resources/countries/${c.slug}`,
          lastModified: new Date(),
          changeFrequency: 'monthly',
          priority: 0.75,
        });
      });

      ['/services', '/services/hire-architect', '/services/software-tutor', '/services/portfolio-review'].forEach((path) => {
        sitemapData.push({
          url: `${BASE_URL}${path}`,
          lastModified: new Date(),
          changeFrequency: 'monthly',
          priority: 0.85,
        });
      });
    }
  } catch (err) {
    console.error('Error adding landmarks to sitemap:', err);
  }

  return sitemapData;
}