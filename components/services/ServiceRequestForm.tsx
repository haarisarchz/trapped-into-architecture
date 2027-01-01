"use client";

import React, { useState } from "react";
import { CheckCircle2, Loader2 } from "lucide-react";

interface ServiceRequestFormProps {
  title: string;
  submitLabel: string;
  subjectPrefix: string;
  selectLabel?: string;
  selectOptions?: string[];
  extraFieldLabel?: string;
  extraFieldPlaceholder?: string;
  defaultSelected?: string;
  messagePlaceholder: string;
}

export default function ServiceRequestForm({
  title,
  submitLabel,
  subjectPrefix,
  selectLabel,
  selectOptions = [],
  extraFieldLabel,
  extraFieldPlaceholder,
  defaultSelected = "",
  messagePlaceholder,
}: ServiceRequestFormProps) {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [selectedOption, setSelectedOption] = useState(
    defaultSelected || selectOptions[0] || ""
  );
  const [extraVal, setExtraVal] = useState("");
  const [details, setDetails] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [sent, setSent] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");

    if (!name.trim() || !email.trim()) {
      setError("Please enter your full name and email address.");
      return;
    }

    const composedLines = [
      selectedOption ? `${selectLabel || "Selection"}: ${selectedOption}` : "",
      extraVal.trim() ? `${extraFieldLabel || "Details"}: ${extraVal.trim()}` : "",
      details.trim() ? `Notes: ${details.trim()}` : "",
    ].filter(Boolean);

    const message =
      composedLines.join("\n") || `${subjectPrefix} request submitted.`;

    setSubmitting(true);
    try {
      const res = await fetch("/api/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          email: email.trim(),
          phone: phone.trim(),
          subject: selectedOption
            ? `${subjectPrefix} — ${selectedOption}`
            : subjectPrefix,
          message,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data?.error || "Unable to submit right now. Please try again.");
      } else {
        setSent(true);
      }
    } catch {
      setError("Network error. Please try again.");
    }
    setSubmitting(false);
  };

  if (sent) {
    return (
      <div className="rounded-2xl bg-emerald-50 border border-emerald-300 p-6 text-center space-y-2">
        <CheckCircle2 size={28} className="text-emerald-700 mx-auto" />
        <h3 className="text-base font-black text-emerald-950">
          Request Received
        </h3>
        <p className="text-xs text-emerald-900">
          Thank you, {name}. Our TI2A team has received your request and will contact you shortly.
        </p>
        <button
          type="button"
          onClick={() => {
            setSent(false);
            setDetails("");
            setExtraVal("");
          }}
          className="mt-2 px-4 py-2 rounded-xl bg-black text-white text-xs font-bold cursor-pointer"
        >
          Submit Another Request
        </button>
      </div>
    );
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="rounded-2xl bg-slate-50 border border-slate-300 p-5 space-y-3"
    >
      <h2 className="text-base font-black text-slate-950">{title}</h2>

      {error && (
        <p className="text-xs font-bold text-red-700 bg-red-50 border border-red-200 rounded-xl px-3 py-2">
          {error}
        </p>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
        <input
          type="text"
          required
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Your Full Name *"
          className="rounded-xl bg-white border border-slate-300 px-3.5 py-2.5 focus:outline-none focus:ring-2 focus:ring-black"
        />
        <input
          type="email"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="Email Address *"
          className="rounded-xl bg-white border border-slate-300 px-3.5 py-2.5 focus:outline-none focus:ring-2 focus:ring-black"
        />
        <input
          type="tel"
          value={phone}
          onChange={(e) => setPhone(e.target.value)}
          placeholder="WhatsApp / Phone Number"
          className="rounded-xl bg-white border border-slate-300 px-3.5 py-2.5 focus:outline-none focus:ring-2 focus:ring-black"
        />
        {selectOptions.length > 0 && (
          <select
            value={selectedOption}
            onChange={(e) => setSelectedOption(e.target.value)}
            className="rounded-xl bg-white border border-slate-300 px-3.5 py-2.5 font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-black"
          >
            {selectOptions.map((opt) => (
              <option key={opt} value={opt}>
                {opt}
              </option>
            ))}
          </select>
        )}
      </div>

      {extraFieldPlaceholder && (
        <input
          type="text"
          value={extraVal}
          onChange={(e) => setExtraVal(e.target.value)}
          placeholder={extraFieldPlaceholder}
          className="w-full rounded-xl bg-white border border-slate-300 px-3.5 py-2.5 text-xs focus:outline-none focus:ring-2 focus:ring-black"
        />
      )}

      <textarea
        rows={3}
        value={details}
        onChange={(e) => setDetails(e.target.value)}
        placeholder={messagePlaceholder}
        className="w-full rounded-xl bg-white border border-slate-300 px-3.5 py-2.5 text-xs focus:outline-none focus:ring-2 focus:ring-black"
      />

      <button
        type="submit"
        disabled={submitting}
        className="px-6 py-3 rounded-xl bg-black hover:bg-slate-800 text-white text-xs font-black cursor-pointer inline-flex items-center gap-2 disabled:opacity-60"
      >
        {submitting && <Loader2 size={14} className="animate-spin" />}
        {submitLabel}
      </button>
    </form>
  );
}
