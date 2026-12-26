// @ts-nocheck
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import { supabase } from "@/lib/supabase";
import { Metadata } from "next";
import InteractiveHome from "@/components/home/InteractiveHome";
import { getLifetimePageViews } from "@/lib/analytics";
import { isHomeLockedFeatured, mergeHomeLockedItems } from "@/utils/featured";

export const metadata: Metadata = {
  title: "Trapped Into Architecture (TI2A) | Jobs, Studios, Colleges, Quizzes & Exams",
  description: "Architecture Career, Studio & Learning Ecosystem: explore verified jobs, internships, studios, COA colleges & NIRF comparisons, visual quizzes, and NATA/GATE/LEED prep.",
  alternates: {
    canonical: "https://trappedintoarchitecture.com",
  },
  openGraph: {
    title: "Trapped Into Architecture (TI2A) | Jobs, Studios, Colleges, Quizzes & Exams",
    description: "Architecture Career, Studio & Learning Ecosystem: explore verified jobs, internships, studios, COA colleges & NIRF comparisons, visual quizzes, and NATA/GATE/LEED prep.",
    type: "website",
    url: "https://trappedintoarchitecture.com",
    images: ["https://trappedintoarchitecture.com/og-image.png"],
  },
  twitter: {
    card: "summary_large_image",
    title: "Trapped Into Architecture (TI2A) | Jobs, Studios, Colleges, Quizzes & Exams",
    description: "Architecture Career, Studio & Learning Ecosystem: explore verified jobs, internships, studios, COA colleges & NIRF comparisons, visual quizzes, and NATA/GATE/LEED prep.",
    images: ["https://trappedintoarchitecture.com/og-image.png"],
  },
};

export const revalidate = 60;

