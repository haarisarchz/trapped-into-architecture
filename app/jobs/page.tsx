// @ts-nocheck
"use client";

import Navbar from "@/components/Navbar";
import JobCard from "@/components/Jobcard";
import Footer from "@/components/Footer";
import FortnightlyBriefingBanner from "@/components/FortnightlyBriefingBanner";
import PaginationControls from "@/components/PaginationControls";
import { supabase } from "@/lib/supabase";
import { EXPERIENCE_OPTIONS } from "@/app/constants/jobFilters";
import { normalizePosition, matchesPosition, getClubbedPositionInfo } from "@/utils/positionNormalize";
import SearchWithSuggestions from "@/components/SearchWithSuggestions";
import { isActiveFeatured, isFilterBypassFeatured } from "@/utils/featured";
import { isExcludedAdminVisitor } from "@/utils/analytics";

import {
  LayoutGrid,
  Rows3,
  List,
} from "lucide-react";

import { useState, useEffect, Suspense, useMemo } from "react";
import { useSearchParams } from "next/navigation";
import Slider from "rc-slider";
import "rc-slider/assets/index.css";


      const parseExperienceStr = (expArray: string[]): [number, number] => {
          if (!expArray || expArray.length === 0) return [0, 0];
          let min = 99; let max = 0;
          expArray.forEach(exp => {
              const str = exp.toLowerCase();
              if (str.includes("fresher")) {
                 min = Math.min(min, 0); max = Math.max(max, 0);
              } else {
                 const nums = str.match(/\d+/g);
                 if (nums) {
                     nums.forEach(n => {
                        const val = parseInt(n);
                        min = Math.min(min, val);
                        max = Math.max(max, val);
                     });
                 }
              }
          });
          if (min === 99) return [0, 0];
          return [min, max];
      };

      const parseSalaryStr = (sal: string, unit: string): [number, number] | null => {
          if (!sal) return null;
          const s = sal.toLowerCase();
          if (s.includes("not disclosed") || s.includes("industry standard") || s.includes("negotiable") || s.includes("as per")) return null;
          
          let min = 9999999; let max = 0;
          const nums = s.match(/\d+(\.\d+)?/g);
          if (!nums) return null;
          
          let multiplier = 1;
          if (s.includes("lpa") || s.includes("lakhs") || s.includes("lakh")) {
              multiplier = 100000;
          } else if (s.includes("k") && !s.includes("lpa")) {
              multiplier = 1000;
          }

          nums.forEach(n => {
              const val = parseFloat(n) * multiplier;
              min = Math.min(min, val);
              max = Math.max(max, val);
          });
          
          if (min === 9999999) return null;
          
          // Convert everything to the requested unit for comparison
          if (unit === "LPA") {
              return [min / 100000, max / 100000];
          } else {
              // Assuming if it was LPA, divide by 12 to get monthly
              const isAnnual = multiplier === 100000;
              return isAnnual ? [min / 12, max / 12] : [min, max];
          }
      };

