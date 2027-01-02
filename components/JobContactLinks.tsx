"use client";

import { trackSiteEvent } from "@/utils/analytics";

interface JobContactLinksProps {
  jobId: string;
  firmName: string;
  position: string;
  displayEmail?: string | null;
  displayPhone?: string | null;
  website?: string | null;
}

export default function JobContactLinks({
  jobId,
  firmName,
  position,
  displayEmail,
  displayPhone,
  website,
}: JobContactLinksProps) {
  const handleEmailClick = () => {
    trackSiteEvent("job_conversion", "click", "email_click", {
      gaEventName: "email_click",
      source: "job_contact_links",
      useBeacon: true,
      meta: { job_id: jobId, firm_name: firmName, position },
    });
  };

  const handlePhoneClick = () => {
    trackSiteEvent("job_conversion", "click", "contact_click", {
      gaEventName: "contact_click",
      source: "job_contact_links",
      useBeacon: true,
      meta: { job_id: jobId, firm_name: firmName, channel: "phone" },
    });
  };

  return (
    <div className="flex flex-col gap-2">
      {displayEmail && (
        <p className="font-semibold text-black break-all">
          <span className="text-gray-500 font-normal mr-1">Email:</span>
          <a
            href={`mailto:${displayEmail}`}
            onClick={handleEmailClick}
            className="text-blue-600 hover:underline"
          >
            {displayEmail}
          </a>
        </p>
      )}
      {displayPhone && (
        <p className="font-semibold text-black">
          <span className="text-gray-500 font-normal mr-1">Phone:</span>
          <a
            href={`tel:${displayPhone}`}
            onClick={handlePhoneClick}
            className="text-blue-600 hover:underline"
          >
            {displayPhone}
          </a>
        </p>
      )}
      {website && (
        <p className="font-semibold text-black break-all">
          <span className="text-gray-500 font-normal mr-1">Website:</span>
          <a
            href={website}
            target="_blank"
            rel="noopener noreferrer"
            className="text-blue-600 hover:underline"
          >
            {website}
          </a>
        </p>
      )}
    </div>
  );
}