export default async function Home() {
  // Fetch Top Cities
  const { data: topCitiesData } = await supabase
    .from("jobs")
    .select("city")
    .eq("status", "published");
    
  const cityCounts = topCitiesData?.reduce((acc: any, curr) => {
    if (curr.city) acc[curr.city] = (acc[curr.city] || 0) + 1;
    return acc;
  }, {});
  
  const topCities = Object.entries(cityCounts || {})
    .sort((a: any, b: any) => b[1] - a[1])
    .slice(0, 6)
    .map(([city]) => city);

  // Fetch Top Positions
  const { data: topPositionsData } = await supabase
    .from("jobs")
    .select("position")
    .eq("status", "published");

  const positionCounts = topPositionsData?.reduce((acc: any, curr) => {
    if (curr.position) acc[curr.position] = (acc[curr.position] || 0) + 1;
    return acc;
  }, {});

  const topPositions = Object.entries(positionCounts || {})
    .sort((a: any, b: any) => b[1] - a[1])
    .slice(0, 6)
    .map(([position]) => position);

  // Fetch Companies
  
  // Fetch real companies
  const { data: allRealCompanies } = await supabase.from('companies').select('*');
  const groupedCompanies: any = {};
  const idToName: any = {};

  (allRealCompanies || []).forEach((comp: any) => {
    if (!comp.firm_name) return;
    groupedCompanies[comp.firm_name] = {
      id: comp.id,
      firm_name: comp.firm_name,
      slug: comp.slug || comp.firm_name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, ''),
      city: comp.city || '',
      logo_url: comp.logo_url || '',
      organization_type: comp.organization_type || 'Architecture Firm',
      created_at: comp.created_at ? new Date(comp.created_at).getTime() : 0,
      job_count: 0,
      is_featured: Boolean(comp.is_featured),
      featured_until: comp.featured_until || null,
      featured_home_locked: Boolean(comp.featured_home_locked),
      featured_ignore_filters: Boolean(comp.featured_ignore_filters),
    };
    if (comp.id) idToName[comp.id] = comp.firm_name;
  });

  const { data: allPublishedJobs } = await supabase.from('jobs').select('firm_name, company_id, city, organization_type, posted_date').eq('status', 'published');
  
  (allPublishedJobs || []).forEach((job: any) => {
    let name = job.firm_name;
    if (job.company_id && idToName[job.company_id]) name = idToName[job.company_id];
    if (!name) return;
    
    const jobDate = job.posted_date ? new Date(job.posted_date).getTime() : 0;
    
    if (!groupedCompanies[name]) {
      groupedCompanies[name] = {
        firm_name: name,
        slug: name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, ''),
        city: job.city || '',
        organization_type: job.organization_type || 'Architecture Firm',
        logo_url: '',
        created_at: jobDate,
        job_count: 1
      };
    } else {
      groupedCompanies[name].job_count += 1;
      if (groupedCompanies[name].created_at === 0 || jobDate > groupedCompanies[name].created_at) {
         groupedCompanies[name].created_at = jobDate;
      }
    }
  });

  const companiesArray = Object.values(groupedCompanies) as any[];
  const homeLockedCompanies = companiesArray.filter((c) => isHomeLockedFeatured(c));
  
  // Latest: Sorted by created_at (descending), with home-locked featured companies pinned first
  const recentCompanies = mergeHomeLockedItems(
    homeLockedCompanies,
    [...companiesArray].sort((a, b) => b.created_at - a.created_at),
    10
  );
  
  // Most Jobs Posted: Sorted by job_count (descending), then by created_at (descending), with home-locked featured companies pinned first
  const mostJobsCompanies = mergeHomeLockedItems(
    homeLockedCompanies,
    [...companiesArray].sort((a, b) => {
      if (b.job_count !== a.job_count) {
        return b.job_count - a.job_count;
      }
      return b.created_at - a.created_at;
    }),
    10
  );

  const popularCompanies = [...mostJobsCompanies]; // Fallback for popular


  // Fetch Recent Jobs & Internships for Twin Gateways + Home-Locked Featured Jobs
  const { data: allRecentJobsData } = await supabase
    .from("jobs")
    .select("*")
    .eq("status", "published")
    .order("posted_date", { ascending: false })
    .limit(40);

  let lockedFeaturedJobsData: any[] = [];
  try {
    const { data: lockedRows } = await supabase
      .from("jobs")
      .select("*")
      .eq("status", "published")
      .eq("is_featured", true)
      .eq("featured_home_locked", true)
      .order("posted_date", { ascending: false })
      .limit(10);
    lockedFeaturedJobsData = (lockedRows || []).filter((j: any) => isHomeLockedFeatured(j));
  } catch (e) {}

  const isInternshipJob = (job: any) =>
    job.employment_type === 'Internship' || (job.position && job.position.toLowerCase().includes('intern'));

  const lockedInternships = lockedFeaturedJobsData.filter(isInternshipJob);
  const lockedJobs = lockedFeaturedJobsData.filter((j) => !isInternshipJob(j));

  const regularInternships = (allRecentJobsData || []).filter(isInternshipJob);
  const regularJobs = (allRecentJobsData || []).filter((j: any) => !isInternshipJob(j));

  const recentInternships = mergeHomeLockedItems(lockedInternships, regularInternships, 12);
  const recentJobs = mergeHomeLockedItems(lockedJobs, regularJobs, 12);

  // Fetch Popular Jobs: Sorted by views_count (falling back to engagement saves/shares)
  let popularJobs: any[] = [];
  try {
    const { data: popJobs, error: popErr } = await supabase
      .from("jobs")
      .select("*")
      .eq("status", "published")
      .order("views_count", { ascending: false, nullsFirst: false })
      .limit(8);

    if (!popErr && popJobs && popJobs.length > 0) {
      popularJobs = popJobs;
    } else {
      const { data: fallbackPop } = await supabase
        .from("jobs")
        .select("*")
        .eq("status", "published")
        .order("save_count", { ascending: false, nullsFirst: false })
        .order("share_count", { ascending: false, nullsFirst: false })
        .limit(8);
      popularJobs = fallbackPop || [];
    }
  } catch (e) {
    popularJobs = recentJobs ? [...recentJobs].reverse() : [];
  }

  // Fetch Site Settings
  const { data: siteSettings } = await supabase
    .from("site_settings")
    .select("*")
    .eq("id", "global")
    .maybeSingle();

  // Fetch Statistics
  const { count: usersCount } = await supabase
    .from("profiles")
    .select("*", { count: "exact", head: true });

  const { data: jobsData } = await supabase
    .from("jobs")
    .select("employment_type, position, status");

  let jobsCount = 0;
  let internshipsCount = 0;

  if (jobsData) {
    jobsData.forEach(job => {
      const isIntern = job.employment_type === 'Internship' || (job.position && job.position.toLowerCase().includes('intern'));
      if (isIntern) {
        internshipsCount++;
      } else {
        jobsCount++;
      }
    });
  }

  const { count: companiesCount } = await supabase
    .from("companies")
    .select("*", { count: "exact", head: true });

  // Fetch Latest News Feed Posts (for 2-Line News Feed)
  let newsPosts: any[] = [];
  try {
    const { data: newsData } = await supabase
      .from("news_feed_posts")
      .select("id, title, category, summary, published_at")
      .eq("status", "published")
      .order("published_at", { ascending: false })
      .limit(3);
    if (newsData && newsData.length > 0) {
      newsPosts = newsData;
    }
  } catch (e) {}

  // Fetch Institutions & Quizzes counts
  let institutionsCount = 0;
  let quizzesCount = 0;
  let questionsCount = 0;
  try {
    const [{ count: instCnt }, { count: quizCnt }, { count: qCnt }] = await Promise.all([
      supabase.from("institutions").select("id", { count: "exact", head: true }).eq("is_active", true),
      supabase.from("quizzes").select("id", { count: "exact", head: true }).eq("is_published", true).neq("slug", "daily-quiz"),
      supabase.from("quiz_questions").select("id", { count: "exact", head: true }),
    ]);
    institutionsCount = instCnt || 0;
    quizzesCount = quizCnt || 0;
    questionsCount = qCnt || 0;
  } catch (e) {}

  const lifetimePageViews = await getLifetimePageViews();

  const stats = {
    users: usersCount || 0,
    pageVisits: lifetimePageViews,
    jobs: jobsCount || 0,
    internships: internshipsCount || 0,
    companies: Object.keys(groupedCompanies).length || 0,
    institutions: institutionsCount,
    quizzes: quizzesCount,
    questions: questionsCount,
  };

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "WebSite",
    name: "Trapped Into Architecture",
    url: "https://trappedintoarchitecture.com"
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <Navbar />

      <InteractiveHome 
        recentJobs={recentJobs || []}
        recentInternships={recentInternships || []} 
        popularJobs={popularJobs.length > 0 ? popularJobs : (recentJobs || [])}
        recentCompanies={recentCompanies || []} 
        popularCompanies={recentCompanies ? [...recentCompanies].reverse() : []}
        mostJobsCompanies={mostJobsCompanies || []}
        newsPosts={newsPosts || []}
        stats={stats}
        siteSettings={siteSettings} 
      />

      <Footer />
    </>
  );
}


