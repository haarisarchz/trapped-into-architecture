"use client";

import React, { useState } from "react";
import { ChevronDown, ChevronUp, CircleAlert } from "lucide-react";
import { ProfileCompletionResult, getBadgeDetails } from "@/utils/profileCompletion";
import BadgeExplanationModal from "@/components/profile/BadgeExplanationModal";

interface CompletionMeterProps {
  completion: ProfileCompletionResult;
  onNavigateToTab?: (tab: string) => void;
  emailVerified?: boolean;
  phoneVerified?: boolean;
}

export default function CompletionMeter({
  completion,
  onNavigateToTab,
  emailVerified,
  phoneVerified,
}: CompletionMeterProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [showBadgeModal, setShowBadgeModal] = useState(false);

  const { percentage, badgeTier, missingFields, isVip } = completion;
  const badge = getBadgeDetails(badgeTier, isVip);
  const needsVerificationGate = percentage >= 45 && badgeTier === "bronze";

  // Next tier helper (matches utils/profileCompletion.ts thresholds: 45, 66, 81, 91)
  let nextTierMessage = "";
  if (needsVerificationGate) {
    nextTierMessage = `You reached ${percentage}%! Verify both Email and Phone below to unlock Silver Member 🥈`;
  } else if (percentage < 45) {
    nextTierMessage = `Complete ${45 - percentage}% more + verify Email & Phone to unlock Silver Member 🥈`;
  } else if (percentage < 66) {
    nextTierMessage = `Complete ${66 - percentage}% more to unlock Gold Member 🥇`;
  } else if (percentage < 81) {
    nextTierMessage = `Complete ${81 - percentage}% more to unlock Platinum Member 💎`;
  } else if (percentage < 91) {
    nextTierMessage = `Complete ${91 - percentage}% more to unlock Diamond Member 👑`;
  } else {
    nextTierMessage = "🎉 Outstanding! Your profile is at maximum completeness.";
  }

  // Bar color based on percentage
  let progressColor = "bg-amber-500";
  if (percentage >= 91) progressColor = "bg-purple-600";
  else if (percentage >= 66) progressColor = "bg-emerald-500";
  else if (percentage >= 45) progressColor = "bg-blue-500";

  return (
    <>
      <div className="bg-white rounded-3xl border border-gray-100 shadow-sm p-6 mb-6">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 mb-3">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-base font-bold text-gray-900">
                Profile Completeness
              </h2>

              {/* Clickable Badge Pill with Question Mark inside Profile Completeness */}
              <button
                type="button"
                onClick={() => setShowBadgeModal(true)}
                className={`text-xs font-semibold px-2.5 py-1 rounded-full border flex items-center gap-1.5 transition cursor-pointer hover:shadow-xs hover:opacity-90 ${badge.bg} ${badge.color} ${badge.border}`}
                title="Click to view points calculation and levels chart"
              >
                <span>{badge.icon}</span>
                <span>{badge.title}</span>
                <span className="w-4 h-4 rounded-full bg-white/80 border border-current text-[10px] font-bold flex items-center justify-center shrink-0 ml-0.5">
                  ?
                </span>
              </button>
            </div>
            <p className="text-xs text-gray-500 mt-1">{nextTierMessage}</p>
          </div>

          <div className="flex items-center gap-3 self-end sm:self-auto">
            <span className="text-2xl font-black text-gray-900">
              {percentage}%
            </span>
            {missingFields.length > 0 && (
              <button
                onClick={() => setIsOpen(!isOpen)}
                className="text-xs font-semibold text-gray-600 hover:text-black flex items-center gap-1 border border-gray-200 px-2.5 py-1 rounded-xl bg-gray-50 hover:bg-gray-100 transition cursor-pointer"
              >
                {isOpen ? "Hide Checklist" : "Improve Profile"}
                {isOpen ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
              </button>
            )}
          </div>
        </div>

        {/* Progress Bar */}
        <div className="w-full bg-gray-100 rounded-full h-3 overflow-hidden">
          <div
            className={`h-full ${progressColor} transition-all duration-700 ease-out rounded-full`}
            style={{ width: `${percentage}%` }}
          />
        </div>

        {/* Clear Verification Gate Notice when >= 45% but still Bronze */}
        {needsVerificationGate && (
          <div className="mt-3 p-3 rounded-2xl bg-amber-50 border border-amber-200 flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="font-semibold text-amber-900">
              🔒 Silver Tier Locked — Verify both Email and Phone to unlock Silver features:
            </span>
            <div className="flex items-center gap-2">
              <span className={`px-2 py-0.5 rounded-full font-bold border ${emailVerified ? "bg-emerald-100 text-emerald-800 border-emerald-300" : "bg-white text-amber-800 border-amber-300"}`}>
                {emailVerified ? "✓ Email Verified" : "✗ Email Unverified"}
              </span>
              <span className={`px-2 py-0.5 rounded-full font-bold border ${phoneVerified ? "bg-emerald-100 text-emerald-800 border-emerald-300" : "bg-white text-amber-800 border-amber-300"}`}>
                {phoneVerified ? "✓ Phone Verified" : "✗ Phone Unverified"}
              </span>
            </div>
          </div>
        )}

        {/* Expandable Missing Items Checklist */}
        {isOpen && missingFields.length > 0 && (
          <div className="mt-4 pt-4 border-t border-gray-100">
            <p className="text-xs font-bold uppercase tracking-wider text-gray-400 mb-2.5">
              Complete These to Boost Your Score:
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
              {missingFields.map((item, idx) => (
                <div
                  key={idx}
                  className="flex items-center justify-between p-2.5 rounded-xl bg-gray-50 border border-gray-100 hover:bg-gray-100 transition"
                >
                  <div className="flex items-center gap-2 text-gray-700 font-medium">
                    <CircleAlert size={14} className="text-amber-500 shrink-0" />
                    <span>{item.label}</span>
                  </div>
                  <span className="text-xs font-bold text-gray-500 shrink-0">
                    +{item.points}%
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Fully Scrollable Badge Scoring Breakdown Modal */}
      <BadgeExplanationModal
        isOpen={showBadgeModal}
        onClose={() => setShowBadgeModal(false)}
      />
    </>
  );
}