function JobsPageContent() {

  const searchParams = useSearchParams();
  const [selectedStates, setSelectedStates] = useState<string[]>(searchParams.get("state") ? [searchParams.get("state") as string] : []);

  const [selectedCities, setSelectedCities] = useState<string[]>(searchParams.get("city") ? [searchParams.get("city") as string] : []);

  const [selectedPositions, setSelectedPositions] = useState<string[]>(searchParams.get("position") ? [searchParams.get("position") as string] : []);

  const [selectedQualifications, setSelectedQualifications] = useState<string[]>([]);

  const [selectedSkills, setSelectedSkills] = useState<string[]>([]);

  const [selectedWorkplaceTypes, setSelectedWorkplaceTypes] = useState<string[]>(
    searchParams.get("workplace") ? [searchParams.get("workplace") as string] : []
  );
  
  const [searchQuery, setSearchQuery] = useState(
    searchParams.get("q") || searchParams.get("search") || ""
  );

  const activeClubInfo = useMemo(() => {
    if (!searchQuery || searchQuery.trim().length < 2) return null;
    return getClubbedPositionInfo(searchQuery);
  }, [searchQuery]);

 const [viewMode, setViewMode] = useState("visual");

 const [sortBy, setSortBy] = useState("latest");

 const [jobs, setJobs] = useState<any[]>([]);
  const [isJobsLoaded, setIsJobsLoaded] = useState(false);
 const [datePosted, setDatePosted] = useState("");
  const [excludeExpired, setExcludeExpired] =
  useState(false);

  const [expRange, setExpRange] = useState<number[]>([0, 15]);

const [salaryRange, setSalaryRange] = useState<number[]>([0, 50]);
  const [salaryUnit, setSalaryUnit] = useState<string>("LPA");
  const [includeNotDisclosed, setIncludeNotDisclosed] = useState<boolean>(true);


const [showFilters, setShowFilters] = useState(false);

 
  const getAggregatedList = (items: any[], key: string, additionalFilter: (item: any) => boolean = () => true) => {
    const counts: { [key: string]: number } = {};
    const latestDate: { [key: string]: number } = {};
    items.filter(additionalFilter).forEach(item => {
      let val = item[key];
      if (!val || typeof val !== 'string') return;
      val = val.trim();
      if (val === '') return;
      if (key === 'position') {
        val = normalizePosition(val);
      }
      counts[val] = (counts[val] || 0) + 1;
      const itemDate = new Date(item.posted_date || item.created_at || item.postedDate || 0).getTime();
      if (!latestDate[val] || itemDate > latestDate[val]) {
        latestDate[val] = itemDate;
      }
    });
    return Object.keys(counts).map(val => ({
      name: val,
      count: counts[val],
      latest: latestDate[val]
    })).sort((a, b) => {
      if (b.count !== a.count) return b.count - a.count;
      return b.latest - a.latest;
    });
  };

  const [visibleStatesCount, setVisibleStatesCount] = useState(10);
  const [visibleCitiesCount, setVisibleCitiesCount] = useState(10);
  const [visiblePositionsCount, setVisiblePositionsCount] = useState(10);
  const [cityWarning, setCityWarning] = useState(false);

  const [stateSearch, setStateSearch] = useState("");
  const [citySearch, setCitySearch] = useState("");
  const [positionSearch, setPositionSearch] = useState("");

  const stateStats = getAggregatedList(jobs, 'state');
  const filteredStateStats = stateSearch.trim()
    ? stateStats.filter((s) => s.name.toLowerCase().includes(stateSearch.toLowerCase().trim()))
    : stateStats;
  const displayedStates = stateSearch.trim()
    ? filteredStateStats
    : filteredStateStats.slice(0, visibleStatesCount);

  const cityStats = getAggregatedList(jobs, 'city', (job: any) => selectedStates.length === 0 || selectedStates.includes(job.state));
  const filteredCityStats = citySearch.trim()
    ? cityStats.filter((c) => c.name.toLowerCase().includes(citySearch.toLowerCase().trim()))
    : cityStats;
  const displayedCities = citySearch.trim()
    ? filteredCityStats
    : filteredCityStats.slice(0, visibleCitiesCount);

  const positionStats = getAggregatedList(jobs, 'position');
  const filteredPositionStats = positionSearch.trim()
    ? positionStats.filter((p) => p.name.toLowerCase().includes(positionSearch.toLowerCase().trim()))
    : positionStats;
  const displayedPositions = positionSearch.trim()
    ? filteredPositionStats
    : filteredPositionStats.slice(0, visiblePositionsCount);

  useEffect(() => {

  const fetchJobs = async () => {

    const { data, error } =
      await supabase
        .from("jobs").select("*").eq("status", "published");

    if (error) {

      console.log(error);

    } else {

      const filteredData = data.filter((job: any) => job.employment_type !== 'Internship' && !(job.position && job.position.toLowerCase().includes('intern')));

      setJobs(
        filteredData.map((job) => ({
          id: job.id,
          firm_name: job.firm_name,
          organization_type: job.organization_type,
          area: job.area,
          city: job.city,
          state: job.state,
          workplace_type: job.workplace_type || "",
          position: job.position,
          experience: Array.isArray(job.experience)
            ? job.experience
            : [],
          salary: job.salary,
          qualifications: Array.isArray(job.qualifications)
            ? job.qualifications
            : [],
          skills_required: Array.isArray(job.skills_required)
            ? job.skills_required
            : [],
          posted_date: job.posted_date,
          created_at: job.created_at,
          last_date_to_apply: job.last_date_to_apply,
          post_expiry_date: job.post_expiry_date,
          is_featured: Boolean(job.is_featured),
          featured_until: job.featured_until || null,
          featured_home_locked: Boolean(job.featured_home_locked),
          featured_ignore_filters: Boolean(job.featured_ignore_filters),
          job_description: job.job_description,
          application_type: job.application_type,
          apply_link: job.apply_link,
          application_email: job.application_email,
          source: job.source,
          image: job.image,
          save_count: job.save_count || 0,
          share_count: job.share_count || 0,
          view_count: job.view_count || 0,
        }))
      );
    }
    setIsJobsLoaded(true);
  };

  fetchJobs();

}, []);

  
  const renderFilters = (isMobile = false) => (
    <div className={isMobile ? "w-full bg-white rounded-2xl border border-gray-200 flex flex-col overflow-hidden" : "hidden lg:flex flex-col w-full lg:w-72 bg-white rounded-2xl shadow-md border border-gray-200 lg:sticky lg:top-6 lg:max-h-[calc(100vh-3rem)] overflow-hidden"}>

      {/* FIXED HEADER: Never scrolls, zero content can leak above it */}
      <div className="flex items-center justify-between px-6 py-5 border-b border-gray-100 bg-white flex-shrink-0 z-20">
        <h2 className="text-2xl font-bold text-gray-900">
          Filters
        </h2>

        <button
          onClick={() => {
            setSelectedStates([]);
            setSelectedCities([]);
            setSelectedPositions([]);
            setSelectedQualifications([]);
            setSelectedSkills([]);
            setSelectedWorkplaceTypes([]);
            setStateSearch("");
            setCitySearch("");
            setPositionSearch("");
            setVisibleStatesCount(10);
            setVisibleCitiesCount(10);
            setVisiblePositionsCount(10);
            setCityWarning(false);
            if (typeof setExpRange === "function") setExpRange([0, 15]);
            if (typeof setSalaryRange === "function") setSalaryRange([0, 50]);
            if (typeof setDatePosted === "function") setDatePosted("");
            if (typeof setExcludeExpired === "function") setExcludeExpired(false);
            if (typeof setSearchQuery === "function") setSearchQuery("");
            if (typeof setSelectedExperience === "function") setSelectedExperience([]);
            if (typeof setSelectedSalary === "function") setSelectedSalary([]);
          }}
          className="text-sm text-orange-500 font-medium hover:text-orange-600 transition-colors"
        >
          Clear Filters
        </button>
      </div>

      {/* SCROLLABLE FILTER CONTENT */}
      <div className="p-6 overflow-y-auto flex-1 space-y-8 [&::-webkit-scrollbar]:w-1.5 [&::-webkit-scrollbar-thumb]:bg-gray-200 [&::-webkit-scrollbar-thumb]:rounded-full">
    
      {/* STATE */}
      <div>
        <h3 className="font-semibold mb-2">
          State
        </h3>
        <div className="relative mb-2.5">
          <input
            type="text"
            placeholder="Search state..."
            value={stateSearch}
            onChange={(e) => setStateSearch(e.target.value)}
            className="w-full text-xs px-2.5 py-1.5 border border-gray-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-black placeholder-gray-400 bg-gray-50/50"
          />
          {stateSearch && (
            <button
              type="button"
              onClick={() => setStateSearch("")}
              className="absolute right-2 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 text-xs"
            >
              ×
            </button>
          )}
        </div>
        <div className="space-y-3 max-h-48 overflow-y-auto pr-2 custom-scrollbar">
          {displayedStates.length === 0 ? (
            <p className="text-xs text-gray-400 py-1">No matching states</p>
          ) : (
            displayedStates.map((stateObj) => (
              <label key={stateObj.name} className="flex items-center gap-3 w-full pr-2 cursor-pointer group">
                <input
                  type="checkbox"
                  checked={selectedStates.includes(stateObj.name)}
                  onChange={(e) => {
                    if (e.target.checked) setSelectedStates([...selectedStates, stateObj.name]);
                    else setSelectedStates(selectedStates.filter((s) => s !== stateObj.name));
                    setCityWarning(false);
                  }}
                  className="w-4 h-4 rounded border-gray-300 text-black focus:ring-black"
                />
                <span className="truncate text-gray-700 group-hover:text-black transition-colors">{stateObj.name}</span>
              </label>
            ))
          )}
          {!stateSearch.trim() && stateStats.length > 10 && (
            visibleStatesCount < stateStats.length ? (
              <button 
                type="button" 
                onClick={() => setVisibleStatesCount((prev) => prev + 10)} 
                className="text-blue-600 hover:underline text-xs mt-2 font-medium block"
              >
                Show More
              </button>
            ) : (
              <button 
                type="button" 
                onClick={() => setVisibleStatesCount(10)} 
                className="text-blue-600 hover:underline text-xs mt-2 font-medium block"
              >
                Show Less
              </button>
            )
          )}
        </div>
      </div>

      {/* CITY */}
      <div>
        <h3 className="font-semibold mb-2">
          City
        </h3>
        <div className="relative mb-2.5">
          <input
            type="text"
            placeholder="Search city..."
            value={citySearch}
            onChange={(e) => setCitySearch(e.target.value)}
            className="w-full text-xs px-2.5 py-1.5 border border-gray-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-black placeholder-gray-400 bg-gray-50/50"
          />
          {citySearch && (
            <button
              type="button"
              onClick={() => setCitySearch("")}
              className="absolute right-2 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 text-xs"
            >
              ×
            </button>
          )}
        </div>
        <div className="space-y-3 max-h-48 overflow-y-auto pr-2 custom-scrollbar">
          {displayedCities.length === 0 ? (
            <p className="text-xs text-gray-400 py-1">No matching cities</p>
          ) : (
            displayedCities.map((cityObj) => (
              <label key={cityObj.name} className="flex items-center gap-3 w-full pr-2 cursor-pointer group">
                <input
                  type="checkbox"
                  checked={selectedCities.includes(cityObj.name)}
                  onChange={(e) => {
                    if (e.target.checked) setSelectedCities([...selectedCities, cityObj.name]);
                    else setSelectedCities(selectedCities.filter((c) => c !== cityObj.name));
                  }}
                  className="w-4 h-4 rounded border-gray-300 text-black focus:ring-black"
                />
                <span className="truncate text-gray-700 group-hover:text-black transition-colors">{cityObj.name}</span>
              </label>
            ))
          )}
          {!citySearch.trim() && cityStats.length > 10 && (
            <div>
              {visibleCitiesCount < cityStats.length ? (
                <div>
                  <button 
                    type="button" 
                    onClick={() => {
                      if (selectedStates.length === 0) {
                        setCityWarning(true);
                      } else {
                        setVisibleCitiesCount((prev) => prev + 10);
                        setCityWarning(false);
                      }
                    }} 
                    className="text-blue-600 hover:underline text-xs mt-2 font-medium block"
                  >
                    Show More
                  </button>
                  {cityWarning && selectedStates.length === 0 && (
                    <div className="text-amber-800 bg-amber-50 border border-amber-200 rounded px-2.5 py-1 text-xs font-medium mt-1.5 flex items-center gap-1.5">
                      <span>⚠️</span> Select state to see more
                    </div>
                  )}
                  {visibleCitiesCount > 10 && (
                    <button 
                      type="button" 
                      onClick={() => {
                        setVisibleCitiesCount(10);
                        setCityWarning(false);
                      }} 
                      className="text-gray-500 hover:underline text-xs mt-1.5 font-medium block"
                    >
                      Show Less
                    </button>
                  )}
                </div>
              ) : (
                <button 
                  type="button" 
                  onClick={() => {
                    setVisibleCitiesCount(10);
                    setCityWarning(false);
                  }} 
                  className="text-blue-600 hover:underline text-xs mt-2 font-medium block"
                >
                  Show Less
                </button>
              )}
            </div>
          )}
        </div>
      </div>

      {/* POSITION */}
      <div>
        <h3 className="font-semibold mb-2">
          Position
        </h3>
        <div className="relative mb-2.5">
          <input
            type="text"
            placeholder="Search position..."
            value={positionSearch}
            onChange={(e) => setPositionSearch(e.target.value)}
            className="w-full text-xs px-2.5 py-1.5 border border-gray-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-black placeholder-gray-400 bg-gray-50/50"
          />
          {positionSearch && (
            <button
              type="button"
              onClick={() => setPositionSearch("")}
              className="absolute right-2 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 text-xs"
            >
              ×
            </button>
          )}
        </div>
        <div className="space-y-3 max-h-48 overflow-y-auto pr-2 custom-scrollbar">
          {displayedPositions.length === 0 ? (
            <p className="text-xs text-gray-400 py-1">No matching positions</p>
          ) : (
            displayedPositions.map((posObj) => (
              <label key={posObj.name} className="flex items-center gap-3 w-full pr-2 cursor-pointer group">
                <input
                  type="checkbox"
                  checked={selectedPositions.includes(posObj.name)}
                  onChange={(e) => {
                    if (e.target.checked) setSelectedPositions([...selectedPositions, posObj.name]);
                    else setSelectedPositions(selectedPositions.filter((p) => p !== posObj.name));
                  }}
                  className="w-4 h-4 rounded border-gray-300 text-black focus:ring-black"
                />
                <span className="truncate text-gray-700 group-hover:text-black transition-colors">{posObj.name}</span>
              </label>
            ))
          )}
          {!positionSearch.trim() && positionStats.length > 10 && (
            visiblePositionsCount < positionStats.length ? (
              <button 
                type="button" 
                onClick={() => setVisiblePositionsCount((prev) => prev + 10)} 
                className="text-blue-600 hover:underline text-xs mt-2 font-medium block"
              >
                Show More
              </button>
            ) : (
              <button 
                type="button" 
                onClick={() => setVisiblePositionsCount(10)} 
                className="text-blue-600 hover:underline text-xs mt-2 font-medium block"
              >
                Show Less
              </button>
            )
          )}
        </div>
      </div>

      {/* WORKPLACE TYPE */}
      <div>
        <h3 className="font-semibold mb-2">
          Workplace Type
        </h3>
        <div className="space-y-2 text-sm">
          {["On-site", "Hybrid", "Remote / Work from Home"].map((mode) => (
            <label key={mode} className="flex items-center gap-3 w-full pr-2 cursor-pointer group">
              <input
                type="checkbox"
                checked={selectedWorkplaceTypes.includes(mode)}
                onChange={(e) => {
                  if (e.target.checked) setSelectedWorkplaceTypes([...selectedWorkplaceTypes, mode]);
                  else setSelectedWorkplaceTypes(selectedWorkplaceTypes.filter((w) => w !== mode));
                }}
                className="w-4 h-4 rounded border-gray-300 text-black focus:ring-black"
              />
              <span className="truncate text-gray-700 group-hover:text-black transition-colors">{mode}</span>
            </label>
          ))}
        </div>
      </div>

    {/* SALARY */}
        <div className="mb-8">
            <h3 className="font-bold text-gray-800 mb-4 text-xs uppercase tracking-wider">Salary</h3>
            <div className="px-2 mb-6">
                <Slider 
                   range 
                   min={0} 
                   max={salaryUnit === "LPA" ? 50 : 200000} 
                   step={salaryUnit === "LPA" ? 1 : 5000}
                   value={salaryRange} 
                   onChange={(val) => setSalaryRange(val as number[])} 
                   trackStyle={[{ backgroundColor: '#3b82f6' }]}
                   handleStyle={[{ borderColor: '#9ca3af', backgroundColor: 'white' }, { borderColor: '#9ca3af', backgroundColor: 'white' }]}
                />
            </div>
            <div className="flex items-center justify-between gap-2 mb-4">
                <select 
                   className="flex-1 bg-white border rounded shadow-sm px-2 py-1 text-sm outline-none focus:border-blue-500"
                   value={salaryRange[0]}
                   onChange={(e) => setSalaryRange([parseInt(e.target.value), salaryRange[1]])}
                >
                    <option value={0}>Min</option>
                    {[1,2,3,5,10,15,20,30,40].map(v => <option key={v} value={salaryUnit === "LPA" ? v : v*10000}>{salaryUnit === "LPA" ? v + " LPA" : (v*10) + "k"}</option>)}
                </select>
                <span className="text-sm text-gray-400">to</span>
                <select 
                   className="flex-1 bg-white border rounded shadow-sm px-2 py-1 text-sm outline-none focus:border-blue-500"
                   value={salaryRange[1]}
                   onChange={(e) => setSalaryRange([salaryRange[0], parseInt(e.target.value)])}
                >
                    {[1,2,3,5,10,15,20,30,40].map(v => <option key={v} value={salaryUnit === "LPA" ? v : v*10000}>{salaryUnit === "LPA" ? v + " LPA" : (v*10) + "k"}</option>)}
                    <option value={salaryUnit === "LPA" ? 50 : 200000}>{salaryUnit === "LPA" ? "50 LPA+" : "2L+"}</option>
                </select>
            </div>
            <div className="space-y-4">
                <select 
                   className="w-full bg-white border rounded shadow-sm px-2 py-1.5 text-sm outline-none"
                   value={salaryUnit}
                   onChange={(e) => {
                      setSalaryUnit(e.target.value);
                      if (e.target.value === "LPA") setSalaryRange([0, 50]);
                      else setSalaryRange([0, 200000]);
                   }}
                >
                    <option value="Per Month">Per Month</option>
                    <option value="LPA">Per Annum (LPA)</option>
                </select>
                
            </div>
        </div>

        <hr className="mb-6 border-gray-200" />

        {/* EXPERIENCE */}
        <div className="mb-8">
            <h3 className="font-bold text-gray-800 mb-4 text-xs uppercase tracking-wider">Experience</h3>
            <div className="px-2 mb-6">
                <Slider 
                   range 
                   min={0} 
                   max={15} 
                   value={expRange} 
                   onChange={(val) => setExpRange(val as number[])} 
                   trackStyle={[{ backgroundColor: '#3b82f6' }]}
                   handleStyle={[{ borderColor: '#9ca3af', backgroundColor: 'white' }, { borderColor: '#9ca3af', backgroundColor: 'white' }]}
                />
            </div>
            <div className="flex items-center justify-between gap-2">
                <select 
                   className="flex-1 bg-white border rounded shadow-sm px-2 py-1 text-sm outline-none focus:border-blue-500"
                   value={expRange[0]}
                   onChange={(e) => setExpRange([parseInt(e.target.value), expRange[1]])}
                >
                    <option value={0}>Fresher</option>
                    {[1,2,3,4,5,7,10].map(v => <option key={v} value={v}>{v} Year{v>1?'s':''}</option>)}
                </select>
                <span className="text-sm text-gray-400">to</span>
                <select 
                   className="flex-1 bg-white border rounded shadow-sm px-2 py-1 text-sm outline-none focus:border-blue-500"
                   value={expRange[1]}
                   onChange={(e) => setExpRange([expRange[0], parseInt(e.target.value)])}
                >
                    {[1,2,3,4,5,7,10].map(v => <option key={v} value={v}>{v} Year{v>1?'s':''}</option>)}
                    <option value={15}>15+ Years</option>
                                  </select>
              </div>
          </div>

          <hr className="my-6 border-gray-200" />

          {/* DATE POSTED */}
          <div className="mb-8">
            <h3 className="font-bold text-gray-800 mb-4 text-xs uppercase tracking-wider">Date Posted</h3>
            <div className="space-y-2 text-sm px-2">
              {[
                { id: '24h', label: 'Within last 24 hours' },
                { id: '7d', label: 'Within last week' },
                { id: '30d', label: 'Within last month' },
                { id: 'older', label: 'Older than a month' }
              ].map(opt => (
                <label key={opt.id} className="flex items-center gap-3 w-full cursor-pointer group">
                  <input
                    type="checkbox"
                    name="datePosted"
                    value={opt.id}
                    checked={datePosted === opt.id}
                    onChange={() => datePosted === opt.id ? setDatePosted("") : setDatePosted(opt.id)}
                    className="w-4 h-4 rounded border-gray-300 text-black focus:ring-black"
                  />
                  <span className="text-gray-700 group-hover:text-black transition-colors">{opt.label}</span>
                </label>
              ))}
            </div>
          </div>

          {/* EXCLUDE EXPIRED */}
          <div className="mb-8 px-2">
            <label className="flex items-center gap-3 w-full cursor-pointer group relative">
              <input
                type="checkbox"
                checked={excludeExpired}
                onChange={(e) => setExcludeExpired(e.target.checked)}
                className="w-4 h-4 rounded border-gray-300 text-black focus:ring-black"
              />
              <span className="text-gray-700 font-bold text-xs uppercase tracking-wider group-hover:text-black transition-colors flex items-center">
                Exclude Expired Jobs
                <div className="group/tooltip relative cursor-help ml-2 inline-flex items-center justify-center w-4 h-4 rounded-full bg-gray-200 text-[10px] text-gray-600 font-bold hover:bg-gray-300">
                  ?
                  <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 hidden group-hover/tooltip:block w-48 bg-gray-800 text-white text-xs p-2 rounded shadow-lg z-50 normal-case font-normal text-center whitespace-normal leading-tight">
                    Hide jobs whose expiry date has passed.
                    <svg className="absolute text-gray-800 h-2 w-full left-0 top-full" x="0px" y="0px" viewBox="0 0 255 255"><polygon className="fill-current" points="0,0 127.5,127.5 255,0"/></svg>
                  </div>
                </div>
              </span>
            </label>
          </div>
        </div>
      </div>
    );
    
    
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage, setItemsPerPage] = useState(24);

  const filteredJobs = useMemo(() => {
    return jobs
  .filter((job: any) => {

    const stateMatch =
      selectedStates.length === 0 ||
      selectedStates.includes(job.state);

    const cityMatch =
      selectedCities.length === 0 ||
      selectedCities.includes(job.city);

    const normJobPos = normalizePosition(job.position);
    const positionMatch =
      selectedPositions.length === 0 ||
      selectedPositions.includes(normJobPos) ||
      selectedPositions.includes(job.position);

    const qualificationMatch =
      selectedQualifications.length === 0 ||

      job.qualifications?.some(
        (qualification: string) =>

          selectedQualifications.includes(
            qualification
          )
      );

    const skillsMatch =
      selectedSkills.length === 0 ||

      job.skills_required?.some(
        (skill: string) =>

          selectedSkills.includes(skill)
      );

    const expParsed = parseExperienceStr(Array.isArray(job.experience) ? job.experience : [job.experience || ""]);
      // Check if ranges overlap
      const experienceMatch = expParsed[0] <= expRange[1] && expParsed[1] >= expRange[0];

    const salParsed = parseSalaryStr(job.salary, salaryUnit);
      let salaryMatch = false;
      if (salParsed === null) {
          salaryMatch = includeNotDisclosed;
      } else {
          salaryMatch = salParsed[0] <= salaryRange[1] && salParsed[1] >= salaryRange[0];
      }

    const searchMatch =
      searchQuery === "" ||

      job.firm_name
        ?.toLowerCase()
        .includes(searchQuery.toLowerCase()) ||

      job.position
        ?.toLowerCase()
        .includes(searchQuery.toLowerCase()) ||

      normJobPos
        ?.toLowerCase()
        .includes(searchQuery.toLowerCase()) ||

      matchesPosition(job.position, searchQuery) ||

      job.city
        ?.toLowerCase()
        .includes(searchQuery.toLowerCase()) ||

      job.skills_required?.some(
        (skill: string) =>

          skill
            .toLowerCase()
            .includes(
              searchQuery.toLowerCase()
            )
      );

    const expiryMatch =
      !excludeExpired ||

      !job.post_expiry_date ||

      new Date(job.post_expiry_date) >=
        new Date();

    let dateMatch = true;
    if (datePosted !== "" && datePosted !== "all") {
      const rawDate = job.posted_date || job.created_at || job.postedDate;
      const postedDate = rawDate ? new Date(rawDate) : null;
      const now = new Date();
      if (!postedDate) {
        dateMatch = false;
      } else {
        const diffHours = (now.getTime() - postedDate.getTime()) / (1000 * 60 * 60);
        const diffDays = diffHours / 24;
        
        if (datePosted === "24h") dateMatch = diffHours <= 24;
        else if (datePosted === "7d") dateMatch = diffDays <= 7;
        else if (datePosted === "30d") dateMatch = diffDays <= 30;
        else if (datePosted === "older") dateMatch = diffDays > 30;
      }
    }


    const rawWorkplace = String(job.workplace_type || "").toLowerCase();
    const normJobWorkplace =
      rawWorkplace.includes("remot") || rawWorkplace.includes("wfh") || rawWorkplace.includes("home")
        ? "Remote / Work from Home"
        : rawWorkplace.includes("hyb")
          ? "Hybrid"
          : rawWorkplace.includes("site") || rawWorkplace.includes("office")
            ? "On-site"
            : job.workplace_type || "";

    const workplaceMatch =
      selectedWorkplaceTypes.length === 0 ||
      selectedWorkplaceTypes.includes(normJobWorkplace);

    if (isFilterBypassFeatured(job) && expiryMatch) {
      return true;
    }

    return (
      stateMatch &&
      cityMatch &&
      positionMatch &&
      qualificationMatch &&
      skillsMatch &&
      workplaceMatch &&
      experienceMatch &&
      salaryMatch &&
      searchMatch &&
      expiryMatch &&
      dateMatch
    );

  })

  .sort((a, b) => {
      const featA = isActiveFeatured(a) ? 1 : 0;
      const featB = isActiveFeatured(b) ? 1 : 0;
      if (featA !== featB) return featB - featA;

      const getSal = (s) => {
        if (!s || s.toLowerCase().includes("not disclosed") || s.toLowerCase().includes("negotiable") || s.toLowerCase().includes("as per")) return null;
        const cl = s.replace(/,/g, "");
        const m = cl.match(/\d+/);
        return m ? Number(m[0]) : null;
      };

      const dateA = new Date(a.posted_date || 0).getTime();
      const createdA = new Date(a.created_at || a.updated_at || a.posted_date || 0).getTime();
      const dateB = new Date(b.posted_date || 0).getTime();
      const createdB = new Date(b.created_at || b.updated_at || b.posted_date || 0).getTime();

      if (sortBy === "salaryLow" || sortBy === "salaryHigh") {
        const salA = getSal(a.salary);
        const salB = getSal(b.salary);
        if (salA !== null && salB !== null) {
          return sortBy === "salaryLow" ? salA - salB : salB - salA;
        }
        if (salA !== null) return -1;
        if (salB !== null) return 1;
      }
      
      if (sortBy === "oldest") {
        return dateA !== dateB ? dateA - dateB : createdA - createdB;
      }

      return dateB !== dateA ? dateB - dateA : createdB - createdA;
    });
  }, [selectedStates, selectedCities, selectedPositions, selectedQualifications, selectedSkills, searchQuery, viewMode, sortBy, jobs, datePosted, expRange, salaryRange, salaryUnit, includeNotDisclosed, showFilters, visibleStatesCount, visibleCitiesCount, visiblePositionsCount, cityWarning, currentPage, itemsPerPage]);

  const totalPages = Math.ceil(filteredJobs.length / itemsPerPage);
  const paginatedJobs = filteredJobs.slice((currentPage - 1) * itemsPerPage, currentPage * itemsPerPage);
  
  useEffect(() => {
    setCurrentPage(1);
  }, [filteredJobs.length]);

  // Track on-site candidate searches with debouncing (1.5s after user finishes typing/filtering)
  useEffect(() => {
    if (!isJobsLoaded) return;
    const q = searchQuery.trim();
    const city = selectedCities[0] || null;
    const state = selectedStates[0] || null;
    const pos = selectedPositions[0] || null;

    if (!q && !city && !state && !pos) return;
    if (isExcludedAdminVisitor()) return;

    const timer = setTimeout(() => {
      try {
        let uId = null;
        try {
          const stored = typeof window !== "undefined" ? JSON.parse(localStorage.getItem("currentUser") || "null") : null;
          uId = stored?.id || null;
        } catch (e) {}

        fetch("/api/analytics/search", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            query: q || null,
            city,
            state,
            position: pos,
            resultsCount: filteredJobs.length,
            userId: uId,
          }),
        }).catch(() => {});
      } catch (err) {}
    }, 1500);

    return () => clearTimeout(timer);
  }, [isJobsLoaded, searchQuery, selectedCities, selectedStates, selectedPositions, filteredJobs.length]);

  return (
    <main className="min-h-screen bg-gray-100 text-black">

      <Navbar />

      <section className="px-4 py-6 md:p-10">

        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-4">
          <div>
            <h1 className="text-2xl md:text-5xl font-bold">
              {selectedCities.length === 1 ? `Architecture Jobs in ${selectedCities[0]}` : selectedStates.length === 1 ? `Architecture Jobs in ${selectedStates[0]}` : "Architecture Jobs"}
            </h1>
            {selectedCities.length > 0 && (
              <div className="flex items-center gap-2 mt-2 text-sm text-gray-600">
                <span>Filtered by city: <strong className="text-black">{selectedCities.join(", ")}</strong></span>
                <button
                  onClick={() => setSelectedCities([])}
                  className="text-xs text-blue-600 hover:underline font-semibold ml-2"
                >
                  Clear location (View all jobs)
                </button>
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <Link
              href="/subscriptions?section=alerts"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-900 border border-emerald-200 text-xs font-bold transition"
            >
              <span>🔔 Job Alerts</span>
            </Link>
            <Link
              href="/subscriptions?section=employer"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-300 text-xs font-bold transition"
            >
              <span>★ Feature a Job</span>
            </Link>
          </div>
        </div>

        <div className="flex flex-col lg:flex-row gap-8">

  {/* FILTER SIDEBAR */}

{renderFilters(false)}


{/* RIGHT SIDE */}

{/* MOBILE FILTER DRAWER */}

{showFilters && (
  <div className="fixed inset-0 z-50 lg:hidden">

    {/* Dark overlay */}

    <div
      className="absolute inset-0 bg-black/50"
      onClick={() => setShowFilters(false)}
    />

    {/* Drawer */}

    <div className="absolute right-0 top-0 h-full w-[85%] bg-white overflow-y-auto shadow-xl p-5">

      <div className="flex justify-between items-center mb-6">

        <h2 className="text-xl font-bold">
          Filters
        </h2>

        <button
          onClick={() => setShowFilters(false)}
          className="text-2xl"
        >
          ✕
        </button>

      </div>

      {/* Move all your filter sections here later */}
      
    </div>

  </div>
)}

<div className="flex-1">

  {/* MOBILE CONTROLS */}

<div className="lg:hidden mb-4 space-y-3">

  {/* ROW 1 */}

  <div className="flex gap-2">

    <SearchWithSuggestions
      placeholder="Search jobs..."
      value={searchQuery}
      onChange={(val) => setSearchQuery(val)}
      className="flex-1"
      jobs={jobs}
    />

    <select
      value={sortBy}
      onChange={(e) => setSortBy(e.target.value)}
      className="w-40 border rounded-lg px-2 py-2 text-sm"
    >
      <option value="latest">Latest Posted</option>
       <option value="oldest">Oldest Posts</option>
      <option value="salaryHigh">High Salary</option>
      <option value="salaryLow">Low Salary</option>
      
    </select>

  </div>

  {/* ROW 2 */}

  <div className="flex items-center justify-between">

    <div className="flex items-center gap-2">

      <span className="text-sm font-medium">
        View
      </span>

      <div className="flex border rounded-xl overflow-hidden">

        <button
          onClick={() => setViewMode("visual")}
          className={`px-3 py-2 ${
            viewMode === "visual"
              ? "bg-black text-white"
              : "bg-white"
          }`}
        >
          <LayoutGrid size={16} />
        </button>

        <button
          onClick={() => setViewMode("balanced")}
          className={`px-3 py-2 ${
            viewMode === "balanced"
              ? "bg-black text-white"
              : "bg-white"
          }`}
        >
          <Rows3 size={16} />
        </button>

        <button
          onClick={() => setViewMode("dense")}
          className={`px-3 py-2 ${
            viewMode === "dense"
              ? "bg-black text-white"
              : "bg-white"
          }`}
        >
          <List size={16} />
        </button>

      </div>

    </div>

    <button
      onClick={() => setShowFilters(true)}
      className="border rounded-xl px-4 py-2 flex items-center gap-2 bg-white"
    >
      Filter
    </button>

  </div>

</div>

  {/* VIEW + SORT BAR */}

<div className="hidden lg:flex flex-col lg:flex-row justify-between items-start lg:items-center mb-3 gap-4">

  {/* VIEW BY */}

<div className="flex items-center gap-4">

  <p className="font-medium whitespace-nowrap">
    View By :
  </p>

  <div className="flex border rounded-xl overflow-hidden">

  <button
    onClick={() => setViewMode("visual")}
    className={`px-4 py-3 ${
      viewMode === "visual"
        ? "bg-black text-white"
        : "bg-white text-black"
    }`}
  >
    <LayoutGrid size={18} />
  </button>

  <button
    onClick={() => setViewMode("balanced")}
    className={`px-4 py-3 ${
      viewMode === "balanced"
        ? "bg-black text-white"
        : "bg-white text-black"
    }`}
  >
    <Rows3 size={18} />
  </button>

  <button
  onClick={() => setViewMode("dense")}
  className={`px-4 py-3 transition ${
    viewMode === "dense"
      ? "bg-black text-white"
      : "bg-white text-black hover:bg-gray-100"
  }`}
>
  <List size={18} />
</button>

</div>

</div>

  {/* SEARCH */}

  <SearchWithSuggestions
    placeholder="Search jobs by position, company, or city..."
    value={searchQuery}
    onChange={(val) => setSearchQuery(val)}
    className="flex-1"
    jobs={jobs}
  />

  {/* SORT BY */}

  <div className="flex items-center gap-4">

    <p className="font-medium">
      Sort By :
    </p>

<select
  value={sortBy}
  onChange={(e) =>
    setSortBy(e.target.value)
  }
  className="border border-gray-300 rounded-lg px-4 py-2">
     <option value="latest">
  Latest Posted
</option>

<option value="oldest">
  Oldest Posts
</option>
<option value="salaryHigh">
  Salary High to Low
</option>

<option value="salaryLow">
  Salary Low to High
</option>



    </select>

  </div>

</div>
{/* CLUBBED POSITION BANNER */}
{activeClubInfo && (
  <div className="mb-4 bg-gradient-to-r from-blue-50/90 via-indigo-50/40 to-white border border-blue-200/80 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs shadow-2xs">
    <div className="flex items-start sm:items-center gap-3">
      <div className="w-8 h-8 rounded-xl bg-blue-600 text-white flex items-center justify-center font-bold text-sm shrink-0 shadow-sm">
        ✨
      </div>
      <div>
        <div className="flex items-center gap-2 flex-wrap">
          <span className="font-bold text-gray-900 text-sm">{activeClubInfo.canonical}</span>
          <span className="bg-blue-100 text-blue-800 text-[10px] font-bold px-2 py-0.5 rounded-full">
            Clubbed Position
          </span>
          <span className="text-gray-500 font-medium">
            ({filteredJobs.length} {filteredJobs.length === 1 ? "job" : "jobs"} found)
          </span>
        </div>
        <p className="text-gray-600 mt-0.5">
          Showing matching jobs for:{" "}
          <span className="text-gray-800 font-semibold">
            {activeClubInfo.synonyms.slice(0, 6).join(", ")}
            {activeClubInfo.synonyms.length > 6 ? ` +${activeClubInfo.synonyms.length - 6} more` : ""}
          </span>
        </p>
      </div>
    </div>
    <button
      type="button"
      onClick={() => setSearchQuery("")}
      className="self-start sm:self-auto px-3 py-1.5 bg-white border border-gray-200 hover:border-gray-300 text-gray-700 hover:text-black font-semibold rounded-lg transition text-xs shrink-0 shadow-2xs"
    >
      Clear Search
    </button>
  </div>
)}

{/* ALWAYS VISIBLE COUNT & ACTIVE FILTERS WRAPPER */}
<div className="flex flex-wrap items-center gap-3 mb-4">
  <span className="text-sm font-semibold text-gray-600 shrink-0">Showing {filteredJobs.length} jobs</span>

  {/* ACTIVE FILTERS */}
  {(
    selectedStates.length > 0 ||
    selectedCities.length > 0 ||
    selectedPositions.length > 0 ||
    selectedQualifications.length > 0 ||
    selectedSkills.length > 0 ||
    selectedWorkplaceTypes.length > 0
  ) && (
    <div className="flex flex-wrap gap-2">

    {/* STATES */}

    {selectedStates.map((state) => (

      <div
        key={state}
        className="bg-white border border-gray-300 rounded-full px-2 py-1 text-sm flex items-center gap-2 shadow-sm"
      >

        {state}

        <button
          onClick={() =>
            setSelectedStates(
              selectedStates.filter(
                (s) => s !== state
              )
            )
          }
          className="text-gray-500 hover:text-black"
        >
          ×
        </button>

      </div>

    ))}

    {/* CITIES */}

    {selectedCities.map((city) => (

      <div
        key={city}
        className="bg-white border border-gray-300 rounded-full px-2 py-1 text-sm flex items-center gap-2 shadow-sm"
      >

        {city}

        <button
          onClick={() =>
            setSelectedCities(
              selectedCities.filter(
                (c) => c !== city
              )
            )
          }
          className="text-gray-500 hover:text-black"
        >
          ×
        </button>

      </div>

    ))}

    {/* POSITIONS */}

    {selectedPositions.map((position) => (

      <div
        key={position}
        className="bg-white border border-gray-300 rounded-full px-2 py-1 text-sm flex items-center gap-2 shadow-sm"
      >

        {position}

        <button
          onClick={() =>
            setSelectedPositions(
              selectedPositions.filter(
                (p) => p !== position
              )
            )
          }
          className="text-gray-500 hover:text-black"
        >
          ×
        </button>

      </div>

    ))}

    {/* QUALIFICATIONS */}

    {selectedQualifications.map((qualification) => (

      <div
        key={qualification}
        className="bg-white border border-gray-300 rounded-full px-2 py-1 text-sm flex items-center gap-2 shadow-sm"
      >

        {qualification}

        <button
          onClick={() =>
            setSelectedQualifications(
              selectedQualifications.filter(
                (q) => q !== qualification
              )
            )
          }
          className="text-gray-500 hover:text-black"
        >
          ×
        </button>

      </div>

    ))}

    {/* SKILLS */}

    {selectedSkills.map((skill) => (

      <div
        key={skill}
        className="bg-white border border-gray-300 rounded-full px-2 py-1 text-sm flex items-center gap-2 shadow-sm"
      >

        {skill}

        <button
          onClick={() =>
            setSelectedSkills(
              selectedSkills.filter(
                (s) => s !== skill
              )
            )
          }
          className="text-gray-500 hover:text-black"
        >
          ×
        </button>

      </div>

    ))}

    {/* WORKPLACE TYPE */}

    {selectedWorkplaceTypes.map((mode) => (

      <div
        key={mode}
        className="bg-white border border-gray-300 rounded-full px-2 py-1 text-sm flex items-center gap-2 shadow-sm"
      >

        {mode}

        <button
          onClick={() =>
            setSelectedWorkplaceTypes(
              selectedWorkplaceTypes.filter((w) => w !== mode)
            )
          }
          className="text-gray-500 hover:text-black"
        >
          ×
        </button>

      </div>

    ))}

  </div>

)}
</div>

  {/* JOB LIST */}

<div
  className={
    viewMode === "visual"
      ? "grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6"

      : viewMode === "balanced"
      ? "grid grid-cols-1 xl:grid-cols-2 gap-5"

      : viewMode === "dense"
      ? "grid grid-cols-1 md:grid-cols-2 gap-3"

      : ""
  }
>

  
 
{paginatedJobs.length > 0 ? (
  paginatedJobs.map((job: any, index: number) => (
    <JobCard
      key={index}
      id={job.id}
      viewMode={viewMode}
      firm_name={job.firm_name || job.firmName}
      organization_type={job.organization_type || job.organizationType}
      area={job.area}
      city={job.city}
      state={job.state}
      position={normalizePosition(job.position) || job.position}
      experience={job.experience}
      qualifications={job.qualifications}
      skills={job.skills}
      employment_type={job.employment_type || job.employmentType}
      work_mode={job.work_mode || job.workMode}
      salary={job.salary}
      salary_min={job.salary_min || job.salaryMin}
      salary_max={job.salary_max || job.salaryMax}
      currency={job.currency}
      post_expiry_date={job.post_expiry_date || job.postExpiryDate}
      posted_date={job.posted_date || job.created_at || job.createdAt}
      save_count={job.save_count || job.saveCount || 0}
      share_count={job.share_count || job.shareCount || 0}
      view_count={job.view_count || job.viewCount || 0}
      image={job.image}
      is_featured={job.is_featured}
      featured_until={job.featured_until}
    />
  ))
) : (
  <div className="col-span-full flex flex-col items-center justify-center py-16 text-gray-500">
    <p className="text-xl font-semibold">No jobs available at the moment.</p>
    <p className="mt-2 text-sm">Try adjusting your filters or search query.</p>
  </div>
)}

   
    </div> {/* closes job grid */}
    {/* Pagination Controls */}
    {filteredJobs.length > 0 && (
      <PaginationControls
        currentPage={currentPage}
        totalPages={totalPages}
        itemsPerPage={itemsPerPage}
        totalItems={filteredJobs.length}
        onPageChange={(page) => {
          setCurrentPage(page);
          window.scrollTo({ top: 0, behavior: "smooth" });
        }}
        onItemsPerPageChange={(sz) => {
          setItemsPerPage(sz);
          setCurrentPage(1);
        }}
        pageSizeOptions={[24, 54, 96]}
        itemLabel="jobs"
        className="mt-8"
      />
    )}
  

</div> {/* closes flex-1 */}

</div> {/* closes flex gap-8 */}

</section>

{/* MOBILE FILTER DRAWER */}

{showFilters && (

  <div className="fixed inset-0 z-50 lg:hidden">

    <div
      className="absolute inset-0 bg-black/40"
      onClick={() => setShowFilters(false)}
    />

    <div className="absolute right-0 top-0 h-full w-[85%] bg-white shadow-xl overflow-y-auto p-5">

      <div className="flex items-center justify-between mb-5">

        <h2 className="text-xl font-bold">
          Filters
        </h2>

        <button
          onClick={() => setShowFilters(false)}
          className="text-2xl"
        >
          ×
        </button>

      </div>

      {renderFilters(true)}

    </div>

  </div>

)}

<FortnightlyBriefingBanner />
<Footer />

</main>
  );
}

export default function JobsPage() {
  return (
    <Suspense fallback={<div>Loading...</div>}>
      <JobsPageContent />
    </Suspense>
  );
}


